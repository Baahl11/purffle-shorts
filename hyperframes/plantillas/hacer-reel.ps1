# Envoltorio de hacer-reel.mjs para PowerShell. Pasa los mismos argumentos:
#   .\hacer-reel.ps1 --json fe\ejemplo.json --medio ..\audio\fe.m4a --salida ..\..\salida\hf-fe.mp4
$ErrorActionPreference = "Stop"
$aqui = Split-Path -Parent $MyInvocation.MyCommand.Path
$env:HYPERFRAMES_NO_TELEMETRY = "1"
$version = $null
if (Get-Command node -ErrorAction SilentlyContinue) { $version = [version]((node -v) -replace '^v', '') }
if (-not $version -or $version -lt [version]"22.19.0") {
  # HyperFrames pide Node 22.19+; si el del sistema es más viejo, usa el portátil
  # Node portátil junto a la carpeta hyperframes (..\.tools\node-*)
  $portatil = Get-ChildItem (Join-Path $aqui "..\.tools") -Directory -Filter "node-*" -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $portatil) { throw "Necesito Node 22.19+. Instálalo o deja uno portátil en hyperframes\.tools\node-*" }
  $env:PATH = "$($portatil.FullName);$env:PATH"
}
node (Join-Path $aqui "hacer-reel.mjs") @args
exit $LASTEXITCODE
