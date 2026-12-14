# 7O-C — Audited external CSV declarations

Prepared locally 2026-12-13. No remote DDL, publication or real import performed.

## Destination and guarantees

CSV lacks person/session attribution. Import therefore creates immutable external declarations linked to existing orders and units, not work_progress_entries, approved progress or productivity. No invented attribution. Explicit stable source_code namespaces external IDs. Maximum 500 rows; atomic all-or-nothing batch. Exact positive decimals, declared timestamps and notes preserved. Current manager membership, enabled Operations, open same-org orders, active matching units, precision and reviewed source versions are revalidated transactionally.

Shared Operations advisory lock precedes organization/order/unit locks. Same operation UUID + same original actor and exact plan returns original receipt; changed command conflicts. Duplicate source/file hash or source/external ID rejects new batches. Current access remains mandatory for recovery. Raw file hash is client-declared; server independently hashes the authenticated request plan. No raw file upload or independent proof of raw-file hash.

Two RLS tables, no direct client/service privileges, service-only definer RPCs with empty search_path/timeouts; immutable batches/rows retain actor, source, hashes, source versions and server reception. Freeze update/delete/truncate. Rollback refuses nonempty history. Reads support original-operation recovery, batch detail and descending keyset pages of 25.

HTTP uses existing authenticated router, strict closed payloads, bounds, Preview guard, current actor derived server-side and rechecked after RPC. Unknown outcome retains same operation for recovery; errors sanitized. Browser IndexedDB reserves exact command before POST, preserves pending and archived commands after logout, and performs GET recovery before retrying identical POST only on not-found. Local archive never cancels a committed batch. ES/EN/FR review, red errors, receipt, local reception time and batch history. No background retry, Android or offline import.

## Reviewed SQL

Migration: supabase/migrations/20261213214524_operations_external_csv_import_stage7oc_preview.sql
Exact output: outputs/GEOFIELD_INTEGRATIONS_STAGE7OC_REVIEW.sql
SHA-256: b4cda79f140a9581a6779c2356a7731d6cbb39ccd911cc664e752da47baded52
Rollback: supabase/verification/operations_external_import_stage7oc_rollback.sql

## Verification

62 native PostgreSQL17 checks passed: authorization, closed privileges, immutability, exact receipt/replay, revoked access, changed sources, duplicate operations/files/IDs, concurrent sessions and lock order, rollback/reapply, 500/501 rows, history pagination and unchanged source/progress fingerprints. Minimal synthetic source interfaces with actual authorization migrations; not a full legacy-writer integration test. Temporary database dropped and PostgreSQL stopped.

162 JavaScript/React/HTTP tests passed, including prior CSV/reference regression suites, native-response contract, router, command durability, recovery, stale context and changed-reference rejection. Preview build passed. Chrome local UI review used explicitly labelled simulated data/server; no real import. Evidence: outputs/GEOFIELD_INTEGRATIONS_STAGE7OC_NATIVE_RESULTS.json, GEOFIELD_INTEGRATIONS_STAGE7OC_TESTS.json and build logs. Authenticated Preview import remains pending.

## Proposed bounded Preview pilot

Apply exact SQL exclusively in mujwsfhkocsuuahlrssn and publish exact delivery commit to preview. Test Limite Org 5500b0ab-fa37-4232-89ae-31d70ccc56a9, current administrative account. Import one synthetic external declaration from GEOFIELD_INTEGRATIONS_STAGE7OC_PREVIEW_PILOT.csv under source piloto_7oc, quantity 1, existing active order/unit. Reopen and recover original receipt; verify duplicate prevention and unchanged operational progress. Preserve batch/history. No operational progress, reports, location, Production, APK or cron changes. New SQL/publication/import authorization required; prior 7O-B approval covered read validation only.
