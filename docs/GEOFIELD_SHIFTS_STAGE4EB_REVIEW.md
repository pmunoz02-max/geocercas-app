# 4E-B: API de fichajes declarados

SQL exacto autorizado y aplicado el 4 de diciembre de 2026 exclusivamente en Supabase Preview mujwsfhkocsuuahlrssn: shifts_capture_stage4eb_preview, SHA256684c0fda46adffdd6b1b460570387f60c550c21f1217539598690ca3892b363b. API HTTP NO publicada, preparada localmente en rama preview. Sin UI ni APK nuevos. La prueba física de clasificación GPS sigue diferida; los costos comerciales quedan para clientes reales.

## Contrato y permisos

Endpoint /api/shift-captures en multiplexor auth existente, sin nueva función Vercel. POST: org_id, operation_id, data con shift_plan_id, expected_plan_version, capture_kind, declared_at UTC canónico, location_status y latitude/longitude/accuracy_m explícitos (null si unavailable). GET: org_id y exactamente uno de shift_plan_id u operation_id. El primero entrega hasta dos capturas; el segundo recupera solo un recibo del actor actual.

Actor obtenido de Auth o sesión runtime existente, nunca del cuerpo. Reutiliza identifyOperationsActor. Header x-shifts-user opcional solo comprueba coincidencia, no concede acceso. Android runtime valida sesión activa/no revocada/no caducada tanto en HTTP como SQL usando únicamente SHA256 del token dentro de la RPC; no almacena ni devuelve token/hash de sesión. Runtime no puede heredar privilegios owner/admin. SQL exige invocador service_role, organización activa/no suspendida y roles coincidentes/vigentes en ambas membresías. Funciones públicas EXECUTE solo service_role; helpers privados invoker cerrados. Tabla 4E-A permanece sin grants directos ni políticas.

POST es autocaptura incluso para owner/admin. Persona vigente y user_id actual deben coincidir con capture_user_id congelado al publicar el plan. Verifica vigencia de persona para el período planificado. No hay captura por terceros. Un gestor web puede leer capturas de una jornada de su organización; tracker solo las de su identidad actual. Revocación de persona/membresía/sesión se comprueba antes de replay/recuperación. Módulo deshabilitado impide POST pero conserva lectura autorizada de historia.

## Atomicidad, recibos y conflictos

Ninguna tabla nueva. El registro inmutable 4E-A es el recibo y la evidencia de actor, declaración, recepción, plan y ubicación declarada. No modifica la auditoría de planificación ni inserta fichajes automáticos desde GPS.

Serializa con la misma clave advisory por persona de los escritores de planes; mantiene bloqueo compartido del plan/persona. Otra clave org/actor/operación ordena reintentos. Hash se calcula en SQL sobre organización, actor y datos; normalización de objeto jsonb evita depender del orden de claves. Mismo UUID/payload devuelve exactamente el recibo original; payload cambiado devuelve operation_conflict. Replay autorizado sigue recuperando su snapshot aunque el plan haya cambiado/cancelado. No altera la hora de recepción original.

Nueva captura exige plan publicado y versión esperada. Si está vinculado a orden, exige orden ready/in_progress/paused y participante activo. Un segundo UUID para el mismo tipo en la jornada produce capture_conflict. Entrada debe ser anterior a salida; incoherencia produce capture_sequence_conflict. Admite salida antes de recibir la entrada por sincronización fuera de orden; una salida sola sigue incompleta y no acredita duración. No hay descansos o varias parejas por jornada en esta entrega.

Hora declarada más de cinco minutos futura respecto del servidor se rechaza explícitamente; no se corrige. Horas antiguas siguen siendo declaraciones no verificadas. Sin GPS se puede capturar unavailable. Ubicación reported no acredita dónde estuvo la persona, ni clasifica caminar/vehículo. No calcula horas trabajadas, ausencias, retrasos o nómina.

## Transporte y recuperación

GET/POST con no-store/private y nosniff, JSON máximo8192 bytes, claves cerradas, identidad y recibos validados, timeout25s. Ausencia de RPC devuelve shift_captures_not_ready; bloqueo/timeout devuelve retry_later; conflictos409. No expone diagnósticos internos. Ante respuesta perdida, futuro cliente deberá conservar UUID/payload y consultar GET operation_id antes de reintentar. No existe aún la cola/UI de captura: corresponde a4E-C. Un 409/422 no autoriza descartar el pendiente local ni reenviar con otra identidad.

## Validación

45 comprobaciones SQL locales, PostgreSQL aislado sin red con fuentes mínimas sintéticas. Incluyen captura/replay/recuperación, revocación y caducidad runtime, permisos web/tracker/gestor, suspensión, deshabilitado, fechas/ubicación, plan/orden/participación, cambio de versión, historia tras cancelar, dos clientes concurrentes con UUID igual y distinto, rollback/reaplicación conservando recibos y permisos reales de roles. No equivalen a integración con todos los triggers remotos ni a piloto Android.

89 pruebas JS de contrato, API nueva y regresión de API de planes aprobadas. Compilación Vite aprobada con avisos existentes de tamaño/Browserslist. No se afirma piloto HTTP autenticado remoto. Evidencia outputs/GEOFIELD_SHIFTS_STAGE4EB_LOCAL.json.

Rollback separado elimina solamente RPC/helpers4E-B y conserva íntegramente tabla/capturas4E-A; requiere autorización separada si se necesita. No publica ni promueve Producción. Antes de aplicar, verificar hash del archivo exacto y proyecto destino. Después, permisos/metadatos y denegaciones antes de habilitar UI.

Verificación remota: RPC/helpers/grants/search_path correctos, tabla sigue cerrada, lectura SQL de gestor devuelve historia vacía y siete intentos indebidos denegados en transacción revertida. Capturas0/jornadas2/avances5/formularios8/incidencias4 conservados por conteo. No se insertaron fichajes ni se probó HTTP/Android en este cierre. Evidencia outputs/GEOFIELD_SHIFTS_STAGE4EB_APPLIED.md. Asesor INFO de RLS sin políticas para la tabla cerrada esperado; no es auditoría global limpia.

Siguiente: preparar4E-C interfaz/cola durable y piloto autenticado, publicando API/UI con alcance aprobado. Nada de activación automática, facturación o clientes reales.
