# 7N-D — Verified download directly from the internal inbox

Prepared locally 2026-12-13. Not published or piloted remotely yet. Closes the remaining direct file-access gap after 7N-C; no new schema or HTTP route.

## Behavior

The assignment detail now offers **Download and verify file** in ES/EN/FR. The user explicitly requests the download. Loading inbox/detail, reading a receipt or receiving an assignment never downloads automatically. A declared acknowledgement remains a separate action; download neither creates nor modifies it.

The client reuses existing authenticated GET endpoints only:
1. Read assignment detail again for the current sender/recipient in the current organization.
2. Read the existing private artifact manifest through the existing authenticated report API.
3. Compare artifact ID, format, byte size, SHA-256, source SHA-256 and verification timestamp to the immutable assignment.
4. Download using the existing private worker GET (never worker POST/run). Existing verification checks advertised MIME/digest/size and hashes the actual received bytes.
5. Re-read participant detail after consuming bytes, before offering a local file. Any revoked access, mismatched assignment, manifest conflict, corrupt bytes or abort suppresses local file creation.

The command journal and acknowledgement APIs are not called. Existing server role checks, private bucket checks and artifact access are unchanged. Assignment grants no permissions. The successful UI state means verified bytes and a browser download started, not proof that the user saved/read the file. No new audit event claims a physical download. Cross-realm ArrayBuffers are recognized by the intrinsic byteLength getter rather than instanceof; plain objects cannot pass this check.

## Verification

116 Vitest checks in four suites pass, covering current participant, scope/manifest mismatch, real byte corruption, missing file, revocation before/after bytes, abort, identity change, UI save gating, no journal write/acknowledgement, and existing report history/worker regressions. Preview build passes. Chrome narrow-container review used explicitly simulated local data; download and acknowledgement controls are separate and visible. No simulated file was downloaded in that visual review.

Evidence: outputs/GEOFIELD_AUTOMATION_STAGE7ND_TESTS.json and GEOFIELD_AUTOMATION_STAGE7ND_BUILD.log. A final delivery build is also recorded in GEOFIELD_AUTOMATION_STAGE7ND_DELIVERY_BUILD.log.

## Pending authorized deployment and real pilot

Publish the exact delivery commit to preview, then in Test Limite Org read the already-existing 7N-C self-assignment ea751a89-7e5a-4b2c-81ad-da305717723f. Download its existing CSV through the new button; inspect saved byte size 2041 and SHA-256 a6229f8a11d1da27b379029418618c42c6a4e03eff6db3a6161077529f673ec7. Confirm immutable assignment/acknowledgement and job/execution/artifact counts and hashes remain unchanged. No new records, location, report generation, external sending, cron, Android update, Production or billing change.

No SQL migration is needed. Publication of this new commit is not covered by the prior exact afd56b3 publication authorization. Real download remains unverified until that pilot.
