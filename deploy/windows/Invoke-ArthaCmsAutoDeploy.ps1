#requires -Version 5.1
<#
.SYNOPSIS
  Artha CMS continuous deployment agent (pull-based, same design as AMS's
  Invoke-AmsAutoDeploy.ps1). Deploys every new commit on main once CI is green.

.DESCRIPTION
  Run by the scheduled task "\ArthaCMS\Artha CMS Auto Deploy" every 2 minutes, as the
  account that owns ArthaCMS and its PM2. Each run:
    1. skips if a deploy/rollback is already running (releases\.deploy.lock)
    2. fetches GitHub in ArthaCMS\source and looks at the newest commit on origin/main
    3. skips if that commit is already live, or was already handled (deployed / failed / refused)
    4. asks GitHub whether the CI check "Lint, build & test" passed for that commit
         - still running -> try again next run (gives up after $CiWaitMinutes)
         - failed        -> never deploys that commit; waits for the next one
    5. runs deploy-release.ps1 -Ref <commit> (build, backup, migrate, smoke test, switch,
       PM2 restart, health check with automatic code rollback)
  Each commit is handled once: a failed deploy or a manual rollback.ps1 is not retried in a
  loop; the next merge into main is deployed normally.
  GitHub never connects to this server: this script only reads from GitHub.

  The repository is public, so no GitHub token is required. Optionally put a read-only token
  in D:\ARMADA_SYSTEM\ArthaCMS\config\github-token.txt to increase the GitHub API rate limit.

.EXAMPLE
  .\Invoke-ArthaCmsAutoDeploy.ps1 -DryRun  # show what it would do, never deploys
  .\Invoke-ArthaCmsAutoDeploy.ps1          # normal run (what the scheduled task does)
#>
param(
  [switch]$DryRun,
  [string]$Branch = 'main',
  [string]$CiCheckName = 'Lint, build & test',
  [int]$CiWaitMinutes = 60
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'ArthaCmsCommon.ps1')

$Repo      = 'artenu/company-profile-artha-api'
$Source    = Join-Path $CmsRoot 'source'
$CdDir     = Join-Path $CmsRoot 'cd'
$CdState   = Join-Path $CdDir 'state.json'
$TokenFile = Join-Path $CmsRoot 'config\github-token.txt'
New-Item -ItemType Directory -Force -Path $CdDir | Out-Null

# Never wait for a sign-in window: this runs unattended.
$env:GIT_TERMINAL_PROMPT = '0'
$env:GCM_INTERACTIVE = 'never'

# One log file per day, appended. Normal runs only write when something happens.
$logDir = Join-Path $CmsRoot 'logs\cd'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$script:LogFile = Join-Path $logDir ('autodeploy-{0}.log' -f (Get-Date -Format 'yyyyMMdd'))

# git without writing every output line to the log (this runs every 2 minutes)
function Invoke-Git([string[]]$GitArgs) {
  $eap = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
  try { $out = & git -C $Source @GitArgs 2>&1 | ForEach-Object { "$_" }; $code = $LASTEXITCODE }
  finally { $ErrorActionPreference = $eap }
  if ($code -ne 0) { throw "git $($GitArgs[0]) failed (exit $code): $(($out | Select-Object -Last 3) -join ' ')" }
  return @($out | Where-Object { $_.Trim() })
}

function Read-CdState {
  if (Test-Path -LiteralPath $CdState) { return Get-Content -LiteralPath $CdState -Raw | ConvertFrom-Json }
  return [pscustomobject]@{ target = ''; commit = ''; result = ''; at = ''; firstSeenAt = '' }
}
function Save-CdState([string]$target, [string]$commit, [string]$result, [string]$firstSeenAt = '') {
  if ($DryRun) { return }
  [ordered]@{ target = $target; commit = $commit; result = $result; at = (Get-Date).ToString('o'); firstSeenAt = $firstSeenAt } |
    ConvertTo-Json | Set-Content -LiteralPath $CdState -Encoding UTF8
}

# "success" | "failure" | "pending"
function Get-CiResult([string]$sha) {
  $headers = @{
    'Accept'               = 'application/vnd.github+json'
    'User-Agent'           = 'artha-cms-deploy-agent'
    'X-GitHub-Api-Version' = '2022-11-28'
  }
  if (Test-Path -LiteralPath $TokenFile) { $headers['Authorization'] = 'Bearer ' + (Get-Content -LiteralPath $TokenFile -Raw).Trim() }
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $uri = "https://api.github.com/repos/$Repo/commits/$sha/check-runs?check_name=$([uri]::EscapeDataString($CiCheckName))"
  $runs = @((Invoke-RestMethod -Uri $uri -Headers $headers -TimeoutSec 30).check_runs)
  if ($runs.Count -eq 0) { return 'pending' }                       # CI not started (yet)
  $latest = $runs | Sort-Object { [datetime]$_.started_at } -Descending | Select-Object -First 1
  if ($latest.status -ne 'completed') { return 'pending' }
  if ($latest.conclusion -eq 'success') { return 'success' }
  return 'failure'
}

try {
  if (Test-Path -LiteralPath $LockFile) { if ($DryRun) { Write-CmsLog 'A deploy/rollback is running (lock present); nothing to do now.' }; exit 0 }

  # 1. What should be live?
  $target = "origin/$Branch"
  Invoke-Git @('fetch', 'origin', '--prune') | Out-Null
  $sha = ("$(Invoke-Git @('rev-parse', "$target^{commit}") | Select-Object -Last 1)").Trim()
  $short = $sha.Substring(0, 7)
  $subject = ("$(Invoke-Git @('log', '-1', '--format=%s', $sha) | Select-Object -Last 1)").Trim()

  # 2. Already live, or already handled? (each commit is handled once)
  $live = Get-CmsCurrent
  if ($live -and $live.StartsWith($short)) {
    if ($DryRun) { Write-CmsLog "Up to date: $target ($short) is already live ($live)." 'OK' }
    exit 0
  }
  $state = Read-CdState
  if ($state.commit -eq $sha -and $state.result -ne 'waiting-ci') {
    if ($DryRun) { Write-CmsLog "$target ($short) was already handled: $($state.result) at $($state.at). Waiting for a new commit." }
    exit 0
  }

  Write-CmsLog "New commit on ${target}: $short - $subject (live: $live)"

  # 3. CI must be green for exactly this commit
  $ci = Get-CiResult $sha
  Write-CmsLog "CI '$CiCheckName' for $short : $ci"
  if ($ci -eq 'failure') {
    Write-CmsLog "NOT DEPLOYED: CI failed for $short. The next green commit on $Branch will be deployed." 'ERROR'
    Save-CdState $target $sha 'refused-ci-failed'
    exit 0
  }
  if ($ci -eq 'pending') {
    $first = if ($state.commit -eq $sha -and $state.firstSeenAt) { [datetime]$state.firstSeenAt } else { Get-Date }
    if (((Get-Date) - $first).TotalMinutes -gt $CiWaitMinutes) {
      Write-CmsLog "NOT DEPLOYED: CI still not finished for $short after $CiWaitMinutes minutes." 'ERROR'
      Save-CdState $target $sha 'refused-ci-timeout'
    } else {
      Write-CmsLog 'Waiting for CI to finish; checking again in 2 minutes.'
      Save-CdState $target $sha 'waiting-ci' $first.ToString('o')
    }
    exit 0
  }

  if ($DryRun) { Write-CmsLog "DRY RUN: would now run deploy-release.ps1 -Ref $sha." 'OK'; exit 0 }

  # 4. Deploy with the existing, trusted script
  Write-CmsLog "Deploying $short with deploy-release.ps1 ..."
  Add-CmsHistory "AUTO-DEPLOY start: $target $short - $subject"
  & powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'deploy-release.ps1') -Ref $sha *>&1 |
    ForEach-Object { Add-Content -LiteralPath $script:LogFile -Value "    | $_" -Encoding UTF8 }
  $code = $LASTEXITCODE
  if ($code -eq 0) {
    Write-CmsLog "AUTO-DEPLOY OK: $short is live as $(Get-CmsCurrent)." 'OK'
    Add-CmsHistory "AUTO-DEPLOY OK: $short"
    Save-CdState $target $sha 'deployed'
  } else {
    Write-CmsLog "AUTO-DEPLOY FAILED (exit $code) for $short. Live release: $(Get-CmsCurrent). See logs\deploy\." 'ERROR'
    Add-CmsHistory "AUTO-DEPLOY FAILED: $short, exit $code"
    Save-CdState $target $sha "failed-exit-$code"   # not retried; the next commit on main is deployed normally
  }
} catch {
  # Network or GitHub hiccup: log it and simply try again on the next run
  Write-CmsLog "Agent error (will retry next run): $($_.Exception.Message)" 'ERROR'
  exit 1
}
