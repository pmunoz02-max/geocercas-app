# Evolution 2B - Contrato de autorizacion de geocercas

Diseno 2B.1 aprobado; implementacion de frontera 2B.2 exclusivamente local Preview. Ver [implementacion y resultados](changes/2026-12-27-evolution-2b2-geofence-authorization.md).

## Contrato

Autorizar por actor autenticado, organizacion exacta, accion y recurso, rol vigente y asignacion cuando corresponda. org_members es autoridad canonica segun la migracion 20260727190000; durante la transicion memberships debe acreditar el mismo rol y vigencia. Las proyecciones no se suman para ampliar privilegios. Roles de organizaciones diferentes son independientes. No reparar ni promover roles al resolver identidad.

Owner/admin puede leer el catalogo de su org. Tracker solo geocercas activas asignadas y predeterminada activa bajo vinculacion vigente; no puede administrar. Otros roles son desconocidos, sin permisos nuevos. Runtime no se establece desde flags del cliente; no se amplia el contrato de tokens de las rutas existentes.

Org explicita es seleccion, no autorizacion. Selectores contradictorios se rechazan; no hay fallback de una org explicita no autorizada a otra default. Sin seleccion se usa contexto persistido y, si no existe, default unico/una sola org; no el rol maximo global.

## Escritura pendiente

La comprobacion API no garantiza revocacion concurrente. 2B.3 debera revalidar y coordinar filas de autorizacion dentro de la transaccion compatible con los triggers historicos. Tras confirmar revocacion, nuevas escrituras deben fallar. Operaciones ya coordinadas pueden terminar antes del commit de revocacion; no se promete retirar datos descargados.

Hasta instalar y verificar ese contrato, upsert/delete administrativos reciben 503/geofence_write_contract_unavailable. No existe flag de activacion del camino antiguo.

## SQL y consumidores, pendientes

Separar predicados de lectura sin bloqueos del guard de mutacion. Reemplazar politicas permisivas, no sumar una politica estricta dejando alternativas amplias. Aislar el mapa por organizacion y recurso autorizado. Restringir sync_geocerca_to_geofence y ensure_default_geofence_for_org junto con consumidores; tg_geofences_after_ensure_default es invocador y requiere adaptacion antes de revocar EXECUTE. Conservar el puente legacy, capturas/preparacion de versiones, cuotas y controles existentes. No modificar globalmente helpers usados por invitaciones/sesion para resolver este dominio.

Las migraciones futuras seran nuevas, con precondiciones de definiciones/permisos y aplicacion atomica. Rollback preferido: detener escrituras, mantener lectura autorizada e historia. No DROP CASCADE ni restauracion automatica de permisos inseguros. No backfill, fusion por nombre, cambios de UUID ni reparacion de los ocho mapas ausentes o del estado discrepante.

## Criterios minimos

Administrador permitido; tracker/externo/revocado rechazado; roles A/B independientes; asignaciones vigentes y default; ausencia de falsos fallback; errores sin filtraciones; guard ante revocacion concurrente; helpers internos inaccesibles por llamada directa y consumidores legitimos operativos; cuotas/historia integras; recuperacion sin reapertura insegura.


## Estado 2B.3 (2026-12-27)

Contrato SQL aditivo implementado y probado exclusivamente en laboratorio: write_geofence_authorized y guard privado, controles de organizacion/actor/roles transaccionales, coordinacion con revocaciones y cuotas. Ver [informe](changes/2026-12-27-evolution-2b3-geofence-write-contract.md) y [procedimiento](EVOLUTION_GEOFENCE_WRITE_INSTALL_ROLLBACK.md). No instalado remotamente ni integrado para escribir desde API; el bloqueo 503 de 2B.2 permanece. RLS y helpers antiguos fuera de esta RPC aun requieren 2B.4; las secciones de diseno previas no significan que se haya aplicado ese cierre.

## Estado 2B.4 local (2026-12-28)

Implementado el paquete que reemplaza RLS, restringe helpers y protege escrituras de las tres tablas mediante capacidad privada transaccional y guards BEFORE/AFTER. authenticated recibe solo USAGE del esquema para los tres predicados de lectura propios; no recibe acceso a guard, require_writer, reader_role ni tabla de capacidad. service_role tampoco recibe acceso a esos objetos privados. Se conserva la firma del writer 2B.3, con capacidad eliminada antes de retornar y aislamiento de org/actor. Tenant mantiene su correspondencia legacy existente, no se equipara su UUID al de org.

107/107 verificaciones conjuntas locales, 95/95 originales 2B.3 intactas, 95/95 HTTP y build exit 0. No instalado remotamente, sin API habilitada. El estado pendiente de las secciones anteriores describe el diseno/hito historico, no una instalacion posterior. [Informe completo](changes/2026-12-28-evolution-2b4-geofence-rls-helpers.md), con consumidores que fallan cerrados y limites, y [procedimiento seguro](EVOLUTION_GEOFENCE_RLS_INSTALL_ROLLBACK.md).

## Estado 2B.5A local (2026-12-28)

Integradas ambas API con el contrato transaccional; retirados los caminos DML antiguos. Disponibilidad SQL read-only revision evolution-2b5a-v1 y gate GEOFIELD_GEOFENCE_WRITES_ENABLED=true, OFF por defecto. Solo despues de getUser/org/roles se crea el cliente backend dedicado a readiness/escritura. Falta de contrato/permisos -> cerrado, sin fallback. Identidad y autorizacion vuelven a comprobarse dentro del writer; una respuesta invalida nunca confirma, no hay reintentos automaticos ni idempotencia inventada. La identidad de tenant sigue perteneciendo a SQL.

GO para la siguiente instalacion/piloto autorizado: 7184/7184 tests, build exit 0, 124/124 SQL conjuntas y 20/20 HTTP locales. No instalado ni desplegado remotamente; las secciones de bloqueo anteriores conservan su estado historico y la configuracion por defecto aun bloquea escrituras. [Informe](changes/2026-12-28-evolution-2b5a-api-integration.md) y [runbook](EVOLUTION_GEOFENCE_PREVIEW_2B5B_RUNBOOK.md).
