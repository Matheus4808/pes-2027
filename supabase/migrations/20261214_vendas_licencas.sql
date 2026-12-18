-- =====================================================================
--  PES 2027 Revolution — pré-venda, pedidos (ASAAS) e licenças (1 PC por série)
--
--  Regras de segurança:
--  * RLS ligado em TODAS as tabelas. O navegador (anon/authenticated) só LÊ o que é dele.
--  * Nenhuma escrita direta pelo navegador: pedidos, licenças e ativações são gravados
--    apenas pelas Edge Functions com a service_role (que ignora o RLS no servidor).
--  * O HWID nunca é gravado puro: só o HMAC (sal secreto HWID_PEPPER na função).
--  * NENHUM dado de pagamento é guardado: nada de cartão, CPF, nome de titular ou chave Pix.
--    O CPF vai direto para o ASAAS (exigido para emitir a cobrança) e não é gravado aqui.
--    O pagamento acontece na fatura hospedada do ASAAS; aqui ficam só ids de referência e status.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- vínculo conta <-> cliente do ASAAS (só o id, sem CPF/nome)
create table if not exists public.clientes_asaas (
  user_id           uuid primary key references auth.users(id) on delete cascade,
  asaas_customer_id text not null unique check (asaas_customer_id ~ '^cus_[A-Za-z0-9]+$'),
  criado_em         timestamptz not null default now()
);

-- ---------------------------------------------------------------- pedidos
create table if not exists public.pedidos (
  id                     uuid primary key default gen_random_uuid(),
  user_id                uuid not null references auth.users(id) on delete restrict,
  produto                text not null default 'revolution-prevenda',
  valor_centavos         integer not null check (valor_centavos > 0),
  status                 text not null default 'pendente'
                         check (status in ('pendente','pago','cancelado','estornado','vencido')),
  forma                  text not null default 'PIX' check (forma in ('PIX','CREDIT_CARD')),
  asaas_payment_id       text unique check (asaas_payment_id is null or asaas_payment_id ~ '^pay_[A-Za-z0-9]+$'),
  invoice_url            text check (invoice_url is null or invoice_url ~ '^https://([a-z0-9-]+\.)*asaas\.com/'),
  expira_em              timestamptz,
  criado_em              timestamptz not null default now(),
  pago_em                timestamptz,
  atualizado_em          timestamptz not null default now()
);
create index if not exists pedidos_user_idx on public.pedidos (user_id, criado_em desc);

-- ---------------------------------------------------------------- licenças
create table if not exists public.licencas (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete restrict,
  pedido_id   uuid not null unique references public.pedidos(id) on delete restrict,
  serial      text not null unique check (serial ~ '^[0-9A-HJKMNP-TV-Z]{5}(-[0-9A-HJKMNP-TV-Z]{5}){4}$'),
  status      text not null default 'ativa' check (status in ('ativa','revogada')),
  hwid_hash   text check (hwid_hash is null or hwid_hash ~ '^[0-9a-f]{64}$'),
  ativada     boolean generated always as (hwid_hash is not null) stored,
  ativada_em  timestamptz,
  ultimo_uso  timestamptz,
  criado_em   timestamptz not null default now()
);
create index if not exists licencas_user_idx on public.licencas (user_id);

-- ---------------------------------------------------------------- downloads (só para quem tem licença)
create table if not exists public.downloads (
  id       text primary key,
  nome     text not null,
  versao   text,
  tamanho  text,
  url      text not null check (url ~ '^https://'),
  ordem    integer not null default 0,
  ativo    boolean not null default true
);

-- ---------------------------------------------------------------- controle interno (sem acesso do navegador)
create table if not exists public.tentativas_ativacao (
  id         bigint generated always as identity primary key,
  ip_hash    text not null,
  serial     text,
  resultado  text not null,
  criado_em  timestamptz not null default now()
);
create index if not exists tentativas_ip_idx on public.tentativas_ativacao (ip_hash, criado_em desc);
create index if not exists tentativas_serial_idx on public.tentativas_ativacao (serial, criado_em desc);

create table if not exists public.webhook_eventos (
  id           text primary key,          -- id do evento do ASAAS (idempotência)
  evento       text not null,
  referencia   text,
  recebido_em  timestamptz not null default now()
);

-- ---------------------------------------------------------------- RLS
alter table public.clientes_asaas      enable row level security;
alter table public.pedidos             enable row level security;
alter table public.licencas            enable row level security;
alter table public.downloads           enable row level security;
alter table public.tentativas_ativacao enable row level security;
alter table public.webhook_eventos     enable row level security;


-- Defesa em profundidade: tira tudo de anon/authenticated e devolve só o SELECT necessário.
revoke all on public.clientes_asaas, public.pedidos, public.licencas, public.downloads,
              public.tentativas_ativacao, public.webhook_eventos from anon, authenticated;

grant select (id, produto, valor_centavos, forma, status, invoice_url, expira_em, criado_em, pago_em) on public.pedidos to authenticated;
grant select (id, serial, status, ativada, ativada_em, criado_em) on public.licencas to authenticated;
grant select (id, nome, versao, tamanho, url, ordem) on public.downloads to authenticated;

drop policy if exists "cliente le os proprios pedidos" on public.pedidos;
create policy "cliente le os proprios pedidos" on public.pedidos
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "cliente le as proprias licencas" on public.licencas;
create policy "cliente le as proprias licencas" on public.licencas
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "downloads so com licenca ativa" on public.downloads;
create policy "downloads so com licenca ativa" on public.downloads
  for select to authenticated using (
    ativo and exists (
      select 1 from public.licencas l
      where l.user_id = (select auth.uid()) and l.status = 'ativa'
    )
  );
-- clientes_asaas, tentativas_ativacao e webhook_eventos: nenhuma policy = ninguém além da service_role.

-- ---------------------------------------------------------------- ativação atômica (1 PC por série)
-- Chamada só pela Edge Function "ativar" (service_role). Faz a checagem e a gravação numa única
-- instrução, então dois PCs ativando ao mesmo tempo não conseguem os dois.
create or replace function public.ativar_licenca(p_serial text, p_hwid_hash text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_hash   text;
begin
  select status, hwid_hash into v_status, v_hash
    from public.licencas where serial = p_serial for update;
  if not found or v_status <> 'ativa' then
    return 'invalida';
  end if;
  if v_hash is null then
    update public.licencas
       set hwid_hash = p_hwid_hash, ativada_em = now(), ultimo_uso = now()
     where serial = p_serial;
    return 'ativada';
  elsif v_hash = p_hwid_hash then
    update public.licencas set ultimo_uso = now() where serial = p_serial;
    return 'ok';
  else
    return 'outro_pc';
  end if;
end;
$$;
revoke all on function public.ativar_licenca(text, text) from public, anon, authenticated;
grant execute on function public.ativar_licenca(text, text) to service_role;

-- ---------------------------------------------------------------- limpeza (opcional: rode no cron do Supabase)
-- delete from public.tentativas_ativacao where criado_em < now() - interval '30 days';

-- ---------------------------------------------------------------- download do launcher para quem comprou
insert into public.downloads (id, nome, versao, tamanho, url, ordem)
values ('launcher', 'Launcher PES 2027 Revolution', '1.2.0', '3 MB',
        'https://pub-b5212a0b1f4343b6a6d32241f2a7a816.r2.dev/launcher/PES2027-Revolution-Launcher.exe', 0)
on conflict (id) do nothing;
