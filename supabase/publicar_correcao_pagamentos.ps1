# Publica a correção de pagamentos (27/12): conferência direta no ASAAS + webhook/cobrança usando o mesmo código.
# Rode na pasta frontend:   powershell -ExecutionPolicy Bypass -File supabase\publicar_correcao_pagamentos.ps1
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$ref = 'whnvltyeljkltdayqdfl'
npx -y supabase@latest link --project-ref $ref
foreach ($f in 'conferir-pagamento', 'asaas-webhook', 'criar-cobranca') {
  Write-Host "== publicando $f" -ForegroundColor Cyan
  npx -y supabase@latest functions deploy $f --project-ref $ref --no-verify-jwt
  if ($LASTEXITCODE -ne 0) { throw "falhou: $f" }
}
Write-Host 'Pronto. Agora rode: powershell -ExecutionPolicy Bypass -File supabase\admin.ps1 conciliar' -ForegroundColor Green
