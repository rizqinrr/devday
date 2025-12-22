# Registers a daily 23:00 local reminder for devday in Windows Task Scheduler.
$Action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument '-NoProfile -WindowStyle Hidden -Command "[void][System.Reflection.Assembly]::LoadWithPartialName(\"System.Windows.Forms\"); [System.Windows.Forms.MessageBox]::Show(\"Daily summary ready - open your AI harness or run devday reflect\", \"devday\")"'
$Trigger = New-ScheduledTaskTrigger -Daily -At 23:00
Register-ScheduledTask -TaskName "devday-daily-reminder" -Action $Action -Trigger $Trigger -Force
