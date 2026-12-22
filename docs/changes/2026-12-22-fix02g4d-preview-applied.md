# FIX-02G.4D — Instalación real de reconciliación en Supabase Preview

## Resultado

**GO para continuar con 4E.** Instalación autorizada aplicada y verificada exclusivamente en Supabase Preview **mujwsfhkocsuuahlrssn**. No hubo fallo material ni se necesitó rollback. No se publica el endpoint ni se declara validación HTTP del despliegue web.

Migración registrada por Supabase:

- Versión real: **20261222125900**.
- Nombre: `operations_reconciliation_fix02g4d_preview`.
- Archivo auditado: `supabase/migrations/20261221053000_operations_reconciliation_fix02g4a_preview.sql`.
- SHA256 exacto: `3785d8fdce114b07511bdebcf17517099af05be68ba7810cc00629124139beac`.
- Rollback preparado sin cambios: `31f125b6c81f91ad7c543e121353d44fb7297b153d53bfd201cebfc45793eb2f`.

El nombre/versión registrados por la plataforma no sustituyen el archivo fuente ni su huella. Se aplicó el archivo íntegro, sin editarlo, mediante apply_migration. Además de las cuatro funciones se registra la entrada administrativa de migración de Supabase; no hay DML de negocio.

## Confirmación del destino

Consultados únicamente get_project y get_project_url con el identificador explícito autorizado:

- id/ref: `mujwsfhkocsuuahlrssn`.
- Nombre: `pruebatugeo`; estado **ACTIVE_HEALTHY**.
- Host: `db.mujwsfhkocsuuahlrssn.supabase.co`.
- URL API: `https://mujwsfhkocsuuahlrssn.supabase.co`.
- PostgreSQL real: **17.6**, conexión administrativa postgres.

No se usó current_database=postgres como prueba del proyecto. No se listaron ni consultaron otros proyectos y no se tocó Producción. La diferencia frente al laboratorio PostgreSQL 17.11 queda explícita; las comprobaciones reales de compilación, catálogo y ejecución sobre 17.6 pasaron. No se actualizó el motor ni se sustituyó el SQL para compensar versiones.

## Comprobaciones previas

Leídos /docs, [4C.6](2026-12-22-fix02g4c6-preview-audit.md) y el [procedimiento de instalación/rollback](../GEOFIELD_OPERATIONS_RECONCILIATION_PREVIEW_INSTALL_ROLLBACK.md).

Antes de modificar nada:

1. Verificadas las huellas locales de instalación y rollback.
2. Las cuatro firmas objetivo estaban ausentes: instalación nueva, sin sobrescribir funciones ajenas.
3. Existían las 21 relaciones requeridas, incluida la referencia de catálogo Storage; **cero columnas requeridas ausentes**.
4. Existían las seis rutinas anteriores de Operations y extensions.digest(text,text), con roles postgres/service_role/anon/authenticated disponibles.
5. Capturadas ACL, propietario, RLS/policies de 13 tablas Operations, y cuerpo/ACL/configuración de las seis RPC/helpers anteriores.
6. Capturados conteos y hashes SHA256 de contenido de las 13 tablas, **249 filas** en total. Se devolvieron hashes/conteos, no volcados de filas, contraseñas, tokens ni archivos.

Se verificó el contexto administrativo activo de Test Limite Org para las lecturas funcionales. Estas consultas son READ ONLY; no se crearon fixtures ni se usaron scripts de bootstrap del laboratorio.

## Instalación y comprobaciones posteriores

apply_migration devolvió success:true. Se ejecutó el validate.sql documentado completo y una inspección más precisa de las cuatro firmas y sus huellas de cuerpo:

| Función | Propietario | Volatilidad | Seguridad | EXECUTE efectivo |
|---|---|---|---|---|
| read_operations_reconciliation(uuid,uuid,boolean,uuid,text,jsonb) | postgres | STABLE | DEFINER, search_path vacío | postgres y service_role |
| operations_reconciliation_receipt_valid(uuid,uuid,uuid,text,jsonb,jsonb) | postgres | STABLE | INVOKER, search_path vacío | solo postgres |
| operations_reconciliation_entity(uuid,text,uuid) | postgres | STABLE | INVOKER, search_path vacío | solo postgres |
| operations_reconciliation_prerequisites(uuid,uuid,text,jsonb) | postgres | STABLE | INVOKER, search_path vacío | solo postgres |

Los cuatro cuerpos desplegados coinciden con las huellas auditadas. anon, authenticated y PUBLIC carecen de EXECUTE. No quedaron grants adicionales heredados en las cuatro funciones. La inspección inicial de catálogo se repitió porque el conector devuelve solo el último SELECT de un lote: la primera devolución recogía la versión de migración. No se repitió la instalación ni hubo fallo de SQL; la segunda lectura conservó los detalles de las cuatro firmas.

Se envió `NOTIFY pgrst, 'reload schema';` como señal de recarga del catálogo documentada. Esto no activa cron, trabajadores ni automatización permanente. No se afirma que una petición HTTP real de la aplicación haya sido ejecutada: el endpoint sigue sin publicar.

## Funcionamiento RPC y aislamiento reales

En una transacción **READ ONLY**, con cambios de rol locales y rollback final, se realizaron siete comprobaciones:

| Comprobación | Resultado real |
|---|---|
| service_role invoca el lector para el propietario activo de Test Limite Org | Correcto |
| service_role intenta llamar directamente a un helper privado | Denegado 42501 |
| Actor sin membresía en la organización real | Denegado 42501 |
| Propietario intenta usar runtime=true | Denegado 42501 |
| Mismo actor intenta consultar otra organización real de Preview donde no es miembro | Denegado 42501 |
| anon intenta ejecutar la RPC | Denegado 42501 |
| authenticated intenta ejecutar la RPC | Denegado 42501 |

La llamada permitida fue exclusivamente `read_operations_reconciliation`, acción **configure como descriptor de consulta**, con un UUID nuevo no persistido. **No se ejecutó configure ni otra RPC escritora.** El descriptor enabled=true/timezone=UTC no actualiza el estado actual, que sigue en America/Guayaquil.

Respuesta observada el 22 de diciembre de 2026, 13:01:12 UTC: contrato 1, scope/actor/operación coherentes, `not_found_as_of`, receipt/payload_match/received_at nulos, sources vacío, evidencia temporal not_applicable y **can_dispatch:false**. La entidad actual se devolvió separada. La ausencia corresponde al UUID de consulta y no autoriza un envío posterior.

Se validó funcionamiento del lector por invocación SQL real con SET LOCAL ROLE service_role, no por Auth HTTP/GoTrue ni por una ruta web ya publicada. No se reconstruyó ningún payload histórico desde un recibo ni se reenviaron operaciones para comprobar su existencia. La creación de una fila o una confirmación histórica no forma parte de esta comprobación de instalación.

El bloque DO de pruebas no crea rutinas persistentes: contiene solo invocaciones lectoras, manejo de denegaciones y estado de sesión local para devolver el informe. La transacción termina en ROLLBACK. No hay fixtures o escrituras de negocio de prueba.

## Conservación comprobada

Las cinco comprobaciones agregadas posteriores son correctas:

- Cuatro firmas/propiedades/ACL/cuerpos exactos.
- Lectura service_role y seis denegaciones reales correctas.
- **13/13 conteos y hashes de contenido idénticos**, incluidas 97 operations_requests, 97 operations_events y 18 work_device_events.
- ACL/propietario/RLS/policies de las 13 tablas sin cambios.
- Cuerpos/ACL/propietario/configuración de las seis rutinas anteriores sin cambios.

Las 249 filas de Operations permanecen iguales. No se subieron, descargaron o eliminaron fotos ni se llamó Storage API. No se abrió IndexedDB real, no se archivaron conflictos, y no se alteraron UUID, versiones o recibos. Los 41 artefactos locales anteriores conservan sus hashes; auth-router.test.js sigue en cero bytes y no se corrigió.

## Seguridad del proyecto y límites

Se consultaron los avisos de seguridad posteriores según el procedimiento de trabajo. El chequeo está disponible, pero presenta avisos globales del proyecto: funciones ajenas ejecutables por anon/authenticated, protección de contraseñas filtradas deshabilitada, extensiones en public y search_path mutable de otras funciones. No se aplicaron correcciones fuera del alcance.

Las muestras del asesor están limitadas a veinte hallazgos por categoría; no se afirma que el proyecto entero esté limpio ni se deduce seguridad por ausencia en una muestra. Los permisos/cuerpos/search_path de estas cuatro funciones se comprobaron directamente y son correctos. Referencias de remediación, para seguimiento separado: [funciones DEFINER públicas](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable), [funciones DEFINER para authenticated](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable), [protección de contraseñas](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection), [extensiones public](https://supabase.com/docs/guides/database/database-linter?lint=0014_extension_in_public) y [search_path](https://supabase.com/docs/guides/database/database-linter?lint=0011_function_search_path_mutable).

ADV-08 conserva el cierre aceptado de la frontera HTTP pública local. Los dos límites del protocolo SQL privilegiado no se reabren ni se declara 598/598. No se reejecutaron npm test/build o las rondas locales de SQL/HTTP; sus resultados de 4C.6/5C.6 mantienen su alcance. El pendiente del archivo de test vacío no se cambia ni se presenta como CI verde.

## Rollback y paso a 4E

**Rollback no requerido ni ejecutado:** todas las verificaciones materiales pasaron. Se mantiene el procedimiento exacto preparado, incluida la revocación del único EXECUTE backend y la eliminación física conservadora bajo mantenimiento; no se relajaron guards ni permisos.

**GO para 4E**, con estas fronteras explícitas: SQL instalado en Preview y lector verificado; la API HTTP/web aún no se ha publicado y no hay validación remota de esa ruta. Continuar 4E no es autorización implícita de commit, push, deploy, UI o Producción.

## Evidencias

[Resumen público sin identidades](../../supabase/verification/operations_reconciliation_fix02g4d/public-summary.json) y [integridad local](../../supabase/verification/operations_reconciliation_fix02g4d/local-integrity.json). Los archivos preflight-results.json, postinstall-results.json y executed-queries.json se conservan como evidencia local no versionada: incluyen identidades de actores y parámetros reales de la comprobación. No se publican esos datos ni se sustituyen por datos inventados.

Únicas mutaciones remotas: las cuatro funciones/ACL de la migración auditada, su registro de migración de Supabase y la señal de recarga de catálogo documentada. Sin otros cambios SQL, correcciones funcionales, commit, push ni deploy. Producción intocable.
