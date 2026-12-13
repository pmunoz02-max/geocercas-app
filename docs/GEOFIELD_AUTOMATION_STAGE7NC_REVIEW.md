# 7N-C — Internal report inbox, HTTP and interface

Prepared 2026-12-13. Local implementation verified; NOT applied, published or piloted remotely.

## Behavior

Productivity includes an explicit-load Received/Sent inbox. Both use descending assignment time/ID keyset pages of 25. Details are visible only to the current sender or recipient. A current owner/admin in BOTH membership sources is required; the assignment grants no file access. Recipient pages contain eligible same-organization manager IDs only. Acknowledgement status is live when each page is read; pagination is not a frozen snapshot.

Select an existing verified artifact in report history with **Assign internally**, load recipients, review and confirm. The client reads its current manifest again before review; the transactional 7N-B RPC checks recipient and artifact digest at write time. No report is generated, no external delivery occurs and no automatic download runs. Existing manual verified downloads remain in report history.

Only the recipient may review and declare an acknowledgement. An acknowledgement is a declaration, not evidence of human reading or byte download. Both operations use one durable IndexedDB pending slot per organization/user, reserved before POST. Recovery first performs GET of the original UUID; only a 404 permits POST of the SAME body/UUID. Confirmed commands are archived locally and retained through logout; archives are GET-only. No tokens or receipt payloads are stored in this journal. It is recovery storage, not an offline submission queue.

## HTTP / database

`/api/report-deliveries` is routed through the existing single Hobby endpoint. GET supports inbox/sent/detail/recipients/operation. POST supports assignment and declared acknowledgement via the installed 7N-B functions. The server derives identity from bearer authentication, rejects actor/context overrides and Android runtime, validates closed schemas, uses bounded timeouts and rechecks identity after SQL before returning any receipt. Unknown write outcomes preserve the same-operation recovery hint.

The new SQL installs two service-only SECURITY DEFINER read functions with empty search_path, UTC, bounded lock/statement timeouts and current authorization. Direct tables remain closed. Adds a sender/time/ID index for sent pagination. Rollback drops only these two read functions and the new index; all immutable assignment/ack history remains.

Exact reviewed SQL: `outputs/GEOFIELD_AUTOMATION_STAGE7NC_REVIEW.sql`
SHA-256: `68fdc1e2d42a0fe6d3ce03fa278e298c202df5a50c78ed0e191ee9be0099e75f`
Migration: `20261213203505_automation_internal_delivery_read_stage7nc_preview.sql`.

## Verification and limits

29 native PostgreSQL 17 checks cover page boundaries/order, no overlap, nonparticipant hiding, both memberships, service-only execute, rollback/reapply preserving rows. Native source artifact/execution tables are MINIMAL SYNTHETIC INTERFACES, not a full file lifecycle test. The temporary database is dropped and server stopped after verification.

90 unique Vitest checks pass (final HTTP-only rerun after correcting its test Preview environment; other suites unchanged). Vitest covers HTTP actor/role/response guards, request deadlines, exact operation recovery, IndexedDB/logout preservation, scope isolation, no resend after errors, acknowledgement eligibility and UI account changes. Vite Preview build passes. Chrome local narrow-layout review used clearly labelled SIMULATED LOCAL DATA and mock transports; it was not an authenticated pilot.

Evidence: `outputs/GEOFIELD_AUTOMATION_STAGE7NC_NATIVE_RESULTS.json`, `...7NC_TESTS.json`, `...7NC_HTTP_FINAL_TESTS.json`, `...7NC_VERIFICATION.json`, `...7NC_BUILD.log`.

## Proposed authenticated pilot (pending explicit deployment authorization)

Only Supabase Preview `mujwsfhkocsuuahlrssn`, Test Limite Org `5500b0ab-fa37-4232-89ae-31d70ccc56a9`, existing owner `pruebatugeo@gmail.com`. Read a completed existing artifact from history, assign it to the SAME account once, verify inbox and sent detail, declare one acknowledgement, reload and recover both original receipts through archived commands. Preserve both immutable records. Capture pre/post counts; existing jobs, executions and artifacts must remain unchanged. No report execution, location, external messages, new recipient permissions, Production, APK, cron or billing changes.

Application/publication and the authenticated pilot are pending; previous approvals covered only 7N-A/7N-B exact SQL.
