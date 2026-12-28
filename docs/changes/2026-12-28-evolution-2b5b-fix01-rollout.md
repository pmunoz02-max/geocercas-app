# Evolution 2B.5B con FIX01 - Ejecucion real y parada segura

## Resultado NO-GO para cerrar el piloto

FIX01 resuelve el 403 administrativo. La instalacion, aislamiento y deployments Preview se acreditaron, pero el unico POST sintetico encontro un rechazo de cuota que la API presenta como 500/resultado desconocido. Se detuvo la activacion conforme al runbook. No se modifica codigo para ocultar/corregir el fallo durante este rollout.

## Identidad, instalacion e integridad

Rama preview y origin pmunoz02-max/geocercas-app verificados. Proyecto get_project mujwsfhkocsuuahlrssn, ACTIVE_HEALTHY, host db.mujwsfhkocsuuahlrssn.supabase.co. Vercel Config GEOFIELD_GEOFENCE_WRITES_ENABLED inicialmente false, target Preview y gitBranch preview, acreditado por UI; ninguna modificacion de claves.

Se instalaron exactamente los cuatro archivos auditados, con sus BEGIN/COMMIT, en este orden: 20261227204019_evolution_2b3_geofence_write_preview.sql -> 20261228010813_evolution_2b4_geofence_authorization_preview.sql -> 20261228012948_evolution_2b5a_geofence_contract_preview.sql -> 20261228141844_evolution_2b5b_fix01_organization_status_preview.sql. SHA coinciden con los informes locales. Los cuatro verificadores READ ONLY pasaron; readiness dio ready=true, revision=evolution-2b5a-v1. organizations conserva RLS y cero politicas; no se reparan datos ni correspondencias.

Test Limite Org antes, despues del DDL y despues de la parada: 2 canonicas, 1 activa, 0 legacy, 0 mapas, 0 asignaciones tracker, 2 versiones geometricas y 2 de referencias. Cinco huellas identicas:
- Canonicas: 14ea1893a6fe80821469fa128c939f9c.
- Legacy y mapas: d41d8cd98f00b204e9800998ecf8427e.
- Historial geometrico: 2c1858f5148cb42da4ef0dab4999b32d.
- Historial de referencias: 7b7762d183ff38ea6c92b45aa06fa6d8.
Cero geometrias invalidas, divergencias JSON/geom, flags o correspondencias discrepantes.

## Publicacion y controles previos

Commit funcional b3221520588f0cb678417d4218c8bfd600f2b7ac, solo origin/preview. Se reutilizan 183/183 pruebas afectadas, 141/141 PostgreSQL, 20/20 HTTP local y build exit0 de FIX01; no codigo nuevo ajeno. Deployment OFF dpl_6w1QdS2bAimvLCQHwc55QdSSugRK, Preview Ready y SHA exacto acreditados por UI.

Con la sesion administrativa existente en Chrome y token usado solo dentro de su origen:
- GET geofences 200, ok=true, 2 filas.
- GET geocercas 200, ok=true, 0 filas.
- Sin token 401 missing_token.
- Org ajena/inexistente sintetica 403 no_membership, sin acceso a DEMO.
- POST UUID deliberadamente invalido con gate OFF 503 geofence_write_contract_unavailable: no mutacion posible.

SQL remoto READ ONLY con SET LOCAL ROLE y claims: owner role owner/2 geocercas; tracker role tracker/1 default; actor externo sintetico null/0 filas. Ninguno tiene EXECUTE writer. Esto prueba ACL/predicados, no emision ni firma de JWT; no se declara una sesion HTTP real de tracker o externo ni se cambia membresia. Las pruebas locales de revocacion/suspension siguen acreditadas sin alterar esos estados remotos.

## Activacion temporal y unico intento

Tras los controles, Config true se guardo exclusivamente Preview/preview y se redeployo el mismo SHA. Deployment dpl_4hZLDQrTmR4Sc82nB9AaKAMqEe2r Preview Ready, SHA b3221520. POST invalid_id devuelve 400, acreditando paso del gate sin escribir.

Se consulto primero el UUID conocido y dio 404. Se envio **una sola creacion** por API con sesion real, nombre PILOTO_EVOLUTION_2B5B_FIX01_01, UUID 738f7ac8-b215-4df4-98cc-75cc9a62a9b6 y geometria inventada cerca de 0/0, sin ubicacion nueva. Respuesta HTTP500: ok=false,error=geofence_write_failed,outcome=unknown,automatic_retry=false. Ningun reenvio ni sustitucion por una creacion inactiva para eludir la cuota.

Logs de Preview 2026-12-28T15:15:27.342Z: SQLSTATE P0001, 'Plan limit exceeded for geofences (next=2 > limit=1)', originado en assert_within_plan_limit -> enforce_geofence_limit_core -> trigger directo -> INSERT del writer. El rechazo de cuota funciona; su clasificacion publica como 500/unknown es el fallo material observado. No se aumenta el plan, cuota ni se desactiva una geocerca existente para continuar. La sonda historica de columna tenant_id ausente es separada y no es la causa de este POST.

## Recuperacion segura

Se ejecuto exclusivamente la parada auditada evolution_2b5a_stop.sql (revocacion EXECUTE writer/readiness) registrada como evolution_2b5b_safe_stop_after_pilot. No restauracion de politicas permisivas ni DROP/CASCADE. Se comprobo writer/readiness service_role=false, scopes=0, UUID piloto=0 filas y 0 historial. Resultado remoto demostrado: no persistio la creacion; se conserva la respuesta original unknown como evidencia, no se reescribe un recibo inexistente.

Config se restablecio a false en Preview/preview y guardado confirmado. El siguiente commit solo de DOCS genera deployment OFF; Ready/SHA finales se registran en evidencia local y entrega, sin cadena de commits autorreferentes. Las lecturas autorizadas de FIX01 permanecen; no se revoca su RPC ni se vuelve al codigo inseguro anterior.

No kg/tm, IndexedDB, fotos, historicos, cuotas, asignaciones reales, main, Produccion, DEMO ni Promote tocados. La automatizacion permanente no se activa.

## Siguiente paso acotado

Corregir en una entrega separada el mapeo del rechazo real P0001 de cuota al error HTTP especifico seguro; preparar un piloto que respete la capacidad disponible, sin reparar historicos ni cambiar planes de forma implicita. Revisar y autorizar recuperacion 2B.5A antes de volver a activar. No ejecutar nuevamente las cuatro migraciones ya instaladas.

Evidencia: outputs/EVOLUTION_2B5B_FIX01_ROLLOUT_RESULTS.json (ignorado). No se declara GO de escritura real, Android o Produccion.
