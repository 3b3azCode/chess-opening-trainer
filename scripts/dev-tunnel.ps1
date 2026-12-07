<#
.SYNOPSIS
  Starts the Vite dev server and a Cloudflare quick tunnel, then prints the public HTTPS URL.

.DESCRIPTION
  - Vite runs with COT_TUNNEL=1 (see vite.config.ts): only *.trycloudflare.com host names are
    accepted, HMR uses wss on 443, extra fs.deny rules apply. Vite still listens on localhost
    only; the tunnel forwards nothing but http://127.0.0.1:5173 (no other local service).
  - The URL is random and changes on every start (quick tunnel, no Cloudflare account). Anyone
    with the URL can open the dev site while this script runs. Press Ctrl+C to stop both.
  - Code edits reach every open tab through HMR; the tunnel never needs a restart.

.PARAMETER Port
  Dev server port (default 5173, must match vite.config.ts).

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\dev-tunnel.ps1
#>
param(
  [int]$Port = 5173
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$logDir = Join-Path $root '.tunnel'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$viteOut = Join-Path $logDir 'vite.out.txt'
$viteErr = Join-Path $logDir 'vite.err.txt'
$cfOut = Join-Path $logDir 'cloudflared.out.txt'
$cfErr = Join-Path $logDir 'cloudflared.err.txt'

function Find-Cloudflared {
  $cmd = Get-Command cloudflared -ErrorAction SilentlyContinue
  if ($null -ne $cmd) { return $cmd.Source }
  $candidates = @(
    "$env:ProgramFiles\cloudflared\cloudflared.exe",
    "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe",
    "$env:LOCALAPPDATA\Microsoft\WinGet\Links\cloudflared.exe"
  )
  foreach ($path in $candidates) { if (Test-Path $path) { return $path } }
  return $null
}

function Test-PortInUse([int]$p) {
  # Checks IPv4 and IPv6 loopback: a normal `npm run dev` listens on ::1.
  foreach ($address in @('127.0.0.1', '::1')) {
    $client = New-Object System.Net.Sockets.TcpClient([System.Net.Sockets.AddressFamily]::($(if ($address -eq '::1') { 'InterNetworkV6' } else { 'InterNetwork' })))
    try { $client.Connect($address, $p); return $true } catch { } finally { $client.Dispose() }
  }
  return $false
}

function Stop-Tree($process) {
  if ($null -ne $process -and -not $process.HasExited) {
    & taskkill.exe /PID $process.Id /T /F | Out-Null
  }
}

$cloudflared = Find-Cloudflared
if ($null -eq $cloudflared) {
  Write-Host 'cloudflared was not found. Install it once with:' -ForegroundColor Yellow
  Write-Host '  winget install --id Cloudflare.cloudflared' -ForegroundColor Yellow
  exit 1
}

if (Test-PortInUse $Port) {
  Write-Host "Port $Port is already in use. Stop the running dev server first (it must restart with tunnel settings)." -ForegroundColor Yellow
  exit 1
}

$vite = $null
$tunnel = $null
try {
  Write-Host "Starting Vite on http://127.0.0.1:$Port (tunnel mode)..." -ForegroundColor Cyan
  $env:COT_TUNNEL = '1'
  $vite = Start-Process -FilePath 'npm.cmd' -ArgumentList 'run', 'dev' -WorkingDirectory $root `
    -RedirectStandardOutput $viteOut -RedirectStandardError $viteErr -WindowStyle Hidden -PassThru
  Remove-Item Env:COT_TUNNEL

  $deadline = (Get-Date).AddSeconds(60)
  while (-not (Test-PortInUse $Port)) {
    if ($vite.HasExited -or (Get-Date) -gt $deadline) { throw "Vite did not start. See $viteErr" }
    Start-Sleep -Milliseconds 300
  }

  Write-Host 'Starting Cloudflare quick tunnel...' -ForegroundColor Cyan
  $tunnel = Start-Process -FilePath $cloudflared `
    -ArgumentList 'tunnel', '--no-autoupdate', '--url', "http://127.0.0.1:$Port" `
    -RedirectStandardOutput $cfOut -RedirectStandardError $cfErr -WindowStyle Hidden -PassThru

  $url = $null
  $deadline = (Get-Date).AddSeconds(60)
  while ($null -eq $url) {
    if ($tunnel.HasExited -or (Get-Date) -gt $deadline) { throw "The tunnel did not come up. See $cfErr" }
    Start-Sleep -Milliseconds 500
    $text = (Get-Content $cfErr -Raw -ErrorAction SilentlyContinue) + (Get-Content $cfOut -Raw -ErrorAction SilentlyContinue)
    $match = [regex]::Match([string]$text, 'https://[a-z0-9-]+\.trycloudflare\.com')
    if ($match.Success) { $url = $match.Value }
  }

  $url | Set-Content -Path (Join-Path $logDir 'url.txt') -Encoding utf8
  try { Set-Clipboard -Value $url } catch { }
  Write-Host ''
  Write-Host '  Public URL (copied to clipboard):' -ForegroundColor Green
  Write-Host "  $url" -ForegroundColor Green
  Write-Host ''
  Write-Host '  It can take a few seconds before the URL resolves. Edits update every open tab live.'
  Write-Host '  Press Ctrl+C to stop the tunnel and the dev server.'

  while (-not $vite.HasExited -and -not $tunnel.HasExited) { Start-Sleep -Seconds 1 }
  if ($vite.HasExited) { Write-Host "Vite stopped. See $viteErr" -ForegroundColor Yellow }
  if ($tunnel.HasExited) { Write-Host "The tunnel stopped. See $cfErr" -ForegroundColor Yellow }
}
finally {
  Stop-Tree $tunnel
  Stop-Tree $vite
  Write-Host 'Tunnel and dev server stopped.'
}
