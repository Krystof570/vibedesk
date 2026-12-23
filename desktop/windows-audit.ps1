# Use a clean, disposable runner. Never replace an interactive user's install.
param([string]$CandidateDirectory)
$ErrorActionPreference = 'Stop'
if ($env:RUNNER_OS -ne 'Windows' -or $env:AUDIT_RUNNER -ne 'github-hosted') {
  throw 'Tento test vyžaduje čistý Windows runner GitHubu.'
}
$release = Get-Content "$PSScriptRoot/distribution.json" -Raw | ConvertFrom-Json
$work = Join-Path $env:RUNNER_TEMP 'Příliš žluťoučký kůň'
New-Item -ItemType Directory -Path $work | Out-Null
$assets = if ($CandidateDirectory) { @($release.windows) } else { @($release.windows, $release.portable) }
foreach ($asset in $assets) {
  $path = Join-Path $work $asset.name
  Invoke-WebRequest "https://github.com/Krystof570/vibedesk/releases/download/$($release.release)/$($asset.name)" -OutFile $path
  if ((Get-Item $path).Length -ne $asset.bytes -or (Get-FileHash $path -Algorithm SHA256).Hash -ne $asset.sha256) {
    throw 'Nesouhlasí velikost nebo SHA-256.'
  }
  Write-Host "Ověřeno $($asset.name)"
}

function Assert-DesktopClosed {
  for ($i = 0; $i -lt 30; $i++) {
    if (-not (Get-Process -Name 'VibeDesk Desktop' -ErrorAction SilentlyContinue)) { return }
    Start-Sleep -Milliseconds 500
  }
  throw 'Po ukončení stále běží proces aplikace.'
}

function Test-NativeWindow($exe) {
  $clock = [Diagnostics.Stopwatch]::StartNew()
  $process = Start-Process -FilePath $exe -PassThru
  do {
    Start-Sleep -Milliseconds 300
    $app = Get-Process -Name 'VibeDesk Desktop' -ErrorAction SilentlyContinue |
      Where-Object { $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -like '*VibeDesk*' } |
      Select-Object -First 1
    if ($clock.Elapsed.TotalSeconds -gt 100 -or $process.HasExited) { throw 'Okno se neotevřelo.' }
  } until ($app)
  Write-Host "Okno $([IO.Path]::GetFileName($exe)) za $($clock.ElapsedMilliseconds) ms"
  Start-Sleep -Seconds 3
  $rss = (Get-Process -Name 'VibeDesk Desktop' | Measure-Object WorkingSet64 -Sum).Sum / 1MB
  Write-Host "Součet pracovních sad $([Math]::Round($rss)) MiB"
  if (-not $app.CloseMainWindow() -or -not $process.WaitForExit(30000) -or $process.ExitCode -ne 0) {
    throw 'Aplikace se neukončila správně.'
  }
  Assert-DesktopClosed
}

function Install-Desktop($file) {
  $setup = Start-Process -FilePath $file -ArgumentList '/S', '/currentuser', "/D=$location" -PassThru
  if (-not $setup.WaitForExit(120000) -or $setup.ExitCode -ne 0) { throw 'Instalace selhala.' }
  if (-not (Test-Path $env:VIBEDESK_ELECTRON)) { throw 'Po instalaci chybí spustitelný soubor.' }
}

function Test-OccupiedPort($userData) {
  $file = Join-Path $userData 'workspace-port'
  $port = [int](Get-Content $file -Raw)
  $listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, $port)
  $listener.ExclusiveAddressUse = $true
  $listener.Start()
  try {
    $process = Start-Process -FilePath $env:VIBEDESK_ELECTRON -ArgumentList "--user-data-dir=`"$userData`"" -PassThru
    for ($i = 0; $i -lt 100 -and $process.MainWindowHandle -eq 0; $i++) {
      Start-Sleep -Milliseconds 250
      $process.Refresh()
    }
    if ($process.MainWindowHandle -eq 0) { throw 'Chybí upozornění na kolizi portu.' }
    if ($listener.Pending()) { throw 'Připojení k cizímu serveru ještě před dialogem.' }
    Add-Type -AssemblyName UIAutomationClient
    $dialog = [System.Windows.Automation.AutomationElement]::FromHandle($process.MainWindowHandle)
    $children = $dialog.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
    $labels = @($dialog.Current.Name) + @($children | ForEach-Object { $_.Current.Name })
    $errorShown = ($labels -join ' ') -like "*port $port*"
    Write-Host "Dialog o obsazeném portu: $errorShown. Titulek VibeDesk: $($process.MainWindowTitle -like '*VibeDesk*')"
    if (-not $process.CloseMainWindow()) { throw 'Dialog selhání startu nelze zavřít.' }
    if (-not $process.WaitForExit(20000)) { throw 'Proces po odmítnutí portu stále běží.' }
    if ($listener.Pending()) { throw 'Aplikace navázala spojení s cizím serverem.' }
    if ([int](Get-Content $file -Raw) -ne $port) { throw 'Aplikace změnila port profilu.' }
    if (-not $errorShown) { throw 'V upozornění chybí číslo obsazeného portu.' }
    Write-Host 'Obsazený port odmítnut bez připojení k cizímu serveru a bez změny profilu.'
  } finally { $listener.Stop() }
  Assert-DesktopClosed
}

$location = Join-Path $work 'Instalace VibeDesk'
$env:VIBEDESK_ELECTRON = Join-Path $location 'VibeDesk Desktop.exe'
if ($CandidateDirectory) {
  $version = (Get-Content "$PSScriptRoot/../package.json" -Raw | ConvertFrom-Json).version
  $prefix = "VibeDesk-Desktop-$version-x64"
  $checksums = Get-Content (Join-Path $CandidateDirectory 'SHA256SUMS.txt')
  foreach ($kind in @('Setup', 'Portable')) {
    $file = Get-Item (Join-Path $CandidateDirectory "$prefix-$kind.exe")
    $hash = (Get-FileHash $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($file.Length -lt 10MB -or "$hash  $($file.Name)" -notin $checksums) { throw 'Chybná integrita sestavení.' }
    Write-Host "SHA256 $hash $($file.Length) $($file.Name)"
  }
  Test-NativeWindow (Join-Path $CandidateDirectory "$prefix-Portable.exe")
  $userData = Join-Path $work 'Původní profil'
  Install-Desktop (Join-Path $work $release.windows.name)
  node desktop/lifecycle.mjs seed $userData ($release.release.TrimStart('v'))
  if ($LASTEXITCODE -ne 0) { throw 'Nelze připravit původní projekt.' }
  Assert-DesktopClosed
  Install-Desktop (Join-Path $CandidateDirectory "$prefix-Setup.exe")
  Test-OccupiedPort $userData
  node desktop/lifecycle.mjs verify $userData $version
  if ($LASTEXITCODE -ne 0) { throw 'Kontrola aktualizace nebo obnovy selhala.' }
  Assert-DesktopClosed
} else {
  Test-NativeWindow (Join-Path $work $release.portable.name)
  Install-Desktop (Join-Path $work $release.windows.name)
}
Test-NativeWindow $env:VIBEDESK_ELECTRON
$env:VIBEDESK_AUDIT_SHOTS = 'audit-shots'
node desktop/smoke.mjs
if ($LASTEXITCODE -ne 0) { throw 'Kontrola aplikace selhala.' }
Assert-DesktopClosed
$uninstaller = Get-ChildItem $location -Filter 'Uninstall*.exe' | Select-Object -First 1
$remove = Start-Process -FilePath $uninstaller.FullName -ArgumentList '/S' -PassThru
if (-not $remove.WaitForExit(90000) -or $remove.ExitCode -ne 0) { throw 'Odinstalace selhala.' }
for ($i = 0; $i -lt 60 -and (Test-Path $env:VIBEDESK_ELECTRON); $i++) { Start-Sleep -Seconds 1 }
if (Test-Path $env:VIBEDESK_ELECTRON) { throw 'Aplikace zůstala po odinstalaci.' }
Write-Host 'Odinstalace ověřena.'
