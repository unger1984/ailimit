# ailimit installer for Windows (PowerShell 5.1+ / PowerShell 7+).
#
#   irm https://raw.githubusercontent.com/unger1984/ailimit/main/install.ps1 | iex
#
# Environment overrides:
#   $env:AILIMIT_VERSION     release tag to install (default: latest)
#   $env:AILIMIT_INSTALL_DIR where to put the binary
#                            (default: $env:LOCALAPPDATA\Programs\ailimit)
#   $env:AILIMIT_REPO        GitHub repo slug (default: unger1984/ailimit)

$ErrorActionPreference = "Stop"

$Repo = if ($env:AILIMIT_REPO) { $env:AILIMIT_REPO } else { "unger1984/ailimit" }
$InstallDir = if ($env:AILIMIT_INSTALL_DIR) {
  $env:AILIMIT_INSTALL_DIR
} else {
  Join-Path $env:LOCALAPPDATA "Programs\ailimit"
}

# --- detect architecture ---------------------------------------------------
$Arch = $env:PROCESSOR_ARCHITECTURE
switch ($Arch) {
  "AMD64" { $Asset = "ailimit-windows-x64.exe" }
  "ARM64" { $Asset = "ailimit-windows-arm64.exe" }
  default { throw "unsupported architecture: $Arch" }
}

# --- resolve download URL --------------------------------------------------
if ($env:AILIMIT_VERSION) {
  $Base = "https://github.com/$Repo/releases/download/$env:AILIMIT_VERSION"
} else {
  $Base = "https://github.com/$Repo/releases/latest/download"
}

$Tmp = New-Item -ItemType Directory -Path (Join-Path $env:TEMP ([Guid]::NewGuid())) -Force
try {
  Write-Host "Downloading $Asset from $Repo..."
  $AssetPath = Join-Path $Tmp $Asset
  Invoke-WebRequest -Uri "$Base/$Asset" -OutFile $AssetPath

  # --- verify checksum (best effort) ---------------------------------------
  $Expected = $null
  $ChecksumsPath = Join-Path $Tmp "checksums.txt"
  try {
    Invoke-WebRequest -Uri "$Base/checksums.txt" -OutFile $ChecksumsPath
    $Expected = (Select-String -Path $ChecksumsPath -Pattern "\s$Asset$" |
      ForEach-Object { ($_ -split '\s+')[0] } | Select-Object -First 1)
  } catch {
    Write-Host "No checksums found, skipping verification."
  }
  if ($Expected) {
    $Actual = (Get-FileHash -Algorithm SHA256 $AssetPath).Hash.ToLower()
    if ($Actual -ne $Expected.ToLower()) { throw "checksum mismatch for $Asset" }
    Write-Host "Checksum OK."
  }

  # --- install ---------------------------------------------------------------
  New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null
  $Dest = Join-Path $InstallDir "ailimit.exe"
  Move-Item -Force $AssetPath $Dest

  Write-Host "Installed: $Dest"

  # --- PATH --------------------------------------------------------------------
  $UserPath = [Environment]::GetEnvironmentVariable("Path", "User")
  if (-not ($UserPath -split ";" | Where-Object { $_ -eq $InstallDir })) {
    [Environment]::SetEnvironmentVariable("Path", "$UserPath;$InstallDir", "User")
    Write-Host "Added $InstallDir to your user PATH (restart the terminal to pick it up)."
  }

  Write-Host ""
  Write-Host "Run 'ailimit --init' to create the default config, then 'ailimit'."
} finally {
  Remove-Item -Recurse -Force $Tmp -ErrorAction SilentlyContinue
}
