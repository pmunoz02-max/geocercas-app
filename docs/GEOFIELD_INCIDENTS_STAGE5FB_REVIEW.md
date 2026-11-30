# Incidencias 5F-B: API de prioridad y responsable

2026-11-30. Entrega web/backend Preview exclusivamente; reutiliza SQL 5F-A aplicado como 20261130163004. Sin SQL nuevo ni interfaz.

## Contrato

Ruta `/api/incident-triage`, resuelta por la función Vercel existente `/api/auth?route=incident-triage`; no añade otra función serverless. Habilitada solo cuando VERCEL_ENV=preview y SUPABASE_URL corresponde exactamente a mujwsfhkocsuuahlrssn. Respuestas `Cache-Control: no-store, private`.

GET `org_id`, `mode=detail` (predeterminado), `id`, `before_version` opcional: consulta estado e historial mediante read_incident_triage. El historial usa versión descendente y cursor exclusivo; máximo100 por página, `has_more` y `next_version` provienen de SQL. Solo gestores o autor autorizado, incluida identidad runtime tracker válida. Un responsable asignado no adquiere acceso por esa asignación.

GET `org_id`, `mode=responsibles`, `after` opcional: directorio vigente de la organización mediante list_incident_responsibles, solo propietario/administrador web. Páginas de100, UUID ascendente exclusivo, `has_more` y `next_id`; ID/nombre/apellido sin correo, teléfono ni documento. No hay offset ni límite arbitrario.

POST JSON: `{org_id,operation_id,action:"set",data:{id,expected_version,expected_incident_version,priority,responsible_id,reason}}`. Todos los campos data son explícitos, incluso responsable null. expected_version admite0 para gestión aún no registrada; expected_incident_version comienza en1. Versiones enteras seguras hasta999999999999999. Prioridades unassigned/low/normal/high/urgent. Motivo recortado, obligatorio, hasta2.000 puntos de código. Límite de petición16KiB; solo application/json.

La respuesta incluye `schema_version:1`, `kind:"incident_triage"`, organización y usuario verificados, además del resultado SQL. `x-incident-triage-user` permite comprobar identidad esperada. Nunca se acepta actor, manager, snapshots, estado, afectación o versión calculada por el cliente. El servidor obtiene identidad con el adaptador existente: Auth.getUser para web o sesión runtime activa/no revocada/no expirada, membresía no revocada y org_members activo. SQL vuelve a validar organización, módulo y roles. Solo propietario/administrador web escribe; runtime no escribe ni consulta directorio.

No genera UUID, cambia versiones, reasigna a otra persona ni reintenta una escritura automáticamente. Tras pérdida de respuesta, el cliente deberá conservar y reenviar exactamente el mismo comando; SQL registra respuesta idempotente. Un conflicto exige revisión de intención y un UUID nuevo para un cambio distinto. Las operaciones anteriores de captura, fotos, transición y categorías no cambian.

## Errores y límites

- 400: petición/cursor/campos inválidos o reason_required; 401: autenticación ausente o mal formada; 403: identidad/permisos/módulo/incidencia no autorizados.
- 409: operation_conflict, incident_version_conflict o triage_version_conflict; no se resuelven automáticamente.
- 422: responsable no disponible, incidencia cerrada, sin cambios o validación SQL. Mensajes SQL desconocidos se ocultan.
- 503: triage_not_ready si falta esquema/RPC, retry_later por timeout/bloqueo/serialización. RPC y cliente Supabase con límite25s; no se filtran detalles SQL, tokens ni stack.
- 413 por petición/respuesta excesiva; respuestas acotadas a1MB. POST con tipo distinto o ausente devuelve415. Métodos distintos a GET/POST devuelven405.

## Validación

238 pruebas aprobadas: API5F-B, captura/incidencias/catalogos anteriores, Operations y sesiones de Visits. Cubren actor falso, aislamiento, ausencia/cambio de identidad, runtime, directorio restringido, campos/cursos ambiguos, versiones, idempotencia de transporte, Unicode, límites, errores y timeouts. Compilación Preview correcta. Se conservan las87 comprobaciones SQL5F-A de transacciones/concurrencia/replays y permisos; la API delega la atomicidad a esas RPC.

Estas pruebas de handler utilizan dobles de sesión/RPC; no se presentan como un piloto HTTP autenticado de mutación. La verificación de publicación y del rechazo HTTP sin sesión se registra al finalizar. Un piloto autenticado de gestión corresponde a5F-C, junto con interfaz, filtros y CSV. No se extraen credenciales del navegador ni se crean cuentas/sesiones para probar5F-B. Sin APK, GPS, datos nuevos de gestión ni Producción.

## Publicacion y comprobacion remota

Runtime 8082e15a5c9dafa3c7e29360a97eb07081dfd74d, Vercel success: https://vercel.com/pietros-projects-338208c7/geocercas-app-v3/2PWpkjpHQG7B4AFmuv7S531rhwsS . HTTP Preview real: detalle sin sesion401, directorio con token sintetico invalido403 y escritura sin sesion401; todos JSON seguro y no-store/private. No se usaron credenciales validas ni se crearon sesiones Auth. No se presenta esta comprobacion como piloto HTTP autenticado de escritura.

Consulta final: cero filas de gestion, auditoria y journal; dos incidencias existentes. Hashes incident da67fe7a4f2f554ff6b0ab9696777a7a y settings4414ebbf42467ec9e970265d52e75261 intactos. Se mantienen las 87 pruebas SQL locales de5F-A, 238 pruebas API/regresion de5F-B y build Preview correcto. Evidencias TEST_RESULT, HTTP_RESULT y PUBLICATION_RESULT en outputs. Siguiente5F-C interfaz/piloto autenticado; no requiere SQL nuevo por esta entrega.
