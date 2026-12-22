#requires -Version 5.1
<#
.SYNOPSIS
  Builds and deploys Artha CMS with backup, migration, smoke test, health check, and rollback.

.EXAMPLE
  .\deploy-release.ps1
  .\deploy-release.ps1 -Ref 2de50ad
  .\deploy-release.ps1 -DryRun
  .\deploy-release.ps1 -Release 2de50ad-20261209-1400
#>
param(
  [string]$Ref = 'origin/main',
  [string]$Release,
  [switch]$DryRun,
  [int]$Keep = 3,
  [int]$SmokePort = 4311
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'ArthaCmsCommon.ps1')
Start-CmsLog 'deploy'
$source = Join-Path $CmsRoot 'source'

Enter-CmsLock
try {
  $previous = Get-CmsCurrent
  Write-CmsLog "MULAI deploy (current=$previous, ref=$Ref, release=$Release, dryRun=$DryRun)"

  if ($Release) {
    $newRelease = $Release
    $releaseDir = Join-Path $Releases $newRelease
    if (-not (Test-Path -LiteralPath (Join-Path $releaseDir 'dist\main.js'))) { throw "Rilis tidak ditemukan/lengkap: $releaseDir" }
    Write-CmsLog "Memakai rilis yang sudah tersedia: $newRelease"
  } else {
    Push-Location $source
    try {
      Invoke-Native git @('fetch', 'origin', '--prune') 'git fetch' -Quiet | Out-Null
      $dirty = Invoke-Native git @('status', '--porcelain') 'git status' -Quiet
      if ($dirty) { throw "ArthaCMS\source memiliki perubahan lokal; deploy dihentikan. $($dirty -join [Environment]::NewLine)" }
      $commit = (Invoke-Native git @('rev-parse', "$Ref^{commit}") 'git rev-parse' -Quiet | Select-Object -Last 1).Trim()
      $short = $commit.Substring(0, 7)
      $subject = (Invoke-Native git @('log', '-1', '--format=%s', $commit) 'git log' -Quiet | Select-Object -Last 1)
      Write-CmsLog "Target commit: $short - $subject"
      Invoke-Native git @('checkout', '-q', '--detach', $commit) 'git checkout' -Quiet | Out-Null

      $env:PATH = "$Runtime;$env:PATH"
      Invoke-Native $NpmCms @('ci', '--no-audit', '--no-fund') 'npm ci backend' -Quiet | Out-Null
      Invoke-Native $NpmCms @('--prefix', 'admin', 'ci', '--no-audit', '--no-fund') 'npm ci admin' -Quiet | Out-Null
      Invoke-Native $NpmCms @('run', 'build') 'build backend' -Quiet | Out-Null
      Invoke-Native $NpmCms @('run', 'admin:build') 'build admin' -Quiet | Out-Null
      if (-not (Test-Path -LiteralPath (Join-Path $source 'dist\main.js'))) { throw 'Build backend tidak menghasilkan dist\main.js' }
      if (-not (Test-Path -LiteralPath (Join-Path $source 'admin\dist\index.html'))) { throw 'Build admin tidak menghasilkan admin\dist\index.html' }
    } finally { Pop-Location }

    $newRelease = '{0}-{1}' -f $short, (Get-Date -Format 'yyyyMMdd-HHmm')
    $releaseDir = Join-Path $Releases $newRelease
    if (Test-Path -LiteralPath $releaseDir) { throw "Folder rilis sudah ada: $releaseDir" }
    New-Item -ItemType Directory -Path $releaseDir | Out-Null
    foreach ($dir in @('dist', 'drizzle', 'admin\dist', 'seed')) {
      $from = Join-Path $source $dir
      if (Test-Path -LiteralPath $from) {
        $to = Join-Path $releaseDir $dir
        New-Item -ItemType Directory -Force -Path $to | Out-Null
        Invoke-Native robocopy.exe @($from, $to, '/E', '/NFL', '/NDL', '/NJH', '/NJS', '/NP', '/MT:16') "copy $dir" -OkCodes (0..7) -Quiet | Out-Null
      }
    }
    Copy-Item -LiteralPath (Join-Path $source 'package.json'), (Join-Path $source 'package-lock.json') -Destination $releaseDir
    $env:PATH = "$Runtime;$env:PATH"
    Push-Location $releaseDir
    try { Invoke-Native $NpmCms @('ci', '--omit=dev', '--no-audit', '--no-fund') 'install production dependencies' -Quiet | Out-Null }
    finally { Pop-Location }
    if (Test-Path -LiteralPath $ConfigFile) { Copy-Item -LiteralPath $ConfigFile -Destination (Join-Path $releaseDir '.env') -Force }
    Ensure-UploadsJunction $releaseDir
    [ordered]@{ commit = $commit; subject = $subject; ref = $Ref; builtAt = (Get-Date).ToString('o'); builtBy = $env:USERNAME } |
      ConvertTo-Json | Set-Content -LiteralPath (Join-Path $releaseDir 'release-info.json') -Encoding UTF8
    Write-CmsLog "Rilis siap: releases\$newRelease" 'OK'
  }

  if ($newRelease -eq $previous) { throw "$newRelease sudah aktif." }
  if ($DryRun) {
    Add-CmsHistory "DRYRUN $newRelease (current tetap $previous)"
    Write-CmsLog "DRY RUN selesai. Aktifkan dengan .\deploy-release.ps1 -Release $newRelease" 'OK'
    return
  }

  Assert-CmsConfig
  Copy-Item -LiteralPath $ConfigFile -Destination (Join-Path $releaseDir '.env') -Force
  Ensure-UploadsJunction $releaseDir

  # Drizzle migrations execute on connection. The backup must therefore happen first.
  Backup-CmsData -Label "pre-deploy-$($newRelease.Substring(0, 7))" | Out-Null
  Push-Location $releaseDir
  try {
    Write-CmsLog 'Applying committed Drizzle migrations ...'
    Invoke-Native $NodeCms @('dist\cli\migrate.js') 'database migration' -Quiet | Out-Null
  } finally { Pop-Location }

  Test-CmsReleaseSmoke $releaseDir $SmokePort
  Set-CmsCurrent $newRelease
  Restart-CmsApp
  if (-not (Test-CmsHealth 60)) {
    Write-CmsLog "Rilis baru tidak sehat; rollback otomatis ke $previous" 'ERROR'
    if ($previous) {
      Set-CmsCurrent $previous
      Restart-CmsApp
      $restored = Test-CmsHealth 60
      Add-CmsHistory "FAILED $newRelease -> rollback $previous restored=$restored"
    } else {
      Invoke-Pm2 @('delete', $AppName) | Out-Null
      Add-CmsHistory "FAILED first deploy $newRelease; PM2 app removed"
    }
    throw "Deploy $newRelease gagal. Migrasi database tidak dibatalkan; backup tersedia."
  }

  Save-Pm2Verified
  Save-CmsState $newRelease $previous
  Add-CmsHistory "DEPLOY $previous -> $newRelease (OK)"
  Write-CmsLog "DEPLOY BERHASIL: $previous -> $newRelease" 'OK'

  $protected = @($newRelease, $previous) | Where-Object { $_ }
  $dirs = Get-ChildItem -LiteralPath $Releases -Directory | Sort-Object CreationTime -Descending
  $keepNames = @($dirs | Select-Object -First $Keep | ForEach-Object Name) + $protected
  $releaseRoot = [IO.Path]::GetFullPath($Releases).TrimEnd('\') + '\'
  foreach ($dir in $dirs) {
    if ($keepNames -notcontains $dir.Name) {
      $target = [IO.Path]::GetFullPath($dir.FullName)
      if (-not $target.StartsWith($releaseRoot, [StringComparison]::OrdinalIgnoreCase)) { throw "Menolak menghapus target di luar releases: $target" }
      Remove-Item -LiteralPath $target -Recurse -Force
      Write-CmsLog "Rilis lama dihapus: $($dir.Name)"
    }
  }
} catch {
  Write-CmsLog $_.Exception.Message 'ERROR'
  Write-CmsLog "Log: $script:LogFile" 'ERROR'
  exit 1
} finally { Exit-CmsLock }
