$ErrorActionPreference = 'Stop'
$testPaths = @(
 'src/test/operations-historical-json.fix02g4c5c4.test.js',
 'src/test/operations-reconciliation-c3c01.test.js',
 'src/test/operations-reconciliation-validation.fix02g4c5c3c.test.js',
 'src/test/operations-reconciliation-validation.fix02g4c5c3b2.test.js',
 'src/test/operations-reconciliation-validation.fix02g4c5c3b1.test.js',
 'src/test/operations-reconciliation-validation.fix02g4c5c3a.test.js',
 'src/test/operations-reconciliation-validation.fix02g4c5c3.test.js',
 'src/test/operations-reconciliation-identity.fix02g4c5c2.test.js',
 'src/test/auth-router-boundary.fix02g4c5c1.test.js',
 'src/test/operations-api.test.js',
 'src/test/operations-execution-api.test.js',
 'src/test/forms-api.test.js',
 'src/test/operations-routing.test.js',
 'src/test/forms-routing.test.js',
 'src/test/operations-reconciliation-endpoint.fix02g4c5c5.test.js'
)
Push-Location (Resolve-Path (Join-Path $PSScriptRoot '../../..'))
try {
 & npm test -- @testPaths --reporter=default --reporter=json --outputFile=supabase/verification/operations_reconciliation_fix02g4c5c6/vitest-1337.json
 $testExit = $LASTEXITCODE
} finally { Pop-Location }
exit $testExit
