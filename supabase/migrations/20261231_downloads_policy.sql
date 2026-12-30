-- =====================================================================
--  Corrige o 403 em /rest/v1/downloads para clientes logados.
--  A policy antiga consultava licencas.user_id direto, mas o papel "authenticated"
--  só pode ler algumas colunas de licencas (user_id não está entre elas) -> "permission denied".
--  Agora a checagem passa por uma função SECURITY DEFINER que só responde sim/não
--  para o próprio usuário. Idempotente.
-- =====================================================================
create or replace function public.tem_licenca_ativa()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.licencas l
     where l.user_id = (select auth.uid()) and l.status = 'ativa'
  );
$$;
revoke all on function public.tem_licenca_ativa() from public, anon;
grant execute on function public.tem_licenca_ativa() to authenticated;

drop policy if exists "downloads so com licenca ativa" on public.downloads;
create policy "downloads so com licenca ativa" on public.downloads
  for select to authenticated using (ativo and (select public.tem_licenca_ativa()));
