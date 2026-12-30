$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$bin = 'C:\Program Files\PostgreSQL\17\bin'
if (-not (Test-Path private/db/PG_VERSION)) { throw 'This launcher requires the existing local Xmart cluster.' }
& "$bin\pg_ctl.exe" status -D private/db
if ($LASTEXITCODE -ne 0) {
  & "$bin\pg_ctl.exe" start -D private/db -o "-p 55491 -h 127.0.0.1" -l private/db.log
  if ($LASTEXITCODE -ne 0) { throw 'Database failed to start.' }
}
if (Get-NetTCPConnection -State Listen -LocalPort 3017 -ErrorAction SilentlyContinue) {
  Write-Output 'Port 3017 is already in use. Check http://127.0.0.1:3017/'
  exit 0
}
if (-not (Test-Path .next/BUILD_ID)) { npm.cmd run build; if ($LASTEXITCODE -ne 0) { throw 'Build failed' } }
npm.cmd start
