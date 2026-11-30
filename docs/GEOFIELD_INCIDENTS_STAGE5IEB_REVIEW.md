# GeoField 5I-E-B — API privada de fotos de formularios de incidencias

## Estado

SQL exacto autorizado y aplicado en Preview mujwsfhkocsuuahlrssn, migración20261130212501. Archivo conservado fuera de migrations automáticas. Los párrafos de preparación y publicación siguientes registran la evidencia previa. Sin cambios de UI de fotos, offline, Android, usuarios, GPS o Producción. 5I-E-A ya está aplicada y permanece cerrada.

## Contrato web

`/api/incident-form-photos` usa el dispatcher existente `/api/auth`, sin añadir otra función Vercel. Solo Preview, sesión Bearer verificada, organización activa y autorización SQL vigente. Se rechaza x-tracker-runtime. La pista opcional x-incident-form-photos-user debe coincidir con el usuario verificado; el cuerpo no establece actor, rutas ni permisos. Respuestas no-store/private.

POST JSON exacto `{org_id,operation_id,action,data}`. Acciones reserve, upload, confirm. Metadata exacta: id, incident_id, response_id, field_id, mime_type, byte_size, sha256. Upload sustituye byte_size por base64; el servidor calcula el tamaño real. Máximo2MiB, JPG/PNG, base64 canónico y firma inicial de tipo. El hash recibido debe coincidir con los bytes. No se valida en profundidad el decodificador de imagen ni la fecha/lugar de toma.

Reserve autoriza al autor original de la respuesta (incluye gestor solo si es ese autor), valida la definición y respuestas originales con el motor compartido, y reserva metadata+operación atómicamente. Upload repite esa reserva idéntica, sube con upsert=false, descarga el original, compara tamaño/firma/SHA256 y confirma. Un objeto duplicado409 se verifica; no se sobrescribe ni borra. Confirm permite recuperar una subida previa sin enviar los bytes otra vez: lee metadata autorizada, descarga y verifica antes de llamar la RPC. No confirma una foto inexistente ni cambia su identidad. Lista y detalle verifican ámbito, autor, manifiesto, ruta, estado, hash y tipo devueltos por SQL antes de usar Storage.

GET org_id, incident_id, response_id; mode=list predeterminado devuelve metadata sin rutas ni URLs. mode=photo exige id ready y genera URL privada por120 segundos, origen HTTPS y ruta exactos del bucket esperado. La URL es temporal y quien la posea puede usarla durante ese plazo; revocar la membresía bloquea nuevas emisiones, no invalida retroactivamente un enlace ya firmado.

RPC/Storage por paso con timeout15s y presupuesto45s; se aborta el transporte y no se continúa a otro paso tras un timeout. Resultado incierto conserva la reserva/objeto privado; el consumidor debe mantener operación y payload para reintentar. No hay borrado compensatorio ni reintento automático de escrituras. El parser existente3MiB contiene el JSON máximo2900000 bytes; bytes de foto2MiB. Respuesta RPC limitada1MB y listado hasta150 fotos (50 preguntas x3).

## SQL revisable

Nueva tabla incident_form_photo_operations: clave org/actor/operation, foto única pororg, hash de petición y recepción del servidor; RLS sin políticas ni grants directos a PUBLIC/anon/authenticated/service_role. Journal inmutable. Reserva y journal en una transacción. Tres RPC service-only con search_path vacío, timezoneUTC, lock_timeout2s, statement_timeout15s. Helpers invoker privados sin EXECUTE concedido. No se altera metadata de fotos5I-E-A, respuestas o incidencia al subir.

Misma operación+payload devuelve la misma foto; cambios de hash/ID/metadata producen conflicto. Otra operación para la misma foto también se rechaza. Nueva reserva exige módulo activo e incidencia no cerrada; una reserva existente puede continuar tras cierre/desactivación/retirada del formulario, porque completa el manifiesto original. Autorización vigente y autor original obligatorios también para replay. Tracker ajeno, gestor que intenta subir por otro autor, organización ajena y membresía revocada se rechazan. Gestores pueden consultar fotos de incidencias de su organización; tracker solo las incidencias propias según la autorización existente.

La validación semántica de preguntas/condiciones sigue en la API Node, frontera privilegiada confiable. SQL comprueba manifiesto/identidad y metadata; no duplica el motor. Una llamada service_role fuera de esta API no acredita la verificación binaria. No se acepta bandera validated suministrada por cliente.

Único cambio a función previa: capture_context devuelve photos_supported=true en vez de false; cuerpo anterior normalizadoMD5 91b2484568a6a5759e1f59006c7f238e verificado en Preview y exigido como prerrequisito. La reserva usa el bucket privado5I-E-A existente, exige su configuración original y no añade políticas Storage. El API anterior de respuestas solo acepta manifiestos no vacíos cuando esta capacidad SQL está activa. Antes de aplicar el SQL sigue rechazándolos; la UI5I-D-C no habilita selector todavía. Las respuestas sin fotos conservan su contrato.

Rollback revisable separado: restaura photos_supported=false y elimina únicamente las RPC/helpers/journal nuevos, negándose si existen operaciones, fotos o manifiestos de foto no vacíos. No borra archivos, respuestas ni bucket5I-E-A. No se ejecuta automáticamente.

## Validación y límites

205 pruebas Node/API/regresión aprobadas: permisos, transporte, identidad, metadata estricta, base64, firma/hash, subida duplicada, bytes distintos, timeout sin continuación, no sobrescritura, firma de URL120s, origen/ruta, contexto histórico y capacidad SQL. Build2600 módulos correcto. PostgreSQL17 aislado --network none, SQL previo real con stubs mínimos de Storage/unidades/respuestas de órdenes. Bytes y URLs se ensayan en mocks de SDK, no como subida real a Supabase.

Baseline remoto solo lectura: incidencias3/respuestas1/operaciones de respuestas1/vínculos2; metadata y objetos de fotos5I-E-A0. Journal nuevo ausente. La publicación se comprueba antes de pedir autorización SQL; no constituye piloto de subida real. La UI y piloto autenticado con fotos corresponden a5I-E-C.

## Fuentes

- [Supabase upload](https://supabase.com/docs/reference/javascript/storage-from-upload): subida con upsert=false.
- [Supabase createSignedUrl](https://supabase.com/docs/reference/javascript/storage-from-createsignedurl): plazo de lectura privada.
- [Supabase Storage access control](https://supabase.com/docs/guides/storage/security/access-control): separación de privilegios y controles RLS.

Resultado SQL final: 61 comprobaciones aprobadas. SHA256 exacto: `d02bb2c3e31e2ac5190d1db5c864872d1f74314817a2ab9dd7e6aae2fcb70f94`. Incluye atomicidad forzada, concurrencia idéntica, recuperación de reserva pendiente tras cierre/desactivación, revocación, journal inmutable y rollback vacío/no vacío. SQL sin aplicar.

Publicación final confirmada: runtime `2fafef6b67dd185584b59327507ffda0c635ffe2` en Preview, Vercel success. HTTP real GET/POST sin sesión401, DELETE405. No hubo carga de fotos ni SQL remoto nuevo. RPC/journal5I-E-B siguen pendientes de autorización y aplicación; interfaz y piloto de fotos pendientes5I-E-C.


## Aplicación autorizada y verificada — 2026-11-30

Migración20261130212501 incidents_form_photo_api_stage5ieb_preview aplicada solo en Preview. SHA256 exacto d02bb2c3e31e2ac5190d1db5c864872d1f74314817a2ab9dd7e6aae2fcb70f94. Journal RLS sin políticas/grants directos y tres RPC service-only con search_path vacío, timezoneUTC y límites2s/15s verificados. Helpers privados invoker sin ejecución concedida; trigger inmutable presente. Capacidad photos_supported=true confirmada mediante RPC real sobre el piloto existente.

Doce comprobaciones remotas en transacción revertida: seis denegaciones RPC anon/authenticated, tres denegaciones SELECT directo al journal incluyendo service_role, lectura autorizada vacía, confirmación sin reserva rechazada y reserva fuera de manifiesto rechazada. Al terminar, fotos/operaciones/objetos0. Hashes de incidencias/respuestas/vínculos y funciones públicas anteriores intactos. Comparación del advisor sin avisos nuevos (no implica ausencia de hallazgos previos). 61 pruebas SQL locales y205 API/regresión anteriores conservadas.

La API y base están disponibles; no se realizó una subida real en este turno. Interfaz y piloto HTTP autenticado de fotos pendientes5I-E-C. Sin fotos personales, GPS, APK ni Producción.
