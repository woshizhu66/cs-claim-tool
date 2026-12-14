<#
  windows-reminders.ps1 - Windows notifications for the claim tool's reminders,
  so they still pop up after the page is closed.

  How to use it
    1. In the tool: Settings > Reminders > "Remind me when the page is closed" >
       Windows notifications > Copy settings.
    2. Double-click windows-reminders.cmd (next to this file). It reads those settings
       from the clipboard and creates a few tasks in Windows Task Scheduler, for the
       current user only, all named "CS Claim Tool - ...":
         - weekly      on the chosen weekday at the reminder time
         - month-end   every day at the reminder time; it only shows a notification
                       in the last N days of the month
         - notice ...  one per side-panel notice that has a time, its lead minutes before
                       it starts (the notice's own lead, else the page's "before start" time;
                       weekly notices repeat; one-off tasks delete themselves later)
       Weekly and month-end reminders that were missed while the computer was off or
       asleep run when you are next signed in.
    3. When a task runs, a copy of this script (kept in %LOCALAPPDATA%\cs-claim-tool)
       shows a Windows notification. Clicking it, or its Open button, opens the tool.

  To change the reminders, copy the settings again and run windows-reminders.cmd again;
  the old tasks are replaced. To remove everything, turn the reminders off in the tool and
  do the same, or run it with nothing copied and answer Y.

  Nothing is sent anywhere. What it writes, all for the current user only:
    %LOCALAPPDATA%\cs-claim-tool\   the copied settings and a copy of this script
    HKCU\Software\Classes\AppUserModelId\CsClaimTool.Reminders   the name shown on the notification
    HKCU\Software\Classes\cs-claim-tool   lets a notification open the tool when it is a local file
  (This file is UTF-8 with a BOM, so Windows PowerShell reads the Chinese messages correctly.)
#>
param(
  [string]$Show = '',   # weekly | monthly | notice | test - used by the scheduled tasks
  [string]$Id = ''      # which notice, for -Show notice
)

$ErrorActionPreference = 'Stop'
$AppId      = 'CsClaimTool.Reminders'
$TaskPrefix = 'CS Claim Tool - '
$Protocol   = 'cs-claim-tool'
$DataDir    = Join-Path $env:LOCALAPPDATA 'cs-claim-tool'
$ConfigFile = Join-Path $DataDir 'reminders.json'
$Runner     = Join-Path $DataDir 'windows-reminders.ps1'
$AppKey     = "HKCU:\Software\Classes\AppUserModelId\$AppId"
$ProtoKey   = "HKCU:\Software\Classes\$Protocol"
# Windows PowerShell's own (always registered) app id, used if ours is missing
$PsAppId    = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe'
$Inv        = [Globalization.CultureInfo]::InvariantCulture

function Read-Config([string]$text) {
  if (-not $text) { return $null }
  try { $c = $text | ConvertFrom-Json } catch { return $null }
  if ($null -eq $c -or $c.app -ne 'cs-claim-tool-reminders' -or $c.v -ne 1) { return $null }
  return $c
}

function Get-Msg($cfg, [string]$key, [string]$fallback) {
  $m = $null
  if ($cfg -and $cfg.msg) { $m = $cfg.msg.$key }
  if ($m) { return [string]$m } else { return $fallback }
}

function Get-OurTasks {
  @(Get-ScheduledTask -TaskPath '\' -ErrorAction SilentlyContinue |
    Where-Object { $_.TaskName.StartsWith($TaskPrefix) })
}

function Remove-Tasks {
  foreach ($t in Get-OurTasks) {
    Unregister-ScheduledTask -TaskName $t.TaskName -TaskPath $t.TaskPath -Confirm:$false
  }
}

function Remove-All {
  Remove-Tasks
  foreach ($p in @($AppKey, $ProtoKey)) {
    if (Test-Path $p) { Remove-Item -Path $p -Recurse -Force }
  }
  if (Test-Path -LiteralPath $DataDir) { Remove-Item -LiteralPath $DataDir -Recurse -Force }
}

# ---------------------------------------------------------------- notification
# Where a click on the notification goes: a web address as it is; a local file through
# the cs-claim-tool: link registered at setup (Windows won't open file: links from here).
function Get-LaunchUri($cfg) {
  $page = [string]$cfg.page
  if ($page -match '^https?://') { return $page }
  if ($page -match '^file:' -and (Test-Path "$ProtoKey\shell\open\command")) { return "${Protocol}:open" }
  return ''
}

function Show-Toast($cfg, [string]$title, [string]$text) {
  [void][Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
  [void][Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime]
  $e = { param($s) [Security.SecurityElement]::Escape([string]$s) }
  $launch  = Get-LaunchUri $cfg
  $open    = Get-Msg $cfg 'open' 'Open'
  $dismiss = Get-Msg $cfg 'dismiss' 'Got it'
  $head = '<toast scenario="reminder">'
  $openButton = ''
  if ($launch) {
    $head = '<toast scenario="reminder" activationType="protocol" launch="' + (& $e $launch) + '">'
    $openButton = '<action content="' + (& $e $open) + '" activationType="protocol" arguments="' + (& $e $launch) + '"/>'
  }
  $xml = $head +
    '<visual><binding template="ToastGeneric"><text>' + (& $e $title) + '</text><text>' + (& $e $text) + '</text></binding></visual>' +
    '<actions>' + $openButton + '<action content="' + (& $e $dismiss) + '" activationType="system" arguments="dismiss"/></actions>' +
    '</toast>'
  $doc = New-Object Windows.Data.Xml.Dom.XmlDocument
  $doc.LoadXml($xml)
  $toast = New-Object Windows.UI.Notifications.ToastNotification $doc
  $who = if (Test-Path $AppKey) { $AppId } else { $PsAppId }
  [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($who).Show($toast)
}

# Runs from a scheduled task: show the reminder it is for, if it is still due.
function Invoke-Show {
  if (-not (Test-Path -LiteralPath $ConfigFile)) { return }
  $cfg = Read-Config ([IO.File]::ReadAllText($ConfigFile, [Text.Encoding]::UTF8))
  if (-not $cfg) { return }
  switch ($Show) {
    'weekly' {
      if ($cfg.weekly) { Show-Toast $cfg $cfg.weekly.title $cfg.weekly.text }
    }
    'monthly' {
      if (-not $cfg.monthly) { return }
      $now = Get-Date
      $left = [DateTime]::DaysInMonth($now.Year, $now.Month) - $now.Day + 1
      if ($left -gt [int]$cfg.monthly.days) { return }
      $item = $cfg.monthly.items."$left"
      if ($item) { Show-Toast $cfg $item.title $item.text }
    }
    'notice' {
      $n = @($cfg.notices) | Where-Object { $_.id -eq $Id } | Select-Object -First 1
      if ($n) { Show-Toast $cfg $n.title $n.text }
    }
    'test' {
      Show-Toast $cfg (Get-Msg $cfg 'testTitle' 'Reminders are set up') (Get-Msg $cfg 'testText' 'When a reminder is due, it will pop up like this.')
    }
  }
}

# ---------------------------------------------------------------- setup
function Register-AppBits($cfg) {
  # The name shown at the top of the notification (and in Windows notification settings)
  New-Item -Path $AppKey -Force | Out-Null
  Set-ItemProperty -Path $AppKey -Name 'DisplayName' -Value ([string]$cfg.name)

  # A local page can only be opened from a notification through a link type of our own
  if (Test-Path $ProtoKey) { Remove-Item -Path $ProtoKey -Recurse -Force }
  $page = [string]$cfg.page
  if ($page -match '^file:') {
    $path = ([Uri]$page).LocalPath
    if (Test-Path -LiteralPath $path) {
      $explorer = Join-Path $env:SystemRoot 'explorer.exe'
      New-Item -Path "$ProtoKey\shell\open\command" -Force | Out-Null
      Set-ItemProperty -Path $ProtoKey -Name '(default)' -Value ('URL:' + [string]$cfg.name)
      Set-ItemProperty -Path $ProtoKey -Name 'URL Protocol' -Value ''
      Set-ItemProperty -Path "$ProtoKey\shell\open\command" -Name '(default)' -Value ('"' + $explorer + '" "' + $path + '"')
    }
  }
}

# The task runs this script's copy without showing a window: through a headless console
# where Windows supports it (Windows 10 1809 and later), otherwise a hidden PowerShell.
function New-Action([string]$kind, [string]$id) {
  $ps = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
  $arg = '-NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $Runner + '" -Show ' + $kind
  if ($id) { $arg += ' -Id ' + $id }
  $conhost = Join-Path $env:SystemRoot 'System32\conhost.exe'
  if ([Environment]::OSVersion.Version.Build -ge 17763 -and (Test-Path -LiteralPath $conhost)) {
    return New-ScheduledTaskAction -Execute $conhost -Argument ('--headless "' + $ps + '" ' + $arg)
  }
  return New-ScheduledTaskAction -Execute $ps -Argument $arg
}

# New-ScheduledTaskTrigger stores the start as UTC, so after a daylight-saving change a 09:00
# reminder would come at 08:00 or 10:00. A start time without a zone is local wall-clock time.
function Set-LocalStart($trigger, [datetime]$at) {
  $trigger.StartBoundary = $at.ToString("yyyy'-'MM'-'dd'T'HH':'mm':'ss", $Inv)
  return $trigger
}

function Add-Task([string]$name, $trigger, [string]$kind, [string]$id, [bool]$catchUp, [bool]$once) {
  $opts = @{
    AllowStartIfOnBatteries    = $true
    DontStopIfGoingOnBatteries = $true
    ExecutionTimeLimit         = (New-TimeSpan -Minutes 2)
    MultipleInstances          = 'IgnoreNew'
    StartWhenAvailable         = $catchUp
  }
  if ($once) { $opts.DeleteExpiredTaskAfter = (New-TimeSpan -Days 1) }
  $settings  = New-ScheduledTaskSettingsSet @opts
  $principal = New-ScheduledTaskPrincipal -UserId ([Security.Principal.WindowsIdentity]::GetCurrent().Name) -LogonType Interactive -RunLevel Limited
  Register-ScheduledTask -TaskName ($TaskPrefix + $name) -TaskPath '\' -Action (New-Action $kind $id) -Trigger $trigger `
    -Settings $settings -Principal $principal -Force `
    -Description 'Reminder from the claim tool (windows-reminders.ps1). Run windows-reminders.cmd again to change or remove it.' | Out-Null
}

function Invoke-Setup {
  try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch { }
  $raw = ''
  try { $raw = Get-Clipboard -Raw } catch { }
  $cfg = Read-Config $raw

  if (-not $cfg) {
    Write-Host 'No reminder settings were found on the clipboard.'
    Write-Host '剪贴板里没有提醒设置。'
    Write-Host ''
    Write-Host 'In the tool: Settings > Reminders > Windows notifications > Copy settings, then run this again.'
    Write-Host '请在工具里点：设置 > 提醒 > Windows 通知 > 复制设置，然后再运行一次。'
    $old = Get-OurTasks
    if ($old.Count) {
      Write-Host ''
      $ans = Read-Host ('Remove the ' + $old.Count + ' reminder(s) set up earlier? / 要取消之前设置的 ' + $old.Count + ' 个提醒吗？ [y/N]')
      if ($ans -match '^\s*(y|yes|是)\s*$') {
        Remove-All
        Write-Host 'Removed. / 已取消。'
      }
    }
    return
  }

  Remove-Tasks
  $now   = Get-Date
  $lead  = 10
  if ($cfg.lead) { $lead = [int]$cfg.lead }
  $time  = [datetime]::ParseExact([string]$cfg.time, 'HH:mm', $Inv)   # today at the reminder time
  $plan  = @()

  if ($cfg.weekly) {
    $trigger = Set-LocalStart (New-ScheduledTaskTrigger -Weekly -DaysOfWeek ([DayOfWeek][int]$cfg.weekly.day) -At $time) $time
    $plan += , @('weekly', $trigger, 'weekly', '', $true, $false)
  }
  if ($cfg.monthly) {
    $trigger = Set-LocalStart (New-ScheduledTaskTrigger -Daily -At $time) $time
    $plan += , @('month-end', $trigger, 'monthly', '', $true, $false)
  }
  foreach ($n in @($cfg.notices)) {
    if (-not $n) { continue }
    $id = ([string]$n.id) -replace '[^0-9A-Za-z_-]', ''
    if (-not $id) { continue }
    $nLead = $lead                                              # this notice's own lead, if the page sent one
    if ($null -ne $n.lead) { $nLead = [int]$n.lead }
    $start = [datetime]::ParseExact(([string]$n.date + ' ' + [string]$n.time), 'yyyy-MM-dd HH:mm', $Inv).AddMinutes(-$nLead)
    if ($n.weekly) {
      $trigger = Set-LocalStart (New-ScheduledTaskTrigger -Weekly -DaysOfWeek $start.DayOfWeek -At $start) $start
      $plan += , @("notice $id", $trigger, 'notice', $id, $false, $false)
    } elseif ($start -gt $now) {
      $trigger = Set-LocalStart (New-ScheduledTaskTrigger -Once -At $start) $start
      $trigger.EndBoundary = $start.AddHours(1).ToString("yyyy'-'MM'-'dd'T'HH':'mm':'ss", $Inv)
      $plan += , @("notice $id", $trigger, 'notice', $id, $false, $true)
    }
  }

  if ($plan.Count -eq 0) {
    Remove-All
    Write-Host (Get-Msg $cfg 'removed' 'All Windows reminders for the claim tool have been removed.')
    return
  }

  New-Item -ItemType Directory -Force -Path $DataDir | Out-Null
  [IO.File]::WriteAllText($ConfigFile, $raw, (New-Object Text.UTF8Encoding $false))
  if ($PSCommandPath -ne $Runner) { Copy-Item -LiteralPath $PSCommandPath -Destination $Runner -Force }
  Register-AppBits $cfg
  foreach ($p in $plan) { Add-Task $p[0] $p[1] $p[2] $p[3] $p[4] $p[5] }

  $script:Show = 'test'
  Invoke-Show
  Write-Host ((Get-Msg $cfg 'done' 'Done: {n} Windows reminders are set.').Replace('{n}', [string]$plan.Count))
}

if ($Show) {
  try { Invoke-Show } catch { }   # a reminder that can't be shown should never leave an error window
} else {
  Invoke-Setup
}
