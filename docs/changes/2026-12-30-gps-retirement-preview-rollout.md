# GPS retirado — despliegue y cierre Preview

Proyecto mujwsfhkocsuuahlrssn verificado ACTIVE_HEALTHY, rama preview. Preflight correcto: pgcrypto disponible, revisión de ingesta 29ceeab3f8c07a6a8f369491299a5ee8, nueve guards de privacidad, cero orgs 3B/lifecycle habilitadas. Migración f4df321766ac8a69ac24b7848b7f2ef84d899dc475dc6acd3d317e641b03abd8 instalada sin retirar datos.

Verificación posterior: ocho guards de inserción/actualización, uno de recibos y dos de DELETE, tablas privadas con ACL/RLS correctas, cero marcas/decisiones. Comprobación HTTP real de la RPC mediante servicio y runtime existente: 200, gps_withdrawal_check, withdrawn:false, sin recibo de persistencia. No se generaron sesiones ni tokens runtime ni se expusieron hashes de sesión o claves. Los borrados directos de posición/recibo fueron rechazados en una transacción revertida.

Integridad previa: 32435 posiciones canónicas, 17 candidatas, 32418 conservadas con huella 332bb598972ee637896181f779700f19. Cinco legacy con huella 8d15eece77e3d61ca91ad9400618651c; marcador de febrero 860679bc55a948567f11d5964a33fcff. Cero eventos y 17 recibos. No se repitieron las auditorías de clasificación histórica: se utiliza el manifiesto exacto ya acreditado.

Gate HTTP GEOFIELD_GPS_RETIREMENT_ENABLED=true configurado solo para target preview/gitBranch preview. 3B permanece apagada. Código se publica después de instalar su dependencia SQL; no se activa retención ni archivo.

## Execution and Preview closure - 2026-12-30

GO for the authorized Phase 4 block. Functional commit 7660274019f0b2eacc8ad55d5e071aed50162f88 READY: dpl_7Y4L8vC7FmH8K3BoAMtevZkVzGoP. Edge send_position v187 ACTIVE. Both public adapters reject missing credentials with HTTP 401.

Installed remote migration 20261230111845 (prepared SQL 20261229220104). Executed the exact approved gps_pilot_retirement_execute_review.sql, SHA256 c36a6d3c56977f90973f8271b623bfc5b557ee7f270fe071f2183ed5d6e8e67c. Atomic receipt: decision 632bf86f-f817-56e8-86ad-c4088620d464, positions=17, receipts=17, cursors=1, fences=1, stored=false, withdrawn=true. No coordinate backup or fictitious events.

Final canonical count 32418 and MD5 332bb598972ee637896181f779700f19 match the retained baseline exactly. Five legacy positions retain MD5 8d15eece77e3d61ca91ad9400618651c. The transaction also required the legitimate February tracker_latest fingerprint 860679bc55a948567f11d5964a33fcff to remain unchanged. Seventeen minimal marks, one batch, zero original pilot receipts, zero pilot coverage rows and zero actor cursor/fence state remain. No fabricated replacement position.

Real PostgREST HTTP: read_tracker_withdrawal_preview with the existing valid runtime and Preview service context returned 410 PT410 gps_position_withdrawn. Only the retired UUID was sent, no coordinates. No artificial credential was generated. This is RPC HTTP evidence, not an authenticated phone/web-adapter POST; the plaintext runtime token was unavailable. Adapter mapping reuses accredited local tests.

Direct service_role insertion of the retired UUID using a current interior fence point and new timestamp was rejected PT410 gps_position_withdrawn in a rolled-back transaction. Final count remained 32418. Thus changed coordinates/time cannot recreate that identity.

GEOFIELD_GPS_3B_ENABLED=false; GEOFIELD_GPS_RETIREMENT_ENABLED=true, both target preview/gitBranch preview. Zero enabled or non-disabled lifecycle policies. Retention and automatic archive remain OFF. Reused 59/59 local SQL checks, 97/97 affected tests and build exit 0; no repeated audits or subsequent functional edits.

Recovery after use means retaining permanent marks/guards and stopping consumers on material failure. Removed coordinates are deliberately irreversible; never restore them or free retired identities.

## Closure boundary and Phase 5

Closes the authorized installed conservation/privacy/shared-reading/4B-infrastructure and exact pilot-withdrawal block. Does not claim real archiving, measured monetary savings, commercial retention activation or integration of all consumers into the paginated 4B reader. That consumer integration remains an explicit scalability follow-up: the old global limit does not guarantee all trackers. It does not invalidate the certified withdrawal.

Phase 5 prepared: SaaS monetization expansion, usage monitoring, plan limits/entitlements and enterprise customization around org_billing. Reuse existing plans and controls; begin with a bounded gap diagnosis. No tariffs, charges, subscriptions or blocking limits changed or activated here.
