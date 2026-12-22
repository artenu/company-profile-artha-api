#requires -RunAsAdministrator
#requires -Version 5.1
$ErrorActionPreference = 'Stop'
$taskName = 'Artha CMS Backend'
$taskPath = '\ArthaCMS\'
$script = 'D:\ARMADA_SYSTEM\ArthaCMS\service\Start-ArthaCmsPm2.ps1'
$arguments = '-NoProfile -NonInteractive -ExecutionPolicy Bypass -File "{0}"' -f $script
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $arguments
$trigger = New-ScheduledTaskTrigger -AtStartup
$principal = New-ScheduledTaskPrincipal -UserId 'ARMADA-SRV\user' -LogonType S4U -RunLevel Highest
$settings = New-ScheduledTaskSettingsSet -RestartCount 10 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero) -StartWhenAvailable
Register-ScheduledTask -TaskName $taskName -TaskPath $taskPath -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Description 'Artha CMS private PM2 launcher and watchdog' -Force | Out-Null
Write-Host "Scheduled task $taskPath$taskName registered. It will start at the next server boot." -ForegroundColor Green
