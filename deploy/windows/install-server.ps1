#requires -Version 5.1
<#
.SYNOPSIS
  Prepares D:\ARMADA_SYSTEM\ArthaCMS without changing nginx, PM2, DNS, certificates, or PostgreSQL.
#>
param(
  [string]$Root = 'D:\ARMADA_SYSTEM\ArthaCMS',
  [string]$Repository = 'https://github.com/artenu/company-profile-artha-api',
  [string]$RuntimeSource = 'D:\ARMADA_SYSTEM\AMS\runtime\node-v26.14.0',
  [string]$Pm2Source = 'D:\ARMADA_SYSTEM\ASS\production\runtime\pm2'
)
$ErrorActionPreference = 'Stop'
$expectedRoot = [IO.Path]::GetFullPath('D:\ARMADA_SYSTEM\ArthaCMS')
if ([IO.Path]::GetFullPath($Root) -ne $expectedRoot) { throw "Installer hanya diizinkan untuk $expectedRoot" }
if (-not (Test-Path -LiteralPath (Join-Path $RuntimeSource 'node.exe'))) { throw "Runtime Node tidak ditemukan: $RuntimeSource" }
if (-not (Test-Path -LiteralPath (Join-Path $Pm2Source 'bin\pm2'))) { throw "Runtime PM2 tidak ditemukan: $Pm2Source" }

foreach ($dir in @('source', 'releases', 'config', 'runtime', 'pm2-home', 'uploads', 'backups', 'logs\deploy', 'logs\backup', 'logs\rollback', 'logs\launcher', 'scripts', 'service')) {
  New-Item -ItemType Directory -Force -Path (Join-Path $Root $dir) | Out-Null
}

$source = Join-Path $Root 'source'
if (-not (Test-Path -LiteralPath (Join-Path $source '.git'))) {
  if ((Get-ChildItem -LiteralPath $source -Force | Measure-Object).Count -gt 0) { throw "$source tidak kosong dan bukan Git repository." }
  git clone $Repository $source
  if ($LASTEXITCODE -ne 0) { throw 'git clone gagal.' }
}

$runtimeTarget = Join-Path $Root 'runtime\node-v26.14.0'
robocopy.exe $RuntimeSource $runtimeTarget /E /NFL /NDL /NJH /NJS /NP /R:2 /W:2 | Out-Null
if ($LASTEXITCODE -gt 7) { throw "Menyalin runtime Node gagal (robocopy exit $LASTEXITCODE)." }
$pm2Target = Join-Path $Root 'runtime\pm2'
robocopy.exe $Pm2Source $pm2Target /E /NFL /NDL /NJH /NJS /NP /R:2 /W:2 | Out-Null
if ($LASTEXITCODE -gt 7) { throw "Menyalin runtime PM2 gagal (robocopy exit $LASTEXITCODE)." }
$pm2Paths = Join-Path $pm2Target 'paths.js'
$pm2PathsContent = [IO.File]::ReadAllText($pm2Paths)
$pm2PathsContent = $pm2PathsContent.Replace('^\\\\\.\\pipe\\ass-(pilot|production)-pm2-', '^\\\\\.\\pipe\\artha-cms-pm2-')
$pm2PathsContent = $pm2PathsContent.Replace('^D:\\ARMADA_SYSTEM\\ASS\\(pilot|production)\\pm2-home$', '^D:\\ARMADA_SYSTEM\\ArthaCMS\\pm2-home$')
$pm2PathsContent = $pm2PathsContent.Replace('ASS PM2 copy: set ASS PM2_HOME and PM2_DAEMON_*_PORT pipe overrides (see Start-ASSPm2.ps1)', 'Artha CMS PM2 copy: use the private CMS PM2_HOME and named pipes')
[IO.File]::WriteAllText($pm2Paths, $pm2PathsContent, [Text.UTF8Encoding]::new($false))

Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'ArthaCmsCommon.ps1'), (Join-Path $PSScriptRoot 'deploy-release.ps1'), (Join-Path $PSScriptRoot 'rollback.ps1'), (Join-Path $PSScriptRoot 'backup.ps1'), (Join-Path $PSScriptRoot 'create-admin.ps1'), (Join-Path $PSScriptRoot 'import-news.ps1'), (Join-Path $PSScriptRoot 'Invoke-ArthaCmsAutoDeploy.ps1'), (Join-Path $PSScriptRoot 'Register-ArthaCmsAutoDeployTask.ps1') -Destination (Join-Path $Root 'scripts') -Force
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'ecosystem.config.cjs') -Destination (Join-Path $Root 'ecosystem.config.cjs') -Force
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'nginx-cms.artha.co.id.conf') -Destination (Join-Path $Root 'service\nginx-cms.artha.co.id.conf') -Force
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'Start-ArthaCmsPm2.ps1'), (Join-Path $PSScriptRoot 'register-startup-task.ps1') -Destination (Join-Path $Root 'service') -Force

$config = Join-Path $Root 'config\.env'
if (-not (Test-Path -LiteralPath $config)) {
  Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'config.env.example') -Destination $config
  Write-Warning "Template dibuat di $config. Isi database password dan token sebelum deploy production."
}

Write-Host "Struktur ArthaCMS siap di $Root" -ForegroundColor Green
Write-Host 'Belum ada perubahan pada PostgreSQL, PM2, nginx, DNS, atau sertifikat.' -ForegroundColor Yellow
