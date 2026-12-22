#requires -Version 5.1
param(
  [string]$To,
  [switch]$List
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'ArthaCmsCommon.ps1')

if ($List) {
  $current = Get-CmsCurrent
  $state = Get-CmsState
  Get-ChildItem -LiteralPath $Releases -Directory | Sort-Object CreationTime -Descending | ForEach-Object {
    $infoFile = Join-Path $_.FullName 'release-info.json'
    $subject = if (Test-Path $infoFile) { (Get-Content $infoFile -Raw | ConvertFrom-Json).subject } else { '' }
    $tag = if ($_.Name -eq $current) { '<- current' } elseif ($_.Name -eq $state.previous) { '<- previous' } else { '' }
    '{0,-28} {1:yyyy-MM-dd HH:mm}  {2,-12} {3}' -f $_.Name, $_.CreationTime, $tag, $subject
  }
  return
}

Start-CmsLog 'rollback'
Enter-CmsLock
try {
  Assert-CmsConfig
  $from = Get-CmsCurrent
  if (-not $from) { throw 'Belum ada rilis aktif untuk di-rollback.' }
  if (-not $To) { $To = (Get-CmsState).previous }
  if (-not $To) { throw 'Tidak ada previous release. Gunakan -List lalu -To <release>.' }
  if ($To -eq $from) { throw "$To sudah aktif." }
  $target = Join-Path $Releases $To
  if (-not (Test-Path -LiteralPath (Join-Path $target 'dist\main.js'))) { throw "Rilis tidak lengkap: $target" }
  Copy-Item -LiteralPath $ConfigFile -Destination (Join-Path $target '.env') -Force
  Ensure-UploadsJunction $target
  Set-CmsCurrent $To
  Restart-CmsApp
  if (-not (Test-CmsHealth 60)) {
    Write-CmsLog "Rilis $To tidak sehat; kembali ke $from" 'ERROR'
    Set-CmsCurrent $from
    Restart-CmsApp
    $restored = Test-CmsHealth 60
    Add-CmsHistory "ROLLBACK FAILED $from -> $To; restored=$restored"
    throw "Rollback ke $To gagal."
  }
  Save-Pm2Verified
  Save-CmsState $To $from
  Add-CmsHistory "ROLLBACK $from -> $To (OK)"
  Write-CmsLog "ROLLBACK BERHASIL: $from -> $To. Migrasi database tidak dibatalkan." 'OK'
} catch {
  Write-CmsLog $_.Exception.Message 'ERROR'
  exit 1
} finally { Exit-CmsLock }
