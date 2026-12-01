# Productividad 6B — API y fuente consistente

2026-11-30. Exclusivamente Preview mujwsfhkocsuuahlrssn. SQL pendiente de autorización exacta; no aplicado.

## Entrega

GET /api/productivity usa el endpoint compartido de Vercel. Recibe org_id, order_ids (UUID separados por coma,1–50), group_by (order/person/crew/activity/geofence) y período opcional from/to con zona y microsegundos. Devuelve indicadores del motor6A, hora UTC de generación y versiones textuales de las órdenes fuente. Los filtros no mutan la organización activa ni la sesión GPS.

Solo gestores owner/admin con sesión web y membresías vigentes. Se reutiliza identifyOperationsActor y se comprueba la pista de identidad opcional. Trackers, runtime, identidades ajenas y escrituras se rechazan antes de leer fuentes. Producción devuelve404. Cache-Control no-store, private y Pragma no-cache.

## SQL revisable

La fuente nueva read_operations_productivity_source(org,actor,orders) ejecuta una lectura STABLE con instantánea de la sentencia. Verifica organización activa/no suspendida y gestor activo en org_members y memberships no revocada. No llama al helper histórico con FOR SHARE, incompatible con esta lectura STABLE.

Las tablas existentes no conceden SELECT directo a service_role, confirmado por metadatos vivos. Se propone una RPC SECURITY DEFINER con search_path vacío y objetos cualificados, sin ampliar grants de tablas. EXECUTE se revoca de PUBLIC/anon/authenticated y se concede solo a service_role; además exige claims de rol service_role. El actor es resuelto por la API, nunca aceptado del query HTTP. Se configuraron15s de statement_timeout,2s lock_timeout y UTC.

La lectura incluye exclusivamente órdenes solicitadas, unidades, cantidades de avances y atribución original de sesión/cuadrilla. No incluye notas, fotos, URLs privadas, costos o tiempos del dispositivo. Un vínculo de cuadrilla permanece histórico aunque la pertenencia termine. NUMERIC y versiones bigint viajan como texto.

Límites:50 órdenes,10000 avances y2000000 bytes de fuente. Se rechaza la petición entera si contiene orden ajena/inexistente, IDs duplicados/nulos, más filas o un payload excesivo; no hay truncamiento ni paginación de una instantánea partida. Para más volumen se deberá diseñar un mecanismo de exportación consistente, sin presentarlo como resuelto aquí.

La API llama una sola vez a la RPC con deadline20s, valida el esquema/identidad/órdenes/decimales textuales y ejecuta6A. Falta de RPC devuelve503 productivity_not_ready; límites422, denegación403, timeout/reintento503. Los mensajes internos de PostgreSQL no se transmiten. No hay reintentos automáticos ni cambios de datos.

SHA256 SQL: 8accf70bdb86439a4cc7ecc71034c15245d9d8b90c4a3e3cf08626c19a17afbf.

Archivo CLI: supabase/migrations/20261201033427_productivity_stage6b_preview.sql. Copia exacta revisable en outputs/GEOFIELD_PRODUCTIVITY_STAGE6B_REVIEW.sql y supabase/preview-releases/productivity-stage6b/proposed.sql. Reversión separada: rollback.sql elimina únicamente la RPC nueva; no borra tablas ni datos.

## Validación y límites

149 pruebas API/motor/informe/regresión Operations aprobadas.28 comprobaciones PostgreSQL17 local sin red: permisos, rol/organización, números grandes y microsegundos, cuadrilla histórica, selección vacía/duplicada/ajena, límites de filas/payload, reversión/reaplicación e integridad de fuentes. Comprobación integrada SQL sintético→API→motor preservó90000000000000.000001 y versión9007199254740993 sin redondeo. Build2611 aprobado. El contenedor de pruebas fue detenido.

La réplica local usa tablas mínimas con las columnas verificadas, no todos los triggers/constraints del proyecto. Esto no acredita ejecución remota ni piloto HTTP autenticado. Antes de autorización, Preview conserva6 órdenes y5 avances; hashes93922c8f1f163bce621043652e507949 y9c75938eb945a82a6537748c476143b9, respectivamente; la RPC nueva está ausente.

Después de aplicar el SQL autorizado: comprobar ACL/configuración/advisors, lecturas remotas de gestor, denegaciones y conciliación. Interfaz y piloto visual siguen pendientes6C. Sin APK, activaciones, Paddle, GPS ni Producción.

Referencias oficiales revisadas: [roles de Postgres](https://supabase.com/docs/guides/database/postgres/roles), [riesgo de funciones SECURITY DEFINER ejecutables por clientes](https://supabase.com/docs/guides/observability/advisors?queryGroups=lint&lint=0029_authenticated_security_definer_function_executable), [volatilidad e instantáneas](https://www.postgresql.org/docs/current/xfunc-volatility.html). El changelog de Supabase revisado no exige actualizar dependencias para este incremento.

## Aplicación autorizada

2026-11-30 — SQL6B exacto autorizado y aplicado solo en Preview mujwsfhkocsuuahlrssn, migración productivity_stage6b_preview /20261201034813. SHA2568accf70bdb86439a4cc7ecc71034c15245d9d8b90c4a3e3cf08626c19a17afbf verificado. RPC STABLE service-only, search_path vacío,15s/2s y UTC; anon/authenticated sin EXECUTE. Pasaron5 aserciones de lectura y7 denegaciones reales/validación en transacción revertida. Fuente real completa6 órdenes/5 avances procesada en las cinco agrupaciones mediante API en proceso con identidad inyectada; no es piloto HTTP autenticado. Hashes de órdenes/avances y asesores de seguridad idénticos antes/después. Conservadas149 pruebas API y28 SQL locales previas. Sin UI/APK/GPS/Producción. Siguiente6C interfaz y piloto autenticado. Evidencia outputs/GEOFIELD_PRODUCTIVITY_STAGE6B_APPLIED.json.
