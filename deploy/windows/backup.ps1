#requires -Version 5.1
param(
  [string]$Label = 'manual',
  [int]$Keep = 30
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'ArthaCmsCommon.ps1')
Start-CmsLog 'backup'
try {
  Backup-CmsData -Label $Label -Keep $Keep | Out-Null
} catch {
  Write-CmsLog $_.Exception.Message 'ERROR'
  exit 1
}
