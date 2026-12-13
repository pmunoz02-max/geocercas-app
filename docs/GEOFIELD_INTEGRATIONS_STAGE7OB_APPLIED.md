# 7O-B — Applied and authenticated Preview validation completed

2026-12-13. Exact authorized SQL SHA-256 bcf7af49054d820f49f60b6cbf02f23003fb1bc2d8df007a0e41f0a8f4b0e1dd applied only to mujwsfhkocsuuahlrssn as migration 20261213213909. Commit 77e210e published to preview; Vercel success and new live interface observed.

New validate_operation_csv_references function verified: service_role EXECUTE true, anon/authenticated false, empty search_path, UTC, 2s lock and 15s statement timeout. No new business tables or direct table permissions.

Owner pruebatugeo@gmail.com, Test Limite Org 5500b0ab-fa37-4232-89ae-31d70ccc56a9, used the prepared three-record file. Local format review: 3 valid / 0 invalid. Explicit server validation at 13/12/2026 16:40:22 America/Guayaquil: 1 reference-valid / 2 invalid. Record 2 correctly rejected quantity 1.25 for the existing 0-decimal unit; record 3 correctly rejected a completed order. No quantities were rounded, imported or approved. UI shows query time and warns to revalidate before future import.

Raw-file hash in UI matched 5991d7252040af5d0ffd7e64fb18f861c987c5b812333e640d0f9d53102d4582. Only request fields defined in the published tested client are sent: IDs, quantities, record numbers and hash. Raw CSV, notes, dates and external identifiers remain local. No network payload recording was performed; this statement follows published request builder and contract tests, not a packet trace.

Clear removed server validation and disabled Review until another file selection. Browser left on clean review section. Permission revocation/foreign-reference denial negative cases covered locally; no second web account or live role mutation in this positive pilot.

Before/after: 6 orders, 1 unit, 5 progress entries; exact MD5s unchanged: orders 93922c8f1f163bce621043652e507949, units 8b9a0c57d6bfe21938222c428c3b2400, progress 9c75938eb945a82a6537748c476143b9. No new business records, actual import, location, report generation, APK, cron, billing or Production change.

Evidence: outputs/GEOFIELD_INTEGRATIONS_STAGE7OB_PILOT_RESULT.json. This completes current reference/access validation only. Actual import still needs current participant/context rules, idempotency, audit and transactional source revalidation; this result is not a reservation or write authorization.
