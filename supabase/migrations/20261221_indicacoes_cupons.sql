-- =====================================================================
--  PES 2027 Revolution — indicações (código/link de convite, comissão de 10%) e cupons de desconto
--
--  Mesmas regras da migração de vendas:
--  * RLS em tudo. O navegador só LÊ o que é dele; nada é gravado direto pelo navegador.
--  * Cupom, convite, desconto e comissão são calculados e gravados só no servidor
--    (Edge Functions com service_role ou funções SECURITY DEFINER chamadas por elas).
--  * Chave Pix de saque: guardada só enquanto o saque está em aberto e apagada quando ele é pago/recusado.
-- =====================================================================

-- ---------------------------------------------------------------- código de convite (1 por conta)
create table if not exists public.convites (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  codigo    text not null unique check (codigo ~ '^[0-9A-HJKMNP-TV-Z]{6}$'),
  criado_em timestamptz not null default now()
);

-- 6 caracteres base32 Crockford (sem I, L, O, U): ~1 bilhão de combinações.
create or replace function public.novo_codigo_convite()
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
    b := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    c := '';
    for i in 0..5 loop
      c := c || substr(alfabeto, (get_byte(b, i) & 31) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.convites where codigo = c);
  end loop;
  return c;
end;
$$;
revoke all on function public.novo_codigo_convite() from public, anon, authenticated;

-- toda conta nova ganha um código na hora do cadastro
create or replace function public.criar_convite_da_conta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.convites (user_id, codigo) values (new.id, public.novo_codigo_convite())
  on conflict (user_id) do nothing;
  return new;
end;
$$;
revoke all on function public.criar_convite_da_conta() from public, anon, authenticated;

drop trigger if exists convite_ao_cadastrar on auth.users;
create trigger convite_ao_cadastrar after insert on auth.users
  for each row execute function public.criar_convite_da_conta();

-- contas que já existiam
insert into public.convites (user_id, codigo)
select u.id, public.novo_codigo_convite() from auth.users u
where not exists (select 1 from public.convites c where c.user_id = u.id);

-- ---------------------------------------------------------------- cupons (cadastrados por você no painel do Supabase)
create table if not exists public.cupons (
  codigo      text primary key check (codigo ~ '^[A-Z0-9_-]{3,20}$'),   -- sempre MAIÚSCULO
  percentual  integer not null check (percentual between 1 and 90),     -- % de desconto
  inicio      timestamptz not null default now(),                       -- vale a partir de
  fim         timestamptz,                                              -- vale até (vazio = sem fim)
  ativo       boolean not null default true,                            -- desligar na hora, sem apagar
  max_usos    integer check (max_usos is null or max_usos > 0),         -- vazio = ilimitado
  usos        integer not null default 0,                               -- compras pagas com o cupom
  dono_id     uuid references auth.users(id) on delete set null,        -- opcional: cupom de criador de conteúdo
                                                                        -- (a venda conta como indicação dele)
  descricao   text,
  criado_em   timestamptz not null default now(),
  check (fim is null or fim > inicio)
);

-- ---------------------------------------------------------------- pedido guarda o que foi aplicado
alter table public.pedidos
  add column if not exists valor_bruto_centavos integer check (valor_bruto_centavos is null or valor_bruto_centavos > 0),
  add column if not exists desconto_centavos    integer not null default 0 check (desconto_centavos >= 0),
  add column if not exists cupom                text references public.cupons(codigo) on update cascade on delete set null,
  add column if not exists indicador_id         uuid references auth.users(id) on delete set null;

-- ---------------------------------------------------------------- comissões de quem indicou
create table if not exists public.comissoes (
  id             uuid primary key default gen_random_uuid(),
  indicador_id   uuid not null references auth.users(id) on delete cascade,
  pedido_id      uuid not null unique references public.pedidos(id) on delete restrict,
  valor_centavos integer not null check (valor_centavos > 0),
  percentual     integer not null check (percentual between 1 and 100),
  status         text not null default 'aguardando'
                 check (status in ('aguardando','cancelada','em_saque','paga')),
  libera_em      timestamptz not null,           -- 7 dias depois do pagamento (prazo de arrependimento)
  saque_id       uuid,
  criado_em      timestamptz not null default now()
);
create index if not exists comissoes_indicador_idx on public.comissoes (indicador_id, criado_em desc);

-- ---------------------------------------------------------------- pedidos de saque (pagos por você, via Pix, à mão)
create table if not exists public.saques (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  valor_centavos integer not null check (valor_centavos > 0),
  chave_pix      text check (chave_pix is null or length(chave_pix) between 5 and 140),
  status         text not null default 'solicitado' check (status in ('solicitado','pago','recusado')),
  criado_em      timestamptz not null default now(),
  pago_em        timestamptz,
  observacao     text
);
create index if not exists saques_user_idx on public.saques (user_id, criado_em desc);

alter table public.comissoes drop constraint if exists comissoes_saque_fk;
alter table public.comissoes add constraint comissoes_saque_fk foreign key (saque_id) references public.saques(id) on delete set null;

-- quando você marcar o saque como pago/recusado no painel: apaga a chave Pix e acerta as comissões
create or replace function public.fechar_saque()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status <> 'solicitado' and old.status = 'solicitado' then
    new.chave_pix := null;
    if new.status = 'pago' then
      new.pago_em := coalesce(new.pago_em, now());
      update public.comissoes set status = 'paga' where saque_id = new.id and status = 'em_saque';
    else
      update public.comissoes set status = 'aguardando', saque_id = null where saque_id = new.id and status = 'em_saque';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.fechar_saque() from public, anon, authenticated;
drop trigger if exists saque_fechado on public.saques;
create trigger saque_fechado before update on public.saques
  for each row execute function public.fechar_saque();

-- ---------------------------------------------------------------- tentativas de cupom (anti força bruta)
create table if not exists public.tentativas_cupom (
  id        bigint generated always as identity primary key,
  user_id   uuid not null,
  criado_em timestamptz not null default now()
);
create index if not exists tentativas_cupom_idx on public.tentativas_cupom (user_id, criado_em desc);

-- ---------------------------------------------------------------- RLS e permissões
alter table public.convites         enable row level security;
alter table public.cupons           enable row level security;
alter table public.comissoes        enable row level security;
alter table public.saques           enable row level security;
alter table public.tentativas_cupom enable row level security;

revoke all on public.convites, public.cupons, public.comissoes, public.saques, public.tentativas_cupom from anon, authenticated;

grant select (codigo, criado_em) on public.convites to authenticated;
grant select (id, valor_centavos, percentual, status, libera_em, criado_em) on public.comissoes to authenticated;
grant select (id, valor_centavos, status, criado_em, pago_em) on public.saques to authenticated;
grant select (valor_bruto_centavos, desconto_centavos, cupom) on public.pedidos to authenticated;
-- cupons e tentativas_cupom: nenhuma leitura pelo navegador (não dá para listar cupons).

drop policy if exists "cliente le o proprio convite" on public.convites;
create policy "cliente le o proprio convite" on public.convites
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "indicador le as proprias comissoes" on public.comissoes;
create policy "indicador le as proprias comissoes" on public.comissoes
  for select to authenticated using ((select auth.uid()) = indicador_id);

drop policy if exists "cliente le os proprios saques" on public.saques;
create policy "cliente le os proprios saques" on public.saques
  for select to authenticated using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------- saque atômico (chamado pela Edge Function "saque")
-- Junta as comissões já liberadas (7 dias) num pedido de saque. Uma de cada vez por conta.
create or replace function public.solicitar_saque(p_user uuid, p_chave text, p_minimo integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total integer;
  v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('saque:' || p_user::text));
  if exists (select 1 from public.saques where user_id = p_user and status = 'solicitado') then
    return jsonb_build_object('erro', 'aberto');
  end if;
  select coalesce(sum(valor_centavos), 0) into v_total from public.comissoes
   where indicador_id = p_user and status = 'aguardando' and libera_em <= now();
  if v_total < p_minimo then
    return jsonb_build_object('erro', 'minimo', 'disponivel', v_total);
  end if;
  insert into public.saques (user_id, valor_centavos, chave_pix) values (p_user, v_total, p_chave) returning id into v_id;
  update public.comissoes set status = 'em_saque', saque_id = v_id
   where indicador_id = p_user and status = 'aguardando' and libera_em <= now();
  return jsonb_build_object('ok', true, 'valor', v_total);
end;
$$;
revoke all on function public.solicitar_saque(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.solicitar_saque(uuid, text, integer) to service_role;

-- uso do cupom só conta quando o pagamento é confirmado (chamado pelo webhook)
create or replace function public.contar_uso_cupom(p_codigo text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.cupons set usos = usos + 1 where codigo = p_codigo;
$$;
revoke all on function public.contar_uso_cupom(text) from public, anon, authenticated;
grant execute on function public.contar_uso_cupom(text) to service_role;

-- ---------------------------------------------------------------- exemplo (descomente para criar um cupom)
-- insert into public.cupons (codigo, percentual, inicio, fim, max_usos, descricao)
-- values ('LANCAMENTO10', 10, '2026-12-21', '2027-01-10 23:59:59-03', 200, 'Lançamento da pré-venda');
