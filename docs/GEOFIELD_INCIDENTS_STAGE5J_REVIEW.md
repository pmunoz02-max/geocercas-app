# 5J — Corrective action follow-up indicators

Prepared locally2026-12-13. First functional increment toward the pending incident follow-up/resolution indicators identified in5H: complete per-incident corrective-action summary. Not an incident-resolution-time report or a global dashboard. No SQL, API contract, permissions, business writes, Android/offline or remote publication changes.

## Source and consistency

Explicit administrative web query inside existing corrective-action detail; no new reads on mount. Existing actionRequest enforces web manager context and validates every service page's organization, user, incident, row types and ascending UUID cursor. Reads every page up to1000actions, then reads them again; mismatched ID/version/status/due/finish/update/responsible signatures reject whole result. No silent duplicate suppression, partial totals or fallback. Total90s deadline and abort/context checks. Existing single-action editor/list behavior unchanged. Source edit/refresh invalidates summary by parent loaded row IDs/versions and incident version; disabled/offline/unmount/cancel clears result and suppresses late output. No new service credentials or permissions in browser.

The collection is checked between enumerations, not a single transactional snapshot and not live monitoring. All rows are current action states with stored final timestamps, not reconstruction of old due-date versions. Historical due-date changes are not assessed against the old deadline.

## Meaning

States pending/in_progress/completed/cancelled partition all actions. Open=pending+in_progress. Open buckets: overdue when current due_at strictly before explicit reference time; not overdue includes exact equality/future; no due date separate. Completed buckets: on-time when stored finished_at<=current due_at; late when greater; no deadline separate. Cancelled are excluded from these completion buckets. No deadline is unknown, never inferred to be on-time. Finish time must lie between creation/update. Without-responsible count includes all states.

Completion%=completed/(total-cancelled), rounded2decimals. Empty/all-cancelled denominator is not calculable, not0%. No averages of worked hours, SLA certification, treatment-effectiveness claim or automatic incident closure. Device-clock reference captured explicitly after complete read; labelled client_clock_declared and shown UTC/local. Wrong device clock can affect open overdue classification; no action or sanction follows from this calculation. Stored completion/deadline comparison uses server-persisted timestamps.

Summary CSV is derived from the same complete snapshot,14metric rows/11columns with org/incident/read-user, explicit client reference UTC/local/zone/basis and denominator. Includes no notes, person names, coordinates, incident titles, photos or signed links. CSV export performs no further read/write, like existing report exports; query again to refresh. Counter partition/range/percentage validation precedes export. ES/EN/FR, red errors and cancel controls.

## Verification and proposed pilot

127 targeted checks passed. Pure/UI/legacy actions API/editor regressions cover partitions, microsecond deadline boundaries, no-deadline/empty/all-cancelled states, invalid rows/times/scopes, multi-page complete reads, source-change/revocation/aborts,1000limit, CSV metadata and locale parity. Preview build passed. Local fixtures are synthetic. Live metadata-only read found two existing actions on incidentf1721842-7c27-44f9-bf45-f29e29842ce5 in Test Limite Org: one completed/one cancelled; terminal timestamps compatible. No incident state or data modified.

Proposed authenticated read-only Preview pilot: publish exact delivery commit, open that existing incident as manager, query full indicators, compare counts/deadline buckets with its two existing actions and download physical summary CSV. No new actions, edits, incident transitions, location, report worker, SQL, cron, APK or Production changes. Exact publication/pilot authorization pending. Positive open-overdue remote sample is not present in this existing pilot and remains covered locally rather than creating extra records.
