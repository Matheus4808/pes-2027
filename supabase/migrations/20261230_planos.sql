-- =====================================================================
--  PLANOS: acesso às atualizações por período (mensal, trimestral, semestral, anual) + pré-venda.
--
--  Regra do produto:
--    * A licença (número de série, 1 PC) é da pessoa para sempre: o jogo continua abrindo.
--    * licencas.acesso_ate = até quando ela recebe ATUALIZAÇÕES. Venceu: o launcher fica na última
--      versão publicada antes do vencimento, até a pessoa renovar.
--    * Renovar ou fazer upgrade = comprar qualquer plano: soma o período a partir do vencimento
--      (ou de hoje, se já venceu). Não existe cobrança automática: nada de cartão guardado.
--    * acesso_ate NULL = sem vencimento (cortesias de sócio etc.).
--    * Todos os pedidos já pagos viram plano ANUAL: vencem 1 ano depois do pagamento.
--
--  Segurança (OWASP A01/A04): preço, período e licença são decididos aqui e nas Edge Functions
--  (service_role). O navegador só escolhe o id do plano; nunca manda valor, data, id de licença
--  ou id de usuário. Leitura do cliente continua presa a auth.uid() pelas policies de antes.
--  Depende de 20261229_series_cortesia.sql (colunas origem/categoria e nova_serie()).
--  Idempotente.
-- =====================================================================

-- ---------------------------------------------------------------- catálogo de planos (público: é a tabela de preços)
create table if not exists public.planos (
  id                 text primary key check (id ~ '^[a-z]{3,20}$'),
  nome               text not null check (length(nome) <= 40),
  meses              integer not null check (meses between 1 and 36),
  valor_centavos     integer not null check (valor_centavos >= 500),
  ordem              integer not null default 0,
  ativo              boolean not null default true,
  disponivel_ate     timestamptz,            -- null = sem prazo
  so_primeira_compra boolean not null default false
);

insert into public.planos (id, nome, meses, valor_centavos, ordem, disponivel_ate, so_primeira_compra) values
  ('prevenda',   'Pré-venda',  12,  9990, 0, '2027-01-10 23:59:59-03', true),
  ('mensal',     'Mensal',      1,  2990, 1, null, false),
  ('trimestral', 'Trimestral',  3,  4990, 2, null, false),
  ('semestral',  'Semestral',   6,  6990, 3, null, false),
  ('anual',      'Anual',      12, 11990, 4, null, false)
on conflict (id) do update set
  nome = excluded.nome, meses = excluded.meses, valor_centavos = excluded.valor_centavos, ordem = excluded.ordem,
  disponivel_ate = excluded.disponivel_ate, so_primeira_compra = excluded.so_primeira_compra;

alter table public.planos enable row level security;
revoke all on public.planos from anon, authenticated;
grant select (id, nome, meses, valor_centavos, ordem, disponivel_ate, so_primeira_compra) on public.planos to anon, authenticated;
drop policy if exists "planos ativos sao publicos" on public.planos;
create policy "planos ativos sao publicos" on public.planos for select to anon, authenticated using (ativo);

-- ---------------------------------------------------------------- pedidos: qual plano e (renovação) qual licença
alter table public.pedidos
  add column if not exists plano      text references public.planos(id),
  add column if not exists meses      integer,
  add column if not exists licenca_id uuid references public.licencas(id) on delete restrict;

alter table public.pedidos drop constraint if exists pedidos_meses_check;
alter table public.pedidos add constraint pedidos_meses_check check (meses is null or meses between 1 and 36);
create index if not exists pedidos_licenca_idx on public.pedidos (licenca_id) where licenca_id is not null;

-- pedidos de antes: todos são plano anual (inclusive os R$ 0,01 de cortesia do admin.ps1, que viram sem vencimento abaixo)
update public.pedidos set plano = 'anual', meses = 12 where plano is null;

grant select (plano, meses) on public.pedidos to authenticated;

-- ---------------------------------------------------------------- licenças: até quando recebe atualizações
alter table public.licencas
  add column if not exists acesso_ate timestamptz,
  add column if not exists plano      text;

-- licenças pagas de antes: 1 ano depois do pagamento (só preenche quem ainda não tem data)
update public.licencas l
   set acesso_ate = coalesce(p.pago_em, l.criado_em) + interval '12 months', plano = 'anual'
  from public.pedidos p
 where l.pedido_id = p.id and l.origem = 'compra' and l.acesso_ate is null
   and p.produto is distinct from 'cortesia';

grant select (acesso_ate, plano) on public.licencas to authenticated;

-- ---------------------------------------------------------------- gerador de série (mesmo de 20261229; repetido para esta migração rodar sozinha)
create or replace function public.nova_serie()
returns text language plpgsql volatile set search_path = '' as $$
declare alfabeto constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; b bytea; c text;
begin
  loop
    b := decode(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'hex');
    c := '';
    for i in 0..24 loop
      c := c || substr(alfabeto, (get_byte(b, i) & 31) + 1, 1);
      if i in (4, 9, 14, 19) then c := c || '-'; end if;
    end loop;
    exit when not exists (select 1 from public.licencas where serial = c);
  end loop;
  return c;
end; $$;
revoke all on function public.nova_serie() from public, anon, authenticated;

-- ---------------------------------------------------------------- liberar pedido pago (atômico e idempotente)
-- Chamada pelas Edge Functions DEPOIS de conferir status/valor na API do ASAAS.
-- Só a 1ª chamada muda o pedido para pago (UPDATE ... WHERE status <> 'pago' trava a linha): webhook e
-- conferência simultâneos não somam o período duas vezes nem criam duas licenças.
create or replace function public.liberar_pedido(p_pedido uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.pedidos%rowtype;
  v_primeira boolean := true;
  v_lic uuid;
  v_meses integer;
begin
  update public.pedidos
     set status = 'pago', pago_em = coalesce(pago_em, now()), atualizado_em = now(), invoice_url = null
   where id = p_pedido and status <> 'pago'
  returning * into v;

  if not found then
    select * into v from public.pedidos where id = p_pedido;
    if not found then raise exception 'pedido % não existe', p_pedido; end if;
    v_primeira := false;
  end if;
  v_meses := coalesce(v.meses, 12);

  if v.licenca_id is not null then
    -- renovação / upgrade: soma o período a partir do vencimento (ou de agora, se já venceu)
    if v_primeira then
      update public.licencas
         set acesso_ate = case when acesso_ate is null then null   -- sem vencimento continua sem vencimento
                               else greatest(acesso_ate, now()) + make_interval(months => v_meses) end,
             plano = v.plano
       where id = v.licenca_id;
    end if;
    v_lic := v.licenca_id;
  else
    select id into v_lic from public.licencas where pedido_id = v.id;
    if v_lic is null then
      insert into public.licencas (user_id, pedido_id, serial, origem, plano, acesso_ate)
      values (v.user_id, v.id, public.nova_serie(), 'compra', v.plano, now() + make_interval(months => v_meses))
      returning id into v_lic;
    else
      update public.licencas set status = 'ativa' where id = v_lic and status <> 'ativa';
    end if;
  end if;

  return jsonb_build_object('primeira_vez', v_primeira, 'licenca_id', v_lic);
end;
$$;
revoke all on function public.liberar_pedido(uuid) from public, anon, authenticated;
grant execute on function public.liberar_pedido(uuid) to service_role;

-- ---------------------------------------------------------------- estorno (atômico)
-- compra nova: revoga a licença; renovação: devolve só o período comprado.
create or replace function public.estornar_pedido(p_pedido uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare v public.pedidos%rowtype; v_era_pago boolean;
begin
  select (status = 'pago') into v_era_pago from public.pedidos where id = p_pedido for update;
  if not found then return 'inexistente'; end if;
  update public.pedidos set status = 'estornado', atualizado_em = now()
   where id = p_pedido and status <> 'estornado' returning * into v;
  if not found then return 'ja_estornado'; end if;
  if v.licenca_id is not null then
    if v_era_pago then
      update public.licencas set acesso_ate = acesso_ate - make_interval(months => coalesce(v.meses, 12))
       where id = v.licenca_id and acesso_ate is not null;
    end if;
  else
    update public.licencas set status = 'revogada' where pedido_id = v.id;
  end if;
  return 'estornado';
end;
$$;
revoke all on function public.estornar_pedido(uuid) from public, anon, authenticated;
grant execute on function public.estornar_pedido(uuid) to service_role;

-- ---------------------------------------------------------------- ajuste manual pelo SQL Editor (presente, compensação, correção)
-- select public.estender_acesso('XXXXX-...', 1);   -- +1 mês (negativo tira)
create or replace function public.estender_acesso(p_serial text, p_meses integer)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare r timestamptz;
begin
  if p_meses is null or p_meses = 0 or abs(p_meses) > 36 then raise exception 'meses deve ser de -36 a 36 (sem zero)'; end if;
  update public.licencas
     set acesso_ate = greatest(coalesce(acesso_ate, now()), case when p_meses > 0 then now() else '-infinity'::timestamptz end)
                      + make_interval(months => p_meses)
   where serial = upper(trim(p_serial))
  returning acesso_ate into r;
  if not found then raise exception 'série % não encontrada', p_serial; end if;
  return r;
end;
$$;
revoke all on function public.estender_acesso(text, integer) from public, anon, authenticated;
grant execute on function public.estender_acesso(text, integer) to service_role;

-- ---------------------------------------------------------------- cortesia com prazo opcional
-- p_meses null = sem vencimento (sócio). Ex.: tester por 3 meses -> p_meses = 3.
drop function if exists public.gerar_serie_cortesia(text, text, text, integer);
create or replace function public.gerar_serie_cortesia(
  p_categoria  text,
  p_email      text default null,
  p_observacao text default null,
  p_quantidade integer default 1,
  p_meses      integer default null
)
returns table (serial text, email text, categoria text, acesso_ate timestamptz, observacao text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
  v_cat  text := lower(trim(p_categoria));
  v_mail text := nullif(lower(trim(coalesce(p_email, ''))), '');
  v_qtd  integer := coalesce(p_quantidade, 1);
  v_ate  timestamptz;
  v_serie text;
begin
  if v_cat not in ('socio','tester','influenciador','youtuber','outro') then
    raise exception 'Categoria inválida: "%". Use socio, tester, influenciador, youtuber ou outro.', p_categoria;
  end if;
  if v_qtd < 1 or v_qtd > 100 then raise exception 'Quantidade deve ser de 1 a 100.'; end if;
  if p_meses is not null and (p_meses < 1 or p_meses > 36) then raise exception 'Meses deve ser de 1 a 36 (ou vazio = sem vencimento).'; end if;
  v_ate := case when p_meses is null then null else now() + make_interval(months => p_meses) end;

  if v_mail is not null then
    select u.id into v_user from auth.users u where lower(u.email) = v_mail;
    if v_user is null then
      raise exception 'Nenhuma conta com o e-mail %. Peça para a pessoa criar a conta no site ou gere a série sem e-mail (avulsa).', v_mail;
    end if;
    if exists (select 1 from public.licencas l where l.user_id = v_user and l.status = 'ativa') then
      raise exception 'A conta % já tem uma licença ativa.', v_mail;
    end if;
    if v_qtd <> 1 then raise exception 'Com e-mail é uma série por conta. Para várias, deixe o e-mail vazio (séries avulsas).'; end if;
  end if;

  for i in 1..v_qtd loop
    v_serie := public.nova_serie();
    insert into public.licencas (user_id, pedido_id, serial, origem, categoria, observacao, criada_por, acesso_ate, plano)
    values (v_user, null, v_serie, 'cortesia', v_cat, left(p_observacao, 300), current_user, v_ate, 'cortesia');
    serial := v_serie; email := v_mail; categoria := v_cat; acesso_ate := v_ate; observacao := p_observacao;
    return next;
  end loop;
end;
$$;
revoke all on function public.gerar_serie_cortesia(text, text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.gerar_serie_cortesia(text, text, text, integer, integer) to service_role;
