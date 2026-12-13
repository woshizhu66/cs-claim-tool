<#
  update-ucd.ps1 - refresh the UCD term dates used by the calendar.

  What it does
    1. Downloads the public calendar that UCD embeds on its Key Dates page
       (https://www.ucd.ie/students/keydates/) and keeps the events of the
       current academic year that are about teaching, revision, exams, the
       study period and orientation.
    2. Asks date.nager.at for the Irish public holidays of this year and the
       next two, so that a newly added holiday shows up without a code change.
    3. Writes both to ucd-live.js next to this script. The page loads that file;
       ucd.js checks every date before it replaces anything in its built-in table.

  Nothing about you or your claims is sent anywhere: the two requests are plain
  downloads of public data. If a download fails, ucd-live.js is left as it was.

  Run it by double-clicking update-ucd.cmd, or let Task Scheduler run it weekly.
  (This file is ASCII on purpose, so Windows PowerShell reads it the same on any system.)
#>

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$target     = Join-Path $PSScriptRoot 'ucd-live.js'
$feedUrl    = 'https://calendar.google.com/calendar/ical/ucd.ie_u67l34eds02jahsfir3ngknju0%40group.calendar.google.com/public/basic.ics'
$holidayUrl = 'https://date.nager.at/api/v3/PublicHolidays/{0}/IE'
# Only titles that mention one of these are kept; ucd.js does the precise reading.
$wanted     = 'teach|revision|exam|study|fieldwork|orientation'

function Get-Text([string]$url) {
  $client = New-Object System.Net.WebClient
  $client.Encoding = [System.Text.Encoding]::UTF8
  try { return $client.DownloadString($url) } finally { $client.Dispose() }
}

# A JavaScript string literal that cannot break out of its quotes: everything
# outside a small set of harmless characters is written as \uXXXX.
function ConvertTo-JsString([string]$text) {
  $sb = New-Object System.Text.StringBuilder
  [void]$sb.Append('"')
  foreach ($ch in $text.ToCharArray()) {
    if ([string]$ch -cmatch '^[A-Za-z0-9 .,:()/+_-]$') { [void]$sb.Append($ch) }
    else { [void]$sb.Append('\u' + ([int]$ch).ToString('x4')) }
  }
  [void]$sb.Append('"')
  return $sb.ToString()
}

function Format-Day([string]$yyyymmdd) {
  return '"{0}-{1}-{2}"' -f $yyyymmdd.Substring(0, 4), $yyyymmdd.Substring(4, 2), $yyyymmdd.Substring(6, 2)
}

try {
  # ---------- term dates: UCD's own calendar ----------
  $ics = Get-Text $feedUrl
  if ($ics -notmatch 'BEGIN:VCALENDAR') { throw 'The UCD calendar feed did not return a calendar.' }
  $ics = ($ics -replace "`r`n", "`n") -replace "`n[ `t]", ''      # long lines are folded in .ics files

  $today = Get-Date
  $firstYear = if ($today.Month -ge 8) { $today.Year } else { $today.Year - 1 }
  $since = '{0}0801' -f $firstYear                                # start of the current academic year

  $events = New-Object 'System.Collections.Generic.List[string]'
  foreach ($block in ($ics -split 'BEGIN:VEVENT' | Select-Object -Skip 1)) {
    if ($block -match '(?m)^STATUS:CANCELLED') { continue }
    $start = [regex]::Match($block, '(?m)^DTSTART(;[^:\n]*)?:(\d{8})')
    $title = [regex]::Match($block, '(?m)^SUMMARY[^:\n]*:(.*)$')
    if (-not $start.Success -or -not $title.Success) { continue }

    $from = $start.Groups[2].Value
    if ($from -lt $since) { continue }
    $name = (($title.Groups[1].Value -replace '\\n', ' ') -replace '\\([,;\\])', '$1').Trim()
    if ($name -notmatch $wanted) { continue }
    if ($name.Length -gt 120) { $name = $name.Substring(0, 120) }

    # An all-day event ends on the day before its DTEND.
    $to = $from
    $end = [regex]::Match($block, '(?m)^DTEND(;[^:\n]*)?:(\d{8})')
    if ($end.Success) {
      $day = [datetime]::ParseExact($end.Groups[2].Value, 'yyyyMMdd', [cultureinfo]::InvariantCulture)
      if ($start.Groups[1].Value -match 'VALUE=DATE') { $day = $day.AddDays(-1) }
      $to = $day.ToString('yyyyMMdd', [cultureinfo]::InvariantCulture)
      if ($to -lt $from) { $to = $from }
    }
    $events.Add(('[{0}, {1}, {2}]' -f (Format-Day $from), (Format-Day $to), (ConvertTo-JsString $name)))
  }
  if ($events.Count -eq 0) { throw 'The UCD calendar has no term events for the current academic year.' }
  $events = @($events | Sort-Object -Unique)

  # ---------- public holidays (optional: the page can work them out by rule) ----------
  $holidays = New-Object 'System.Collections.Generic.List[string]'
  $holidaysChecked = $true
  try {
    foreach ($year in $today.Year..($today.Year + 2)) {
      foreach ($h in (Get-Text ($holidayUrl -f $year) | ConvertFrom-Json)) {
        if (($h.types -contains 'Public') -and $h.global -and ($h.date -match '^\d{4}-\d{2}-\d{2}$')) {
          $holidays.Add(('[{0}, {1}]' -f (ConvertTo-JsString $h.date), (ConvertTo-JsString ([string]$h.name))))
        }
      }
    }
  } catch {
    $holidaysChecked = $false
    $holidays.Clear()
    Write-Warning ('Public holidays were not checked (the page still calculates them): ' + $_.Exception.Message)
  }

  # ---------- write ucd-live.js ----------
  $lines = @(
    '/* Generated by update-ucd.ps1 - do not edit by hand; run update-ucd.cmd to refresh.',
    '   events:   the public calendar on https://www.ucd.ie/students/keydates/',
    '   holidays: Irish public holidays from date.nager.at */',
    'window.UCD && window.UCD.live && window.UCD.live({',
    ('  fetched: "{0}",' -f $today.ToString('yyyy-MM-dd', [cultureinfo]::InvariantCulture)),
    # The page also keeps what its own "Update now" button fetched; the newer stamp wins.
    ('  stamp: "{0}",' -f $today.ToString('yyyy-MM-ddTHH:mm:ss', [cultureinfo]::InvariantCulture)),
    '  events: [',
    ('    ' + ($events -join ",`n    ")),
    '  ],',
    '  holidays: [',
    ('    ' + ($holidays -join ",`n    ")),
    '  ]',
    '});'
  )
  $tmp = $target + '.tmp'
  [System.IO.File]::WriteAllText($tmp, ($lines -join "`n") + "`n", (New-Object System.Text.UTF8Encoding($false)))
  Move-Item -LiteralPath $tmp -Destination $target -Force

  Write-Host ('UCD calendar updated: {0} term events, {1} public holidays.' -f $events.Count, $holidays.Count)
  if (-not $holidaysChecked) { Write-Host 'Public holidays: not checked this time.' }
  Write-Host ('Saved to ' + $target)
  Write-Host 'Reload the page to see it.'
  exit 0
} catch {
  Write-Host ('Update failed, nothing was changed: ' + $_.Exception.Message)
  exit 1
}
