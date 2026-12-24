#requires -Version 5.1
# First deployment only: imports the website's existing articles (seed/news) and their cover
# images into the database and D:\ARMADA_SYSTEM\ArthaCMS\uploads. Run it after the first release is live.
$ErrorActionPreference = 'Stop'
$root = 'D:\ARMADA_SYSTEM\ArthaCMS'
$node = Join-Path $root 'runtime\node-v26.14.0\node.exe'
$cli = Join-Path $root 'current\dist\cli\import-news.js'

# The CLI reads .env from the current folder: the live release has a copy of config\.env.
Push-Location (Join-Path $root 'current')
try {
  & $node $cli
  if ($LASTEXITCODE -ne 0) { throw "Import artikel gagal (exit $LASTEXITCODE)." }
} finally { Pop-Location }
