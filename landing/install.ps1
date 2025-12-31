$ErrorActionPreference = "Stop"

$Repo = "rizqinrr/devday"
$Target = "x86_64-pc-windows-msvc"
$Archive = "devday-$Target.zip"

if ($env:DEVDAY_VERSION) {
  $Url = "https://github.com/$Repo/releases/download/$($env:DEVDAY_VERSION)/$Archive"
} else {
  $Url = "https://github.com/$Repo/releases/latest/download/$Archive"
}

$InstallDir = if ($env:DEVDAY_INSTALL_DIR) {
  $env:DEVDAY_INSTALL_DIR
} else {
  Join-Path $env:LOCALAPPDATA "devday\bin"
}

$TmpDir = Join-Path ([System.IO.Path]::GetTempPath()) ("devday-install-" + [Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $TmpDir -Force | Out-Null

try {
  $ZipPath = Join-Path $TmpDir $Archive
  Write-Host "Downloading devday ($Target)..."
  Invoke-WebRequest -Uri $Url -OutFile $ZipPath -UseBasicParsing

  Expand-Archive -Path $ZipPath -DestinationPath $TmpDir -Force
  New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null

  $BinPath = Join-Path $InstallDir "devday.exe"
  Copy-Item -Path (Join-Path $TmpDir "devday.exe") -Destination $BinPath -Force
  Write-Host "Installed devday to $BinPath"

  $UserPath = [Environment]::GetEnvironmentVariable("Path", "User")
  if (-not $UserPath) { $UserPath = "" }
  $Parts = $UserPath -split ";" | Where-Object { $_ -ne "" }
  if ($Parts -notcontains $InstallDir) {
    $NewPath = if ($UserPath) { "$UserPath;$InstallDir" } else { $InstallDir }
    [Environment]::SetEnvironmentVariable("Path", $NewPath, "User")
    $env:Path = "$env:Path;$InstallDir"
    Write-Host "Added $InstallDir to your User PATH."
  }

  Write-Host "Done! Open a new terminal (or run directly) and try: devday dashboard"
} finally {
  Remove-Item -Path $TmpDir -Recurse -Force -ErrorAction SilentlyContinue
}
