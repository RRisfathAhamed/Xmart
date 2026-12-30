$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
if (Get-NetTCPConnection -State Listen -LocalPort 3032 -ErrorAction SilentlyContinue) {throw 'Port 3032 is occupied.'}
$url=(Get-Content .env -First 1) -replace '^DATABASE_URL=',''
if ($url -notmatch '@127\.0\.0\.1:55491/postgres$') {throw 'QA requires the local development database.'}
$env:DATABASE_URL=$url+'?schema=qa_erp_'+[DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
& node_modules/.bin/prisma.cmd db push --skip-generate
if($LASTEXITCODE){throw 'QA schema initialization failed.'}
Write-Output "Using existing QA fixtures"
if($LASTEXITCODE){throw 'QA seed failed.'}
$server=Start-Process -FilePath (Get-Command node.exe).Source -ArgumentList '--require','./qa-provider.cjs','node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3032' -WindowStyle Hidden -PassThru
try {
 Start-Sleep 3
 if($server.HasExited){throw 'QA failed to start.'}
 node --env-file=.env provider-check.cjs
 if($LASTEXITCODE){throw 'QA workflow checks failed.'}
} finally {
 if(!$server.HasExited){Stop-Process -InputObject $server}
 Remove-Item Env:DATABASE_URL
}




