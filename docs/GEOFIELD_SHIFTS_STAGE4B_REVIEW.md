# Fase 4B — API de jornadas planificadas

Fecha local 2026-11-29. Solo rama Preview y Supabase mujwsfhkocsuuahlrssn. SQL exacto autorizado y APLICADO: 20261130020143. SHA256 B4599EBAD4DED73CC7AD8DDB6A117E318EFD991311669D3B9EF6B3A17A313874.

## Alcance y contrato

/api/shifts se añade al multiplexor existente de /api/auth; no añade otra función Vercel. Solo VERCEL_ENV=preview y SUPABASE_URL exacta de Preview. GET/POST, sesión web Auth verificada, actor derivado del servidor, ambas membresías owner/admin activas. Reutiliza identifyCoverageActor; header x-shifts-user opcional impide cruce de sesión esperado. Rechaza x-tracker-runtime sin fallback a permisos administrativos. Sin UI nueva, APK ni API de fichajes. No se modifica seguimiento GPS, formularios, asistencia antigua, facturación ni Producción.

POST requiere application/json, máximo 16 KiB, org_id, operation_id UUID estable, action y data. Se rechazan actor, estado, contexto publicado, cantidades trabajadas y campos desconocidos. Acciones:

- create: data.id UUID de jornada y personal_id, título, zona, instantes UTC canónicos, orden opcional, descanso/tolerancia. Valores por defecto normalizados. Crea borrador versión 1.
- update: reemplazo completo de esos campos más expected_version y reason no vacío. Solo borrador; la persona no cambia en el mismo ID. Cambiar persona exige cancelar y crear otra jornada.
- publish: id y expected_version; reason opcional. Solo borrador, después de verificar referencias y solapamientos.
- cancel: id, expected_version y reason no vacío. Admite borrador/publicada. Conserva contexto de publicación y todos los eventos.

Las instancias de publicación y cancelación incrementan versión. Una jornada publicada no se edita en sitio. Corregirla requiere cancelación motivada y otra jornada; la API no inventa relaciones de sustitución. No se puede cancelar una ya cancelada con una operación nueva; el reintento exacto de la cancelación original sí devuelve su resultado.

GET mode=plans (predeterminado), con personal_id/cursor UUID opcionales; mode=plan con id; mode=events con id/cursor de versión opcional. Listas de 100 con has_more y next_cursor explícitos. Jornadas ordenadas por ID ascendente; auditoría por versión ascendente, incluso con fechas iguales. Cada página vuelve a autorizar. Es navegación paginada, no una fotografía analítica consistente ante altas concurrentes; no se usa para métricas de cumplimiento.

Respuesta schema_version=1 y kind=planned_schedule_only. Las fechas siguen siendo instantes UTC y la zona original es campo separado. Conflictos de versión/estado/superposición/idempotencia: 409; permisos 403; referencia/contrato SQL inválido 422; migración ausente 503 shifts_not_ready; bloqueos/serialización/timeouts 503 retry_later. Errores desconocidos sin mensajes SQL/secretos. Cache-Control no-store, private. Peticiones SDK limitadas a 25 s cada una; un timeout de red puede dejar resultado incierto, por lo que debe reintentarse el mismo operation_id y cuerpo, no generar otro.

## SQL y seguridad

Requiere 4A aplicada. Añade published_at y published_context a operation_shift_plans con CHECK de coherencia; dos tablas con RLS y cero privilegios directos PUBLIC/anon/authenticated/service_role: operation_shift_operations y operation_shift_events. La tabla 4A conserva cierre de acceso directo.

Dos funciones públicas SECURITY DEFINER con search_path vacío y zona UTC: save_shift_plan y read_shift_plans, EXECUTE exclusivamente service_role. Es un límite deliberado del backend: p_actor solo lo suministra el servidor después de verificar Auth; no es una RPC pública para clientes. Helper privado SECURITY INVOKER sin USAGE/EXECUTE cliente. El rol propietario autorizado de la función es el único que accede internamente a las tablas; no se cambian grants de fuentes existentes.

Cada RPC verifica organización no suspendida, org_members activo owner/admin y memberships owner/admin no revocado, con bloqueos de filas FOR SHARE. Escrituras exigen org_operations_settings.enabled=true, sin activarlo automáticamente. Lecturas administrativas del historial siguen disponibles con el módulo desactivado; las escrituras y sus reintentos se deniegan mientras esté desactivado.

Idempotencia por (org_id,operation_id), hash SHA256 de actor/acción/JSONB normalizado, respuesta persistida y comparación antes de devolver replay. No hay replay tras revocación. Un actor distinto con el mismo ID entra en conflicto. Errores previos a commit no dejan operación consumida. Replay devuelve respuesta histórica exacta, no estado actual: el cliente debe volver a leer el detalle para refrescarlo.

Bloqueo transaccional por operación y por organización/persona, seguido de bloqueo de la jornada y expected_version. Todas las escrituras usan la misma clave por persona. La publicación rechaza intervalos de jornadas publicadas superpuestos con límites [inicio,fin): jornadas adyacentes sí se permiten; borradores pueden solaparse. Los bloqueos se liberan al terminar la transacción; no existe un bloqueo en memoria de una instancia web. Referencia: https://www.postgresql.org/docs/17/explicit-locking.html .

Publicación revalida persona vigente/no eliminada, fechas de vigencia sobre los días locales cubiertos y, si hay user_id, ambas membresías vigentes. Permite personal sin user_id, cuya captura futura requerirá un flujo explícito y no una reasignación automática. Con orden: estado ready/in_progress/paused y participante activo de esa persona en la misma organización. Las filas de persona, orden y participante se bloquean durante la comprobación. Los flags de vigencia son los mismos usados por Operations (vigente/is_deleted); no se reinterpretan flags heredados alternativos.

Snapshot publicado: identidad original opcional para captura, nombre histórico, orden/título/versión, IDs actividad/geocerca/participante, zona y horarios. No congela polígonos GPS ni atribuye cuadrillas mediante membresía actual. Renombrados o cambios posteriores no reclasifican la jornada publicada. Cancelar conserva el snapshot. Auditoría incluye actor, acción, versión, motivo, antes/después y recepción del servidor; no hay API ni permisos directos de edición/borrado. Jornada, journal y evento se escriben en una transacción: si falla auditoría, todo se revierte.

## Verificación y límites

62 comprobaciones SQL locales PostgreSQL17, con fixtures mínimos y sesiones concurrentes reales. Incluyen permisos, actores/organizaciones cruzados, cambios de rol, revocación, módulo apagado, persona/participante inválidos, UTC/zona, replay alterado, superposición concurrente, edición concurrente obsoleta, publicación inmutable, renombrado histórico, cancelación, páginas de jornadas/auditoría, fallo de evento y reversión vacía/reaplicación.

63 pruebas API/contrato con Auth inyectado y RPC simulada verifican validación HTTP, actor, query/payload, permisos, errores, cursors y protección de organización. No se confunden con una sesión Auth real ni con escritura remota. Regresión completa y build: ver GEOFIELD_SHIFTS_STAGE4B_RESULT.json. No hay pantalla 4B que requiera revisión visual; 4C será UI y piloto.

Lectura remota previa al cierre: 4A aplicada/vacía, 26.644 posiciones; RPC y tablas 4B aún ausentes. Asesores existentes: INFO RLS sin políticas 52, WARN search_path 85, extensiones public 3, definer anon 286/authenticated 293, contraseñas 1; sin DDL remoto en esta entrega. No se corrigen silenciosamente fuentes heredadas. Remediación: https://supabase.com/docs/guides/database/database-linter .

No calcula asistencia validada, horas efectivamente trabajadas, retrasos/ausencias ni clasificación de movimientos. Tampoco habilita capturas offline o Android de jornadas. Publicar un plan no es iniciar trabajo ni registrar un fichaje.

## Despliegue y reversión

Código publicado y SQL aplicado/verificado solo en Preview; las funciones de jornadas ya están instaladas. No se agregan permisos provisionales ni se consulta directamente la tabla 4A como fallback.

SQL generado con supabase migration new y guardado en preview-releases, fuera de migraciones automáticas. ROLLBACK_EMPTY_ONLY.sql requiere tablas/operaciones/eventos vacíos y ninguna publicación, bloquea las tablas y conserva 4A. Con historia, aborta; no borra datos ni usa CASCADE. Nunca ejecutar rollback contra una entrega con historia sin otro diseño autorizado.

SQL exacto autorizado y aplicado/verificado exclusivamente en Preview. Siguiente puerta funcional: interfaz y piloto de sesión web 4C. No iniciados en este cierre.

Cierre de validación: 716/716 pruebas de regresión completas aprobadas (incluyen las 63 de API/contrato), 62 SQL locales y build Preview aprobado. No sumar suites solapadas.

2026-11-29 — SQL 4B exacto autorizado y aplicado solo en Supabase Preview mujwsfhkocsuuahlrssn: operations_shifts_api_stage4b_preview / 20261130020143. SHA256 B4599EBAD4DED73CC7AD8DDB6A117E318EFD991311669D3B9EF6B3A17A313874. RLS y cierre de acceso directo en tres tablas, RPC EXECUTE solo service_role, funciones/search_path verificados. Pasaron 11 comprobaciones RPC en transacción revertida (creación/replay/edición/publicación/snapshot/solapamiento/versión/cancelación/auditoría/denegación) y tres rechazos reales 42501 por rol. Cero planes/eventos/journal tras ROLLBACK; posiciones 26.644 y fuentes asistencia/eventos en cero conservadas. WARN de asesores iguales; INFO RLS sin políticas 52→54 por dos tablas cerradas nuevas. Sin usuarios/sesiones Auth nuevos, UI, APK ni Producción. 4B validada para SQL/RPC; piloto de escritura por sesión web e interfaz corresponde a 4C, no iniciada por este cierre. Ver GEOFIELD_SHIFTS_STAGE4B_APPLIED.json.
