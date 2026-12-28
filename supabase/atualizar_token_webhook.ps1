# Envia ao Supabase o ASAAS_WEBHOOK_TOKEN que está em supabase\.env (sem mostrar o valor na tela).
# Rode na pasta frontend:   powershell -ExecutionPolicy Bypass -File supabase\atualizar_token_webhook.ps1
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$linha = Get-Content 'supabase\.env' | Where-Object { $_ -match '^ASAAS_WEBHOOK_TOKEN=' } | Select-Object -First 1
if (-not $linha) { throw 'ASAAS_WEBHOOK_TOKEN não encontrado em supabase\.env' }
$tmp = Join-Path $env:TEMP ('pes_token_' + [guid]::NewGuid().ToString('N') + '.env')
try {
  Set-Content -Path $tmp -Value $linha -Encoding ascii
  npx -y supabase@latest secrets set --env-file $tmp --project-ref whnvltyeljkltdayqdfl
  if ($LASTEXITCODE -ne 0) { throw 'secrets set falhou' }
} finally { Remove-Item $tmp -Force -ErrorAction SilentlyContinue }
Write-Host 'Token atualizado. Agora rode: powershell -ExecutionPolicy Bypass -File supabase\admin.ps1 conciliar' -ForegroundColor Green
Write-Host 'No ASAAS (Integrações > Webhooks), o token do webhook tem que ser este mesmo valor do supabase\.env.' -ForegroundColor Yellow
