-- =====================================================================
--  Séries de CORTESIA (sem pagamento): sócios, testers, influenciadores, youtubers
--
--  Antes, toda licença precisava de um pedido pago (licencas.pedido_id obrigatório).
--  Agora uma licença pode nascer de uma cortesia:
--    * origem = 'cortesia', sem pedido, sem cobrança, sem comissão de indicação e sem cupom;
--    * categoria = socio | tester | influenciador | youtuber | outro;
--    * pode ser ligada a uma conta (e-mail cadastrado no site) ou ficar avulsa
--      (o launcher ativa só com a série; a pessoa não precisa ter conta).
--  Vale a mesma regra de 1 PC por série.
--
--  Pode ser rodado pelo "db push" OU colado no SQL Editor do Supabase:
--  é idempotente (rodar de novo não quebra nada).
--  As funções só podem ser chamadas por você (SQL Editor / service_role), nunca pelo site.
-- =====================================================================

-- ---------------------------------------------------------------- colunas novas em licencas
alter table public.licencas alter column pedido_id drop not null;
alter table public.licencas alter column user_id   drop not null;

alter table public.licencas
  add column if not exists origem     text not null default 'compra',
  add column if not exists categoria  text,
  add column if not exists observacao text,
  add column if not exists criada_por text;

alter table public.licencas drop constraint if exists licencas_origem_check;
alter table public.licencas add constraint licencas_origem_check check (
  (origem = 'compra'   and pedido_id is not null and user_id is not null and categoria is null) or
  (origem = 'cortesia' and pedido_id is null and categoria in ('socio','tester','influenciador','youtuber','outro'))
);
alter table public.licencas drop constraint if exists licencas_observacao_check;
alter table public.licencas add constraint licencas_observacao_check check (observacao is null or length(observacao) <= 300);

create index if not exists licencas_origem_idx on public.licencas (origem, criado_em desc);

-- o site continua lendo só as colunas de antes (+ origem, para mostrar "cortesia" se quiser)
grant select (origem) on public.licencas to authenticated;

-- ---------------------------------------------------------------- gerador de série (mesmo formato do site)
-- 25 caracteres base32 Crockford (sem I, L, O, U) em 5 blocos: XXXXX-XXXXX-XXXXX-XXXXX-XXXXX
create or replace function public.nova_serie()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alfabeto constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  b bytea;
  c text;
begin
  loop
    -- 32 bytes de gen_random_uuid (gerador criptográfico do Postgres); usamos 25
    b := decode(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'hex');
    c := '';
    for i in 0..24 loop
      c := c || substr(alfabeto, (get_byte(b, i) & 31) + 1, 1);
      if i in (4, 9, 14, 19) then c := c || '-'; end if;
    end loop;
    exit when not exists (select 1 from public.licencas where serial = c);
  end loop;
  return c;
end;
$$;
revoke all on function public.nova_serie() from public, anon, authenticated;

-- ---------------------------------------------------------------- gerar série de cortesia
-- p_email: e-mail da conta no site (a série aparece na área do cliente dela) ou null (série avulsa).
-- p_quantidade: para gerar várias séries avulsas de uma vez (ex.: 10 para testers). Com e-mail, sempre 1.
create or replace function public.gerar_serie_cortesia(
  p_categoria  text,
  p_email      text default null,
  p_observacao text default null,
  p_quantidade integer default 1
)
returns table (serial text, email text, categoria text, observacao text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
  v_cat  text := lower(trim(p_categoria));
  v_mail text := nullif(lower(trim(coalesce(p_email, ''))), '');
  v_qtd  integer := coalesce(p_quantidade, 1);
  v_serie text;
begin
  if v_cat not in ('socio','tester','influenciador','youtuber','outro') then
    raise exception 'Categoria inválida: "%". Use socio, tester, influenciador, youtuber ou outro.', p_categoria;
  end if;
  if v_qtd < 1 or v_qtd > 100 then
    raise exception 'Quantidade deve ser de 1 a 100.';
  end if;

  if v_mail is not null then
    select u.id into v_user from auth.users u where lower(u.email) = v_mail;
    if v_user is null then
      raise exception 'Nenhuma conta com o e-mail %. Peça para a pessoa criar a conta no site ou gere a série sem e-mail (avulsa).', v_mail;
    end if;
    if exists (select 1 from public.licencas l where l.user_id = v_user and l.status = 'ativa') then
      raise exception 'A conta % já tem uma licença ativa.', v_mail;
    end if;
    if v_qtd <> 1 then
      raise exception 'Com e-mail é uma série por conta. Para várias, deixe o e-mail vazio (séries avulsas).';
    end if;
  end if;

  for i in 1..v_qtd loop
    v_serie := public.nova_serie();
    insert into public.licencas (user_id, pedido_id, serial, origem, categoria, observacao, criada_por)
    values (v_user, null, v_serie, 'cortesia', v_cat, left(p_observacao, 300), current_user);
    serial := v_serie; email := v_mail; categoria := v_cat; observacao := p_observacao;
    return next;
  end loop;
end;
$$;
revoke all on function public.gerar_serie_cortesia(text, text, text, integer) from public, anon, authenticated;
grant execute on function public.gerar_serie_cortesia(text, text, text, integer) to service_role;

-- ---------------------------------------------------------------- ligar uma série avulsa a uma conta (depois que a pessoa criar conta)
create or replace function public.vincular_serie(p_serial text, p_email text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare v_user uuid;
begin
  select u.id into v_user from auth.users u where lower(u.email) = lower(trim(p_email));
  if v_user is null then raise exception 'Nenhuma conta com o e-mail %.', p_email; end if;
  if exists (select 1 from public.licencas l where l.user_id = v_user and l.status = 'ativa') then
    raise exception 'A conta % já tem uma licença ativa.', p_email;
  end if;
  update public.licencas set user_id = v_user where serial = upper(trim(p_serial)) and origem = 'cortesia';
  if not found then raise exception 'Série de cortesia % não encontrada.', p_serial; end if;
  return 'ok';
end;
$$;
revoke all on function public.vincular_serie(text, text) from public, anon, authenticated;
grant execute on function public.vincular_serie(text, text) to service_role;

-- ---------------------------------------------------------------- revogar / reativar / liberar troca de PC (vale para qualquer série)
create or replace function public.revogar_serie(p_serial text)
returns text language sql security definer set search_path = '' as $$
  update public.licencas set status = 'revogada' where serial = upper(trim(p_serial)) returning 'revogada';
$$;
create or replace function public.reativar_serie(p_serial text)
returns text language sql security definer set search_path = '' as $$
  update public.licencas set status = 'ativa' where serial = upper(trim(p_serial)) returning 'ativa';
$$;
-- solta o PC vinculado: o próximo PC que usar a série fica com ela (troca de computador)
create or replace function public.liberar_pc_serie(p_serial text)
returns text language sql security definer set search_path = '' as $$
  update public.licencas set hwid_hash = null, ativada_em = null where serial = upper(trim(p_serial)) returning 'liberada';
$$;
revoke all on function public.revogar_serie(text), public.reativar_serie(text), public.liberar_pc_serie(text) from public, anon, authenticated;
grant execute on function public.revogar_serie(text), public.reativar_serie(text), public.liberar_pc_serie(text) to service_role;
