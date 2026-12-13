# 7O-B — Current CSV reference and permission validation

Prepared locally 2026-12-13. No remote SQL or publication performed for this increment. Continues 7O-A local-format preflight; this is NOT an import writer.

## Contract and behavior

An explicit **Validate references and permissions** action is available only after every CSV record passes local format validation. It sends only organization ID, raw-file SHA-256 and bounded rows containing record number/order UUID/unit UUID/exact quantity. No file upload, notes, declared date, external identifier or automatic submission. Maximum 500 rows, 120000-byte request; closed schemas on client/HTTP/SQL.

Current Auth owner/admin identity is derived server-side and revalidated after the RPC. SQL requires current active organization and owner/admin in BOTH membership sources, and Operations enabled. Runtime/Android, actor overrides, wrong environment/project and unauthorized users are rejected. New endpoint routes through the existing Hobby function: POST /api/csv-reference-validation. No-store/private, strict content type/size, bounded deadlines/abort, sanitized errors. POST is validation only, with no write operation or persisted receipt.

New service-only RPC `validate_operation_csv_references(uuid,uuid,text,jsonb)` uses existing private authorization, empty search_path, UTC and 2s lock/15s statement timeouts. It reads all order/unit rows in ONE joined source SELECT/snapshot. Other-organization references are indistinguishable from nonexistent references. No tables, policies or business-function changes.

Problems per row: order_unavailable, unit_unavailable, order_not_open (only ready/in_progress pass), unit_inactive, unit_mismatch, unit_precision. Exact quantity strings remain unchanged. Insignificant trailing zeros do not exceed precision (1.230000 fits a 2-decimal unit); meaningful extra decimals reject, with no rounding or conversion. Response echoes the reviewed fields, source hash and current order version/status/unit plus unit precision/active state; client recomputes expected problems and rejects missing, reordered, foreign-context or inconsistent rows/counts. Versions remain text.

UI separates local format counts from reference counts, shows server query time locally, and red row errors. File change, delimiter change, new review, clear/close, offline or identity switch invalidates the server result. No cached authorization token, reservation or promise that future source state is unchanged. No import button. Participant/session/capture-time rules, duplicate ledger across files, audited idempotent write and transactional revalidation remain future import requirements.

## Reviewed SQL

Local migration: `20261213212753_operations_csv_reference_validation_stage7ob_preview.sql`.
Exact output: outputs/GEOFIELD_INTEGRATIONS_STAGE7OB_REVIEW.sql
SHA-256: `bcf7af49054d820f49f60b6cbf02f23003fb1bc2d8df007a0e41f0a8f4b0e1dd`.
Rollback drops ONLY the new reader function, preserving all business/history rows.

## Verification

24 native PostgreSQL17 checks pass, including both membership requirements, service claims, denied anon/authenticated/tracker, module disable/revocation, foreign-as-missing references, order state, inactive/mismatched units, precision/trailing zeros, 500/501 rows, malformed payloads, source fingerprints and rollback/reapply. Fixtures use minimal synthetic source interfaces with exact live column names and actual 6I-A/B authorization migrations; not a full business writer test. Temporary database dropped and local server stopped.

83 JS/React/HTTP tests pass, including actual native-response contract, exact request fields, re-auth denial, identity hints, size/schema errors, client deadlines, router, no automatic validation, clearing late results and existing CSV parsing. Preview build and Chrome simulated local-server UI review pass. No authenticated positive remote RPC/HTTP pilot yet.

Evidence: outputs/GEOFIELD_INTEGRATIONS_STAGE7OB_NATIVE_RESULTS.json, GEOFIELD_INTEGRATIONS_STAGE7OB_TESTS.json, GEOFIELD_INTEGRATIONS_STAGE7OB_BUILD.log, GEOFIELD_INTEGRATIONS_STAGE7OB_DELIVERY_BUILD.log. Native interface/response fixture is synthetic.

## Proposed Preview pilot (pending authorization)

Apply exact read SQL only in mujwsfhkocsuuahlrssn; publish exact delivery commit only to preview. Existing owner/Test Limite Org. File outputs/GEOFIELD_INTEGRATIONS_STAGE7OB_PREVIEW_PILOT.csv uses existing in-progress order 0824d7b4-258b-46c1-8c40-4bfd7b6e4939, completed order 93704fc5-b96c-4775-948f-c88059c7a95b and active 0-decimal unit cd21fa1a-1711-41d8-82f0-c725122edbe3. Three format-valid records should produce 1 reference-valid, 1 precision error, 1 closed-order error. Explicitly send only reference validation fields to Preview, clear result, compare before/after orders/units/progress fingerprints. No new records, imported quantities, location, report generation, external provider sending, APK, cron, Production or billing changes.

Prior authorization covered 7O-A local-only publication/pilot; this new read SQL and published validation endpoint require their own exact approval. Provider/scale integration remains unverified.
