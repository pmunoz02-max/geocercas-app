ESTADO ACTUAL: SQL autorizado, aplicado y verificado exclusivamente en Preview el2026-12-01; migración20261201151626. Ver cierre de aplicación al final.

DOCUMENTO ORIGINAL DE PREPARACIÓN:

# Fase 7I-D-A — Selección acotada para despacho

2026-12-01. Preparada exclusivamente para Supabase Preview `mujwsfhkocsuuahlrssn`. SQL adicional NO aplicado; requiere autorización del archivo exacto. La interfaz y API publicadas siguen en 7I-C.

Esta entrega añade una sola RPC de lectura: `read_operation_automation_dispatch_candidates(org,actor,limit)`. Es la base para consultar un lote antes de despacharlo. No añade tablas, índices, estados ni permisos directos sobre datos. Reutiliza el índice parcial7I-A `(org_id,due_at,id) WHERE status='pending'` y limita la respuesta a uno–cinco elementos, con cinco por defecto.

La hora de referencia es `statement_timestamp()` del servidor. Selecciona únicamente `pending` con `due_at <= snapshot_at < expires_at`, primero por fecha de despacho ascendente y después por UUID. El resultado informa `due_count`, `has_more`, cantidad pendiente cuya ventana venció (`expired_count`) y la primera fecha futura (`next_due_at`). Una ventana vencida se cuenta, no se cambia a estado expired. No admite fecha del cliente, cursor, destinatarios ni opciones de ejecución.

Cada elemento conserva los metadatos7I-B e incorpora `scheduled_actor_active` y `source_versions_current`, comprobados en la misma instantánea de lectura. La primera bandera exige ambas membresías actuales owner/admin del solicitante original. La segunda compara las referencias de la plantilla con las versiones bigint originales de una a50 órdenes, sin conversiones numéricas. No se llama a las guardas de escritura con FOR SHARE.

La selección es informativa, no una reserva ni una garantía de despacho. Incluye los elementos bloqueados por revocación o fuentes obsoletas, con las banderas en false, para que no desaparezcan silenciosamente. Un lote puede contener solo elementos bloqueados; esta entrega no los salta, cancela ni reprograma. Dos lecturas concurrentes pueden observar los mismos elementos. El futuro ejecutor debe revalidar cada caso mediante7I-B con UUID de operación conservado y versión exacta; no puede interpretar `has_more` como permiso para un bucle ilimitado.

Contrato raíz: schema_version1, kind=automation_dispatch_candidates, org_id/user_id, selection_only=true, requires_revalidation=true, execution_enabled=false, snapshot_at UTC de seis decimales, limit, due_count, expired_count, next_due_at|null, has_more e items. Los conteos se refieren al estado pendiente y la ventana temporal, no a exportaciones garantizadas. No se expone el cuerpo del informe, fotos, archivos, enlaces de Storage ni credenciales.

RPC STABLE SECURITY DEFINER, search_path vacío, UTC, statement_timeout15s/lock_timeout2s; EXECUTE solo service_role. Exige JWT de servicio, gestor actual en ambas membresías y organización activa/no suspendida. Anon/authenticated no tienen acceso; service_role tampoco obtiene grants de tabla. Es compatible con las transacciones read-only de PostgREST. No se reemplaza ninguna función existente. Rollback sin CASCADE elimina únicamente esta RPC y conserva datos, incluso con programaciones presentes.

35 controles PostgreSQL17 local `--network none` aprobados: lista vacía, límites y roles, organizaciones y membresías inactivas/revocadas, orden determinista, ventanas, conteos, banderas, lectura read-only, concurrencia de observaciones, hashes de datos/funciones anteriores, rollback con datos y reaplicación. Las fechas maduras/vencidas se construyen mediante modificación explícita de fixtures locales; no constituyen una espera real ni un piloto remoto. Evidencia `outputs/automation-stage7ida-local/GEOFIELD_AUTOMATION_STAGE7IDA_SQL_TESTS.json`; fixtures de contrato en la misma carpeta.

Preflight remoto solo lectura: RPC nueva ausente, índice existente confirmado; dos programaciones terminales/cero pendientes, cinco solicitudes, tres fuentes, tres artefactos y tres objetos. No hubo escrituras remotas, migración, cambios de UI/API, cron, trabajador, envíos, GPS/APK, facturación ni Producción. No se repite build para una entrega exclusivamente SQL/documental; se conserva el cierre7I-C con93 pruebas y build2637.

Documentación oficial consultada: [Database Functions](https://supabase.com/docs/guides/database/functions), [changelog](https://supabase.com/changelog.md), [partial indexes](https://www.postgresql.org/docs/current/indexes-partial.html). No se actualizan SDK ni dependencias.

Después de autorización/aplicación: verificar lectura real y permisos en Preview. La integración API y el despacho supervisado de lotes son entregas posteriores; activar una tarea periódica requiere autorización específica.

SHA256 exacto del SQL pendiente: `803558e8cac669b23ade3a27813b4f3612a04e65235374c385509714c0be9b4c`.


2026-12-01 — SQL exacto autorizado/aplicado exclusivamente Preview mujwsfhkocsuuahlrssn: automation_stage7ida_preview /20261201151626; SHA256803558e8cac669b23ade3a27813b4f3612a04e65235374c385509714c0be9b4c. Verificadas lectura real BEGIN READ ONLY con rol service_role y8 rechazos (anon/authenticated, tracker, organización ajena/inexistente, límites0/6/null y ausencia de JWT service_role). Prueba de programación futura excluida con next_due_at correcto en transacción revertida. RPC STABLE/SECURITY DEFINER con search_path vacío, UTC y límites15s/2s; EXECUTE solo service_role. Se conservan2 programaciones terminales/0 pendientes/5 solicitudes/3 fuentes/3 artefactos/3 objetos. Hash de programaciones8b20ef108f690d5bf796ed2f39a374ee y recibosf50deae9fe6ace58d800c981fe6f254f iguales antes/después.35 controles locales conservados; la selección con elementos vencidos/listos fue probada localmente, no con fixtures persistentes en Preview. Sin cron, despacho, cambios de UI/API ni Producción. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7IDA_APPLIED.json. Siguiente7I-D-B: API de selección e integración de despacho supervisado con operaciones conservadas y límites por lote.
