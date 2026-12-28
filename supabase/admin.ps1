# Painel de admin das vendas (roda no SEU PC; usa o ASAAS_WEBHOOK_TOKEN de supabase\.env, que nunca aparece na tela).
#   powershell -ExecutionPolicy Bypass -File supabase\admin.ps1 listar                  -> pedidos, status e séries (com e-mail)
#   powershell -ExecutionPolicy Bypass -File supabase\admin.ps1 conciliar               -> confere no ASAAS todo pedido em aberto e gera as séries dos pagos
#   powershell -ExecutionPolicy Bypass -File supabase\admin.ps1 cortesia email@x.com    -> série de cortesia para uma conta já cadastrada
param([Parameter(Mandatory)][ValidateSet('listar', 'conciliar', 'cortesia')][string]$Acao, [string]$Email = '')
$ErrorActionPreference = 'Stop'
$envf = Join-Path $PSScriptRoot '.env'
$linha = Get-Content $envf | Where-Object { $_ -match '^ASAAS_WEBHOOK_TOKEN=' } | Select-Object -First 1
if (-not $linha) { throw 'ASAAS_WEBHOOK_TOKEN não encontrado em supabase\.env' }
$token = ($linha -replace '^ASAAS_WEBHOOK_TOKEN=', '').Trim().Trim("'").Trim('"')
$corpo = @{ acao = $Acao }
if ($Acao -eq 'cortesia') { if (-not $Email) { throw 'Informe o e-mail: admin.ps1 cortesia email@x.com' }; $corpo.email = $Email }
$url = 'https://whnvltyeljkltdayqdfl.supabase.co/functions/v1/conferir-pagamento'
try {
  $r = Invoke-RestMethod -Method Post -Uri $url -Headers @{ 'x-admin-token' = $token } -ContentType 'application/json' -Body ($corpo | ConvertTo-Json)
} catch {
  $msg = $_.ErrorDetails.Message; if (-not $msg) { $msg = $_.Exception.Message }; Write-Host "ERRO: $msg" -ForegroundColor Red; exit 1
}
switch ($Acao) {
  'listar' { $r.pedidos | Select-Object email, status, forma, valor, produto, @{n = 'criado'; e = { ([datetime]$_.criado_em).ToString('dd/MM HH:mm') } }, serial, licenca, ativada | Format-Table -AutoSize | Out-String -Width 250 }
  'conciliar' {
    "Pedidos em aberto conferidos: $($r.conferidos)   |   contas com cobrança no ASAAS e sem série: $($r.clientes_sem_serie)"
    if ($r.liberados.Count) { ''; 'PAGOS - SÉRIE LIBERADA:'; $r.liberados | Format-Table email, serial, via -AutoSize | Out-String -Width 200 } else { 'Nenhum pedido pago novo.' }
    if ($r.diagnostico.Count) { 'Diagnóstico:'; $r.diagnostico | ForEach-Object { "  - $_" } }
    if ($r.erros.Count) { 'Erros:'; $r.erros | ForEach-Object { "  - $_" } }
  }
  'cortesia' { if ($r.ja_tinha) { "$($r.email) já tinha série ativa: $($r.serial)" } else { "Série criada para $($r.email): $($r.serial)" } }
}
