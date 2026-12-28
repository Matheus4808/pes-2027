# Publica a função "download" (links assinados do R2 para o launcher) no Supabase.
# Rode na pasta frontend:   powershell -ExecutionPolicy Bypass -File supabase\publicar_download.ps1
# As chaves do R2 são lidas do rclone deste PC (remoto r2rel, criado pelo configurar_r2.ps1);
# vão direto para os segredos do Supabase, sem aparecer na tela nem ficar em arquivo.
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$ref = 'whnvltyeljkltdayqdfl'

$cfg = (rclone config dump | ConvertFrom-Json).r2rel
if (-not $cfg -or -not $cfg.access_key_id -or -not $cfg.secret_access_key) { throw 'Remoto r2rel não encontrado: rode antes E:\Mods\mENU\Claude-New\Lancamento\configurar_r2.ps1' }

Write-Host '== login/vínculo (se já estiver logado, só confirma)' -ForegroundColor Cyan
npx -y supabase@latest login
npx -y supabase@latest link --project-ref $ref
Write-Host '== segredos do R2' -ForegroundColor Cyan
npx -y supabase@latest secrets set --remote=$ref `
  "R2_ACCESS_KEY_ID=$($cfg.access_key_id)" "R2_SECRET_ACCESS_KEY=$($cfg.secret_access_key)" `
  "R2_ENDPOINT=$($cfg.endpoint)" "R2_BUCKET=pes2027-release"
Write-Host '== publicando a função download' -ForegroundColor Cyan
npx -y supabase@latest functions deploy download --remote=$ref --no-verify-jwt
Write-Host ''
Write-Host "Pronto: https://$ref.supabase.co/functions/v1/download" -ForegroundColor Green
