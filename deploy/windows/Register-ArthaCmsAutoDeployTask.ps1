#requires -Version 5.1
#requires -RunAsAdministrator
<#
.SYNOPSIS
  Registers (or pauses/removes) the scheduled task "\ArthaCMS\Artha CMS Auto Deploy" that
  runs Invoke-ArthaCmsAutoDeploy.ps1 every 2 minutes. Same setup as "\AMS\AMS Auto Deploy".

.DESCRIPTION
  Run it from D:\ARMADA_SYSTEM\ArthaCMS\scripts (the installed copy), so the task runs the
  installed agent. The task runs elevated as the account that owns ArthaCMS and its PM2,
  whether or not that user is logged on. Windows asks for that account's password once, to
  store it with the task.

.EXAMPLE
  .\Register-ArthaCmsAutoDeployTask.ps1            # create / update the task
  .\Register-ArthaCmsAutoDeployTask.ps1 -Disable   # pause auto deploy (task kept)
  .\Register-ArthaCmsAutoDeployTask.ps1 -Enable    # resume
  .\Register-ArthaCmsAutoDeployTask.ps1 -Remove    # delete the task
#>
param([switch]$Disable, [switch]$Enable, [switch]$Remove)
$ErrorActionPreference = 'Stop'
$TaskPath = '\ArthaCMS\'
$TaskName = 'Artha CMS Auto Deploy'

if ($Remove)  { Unregister-ScheduledTask -TaskPath $TaskPath -TaskName $TaskName -Confirm:$false; 'Task removed.'; return }
if ($Disable) { Disable-ScheduledTask -TaskPath $TaskPath -TaskName $TaskName | Out-Null; 'Auto deploy PAUSED.'; return }
if ($Enable)  { Enable-ScheduledTask  -TaskPath $TaskPath -TaskName $TaskName | Out-Null; 'Auto deploy RESUMED.'; return }

$script = Join-Path $PSScriptRoot 'Invoke-ArthaCmsAutoDeploy.ps1'
if (-not (Test-Path -LiteralPath $script)) { throw "Not found: $script" }
$account = "$env:COMPUTERNAME\user"   # owner of ArthaCMS and its PM2
$cred = Get-Credential -UserName $account -Message "Password of $account (stored with the task, like the AMS task)"

$action  = New-ScheduledTaskAction -Execute 'powershell.exe' `
  -Argument "-NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$script`""
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) `
  -RepetitionInterval (New-TimeSpan -Minutes 2) -RepetitionDuration (New-TimeSpan -Days 3650)
$settings = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -StartWhenAvailable `
  -ExecutionTimeLimit (New-TimeSpan -Hours 1) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries

Register-ScheduledTask -TaskPath $TaskPath -TaskName $TaskName -Action $action -Trigger $trigger `
  -Settings $settings -RunLevel Highest -User $cred.UserName -Password $cred.GetNetworkCredential().Password `
  -Description 'Artha CMS CD: deploys every commit on main after CI passes. Script: Invoke-ArthaCmsAutoDeploy.ps1' -Force | Out-Null

Get-ScheduledTask -TaskPath $TaskPath -TaskName $TaskName |
  Select-Object TaskPath, TaskName, State, @{ n = 'RunAs'; e = { $_.Principal.UserId } }, @{ n = 'RunLevel'; e = { $_.Principal.RunLevel } }
'Registered. First run in about 1 minute, then every 2 minutes. Log: D:\ARMADA_SYSTEM\ArthaCMS\logs\cd\'
