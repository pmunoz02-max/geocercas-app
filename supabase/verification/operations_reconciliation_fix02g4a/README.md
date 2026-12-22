# FIX-02G.4A — Native SQL verification, Preview only

## Delivery

- Installation: `../../migrations/20261221053000_operations_reconciliation_fix02g4a_preview.sql`.
- Read-only inspection: `validate.sql`.
- Rollback: `rollback.sql`; exact signatures, no CASCADE, no data deletion.
- Executable native SQL integration tests: `run-local.py`.
- Evidence from the most recent completed run: `local-results.json` (includes migration SHA-256).

The installation creates four routines only. It uses CREATE, not CREATE OR REPLACE: a signature collision aborts the transaction. Existing tables, constraints, triggers, policies, routines and permissions are not changed. Inherited grants are removed only from the four exact new signatures. Existing overloads remain untouched.

## New RPC contract

`public.read_operations_reconciliation(p_org uuid, p_actor uuid, p_runtime boolean, p_operation uuid, p_action text, p_data jsonb) RETURNS jsonb`

SECURITY DEFINER, STABLE, empty search_path, owned by postgres. Only postgres and service_role have EXECUTE; the three SECURITY INVOKER/STABLE helpers are private to postgres. No table privileges are granted. p_actor and p_runtime must be derived by the trusted backend using the existing Auth/runtime checks. The SQL function is not an authentication endpoint and must never be exposed directly to authenticated/anon. API, UI and Android transport integration are outside this delivery.

The response contains contract_version=1; server observed_at in UTC; scope/org/actor; operation_id/action; request status, reason, exact payload match, original receipt, original ledger created_at and evidence sources; minimal current entity facts; prerequisite observations; warnings; and can_dispatch=false. No events from other actors or arbitrary request listings are returned.

Statuses: confirmed, not_found_as_of, payload_mismatch, evidence_incomplete. Authorization failure raises 42501 before receipt lookup. A missing ledger is a point-in-time lack of evidence, never proof that an operation was rejected or never applied. A missing audit event is reported as a warning, not replaced by an invented event.

p_data is the exact historical SQL payload. Core/crew/execution hashes use the approved C/W/E expressions. For a declared capture the base ledger uses E(p_data - captured_at), the device ledger uses D(p_data), and both records plus session/version/progress/action/timestamp relationships are checked. The device_capture envelope is assembled only from those persisted sources, never from current state or the input clock alone. Present-null captured_at is invalid. review_progress cannot carry captured_at. Capture admission windows are not reapplied to already-confirmed historical requests.

For attach_photo, p_data is the normalized descriptor passed to attach_work_photo: id, progress_id, sha256, mime_type, byte_size, attached_at, location. It is not the HTTP/base64 payload. P hashes this exact descriptor. This RPC neither uploads nor downloads files, creates signed URLs nor recomputes photo byte hashes. The existing asynchronous client receipt validator remains responsible for matching retained bytes to the returned metadata. Storage object presence is a catalog observation only, explicitly labelled catalog_only; it is distinct from historical confirmation.

## Snapshot and authorization

Every routine is STABLE, using the invoking statement snapshot even at READ COMMITTED. Tests invoke the RPC in real READ ONLY transactions and while a concurrent transaction commits entity changes. No SELECT FOR UPDATE/SHARE, advisory lock, writer RPC or data-changing statement is used by these routines. SELECT necessarily uses ordinary PostgreSQL relation access locks; there are no explicit row/advisory locks.

The reader reproduces existing canonical org_members/organization predicates without invoking locking helpers. Core/crew and reviews require owner/admin web. Execution and photos require the original actor, active participant and active linked personal record. Reviews require a different reviewer and preserve the original review authorization. A current archived/completed/reviewed entity or disabled module cannot erase a valid historical receipt. Revoked organization/member/person/participant authorization still prevents reading the receipt. The backend must separately continue validating Auth/runtime token expiry and compatibility memberships, as it already does for writers.

## Prerequisites are observations, not admission

References are checked by exact UUID and organization. Current versions and states are separated from the historical receipt. Unit-code availability is a creation constraint, never a confirmation or automatic remapping of dependent UUIDs. Manager entity facts do not contain notes, people lists, created_by or arbitrary other-actor request data.

Temporal assignment/context rules and any remaining writer validations deliberately retain an unknown outcome (remaining_write_admission). This endpoint is not a second implementation of the full writer, an automatic retry authorization, a remote reconciler, an importer, or a local queue mutator. Inspecting a dependent operation checks its own exact references; the caller cannot request unrestricted recursive entity traversal.

## Running safely

Run from this checkout: `python supabase/verification/operations_reconciliation_fix02g4a/run-local.py <optional-result-json>`.

The script creates a uniquely named postgres:17-alpine container from the cached image (--pull never), network none, no host ports or mounts, tmpfs data, resource limits and a task label. It bootstraps the existing 1A-1E SQL with invented identities, operations and Storage catalog rows. All reads under test use the new RPC; the original writer RPCs generate valid fixtures. No Supabase URL, remote DSN or hosted credentials are accepted. Finally, only the container it created is removed.

Tests cover the 17 actions, all five declared-capture variants, C/W/E/D/P differences, missing versus null and numeric-scale fidelity, missing/invalid evidence, exact unit conflicts equivalent to kg/tm, role/organization/user boundaries and revocation, READ ONLY execution, concurrent locks/snapshots, unchanged existing data/metadata, rollback and reinstall with preserved receipts. Photo tests cover SQL metadata against a synthetic Storage catalog, not the real Storage service or photo uploads.

## Remote restriction

No SQL in this package has been applied to Supabase. Do not use a global db push or apply to Production. Remote installation needs separate approval of the exact installation file, exclusively for Preview mujwsfhkocsuuahlrssn. validate.sql only inspects the new routine catalog. rollback.sql removes only this delivery and preserves all historical data.
