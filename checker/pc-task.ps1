# Registers a Windows scheduled task that runs the PC fallback checker every 2 hours while you are logged in.
# Run once from the repo folder:  powershell -ExecutionPolicy Bypass -File checker/pc-task.ps1
# Needs .env.pc in the repo folder with APP_URL=... and PC_CHECKER_TOKEN=...
$repo = (Resolve-Path "$PSScriptRoot\..").Path
if (-not (Test-Path "$repo\.env.pc")) { Write-Error "Create $repo\.env.pc first (APP_URL, PC_CHECKER_TOKEN)."; exit 1 }
$npx = (Get-Command npx.cmd).Source
$action = New-ScheduledTaskAction -Execute $npx -Argument "tsx checker/run.ts --mode=pc" -WorkingDirectory $repo
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(5) -RepetitionInterval (New-TimeSpan -Hours 2)
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
Register-ScheduledTask -TaskName "ChapterTrackerPcCheck" -Action $action -Trigger $trigger -Settings $settings -Force | Out-Null
Write-Host "Registered task ChapterTrackerPcCheck (every 2 hours). Remove with: Unregister-ScheduledTask ChapterTrackerPcCheck"
