# 5K-B — Publication and authenticated read pilot

2026-12-14 America/Guayaquil. User authorized publication of 8c25518 and read-only verification in Test Limite Org. Pushed exact delivery commit 8c2551883a7f6441f3ad092e4efdf69f4298d025 to preview; Vercel combined status success. No new SQL, business writes or location capture.

Chrome retained the existing administrative session for pruebatugeo@gmail.com and organization 5500b0ab-fa37-4232-89ae-31d70ccc56a9. Developer CDP made same-origin GET requests to the published endpoint, using that session inside the browser. No token, password or refresh token was returned to the transcript or saved. The page DOM, authentication storage and organization were not modified. No new UI is claimed for 5K-B.

Base request HTTP200, Cache-Control no-store/private, schema1/incident_action_report, matching org/user, manager true, server_statement_time as_of 2026-12-14T14:36:04.190225Z. Two existing actions: completed version4 and cancelled version2, both incident f1721842-7c27-44f9-bf45-f29e29842ce5. Summary total2/completed1/cancelled1/open0/completed_on_time1/late0/without_responsible1, denominator1 and completion100%. has_more false, next_id and next_cursor null.

Five filtered reads passed: completed1, cancelled1 (denominator0/percentage null), unassigned1, open_overdue0 and incident2. Five rejection checks passed: unauthenticated401/authentication_required, invalid status400/invalid_request, actor override400/invalid_request, runtime403/forbidden, malformed cursor400/invalid_request. Including the base read, 11 HTTP checks were observed. Real remote data fits one page; multi-page traversal, changed-summary and cursor-account tests remain local synthetic evidence, not a claim of remote multi-page coverage.

Read-only database fingerprints before/after match exactly: incidents4 bcfc8d9a2ed896183975aa3996bc2780; actions2 5afc4c89c957a1a38de6561ec94e4f8d; events6 fe94ecc9cb9e79f681db6f1ca9f2b92a; operations6 3b0d139f172a1692cbb5fb4031367713. Local private evidence outputs/GEOFIELD_INCIDENTS_STAGE5KB_PILOT.json. An extra git ls-remote verification failed due to shell DNS resolution after publication; the successful push and GitHub Vercel status plus live endpoint verification independently establish the published outcome.

5K-B complete. Next 5K-C: supervisory interface and conservative full collection with filters, pagination/restarts and validation of complete reads. No global immutable snapshot is promised. Production, Android, scheduler and billing untouched.
