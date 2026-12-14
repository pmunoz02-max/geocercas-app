# 7O-D — External import receipt CSV

Prepared locally, 2026-12-13. No SQL, new endpoint or remote publication. Completes the reconciliation/export side of 7O-C without converting declarations into operational progress.

The confirmed receipt offers an explicit CSV download. Before exporting, it re-reads the same batch through the existing authenticated detail endpoint, validates its closed schema and organization/current-user context, and checks the immutable request hash against the selected receipt. A denied, malformed, changed or aborted read cannot download. Current manager authorization is enforced server-side; no stored command substitutes for permission. No POST, import or report worker execution.

One rectangular UTF-8 BOM CSV, one row per declaration, stable machine headers. Includes organization/batch/operation/actor/source, client-declared source-file hash (not independent raw-file verification), server request hash, reception UTC/local/zone, row/external/order/unit IDs, exact declared quantity string, declared capture UTC/local, note and historical order version/unit precision. No conversions, sums, approvals or monetary fields. CSV is a derived receipt, not the six-column input template; not reimportable as-is. Excel users are advised to import identifiers/quantities as text. Quoting handles quotes/commas/newlines; formula protection covers whitespace-prefixed formula notes. Exports every validated receipt row, max500; no silent truncation.

ES/EN/FR labels aligned. Parent preflight wording now distinguishes validation from the authoritative saved batch receipt; it no longer claims that no import occurred while a receipt is displayed.

## Verification and limits

43 targeted pure export, React recovery/export and CSV preflight regression checks passed; Preview build passed. Tests verify exact large decimals, all500rows, Unicode/quotes/multiline notes, formula injection, corrupt/foreign receipt rejection and no download on access failure. Existing receipt validation and detail HTTP security unchanged. Real authenticated CSV download remains pending authorization/publication.

## Proposed read-only Preview pilot

Publish delivery commit after local verification. Current administrative session, Test Limite Org, existing batch 8196dd87-652a-4aa3-b1bf-dfcf281c6841. Recover original receipt, download CSV and compare physical file with its one stored declaration and original hashes. No new import/batch/rows, SQL, location, report generation, APK, cron or Production changes.
