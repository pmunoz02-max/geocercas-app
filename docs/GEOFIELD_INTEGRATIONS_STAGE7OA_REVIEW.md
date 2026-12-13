# 7O-A — Local preflight of external CSV files

Prepared locally 2026-12-13. Continues the integration gap in master-plan phase 7 and the external production/scale-adapter gap in the original functional comparison. This is a bounded local file-review deliverable, NOT a completed data import or vendor integration. No actual supplier/scale protocol or client dataset has been supplied.

## Delivered behavior

A collapsed **Review external CSV** section in Productivity, under the existing Preview web owner/admin page guard. ES/EN/FR. User selects comma/semicolon, downloads a static UTF-8 header template, chooses a local CSV, explicitly reviews and sees per-record errors in red. File content and review remain in component memory only; no API/SQL/storage/journal/upload is used by this component. Closing, clearing, replacing file, changing delimiter or switching organization/user invalidates the review; late file reads cannot restore a prior scope.

Contract columns, exact order: external_id, order_id, unit_id, quantity, captured_at, note. Limits: 256 KiB / 500 data records / 1000 note characters. Strict UTF-8 decoding, optional BOM, quoted fields/escaped quotes/embedded line breaks, LF/CRLF/CR, explicit delimiter and no guessed header mappings. Blank data records produce errors; none are silently skipped. Oversized files or too many rows reject the review without truncation.

External IDs are case-sensitive, 1–80 ASCII letters/numbers/dot/dash/colon/underscore, beginning with an alphanumeric. Every occurrence of a duplicate is marked, including the first. Order/unit references must have UUID syntax, but their existence, organization, permissions and compatibility are explicitly UNVERIFIED. No lookup or assertion of import eligibility occurs.

Quantities are exact positive decimal strings (up to 12 integer digits / 6 decimals), not floating-point totals. Zero, negative, exponent, decimal comma, nonfinite and ambiguous notation rejected. No automatic unit conversion, approval or addition to productivity. Declared capture must have a real ISO date and offset; it is normalized to UTC with microseconds and never treated as server receipt. Notes render as escaped text. No result CSV export is offered, so formula-like notes are never executed as spreadsheet cells. Raw file SHA-256 identifies the reviewed source, not a server receipt.

## Validation and evidence

49 tests in two files pass: parsing/limits/duplicates/precision/timestamps, UTF-8 rejection, literal HTML notes, no network calls, scope changes, late responses, clear/close, template action and language-key alignment. Preview build passed. Local Chrome UI reviewed with explicitly labelled synthetic data: three records, one format-valid and two invalid (duplicate ID, zero quantity, timezone missing); red errors and clearing verified. Fixture generation was corrected to write exact CRLF bytes rather than Windows-expanded CRCRLF, without changing parser semantics. Table-header contrast adjusted locally.

Evidence: outputs/GEOFIELD_INTEGRATIONS_STAGE7OA_TESTS.json, GEOFIELD_INTEGRATIONS_STAGE7OA_BUILD.log, GEOFIELD_INTEGRATIONS_STAGE7OA_DELIVERY_BUILD.log. Synthetic file: outputs/GEOFIELD_INTEGRATIONS_STAGE7OA_SYNTHETIC.csv. No real customer data used.

## Deployment gate and next boundary

No SQL migration. Exact delivery commit publication and read-only/local-file authenticated Preview pilot remain pending authorization. Proposed pilot: existing owner in Test Limite Org opens this section, downloads the empty template, reviews the provided synthetic three-record file, verifies counts/errors and clears. No business records, uploads, location or report generation.

Actual import remains pending: server-side current-reference/unit/permission validation and a reviewed, idempotent audited batch contract are needed before any business write. This component deliberately has no Submit/Import action. It does not certify a scale, external provider, cross-client data mapping, delivery automation or all of phase 7. Physical GPS/fleet trials, permanent cron activation, economic costs and global UI redesign remain deferred per the user's prior decisions.
