# 5K-A — Organization-wide corrective action report reader

Prepared locally2026-12-14 America/Guayaquil. Following per-incident indicators5J, prepares consolidated organizational data for a future supervisory screen. No remote DDL, publication, RPC execution or business writes. HTTP and UI remain subsequent5K-B/C.

## SQL and scope

Exact migration 20261214141118_incidents_action_report_stage5ka_preview.sql. Output GEOFIELD_INCIDENTS_STAGE5KA_REVIEW.sql, SHA256a8cc8f681da3ceba4601fe6710c4624bb1f400b5f7d3011dad8ee76e45c25050. One additive public read_incident_action_report(uuid,uuid,jsonb,uuid), SECURITY DEFINER with empty search_path, UTC and configured2slock/15sstatement timeouts. EXECUTE revoked PUBLIC/anon/authenticated and granted only service_role; no new table grants, policies, tables, indexes, helpers, seeds or changes to existing writers. Calls existing incident_triage_private.authorize_manager(...,false): active/unsuspended organization and active manager in both membership sources. Historical read remains permitted when incident capture module is off. Actor must later be derived from verified authenticated HTTP identity, never from caller-provided actor data.

Closed JSON filters (optional keys): incident_id, responsible_id, status, unassigned_only, due_scope. Canonical response fills null IDs/status, false unassigned and all due scope. Unknown keys/types, invalid UUIDs/enums and simultaneous responsible+unassigned reject22023. Status values pending/in_progress/completed/cancelled; due scopes all/open_overdue/open_without_due/completed_late. Filters combine with AND. Foreign incident/responsible IDs reveal no foreign data and return same empty result as absent IDs. No date/author/geofence inference.

Matching actions and incident metadata are selected once into MATERIALIZED CTE; counts and page projection share that data statement snapshot. Qualifying set limited10001; if more than10000 function rejects54000 before returning any partial total. This bounds qualifying source rows, not all possible physical index work; production-scale performance not certified. Summary always covers complete filtered set and ignores page cursor. Ascending UUID keyset100items plushas_more/next_id; no offset or silent deduplication.

Response schema1 kind incident_action_report, org/user/manager, canonical filters, as_of server statement UTC microseconds, time_basis server_statement_time, summary and items. Page contains action/incident IDs and titles/current incident state/version, action state/version (versions as text), historical responsible snapshot, due/finish/create/update metadata. Excludes action descriptions/resolution notes, GPS, photos and signed links. Does not claim incident status equals action completion. No historical incident reconstruction.

Summary retains5J meanings: four states, open and due buckets, completed on-time/late/no-due, unassigned acrossallstates. Completion=completed/(total-cancelled), rounded2decimals; zero denominator null. Open overdue uses due_at<server reference, on-time completion uses finished_at<=current due_at. Current deadline comparison, not reconstruction before deadline edits; not worked time, treatment effectiveness or certified SLA. Server reference replaces client clock for this new report only; existing5J scope unchanged.

Each RPC page has its own source snapshot/reference time. No promise of immutable snapshot across multiple page requests; future HTTP/UI must expose read scope and detect changing summaries/source context rather than asserting a single global historical cutoff. Configured timeouts do not substitute for bounded HTTP cancellation/response validation in5K-B.

## Validation

40 native PostgreSQL17 controls passed. Empty/allunknown percentage, anonymous/authenticated execute denial, tracker/foreign/inactive/revoked/suspended authorization, malformed/null/array filters, state/incident/responsible/unassigned/deadline filters, cross-org hiding, disabled-module history, exact counts/deadline partitions, server reference, source fingerprints, rollback/reapply,212rows paginated withoutduplication, global summary independent of page,10000accepted/10001rejected and narrower filters accepted. Fixed definer settings checked. Initial local tests caught a PL/pgSQL variable/column ambiguity and corrected a harness search_path representation assertion; final SQL passed allcontrols.

Fixtures reproduce reviewed live authorization helper logic with minimal synthetic tables/interfaces; not full legacy triggers or Production workload. No JavaScript/API/UI changes in this increment, so no unrelated build/test expansion. Temporary database dropped in finally; local PostgreSQL stopped. Evidence outputs/GEOFIELD_INCIDENTS_STAGE5KA_NATIVE_RESULTS.json. Rollback drops only new reader function without CASCADE; preserves all action/incident/audit rows.

Current source schema/helper definitions inspected read-only in Preview before writing migration. Official function/security guidance checked: https://supabase.com/docs/guides/database/functions ; changelog https://supabase.com/changelog.md . No SDK/dependency upgrade.

## Next gate

Exact SQL authorization exclusively Preview mujwsfhkocsuuahlrssn. After apply, verify function privileges, current Test Limite Org two-action counts and untouched source fingerprints; no new records or location. HTTP authentication, closed contract validation, pagination coordination, supervisor UI and authenticated browser pilot are future5K-B/C, not delivered or published by this approval.
