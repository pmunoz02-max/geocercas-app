# Local reproduction only. Starts one isolated PostgreSQL container with no network or ports.
param([Parameter(Mandatory=$true)][string]$PythonPath,[Parameter(Mandatory=$true)][string]$EvidenceDirectory)
$ErrorActionPreference='Stop';$container='geofield-stage1d-local'
docker inspect $container 2>$null | Out-Null;if($LASTEXITCODE -eq 0){throw 'Existing task container: inspect it before removal'}
New-Item -ItemType Directory -Force $EvidenceDirectory | Out-Null
$repository=(Resolve-Path (Join-Path $PSScriptRoot '../../..')).Path
function Check([string]$label){if($LASTEXITCODE -ne 0){throw $label}}
try{
 docker run -d --name $container --network none -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine | Out-Null;Check 'Container failed'
 for($attempt=0;$attempt -lt 30;$attempt++){docker exec $container pg_isready -U postgres 2>$null | Out-Null;if($LASTEXITCODE -eq 0){break};Start-Sleep -Milliseconds 500}
 foreach($file in @('operations-stage1a/local-bootstrap.sql','operations-stage1a/applied.sql','operations-stage1b/local-bootstrap.sql','operations-stage1b/proposed.sql','operations-stage1b-conflicts/proposed.sql','operations-stage1c/applied.sql','operations-stage1d/local-storage-bootstrap.sql','operations-stage1d/proposed.sql')){Get-Content -Raw (Join-Path $repository "supabase/preview-releases/$file") | docker exec -i $container psql -X -q -U postgres -v ON_ERROR_STOP=1;Check "SQL failed: $file"}
 $base=(Get-Content -Raw (Join-Path $repository 'supabase/preview-releases/operations-stage1c/local-tests.py')).Replace("C='geofield-stage1c-local'","C='geofield-stage1d-local'")
 $fixture=Join-Path $EvidenceDirectory 'base-fixtures.py';Set-Content -Encoding utf8 $fixture $base
 $result=& $PythonPath $fixture;Check '1C regression failed';$result | Set-Content -Encoding utf8 (Join-Path $EvidenceDirectory 'stage1c-results.json')
 $result=& $PythonPath (Join-Path $PSScriptRoot 'local-tests.py');Check '1D metadata tests failed';$result | Set-Content -Encoding utf8 (Join-Path $EvidenceDirectory 'stage1d-results.json')
 $result=& $PythonPath (Join-Path $PSScriptRoot 'local-device-tests.py');Check 'Device chronology tests failed';$result | Set-Content -Encoding utf8 (Join-Path $EvidenceDirectory 'device-results.json')
 Write-Output 'Passed: stage 1C regression, photo metadata and device chronology checks.'
}finally{docker rm -fv $container 2>$null | Out-Null}
