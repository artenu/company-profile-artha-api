#requires -Version 5.1
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$root = 'D:\ARMADA_SYSTEM\ArthaCMS'
$node = "$root\runtime\node-v26.14.0\node.exe"
$pm2 = "$root\runtime\pm2\bin\pm2"
$ecosystem = "$root\ecosystem.config.cjs"
$request = "$root\service\reload.request"
$ack = "$root\service\reload.ack"
$log = "$root\logs\launcher\launcher-$(Get-Date -Format yyyyMMdd).log"
$env:PM2_HOME = "$root\pm2-home"
$env:PM2_DAEMON_RPC_PORT = '\\.\pipe\artha-cms-pm2-rpc.sock'
$env:PM2_DAEMON_PUB_PORT = '\\.\pipe\artha-cms-pm2-pub.sock'
$env:PM2_INTERACTOR_RPC_PORT = '\\.\pipe\artha-cms-pm2-interactor.sock'
$env:PM2_DISABLE_KEYMETRICS = 'true'

function Log([string]$message) { Add-Content -LiteralPath $log -Value "$(Get-Date -Format o) $message" -Encoding UTF8 }
function Invoke-CmsPm2([string[]]$arguments) {
  $old = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try { return (& $node $pm2 @arguments '--no-color' 2>&1 | Out-String).Trim() }
  finally { $ErrorActionPreference = $old }
}
function Start-OrReload {
  Log (Invoke-CmsPm2 @('startOrReload', $ecosystem, '--only', 'artha-cms'))
  Invoke-CmsPm2 @('save') | Out-Null
}

New-Item -ItemType Directory -Force -Path (Split-Path $log) | Out-Null
Log "watchdog started as $([Security.Principal.WindowsIdentity]::GetCurrent().Name), PID $PID"
while (-not (Get-NetTCPConnection -State Listen -LocalPort 5432 -ErrorAction SilentlyContinue)) { Start-Sleep 10 }
while ($true) {
  if (Test-Path -LiteralPath $request) {
    $id = (Get-Content -LiteralPath $request -Raw).Trim()
    try {
      Start-OrReload
      Set-Content -LiteralPath $ack -Value $id -Encoding ASCII
      Remove-Item -LiteralPath $request -Force
      Log "reload request $id completed"
    } catch { Log "reload request $id failed: $($_.Exception.Message)" }
  } elseif (-not (Get-NetTCPConnection -State Listen -LocalAddress 127.0.0.1 -LocalPort 4310 -ErrorAction SilentlyContinue)) {
    Start-OrReload
  }
  Start-Sleep 5
}
