# HAMMER LINE watchdog: started by start.bat (the "HAMMER - WATCHDOG" window), stopped by
# stop.bat. Every minute (and right after the computer wakes from sleep) it checks
# Docker Desktop, the database, the API and the web app, and starts again what stopped.
# What it does is written to watchdog.log next to start.bat.

$ErrorActionPreference = 'Continue'
# the title stop.bat closes it by
$Host.UI.RawUI.WindowTitle = 'HAMMER - WATCHDOG'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$log = Join-Path $root 'watchdog.log'

function Write-Log([string]$text) {
  $line = '{0}  {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $text
  Write-Host $line
  Add-Content -Path $log -Value $line -Encoding UTF8
  # keep the log short: the last 500 lines
  $all = Get-Content $log -ErrorAction SilentlyContinue
  if ($all.Count -gt 600) { $all | Select-Object -Last 500 | Set-Content $log -Encoding UTF8 }
}

function Test-Url([string]$url) {
  try {
    $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 10
    return $r.StatusCode -lt 500
  } catch {
    return $false
  }
}

function Test-Docker {
  docker info *> $null
  return $LASTEXITCODE -eq 0
}

function Test-Database {
  docker compose exec -T db pg_isready -U hammer *> $null
  return $LASTEXITCODE -eq 0
}

function Start-DockerDesktop {
  $exe = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'
  if (-not (Get-Process 'Docker Desktop' -ErrorAction SilentlyContinue) -and (Test-Path $exe)) {
    Write-Log 'Docker Desktop is closed: opening it'
    Start-Process $exe
  }
  # up to 3 minutes for the engine
  for ($i = 0; $i -lt 36; $i++) {
    if (Test-Docker) { return $true }
    Start-Sleep -Seconds 5
  }
  return $false
}

function Restart-Window([string]$title, [string]$dir, [string]$command, [int]$port) {
  Write-Log "$title is not answering: starting it again"
  # the old window, and anything still holding its port
  cmd /c "taskkill /fi ""WINDOWTITLE eq $title*"" /t /f" *> $null
  $owners = (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue).OwningProcess | Select-Object -Unique
  foreach ($p in $owners) { Stop-Process -Id $p -Force -ErrorAction SilentlyContinue }
  Start-Sleep -Seconds 2
  Start-Process cmd -ArgumentList "/k title $title && $command" -WorkingDirectory (Join-Path $root $dir) -WindowStyle Minimized
}

Write-Log 'Watchdog started'
$last = Get-Date
$apiFails = 0
$webFails = 0

while ($true) {
  $now = Get-Date
  # more than 3 minutes since the last round: the computer slept; give the network a moment
  if (($now - $last).TotalMinutes -gt 3) {
    Write-Log ('The computer woke up (asleep for about {0} minutes): checking everything' -f [int]($now - $last).TotalMinutes)
    Start-Sleep -Seconds 15
  }
  $last = Get-Date

  if (-not (Test-Docker)) {
    Write-Log 'Docker is not answering'
    if (-not (Start-DockerDesktop)) {
      Write-Log 'Docker did not come back yet: trying again in a minute'
      Start-Sleep -Seconds 60
      continue
    }
    Write-Log 'Docker is back'
  }

  if (-not (Test-Database)) {
    Write-Log 'The database is not answering: starting it'
    docker compose up -d db *> $null
    Start-Sleep -Seconds 10
    if (-not (Test-Database)) {
      Write-Log 'Still not answering: restarting it'
      docker compose restart db *> $null
      Start-Sleep -Seconds 15
    }
    if (Test-Database) { Write-Log 'The database is back' } else { Write-Log 'The database did not come back yet' }
  }

  # the API reaches its database (/api/health); three misses in a row: start it again
  if (Test-Url 'http://localhost:3000/api/health') {
    $apiFails = 0
  } else {
    $apiFails++
    if ($apiFails -ge 3 -and (Test-Database)) {
      Restart-Window 'HAMMER - API' 'apps\api' 'node dist/main.js' 3000
      $apiFails = 0
    }
  }

  if (Test-Url 'http://localhost:4173/') {
    $webFails = 0
  } else {
    $webFails++
    if ($webFails -ge 3) {
      Restart-Window 'HAMMER - WEB' 'apps\web' 'npx vite preview' 4173
      $webFails = 0
    }
  }

  Start-Sleep -Seconds 60
}
