# Evolution 2B.5B-FIX01 - Lectura autorizada de organizacion

## Alcance y diagnostico real

Rama preview; proyecto verificado por get_project: mujwsfhkocsuuahlrssn, ACTIVE_HEALTHY, PostgreSQL 17.6.1.063. Solo inspeccion remota BEGIN READ ONLY / ROLLBACK: estructura, ACL, RLS, politicas y definiciones de consumidores. Sin cambios SQL remotos, filas reales exportadas, commit, push, deploy o Produccion. Escrituras permanecen deshabilitadas; no se altero configuracion remota.

organizations es tabla con RLS activo y cero politicas. Sus columnas son id,name,owner_id,plan,created_at,slug,created_by,updated_at,active,logo_url,suspended,is_personal; active/suspended boolean. Grants existentes anon/authenticated/service_role incluyen SELECT y otros privilegios, pero no hay politica que permita filas al JWT. No se amplian ni modifican estos grants o RLS. memberships dispone de SELECT self y politicas administrativas; org_members SELECT self. La lectura directa fallaba aunque ambas membresias del owner fueran validas.

Inventario de consumidores: autorizacion geofence, contexto Auth/session, tracker-active-assignment e invitaciones, visitas/reconciliacion, cuotas/triggers, bootstrap y RPC de historiales, productividad, incidencias y automatizacion. No se cambia su contrato ni se pretende resolver globalmente su uso de organizations. Las referencias textuales en pg_proc y rg son inventario de consumidores, no prueba exhaustiva de dependencias SQL dinamicas.

Helpers remotos inspeccionados: has_org_role no acredita revocacion ni estado activo; is_org_admin no acredita ambas proyecciones ni organizacion activa; list_user_org_ids es backend y agrega fuentes legacy; bootstrap_user_context escribe/repara. Ninguno sirve como sustituto seguro y no se invocaron. operations_actor_role es privado y usa bloqueos; tampoco se expone.

## Solucion minima reutilizada

Se reutiliza el predicado auditado geofence_write_private.reader_role(uuid) de 2B.4, conservando cuerpo, hash y permisos de tablas. Este predicado exige rol SQL authenticated, claim role authenticated, auth.uid propio, organizacion activa/no suspendida y exactamente un rol coherente vigente entre memberships y org_members. Sin actor suministrado, flags de cliente, owner fallback ni reparacion.

Nueva RPC public.read_geofence_organization_role(uuid): SQL STABLE SECURITY INVOKER, search_path vacio, owner postgres. Devuelve solo rol propio owner/admin/tracker o null, nunca filas/metadatos de organizaciones. No crea otro SECURITY DEFINER ni usa service_role: concede exclusivamente authenticated la ejecucion de esta RPC y del predicado privado existente, con USAGE del esquema ya concedido en 2B.4. anon/service_role sin EXECUTE de la nueva RPC. El predicado privado sigue comprobando identidad aun si se llama directamente. No se concede DML ni SELECT adicional; no se desactiva RLS.

La API conserva Auth y membresias; sustituye una consulta a tabla por esta unica RPC con el JWT original y p_org verificado. Debe devolver exactamente el rol ya obtenido; null/rol distinto/respuesta invalida ->403. RPC ausente/PostgREST cache pendiente ->503; otros errores permanecen seguros, sin fallback. Tracker conserva lecturas asignadas/default y POST denegado. Membresias se revisan cada solicitud y el predicado vuelve a comprobarlas; el writer conserva sus bloqueos transaccionales para revocacion concurrente. Una consulta STABLE observa su snapshot, no promete cancelar solicitudes ya iniciadas.

## Archivos

- server/api-lib/geofence-authorization.js.
- supabase/migrations/20261228141844_evolution_2b5b_fix01_organization_status_preview.sql.
- supabase/verification/evolution_2b5b_fix01_verify.sql y evolution_2b5b_fix01_rollback.sql.
- Pruebas geofence existentes adaptadas solo al nuevo contrato de lectura, nueva suite FIX01, laboratorio conjunto y adaptador HTTP sintetico.
- Runbook revisado: orden 2B.3 -> 2B.4 -> 2B.5A -> FIX01, luego deployment FIX01 OFF y lecturas reales antes de cualquier activacion. La instalacion/despliegue remotos requieren siguiente fase autorizada.

Rollback logico: revocar las dos capacidades nuevas sin DROP/CASCADE ni reinstalar politicas antiguas. Preserva funciones y consumidores indirectos, tablas, UUID y versiones. Ante activacion posterior, detener primero el writer por el procedimiento 2B.5A. Reinstalacion ciega aborta; recuperacion exige definiciones/ACL revisadas, concesiones exactas y verificadores.

## Evidencias locales

Resultado **GO LOCAL para preparar la siguiente instalacion Preview OFF; NO-GO para activar sin rollout/piloto posterior**.

- Pruebas afectadas: 169/169 de autorizacion/API existentes + 14/14 nuevas = **183/183**, exit 0.
- PostgreSQL local **17.6**, PostGIS 3.3.7: **141/141**, exit 0 (las 124 existentes conservadas y 17 adicionales FIX01). Instalacion conjunta de cuatro migraciones, verificadores, ACL, owner/admin/tracker, externo, roles por org, revocacion, suspendida/inactiva, claim runtime, parada y recuperacion.
- HTTP real loopback contra PostgreSQL con adaptador supabase-js y Auth sintetico: **20/20** existentes, incluidos gate OFF, cuotas, geometria, recibos, historia, aislamiento y recuperacion. Sin proceso PostgREST real ni Auth remoto; no certifica Vercel ni piloto remoto. Cero conexiones remotas del laboratorio, red Docker none, sin puertos publicados; contenedor eliminado al terminar.
- npm run build: **exit 0**, 2823 modulos. Avisos no bloqueantes de tamano de chunks/Browserslist/plugin timings; sin cambios de dependencias.
- git diff --check: exit 0. HEAD sigue 1fda2d60498c7e85dcd30a50cd5848f99656efb7; no commit/push/deploy.
- Migraciones previas 2B.3/4/5A conservan sus SHA. SHA256 FIX01: 2306997ff527acaed28fc3aab37f599f70f5e58c91dc04bf51f4e4376ea9fe56.
- Evidencia reproducible: ejecutar suites geofence con npm test y supabase/verification/evolution_2b5a_local.py con Docker. Resultado consolidado en outputs/EVOLUTION_2B5B_FIX01_LOCAL_RESULTS.json (ignorado).

Las concesiones nuevas son solo dos EXECUTE self-only; no acceso nuevo a datos de otras organizaciones. RLS/grants/politicas de organizations quedan intactos. La API en remoto sigue con su fallo conocido hasta una instalacion y publicacion expresamente autorizadas. Ninguna escritura remota activada ni solicitud de prueba reenviada.

Referencia de comportamiento RLS y permisos: https://supabase.com/docs/guides/database/postgres/row-level-security. Changelog revisado sin cambio relevante al contrato utilizado.
