$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
if(Get-NetTCPConnection -LocalPort 3038 -State Listen -ErrorAction SilentlyContinue){throw 'Preview port is busy'}
$url=(Get-Content .env -First 1) -replace '^DATABASE_URL=',''
if($url -notmatch '@127\.0\.0\.1:55491/postgres$'){throw 'Local database required'}
$env:DATABASE_URL=$url+'?schema=xmart_preview'
$env:STORE_URL='http://127.0.0.1:3038'
foreach($key in 'PAYHERE_ID','PAYHERE_SECRET','EMAIL_WEBHOOK','SMS_WEBHOOK','MARKETING_WEBHOOK'){Set-Item "Env:$key" -Value ''}
& node_modules/.bin/prisma.cmd db push --skip-generate
if($LASTEXITCODE){throw 'Preview database unavailable'}
node preview-data.cjs --seed
if($LASTEXITCODE){throw 'Preview sample data failed'}
New-Item -ItemType Directory public/preview-assets -Force | Out-Null
Copy-Item xmart-preview/dist/*.webp public/preview-assets
Start-Process -FilePath (Get-Command node.exe).Source -ArgumentList 'node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3038' -WindowStyle Hidden -RedirectStandardOutput private/preview.log -RedirectStandardError private/preview-error.log -PassThru | Select-Object Id
Start-Sleep 3
(Invoke-WebRequest http://127.0.0.1:3038/).StatusCode
