# Publica a correção dos ids do ASAAS com "_" (27/12): pay_0_xxxx era recusado pelo banco e pelo webhook.
#  1. aplica a migration 20261227_ids_asaas_com_underscore.sql (db push pede a SENHA DO BANCO);
#  2. publica asaas-webhook, criar-cobranca e conferir-pagamento;
#  3. roda o conciliar, que libera as séries de quem já pagou e mostra e-mail + série.
# Rode na pasta frontend:   powershell -ExecutionPolicy Bypass -File supabase\publicar_correcao_ids_asaas.ps1
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$ref = 'whnvltyeljkltdayqdfl'

Write-Host '== vinculando o projeto' -ForegroundColor Cyan
npx -y supabase@latest link --project-ref $ref
if ($LASTEXITCODE -ne 0) { throw 'falhou: link' }

Write-Host '== aplicando a migration (aceita ids pay_0_... e cus_0_...)' -ForegroundColor Cyan
npx -y supabase@latest db push --linked
if ($LASTEXITCODE -ne 0) { throw 'falhou: db push' }

foreach ($f in 'asaas-webhook', 'criar-cobranca', 'conferir-pagamento') {
  Write-Host "== publicando $f" -ForegroundColor Cyan
  npx -y supabase@latest functions deploy $f --project-ref $ref --no-verify-jwt
  if ($LASTEXITCODE -ne 0) { throw "falhou: $f" }
}

Write-Host '== conciliando (libera séries de quem já pagou)' -ForegroundColor Cyan
& powershell -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'admin.ps1') conciliar
