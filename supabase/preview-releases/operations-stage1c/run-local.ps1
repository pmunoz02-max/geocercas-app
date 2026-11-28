param([Parameter(Mandatory=$true)][string]$PythonPath,[Parameter(Mandatory=$true)][string]$EvidenceDirectory)
$ErrorActionPreference='Stop'
$pg='geofield-stage1c-local'; $rest='geofield-stage1c-rest'
foreach($container in @($pg,$rest)){docker inspect $container 2>$null | Out-Null; if($LASTEXITCODE -eq 0){throw "Container already exists: $container. Inspect it before removal."}}
New-Item -ItemType Directory -Force -Path $EvidenceDirectory | Out-Null
$repository=(Resolve-Path (Join-Path $PSScriptRoot '../../..')).Path
function Check([string]$label){if($LASTEXITCODE -ne 0){throw $label}}
function LoadSql([string]$file,[string]$database='postgres'){
 Get-Content -Raw (Join-Path $repository $file) | docker exec -i $pg psql -X -q -U postgres -d $database -v ON_ERROR_STOP=1
 Check "SQL failed: $file"
}
try {
 docker run -d --name $pg --network none -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine | Out-Null; Check 'Postgres start failed'
 $ready=$false
 for($attempt=0;$attempt -lt 30;$attempt++){docker exec $pg pg_isready -U postgres 2>$null | Out-Null;if($LASTEXITCODE -eq 0){$ready=$true;break};Start-Sleep -Milliseconds 500}
 if(-not $ready){throw 'Postgres not ready'}
 $sqlFiles=@('operations-stage1a/local-bootstrap.sql','operations-stage1a/applied.sql','operations-stage1b/local-bootstrap.sql','operations-stage1b/proposed.sql','operations-stage1b-conflicts/proposed.sql','operations-stage1c/proposed.sql')
 foreach($file in $sqlFiles){LoadSql "supabase/preview-releases/$file"}
 $result=& $PythonPath (Join-Path $PSScriptRoot 'local-tests.py');Check 'SQL integration tests failed';$result | Set-Content -Encoding utf8 (Join-Path $EvidenceDirectory 'sql-results.json')
 docker run -d --name $rest --network "container:$pg" -e PGRST_DB_URI=postgres://postgres@127.0.0.1:5432/postgres -e PGRST_DB_ANON_ROLE=anon -e PGRST_SERVER_HOST=127.0.0.1 -e PGRST_JWT_SECRET=geofield-stage1c-local-only-secret-00000000 public.ecr.aws/supabase/postgrest:v14.1 | Out-Null;Check 'PostgREST start failed'
 Start-Sleep -Seconds 2
 $result=& $PythonPath (Join-Path $PSScriptRoot 'local-postgrest-smoke.py');Check 'HTTP integration tests failed';$result | Set-Content -Encoding utf8 (Join-Path $EvidenceDirectory 'http-results.json')
 $result=& $PythonPath (Join-Path $PSScriptRoot 'local-extra-tests.py');Check 'Extra tests failed';$result | Set-Content -Encoding utf8 (Join-Path $EvidenceDirectory 'extra-results.json')
 # Validate empty rollback against the same database/schema after rolling fixture mutations back by dropping only the task database.
 docker rm -f $rest | Out-Null;Check 'PostgREST stop failed'
 docker exec $pg dropdb -U postgres postgres;Check 'Local database reset failed'
 docker exec $pg createdb -U postgres postgres;Check 'Local database recreation failed'
 # Roles are cluster scoped; stage 1A bootstrap creates them again.
 'DROP ROLE anon; DROP ROLE authenticated; DROP ROLE service_role;' | docker exec -i $pg psql -X -q -U postgres -v ON_ERROR_STOP=1;Check 'Local roles reset failed'
 foreach($file in $sqlFiles){LoadSql "supabase/preview-releases/$file"}
 LoadSql 'supabase/preview-releases/operations-stage1c/rollback-empty.sql'
 $count="SELECT count(*) FROM pg_class WHERE relnamespace='public'::regnamespace AND relname IN ('work_execution_sessions','work_progress_entries');" | docker exec -i $pg psql -X -qAt -U postgres -v ON_ERROR_STOP=1
 Check 'Rollback query failed';if($count.Trim() -ne '0'){throw 'Empty rollback did not remove new tables'}
 LoadSql 'supabase/preview-releases/operations-stage1c/proposed.sql'
 '{"empty_rollback":"passed","reapply_after_empty_rollback":"passed"}' | Set-Content -Encoding utf8 (Join-Path $EvidenceDirectory 'rollback-results.json')
 Write-Output 'Passed: 52 SQL, 7 HTTP, 9 additional checks, empty rollback and reapply.'
} finally {
 docker rm -f $rest 2>$null | Out-Null
 docker rm -fv $pg 2>$null | Out-Null
}
