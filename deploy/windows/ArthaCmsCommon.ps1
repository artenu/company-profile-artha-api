#requires -Version 5.1
# Shared production deployment functions. Dot-source this file; do not run it directly.

$script:CmsRoot     = 'D:\ARMADA_SYSTEM\ArthaCMS'
$script:Releases    = Join-Path $CmsRoot 'releases'
$script:CurrentLink = Join-Path $CmsRoot 'current'
$script:Runtime     = Join-Path $CmsRoot 'runtime\node-v26.14.0'
$script:NodeCms     = Join-Path $Runtime 'node.exe'
$script:NpmCms      = Join-Path $Runtime 'npm.cmd'
$script:ConfigFile  = Join-Path $CmsRoot 'config\.env'
$script:UploadsDir  = Join-Path $CmsRoot 'uploads'
$script:BackupsDir  = Join-Path $CmsRoot 'backups'
$script:StateFile   = Join-Path $Releases 'state.json'
$script:HistoryFile = Join-Path $Releases 'deploy-history.log'
$script:LockFile    = Join-Path $Releases '.deploy.lock'
$script:AppName     = 'artha-cms'
$script:HealthPath  = '/api/health'
$script:NodePm2     = $NodeCms
$script:Pm2Bin      = Join-Path $CmsRoot 'runtime\pm2\bin\pm2'
$script:Pm2Home     = Join-Path $CmsRoot 'pm2-home'
$script:Pm2TaskName = 'Artha CMS Backend'
$script:Pm2TaskPath = '\ArthaCMS\'
$script:ReloadRequest = Join-Path $CmsRoot 'service\reload.request'
$script:ReloadAck     = Join-Path $CmsRoot 'service\reload.ack'
$script:PgDump      = 'C:\Program Files\PostgreSQL\17\bin\pg_dump.exe'
$script:LogFile     = $null

function Start-CmsLog([string]$Kind) {
  $dir = Join-Path $CmsRoot "logs\$Kind"
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  $script:LogFile = Join-Path $dir ("$Kind-{0}.log" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
}

function Write-CmsLog([string]$Message, [string]$Level = 'INFO') {
  $line = '{0} | {1,-5} | {2}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Level, $Message
  if ($script:LogFile) { Add-Content -LiteralPath $script:LogFile -Value $line -Encoding UTF8 }
  $color = switch ($Level) { 'ERROR' { 'Red' } 'WARN' { 'Yellow' } 'OK' { 'Green' } default { 'Gray' } }
  Write-Host $line -ForegroundColor $color
}

function Add-CmsHistory([string]$Message) {
  Add-Content -LiteralPath $HistoryFile -Value ('{0} | {1} | {2}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $env:USERNAME, $Message) -Encoding UTF8
}

function Invoke-Native {
  param([string]$Exe, [string[]]$Arguments, [string]$Label, [int[]]$OkCodes = @(0), [switch]$Quiet)
  $oldPreference = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    $output = & $Exe @Arguments 2>&1 | ForEach-Object { "$_" }
    $code = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $oldPreference
  }
  $clean = @($output | ForEach-Object { $_ -replace '\x1b\[[0-9;]*m', '' } | Where-Object { $_.Trim() })
  $shown = if ($Quiet) { $clean | Select-Object -Last 4 } else { $clean | Select-Object -Last 20 }
  foreach ($line in $shown) { Write-CmsLog "  [$Label] $line" }
  if ($OkCodes -notcontains $code) { throw "$Label gagal (exit $code)" }
  return $clean
}

function Invoke-Pm2([string[]]$Arguments) {
  $env:PM2_HOME = $Pm2Home
  $env:PM2_DAEMON_RPC_PORT = '\\.\pipe\artha-cms-pm2-rpc.sock'
  $env:PM2_DAEMON_PUB_PORT = '\\.\pipe\artha-cms-pm2-pub.sock'
  $env:PM2_INTERACTOR_RPC_PORT = '\\.\pipe\artha-cms-pm2-interactor.sock'
  $env:PM2_DISABLE_KEYMETRICS = 'true'
  Invoke-Native -Exe $NodePm2 -Arguments (@($Pm2Bin) + $Arguments + '--no-color') -Label "pm2 $($Arguments[0])" -Quiet
}

function Get-CmsEnv([string]$Name) {
  if (-not (Test-Path -LiteralPath $ConfigFile)) { return $null }
  $line = Get-Content -LiteralPath $ConfigFile | Where-Object { $_ -match "^$([regex]::Escape($Name))=" } | Select-Object -First 1
  if (-not $line) { return $null }
  return (($line -split '=', 2)[1]).Trim().Trim('"').Trim("'")
}

function Assert-CmsConfig {
  if (-not (Test-Path -LiteralPath $ConfigFile)) { throw "Konfigurasi belum ada: $ConfigFile" }
  foreach ($name in @('DATABASE_URL', 'PUBLIC_URL', 'PORT', 'HOST')) {
    $value = Get-CmsEnv $name
    if (-not $value -or $value -match 'CHANGE_ME') { throw "$name belum diisi dengan nilai production di $ConfigFile" }
  }
  if ((Get-CmsEnv 'HOST') -ne '127.0.0.1') { throw 'HOST production harus 127.0.0.1 agar backend hanya dapat diakses nginx lokal.' }
  if ((Get-CmsEnv 'PUBLIC_URL') -ne 'https://cms.artha.co.id') { throw 'PUBLIC_URL production harus https://cms.artha.co.id' }
}

function Get-CmsPort { return [int](Get-CmsEnv 'PORT') }

function Get-CmsCurrent {
  if (-not (Test-Path -LiteralPath $CurrentLink)) { return $null }
  $item = Get-Item -LiteralPath $CurrentLink -ErrorAction Stop
  if ($item.LinkType -ne 'Junction') { throw "$CurrentLink ada tetapi bukan junction" }
  $target = [IO.Path]::GetFullPath(@($item.Target)[0])
  $releaseRoot = [IO.Path]::GetFullPath($Releases).TrimEnd('\') + '\'
  if (-not $target.StartsWith($releaseRoot, [StringComparison]::OrdinalIgnoreCase)) { throw "Target current berada di luar releases: $target" }
  return Split-Path -Leaf $target
}

function Set-CmsCurrent([string]$Release) {
  $target = Join-Path $Releases $Release
  if (-not (Test-Path -LiteralPath (Join-Path $target 'dist\main.js'))) { throw "Rilis tidak lengkap: $target" }
  if (Test-Path -LiteralPath $CurrentLink) {
    $null = Get-CmsCurrent # validates that only the intended junction is removed
    cmd.exe /c rmdir "$CurrentLink" | Out-Null
    if (Test-Path -LiteralPath $CurrentLink) { throw "Gagal melepas junction $CurrentLink" }
  }
  New-Item -ItemType Junction -Path $CurrentLink -Target $target | Out-Null
  if ((Get-CmsCurrent) -ne $Release) { throw "Junction current tidak menunjuk ke $Release" }
  Write-CmsLog "current -> releases\$Release"
}

function Get-CmsState {
  if (Test-Path -LiteralPath $StateFile) { return Get-Content -LiteralPath $StateFile -Raw | ConvertFrom-Json }
  return [pscustomobject]@{ current = (Get-CmsCurrent); previous = $null; updatedAt = $null }
}

function Save-CmsState([string]$Current, [string]$Previous) {
  [ordered]@{ current = $Current; previous = $Previous; updatedAt = (Get-Date).ToString('o') } |
    ConvertTo-Json | Set-Content -LiteralPath $StateFile -Encoding UTF8
}

function Ensure-UploadsJunction([string]$ReleaseDir) {
  $link = Join-Path $ReleaseDir 'uploads'
  if (Test-Path -LiteralPath $link) {
    $item = Get-Item -LiteralPath $link
    if ($item.LinkType -ne 'Junction') { throw "$link harus berupa junction, bukan folder biasa" }
    return
  }
  New-Item -ItemType Junction -Path $link -Target $UploadsDir | Out-Null
}

function Test-CmsHealth([int]$TimeoutSec = 60, [int]$Port = 0) {
  if ($Port -le 0) { $Port = Get-CmsPort }
  $url = "http://127.0.0.1:$Port$HealthPath"
  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  $last = ''
  while ((Get-Date) -lt $deadline) {
    try {
      $response = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 5
      if ($response.StatusCode -eq 200 -and $response.Content -match '"status"\s*:\s*"ok"') {
        Write-CmsLog "health OK: $url" 'OK'
        return $true
      }
      $last = "status $($response.StatusCode): $($response.Content)"
    } catch { $last = $_.Exception.Message }
    Start-Sleep -Seconds 2
  }
  Write-CmsLog "health GAGAL setelah $TimeoutSec detik: $last" 'ERROR'
  return $false
}

function Test-CmsReleaseSmoke([string]$ReleaseDir, [int]$Port = 4311) {
  if (Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue) { throw "Port smoke test $Port sedang dipakai" }
  $out = Join-Path $CmsRoot 'logs\deploy\smoke-out.log'
  $err = Join-Path $CmsRoot 'logs\deploy\smoke-err.log'
  $oldPort = $env:PORT
  $oldHost = $env:HOST
  $env:PORT = "$Port"
  $env:HOST = '127.0.0.1'
  try {
    $process = Start-Process -FilePath $NodeCms -ArgumentList 'dist\main.js' -WorkingDirectory $ReleaseDir -RedirectStandardOutput $out -RedirectStandardError $err -PassThru -WindowStyle Hidden
    $null = $process.Handle
  } finally {
    $env:PORT = $oldPort
    $env:HOST = $oldHost
  }
  try {
    Write-CmsLog "Smoke test di port $Port (PID $($process.Id)) ..."
    if (-not (Test-CmsHealth 90 $Port)) {
      Get-Content -LiteralPath $err -Tail 20 -ErrorAction SilentlyContinue | ForEach-Object { Write-CmsLog "  [smoke] $_" 'WARN' }
      throw 'Smoke test gagal. Produksi belum dialihkan.'
    }
  } finally {
    if (-not $process.HasExited) { Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Seconds 1
  }
}

function Test-Pm2AppExists {
  $rows = Invoke-Pm2 @('pid', $AppName)
  $pidLine = $rows | Where-Object { $_ -match '^\d+$' } | Select-Object -Last 1
  return [bool]($pidLine -and [int]$pidLine -gt 0)
}

function Test-CmsWatchdog {
  $task = Get-ScheduledTask -TaskName $Pm2TaskName -TaskPath $Pm2TaskPath -ErrorAction SilentlyContinue
  return [bool]($task -and $task.State -eq 'Running')
}

function Request-CmsReload {
  $requestId = [guid]::NewGuid().ToString()
  Set-Content -LiteralPath $ReloadRequest -Value $requestId -Encoding ASCII
  $deadline = (Get-Date).AddSeconds(120)
  while ((Get-Date) -lt $deadline) {
    if (Test-Path -LiteralPath $ReloadAck) {
      $ack = (Get-Content -LiteralPath $ReloadAck -Raw).Trim()
      if ($ack -eq $requestId) { Write-CmsLog 'PM2 watchdog acknowledged reload' 'OK'; return }
    }
    Start-Sleep -Seconds 2
  }
  throw 'PM2 watchdog tidak menyelesaikan reload dalam 120 detik.'
}

function Restart-CmsApp {
  if (Test-CmsWatchdog) { Request-CmsReload; return }
  if (Test-Pm2AppExists) {
    Invoke-Pm2 @('restart', $AppName, '--update-env') | Out-Null
  } else {
    Invoke-Pm2 @('start', (Join-Path $CmsRoot 'ecosystem.config.cjs'), '--only', $AppName) | Out-Null
  }
}

function Save-Pm2Verified {
  if (-not (Test-CmsWatchdog)) { Invoke-Pm2 @('save') | Out-Null }
  $dump = Join-Path $Pm2Home 'dump.pm2'
  if (-not (Test-Path -LiteralPath $dump)) { throw "PM2 dump belum dibuat: $dump" }
  $js = "const d=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8').replace(/^\uFEFF/,''));for(const p of d)console.log(p.name+'|'+p.pm_cwd)"
  $rows = & $NodePm2 -e $js $dump 2>&1 | ForEach-Object { "$_" }
  $cms = $rows | Where-Object { $_ -like "$AppName|*" } | Select-Object -First 1
  if (-not $cms) { throw 'PM2 dump CMS tidak berisi artha-cms.' }
  if ($cms -notmatch 'ArthaCMS[\\/]current') { throw "PM2 dump: artha-cms tidak berjalan dari ArthaCMS\current ($cms)" }
  Write-CmsLog 'PM2 CMS save/verification OK; daemon ATMS/AMS tidak disentuh' 'OK'
}

function Backup-CmsData([string]$Label = 'manual', [int]$Keep = 30) {
  Assert-CmsConfig
  if (-not (Test-Path -LiteralPath $PgDump)) { throw "pg_dump tidak ditemukan: $PgDump" }
  $uri = [Uri](Get-CmsEnv 'DATABASE_URL')
  $parts = $uri.UserInfo -split ':', 2
  if ($parts.Count -ne 2) { throw 'DATABASE_URL harus berisi user dan password.' }
  $dbUser = [Uri]::UnescapeDataString($parts[0])
  $dbPassword = [Uri]::UnescapeDataString($parts[1])
  $dbName = [Uri]::UnescapeDataString($uri.AbsolutePath.TrimStart('/'))
  $dbPort = if ($uri.Port -gt 0) { "$($uri.Port)" } else { '5432' }
  $safeLabel = $Label -replace '[^a-zA-Z0-9._-]', '-'
  $backupDir = Join-Path $BackupsDir ("{0}-{1}" -f (Get-Date -Format 'yyyyMMdd-HHmmss'), $safeLabel)
  New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
  $dumpFile = Join-Path $backupDir 'artha-cms.dump'
  $oldPassword = $env:PGPASSWORD
  $env:PGPASSWORD = $dbPassword
  try {
    Invoke-Native $PgDump @('-h', $uri.Host, '-p', $dbPort, '-U', $dbUser, '-d', $dbName, '-Fc', '-f', $dumpFile) 'pg_dump' -Quiet | Out-Null
  } finally { $env:PGPASSWORD = $oldPassword }
  if (-not (Test-Path -LiteralPath $dumpFile) -or (Get-Item $dumpFile).Length -eq 0) { throw 'Backup database kosong/tidak dibuat.' }
  $uploadBackup = Join-Path $backupDir 'uploads'
  New-Item -ItemType Directory -Force -Path $uploadBackup | Out-Null
  Invoke-Native robocopy.exe @($UploadsDir, $uploadBackup, '/E', '/NFL', '/NDL', '/NJH', '/NJS', '/NP', '/R:2', '/W:2') 'backup uploads' -OkCodes (0..7) -Quiet | Out-Null
  [ordered]@{ createdAt = (Get-Date).ToString('o'); label = $Label; database = $dbName; uploads = (Get-ChildItem -LiteralPath $UploadsDir -File -ErrorAction SilentlyContinue).Count } |
    ConvertTo-Json | Set-Content -LiteralPath (Join-Path $backupDir 'manifest.json') -Encoding UTF8
  Write-CmsLog "Backup selesai: $backupDir" 'OK'

  $root = [IO.Path]::GetFullPath($BackupsDir).TrimEnd('\') + '\'
  $old = Get-ChildItem -LiteralPath $BackupsDir -Directory | Sort-Object CreationTime -Descending | Select-Object -Skip $Keep
  foreach ($item in $old) {
    $target = [IO.Path]::GetFullPath($item.FullName)
    if (-not $target.StartsWith($root, [StringComparison]::OrdinalIgnoreCase)) { throw "Menolak menghapus target di luar backups: $target" }
    Remove-Item -LiteralPath $target -Recurse -Force
  }
  return $backupDir
}

function Enter-CmsLock {
  if (Test-Path -LiteralPath $LockFile) {
    Write-CmsLog "Deploy/rollback lain aktif atau terhenti: $((Get-Content -LiteralPath $LockFile -Raw).Trim())" 'ERROR'
    throw "Lock aktif: $LockFile"
  }
  Set-Content -LiteralPath $LockFile -Value "$PID $(Get-Date -Format o) $env:USERNAME" -Encoding UTF8
}

function Exit-CmsLock { Remove-Item -LiteralPath $LockFile -Force -ErrorAction SilentlyContinue }
