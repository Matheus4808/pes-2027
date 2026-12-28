# Publica banco + Edge Functions + segredos no Supabase (projeto whnvltyeljkltdayqdfl).
# Rode na pasta frontend:   powershell -ExecutionPolicy Bypass -File supabase\publicar.ps1
# 1a vez abre o navegador para login no Supabase (token fica só no seu PC).
# O "db push" pede a SENHA DO BANCO (Project Settings > Database). Ela não fica salva em arquivo.
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$ref = 'whnvltyeljkltdayqdfl'

if (-not (Test-Path 'supabase\.env')) { throw 'supabase\.env não encontrado (segredos das funções).' }
$segredos = Get-Content 'supabase\.env' -Raw
if ($segredos -match "ASAAS_API_KEY=''") { throw 'Cole a chave de API do ASAAS em supabase\.env (ASAAS_API_KEY) antes de publicar.' }

Write-Host '== login (se já estiver logado, só confirma)' -ForegroundColor Cyan
npx -y supabase@latest login
Write-Host '== vinculando o projeto' -ForegroundColor Cyan
npx -y supabase@latest link --project-ref $ref
Write-Host '== aplicando o banco (tabelas, RLS, ativação, indicações e cupons)' -ForegroundColor Cyan
npx -y supabase@latest db push --remote
Write-Host '== enviando segredos (ASAAS, token do webhook, sal do HWID)' -ForegroundColor Cyan
npx -y supabase@latest secrets set --env-file supabase\.env --remote=$ref
Write-Host '== publicando funções' -ForegroundColor Cyan
# criar-cobranca confere o login dentro da função (auth.getUser); as outras são chamadas pelo ASAAS e pelo launcher
npx -y supabase@latest functions deploy criar-cobranca --remote=$ref --no-verify-jwt
npx -y supabase@latest functions deploy asaas-webhook  --remote=$ref --no-verify-jwt
npx -y supabase@latest functions deploy ativar         --remote=$ref --no-verify-jwt
npx -y supabase@latest functions deploy saque          --remote=$ref --no-verify-jwt
npx -y supabase@latest functions deploy download       --remote=$ref --no-verify-jwt
npx -y supabase@latest functions deploy conferir-pagamento --remote=$ref --no-verify-jwt

Write-Host ''
Write-Host 'Pronto. Webhook no ASAAS (Integrações > Webhooks > Adicionar):' -ForegroundColor Green
Write-Host "  URL: https://$ref.supabase.co/functions/v1/asaas-webhook"
Write-Host '  Token de autenticação: o ASAAS_WEBHOOK_TOKEN de supabase\.env'
Write-Host '  Eventos: cobranças (PAYMENT_*), envio sequencial'
