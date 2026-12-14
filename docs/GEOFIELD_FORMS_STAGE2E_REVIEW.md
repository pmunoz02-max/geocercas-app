# 2E — Query and export form responses by version and reception period

Prepared locally 2026-12-13. Extends confirmed per-order export2D with bounded filtering/consultation. No SQL, HTTP contract, permissions, Android/offline, write or remote publication change.

## Behavior

Administrative web Forms export section offers original version selector from the order assignments (historical title/version label and UUID), optional local reception interval, explicit Query responses and CSV download. All versions/no period remain default. Date basis is server reception, not declared capture. From inclusive/to exclusive, compared as canonical UTC with microseconds. Uses existing strict shiftTimeOptions conversion in browser local IANA zone; invalid/nonexistent/ambiguous wall times reject before any API call, never choose a daylight-saving offset silently. Selected version is exact immutable form_version_id, not version number across unrelated forms.

Existing service reads still authorize every GET. Enumerates the complete source list, max1000summaries in100-row pages; filters summary metadata before reading answer details, max200selected/8MB/120s. Both full enumerations must match and retain manager access. Exceeding any limit rejects without partial results/file. A filtered subset can therefore be exported from an order with201–1000responses if selected count<=200. More than1000requires a future server-side query, not a silent cutoff. Parent FormsPanel's historical unfiltered list is unchanged; limits here apply to this new query/export action. No cached permission replaces fresh reads.

Query displays selected/examined counts and response identity/original form/version/local reception. Does not download. Download rereads the filtered collection and, after a prior query, rejects if selected response IDs/schema/answer hashes changed; user must consult again. Filters, scope, disabled/offline/cancel conditions clear old results; rejected reads clear shown collection. Existing in-flight GET may finish after logical cancellation, but cannot download or advance the stale collection.

CSV schema forms_order_responses_v2 adds4columns to original23: filter_version_id, received_from_inclusive_utc, received_to_exclusive_utc, scanned_responses. Bounds/version repeated per question for context; empty cells mean unfiltered. Original answer/definition typing,0/false, units, hidden/missing/null and ordering retained; no approval, conversion or sums. UTF-8 BOM and spreadsheet protections unchanged. Existing declared locations may be exported as answer JSON; no new location capture or transmission. No photo bytes/private signed links.

ES/EN/FR controls/help/errors aligned. Empty filtered selection produces a message, not a misleading empty data file. Version options use assignment snapshots, never latest catalog labels to reinterpret answers.

## Verification and proposed pilot

72 targeted checks passed. Query/CSV/filter/FormsPanel regressions include microsecond boundaries, exact version,201reference subset,1000cap, malformed filters, unchanged GET-only permission checks, query-without-download, stale selection, empty/invalid periods, Guayaquil local conversion and both DST gap/overlap rejection. Existing2D regression suite remains included. Preview build passed; delivery build checked separately before publication.

Proposed read-only authenticated Preview pilot: current administrative Test Limite Org, existing order0824d7b4-258b-46c1-8c40-4bfd7b6e4939 with8responses across3versions. Query version2 (one response) and download filtered CSV, verify original version and filter columns. Test a reception interval with no matches and restore default controls. Preserve all responses; no new answers, SQL, GPS, report worker, APK, cron or Production changes. Exact commit publication/download authorization pending.
