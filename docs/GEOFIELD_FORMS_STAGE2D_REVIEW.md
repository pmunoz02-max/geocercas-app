# 2D — Consolidated confirmed form responses CSV by order

Prepared locally 2026-12-13. Closes the Phase2 paginated, multiversion response-export gap beyond existing single-response CSV. No SQL, API endpoint, permissions, offline queue or Android changes. No publication or real download performed.

## Behavior and contract

Administrative web control inside Forms, after selecting an order; hidden for tracker/native sessions. Explicit action only, no reads on mount. Uses existing authenticated GET forms responses pages and response detail. Requires manager=true on both complete list enumerations; detail responses must match org/order, original version/actor/assignment/schema/answers hashes and capture/reception metadata. Each version must be published/retired with valid original definition/answers. No catalog labels or latest definition substituted. Current RPC permissions still apply to every read. No service key or new privilege in browser.

Bounded to 200 responses, pages of100, 8,000,000 UTF-8 bytes and120seconds total. UUID cursor descent, duplicate IDs and cursor continuity checked. Any missing/failed/malformed/foreign detail, revoked manager access, additions/removals or changed summary in closing list stops the whole export. No partial download. Sequential detail reads limit load; list is read again after collection. This is an immutable-response collection checked between two enumerations, not a single database transaction/snapshot or perpetual access guarantee. Final permissions are checked at final enumeration time. No independent recomputation of stored database hashes claimed. Cancel/offline/scope/disabled/unmount changes suppress late downloads and further reads; existing in-flight GET may finish because legacy transport has its own timeout.

UTF-8 BOM rectangular CSV with23 stable headers, one row per question including hidden/missing/null states. Response blocks sorted by server reception newest first, including microseconds and deterministic UUID tie break. Original form/version/field IDs and historical labels, schema/answer hashes, author/assignment, capture declared UTC/local and reception UTC/local/zone. Stored answer_json preserves 0/false/null, option IDs, photo UUID manifests and location objects; quantity fields include their original unit ID/symbol. Numeric values use the existing forms JSON numeric contract, not an invented arbitrary-precision quantity type. No totals, conversions, approvals or operational progress. No photo bytes, Storage paths or signed private links; existing declared coordinates may appear in answer_json. Output is a receipt/response report, not an import template. Excel identifiers should be imported as text; spreadsheet formula protection covers whitespace-prefixed labels. No HTML rendering of answer values.

ES/EN/FR help, action, cancellation and red errors. Empty orders show a message, no misleading empty data file. Failed exports retain all server/offline data intact. Existing single-response download remains available.

## Verification

59 targeted pure/React/FormsPanel and dynamic-definition regressions passed. Coverage includes101-row pagination,200 limit rejection, changed enumeration, revoked final permission, crossed org/order/hash/summary, invalid answers, duplicates, cancellation/context switch, empty orders, locale parity, multiversion labels, hidden/missing/null versus explicit0/false, formula labels and GET-only transport. Preview build passed. Live metadata-only inspection confirmed existing response/version field names and8 Test Limite Org responses; no answer contents exported during preparation. Synthetic interface fixtures do not replace a positive authenticated browser download pilot.

Evidence: outputs/GEOFIELD_FORMS_STAGE2D_TESTS.json and build logs.

## Proposed read-only Preview pilot

Publish exact delivery commit to preview. Administrative existing Test Limite Org, order0824d7b4-258b-46c1-8c40-4bfd7b6e4939 (PRUEBA2B-FORMULARIOS). Download existing confirmed collection (currently8responses), verify physical CSV rows, version identities and JSON0/false/time fields against existing records. Includes previously stored answers; no new answers, photo download, GPS capture/transmission, SQL, report worker, APK, cron or Production change. Publication and authenticated download need exact authorization. All financial/physical/global-UX deferred scopes unchanged.
