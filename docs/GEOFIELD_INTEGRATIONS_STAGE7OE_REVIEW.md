# 7O-E — Reconcile source CSV and imported batch

Prepared locally 2026-12-13. No SQL, new endpoint, business writes, publication or real pilot.

Reuses the valid local six-column CSV review and a selected confirmed import receipt. Explicit reconciliation re-reads existing batch detail with current authenticated manager permissions, validates org/current actor context and immutable request hash, then compares locally. Does not transmit raw file, notes or local row contents during reconciliation. Does not require current orders to remain open: this is historical comparison, not authorization to import again.

Separates raw reviewed-file SHA-256 versus client-declared source hash retained at import, and normalized content/order comparison. Only both matching yields an exact match message. Source hash is declared, not independent certification of an external provider or origin. Formatting/BOM/delimiter changes can change file hash without changing normalized values. Quantities use exact strings: 1 and 1.00 intentionally differ in this comparison, without claiming a mathematical quantity change. No conversions/totals across units.

Compares records by case-sensitive external_id, reports missing-from-file, absent-from-batch, changed and matching counts; changes include record order, order/unit, exact quantity, normalized declared timestamp and verbatim note. Every difference retained, max500 rows per side /1000 missing+extra items. No truncation. Unicode/notes rendered as React text. Red differences and separate file/batch values; stable canonical field names match input template. ES/EN/FR. Original valid CSV must be reviewed first; action disabled without it. Source/file/identity changes, offline and subsequent actions clear stale results; aborted or denied reads cannot show a match. No automatic RPC on file selection.

58 targeted checks passed. Local checks cover hash-only changes, each changed field, missing/extra/reordered records, large exact decimals, invalid/foreign context and complete maximum batches; UI verifies GET-only fresh access, no file-row transmission, invalidation and denied access. Existing CSV preflight/export regression and Preview build included. Positive real Preview read-only pilot remains pending.

## Proposed bounded pilot

Publish exact delivery commit to preview. Existing Test Limite Org batch 8196dd87-652a-4aa3-b1bf-dfcf281c6841 and outputs/GEOFIELD_INTEGRATIONS_STAGE7OC_PREVIEW_PILOT.csv. Review original file locally, select batch from history, reconcile and verify hash/data match. Review a locally modified copy (note only), reconcile same batch and verify changed note/hash with original server receipt intact. No new import, POST, report execution, location, SQL, APK, cron or Production changes. Compare source/import counts after pilot. Publication authorization remains separate.
