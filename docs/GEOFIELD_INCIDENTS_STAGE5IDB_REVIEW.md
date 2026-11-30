# 5I-D-B: API de respuestas versionadas de incidencias

30 de noviembre de 2026. Exclusivamente Preview `mujwsfhkocsuuahlrssn`. SQL preparado, NO aplicado; requiere autorización del archivo exacto `outputs/GEOFIELD_INCIDENTS_STAGE5IDB_REVIEW.sql`. SHA256 `d7cab23265b2975a7ff375858c9540ba69d31c3bf7be8fed570c5f915d96f2b9`.

## Resultado y contrato HTTP

Nueva ruta `/api/incident-form-responses`, dentro de la función existente de autenticación. Solo entorno Vercel Preview con la URL Supabase del proyecto permitido. Sesión web verificada, sin runtime Android. El actor proviene de Auth; no se aceptan actor, hashes de respuestas, snapshots, validación declarada o recepción del cliente. La base vuelve a comprobar organización y membresías canónicas vigentes: gestores pueden acceder a incidencias de su organización; trackers únicamente a incidencias de las que son autores, conforme al contrato existente de lectura/observación. No se agrega una restricción nueva de asignación de geocerca para seguimientos de incidencias existentes.

GET requiere `org_id`, `incident_id` y admite tres modos:

- `capture`: contexto actual con revisión de incidencia, vínculo/versiones, definición publicada y `photos_supported:false`. Requiere módulo habilitado, incidencia abierta, clasificación válida y vínculo/formulario vigentes; precedencia subcategoría antes que categoría.
- `list` (predeterminado): metadatos de respuestas confirmadas, recepción/UUID descendentes,100 filas con candidato101 y cursor exclusivo `before`/`before_id`. No incluye respuestas JSON ni snapshots voluminosos.
- `detail`: exige `id`; devuelve respuesta inmutable y definición original, incluso si después se retiró la versión o se desactivó el vínculo/módulo. La organización y el acceso a la incidencia siguen comprobándose.

POST JSON `{org_id, operation_id, action:"submit", data}`. Campos exactos de `data`: `id`, `incident_id`, `incident_version`, `binding_id`, `binding_revision`, `form_id`, `form_version_id`, `schema_hash`, `answers`, `captured_at`. UUID normalizados a minúsculas; revisiones enteras positivas. Hora de captura UTC válida, normalizada a milisegundos, y no más de5 minutos futura al aceptar una escritura nueva. Se conserva como declarada, separada de la recepción del servidor.

## Validación e idempotencia

La preparación consulta primero el journal por organización/actor/operación y hash del payload normalizado, bajo el mismo bloqueo de operación que la escritura. Si ya existe, devuelve el resultado original sin evaluar otra vez el catálogo/estado actual. La autorización vigente permanece obligatoria: una membresía revocada no puede recuperar el replay. Misma operación con payload distinto produce409.

Para una operación nueva, la API valida la definición devuelta y reutiliza `validateFormAnswers` de Formularios: requeridos, desconocidos/ocultos, condiciones, límites, selecciones, fechas, booleanos, ubicación declarada y cantidades con unidad. Cero y false se conservan. Los errores devuelven422 con `issues` por campo. La escritura vuelve a comprobar las revisiones y el contexto antes de insertar, por lo que un cambio ocurrido tras la preparación no cambia silenciosamente la versión.

La validación semántica de preguntas se ejecuta en la API Node; las RPC SQL no duplican ese motor. Las RPC únicamente son ejecutables por service_role, una frontera de servidor confiable, y no aceptan un indicador del cliente que sustituya la validación. La misma clave nunca se expone al navegador. Configuración SECURITY DEFINER justificada por tablas cerradas, search_path vacío y límites locales; helpers invoker en esquema privado. [Documentación oficial de funciones y privilegios](https://supabase.com/docs/guides/database/functions).

Respuesta inmutable5I-D-A y journal nuevo se guardan en una sola transacción. Un fallo del journal revierte la respuesta. Reintentos simultáneos idénticos producen una sola respuesta; payloads distintos bajo una operación tienen un ganador. No se incrementa la versión de la incidencia ni se crea avance de trabajo. No se reintentan escrituras automáticamente desde el handler.

## Acceso y límites

Journal con RLS, cero políticas y todos los privilegios directos revocados, incluyendo service_role; UPDATE/DELETE prohibidos. Las respuestas5I-D-A conservan sus privilegios cerrados. Cuatro RPC nuevas para preparar, guardar, leer contexto y leer respuestas; no se altera ninguna RPC anterior. Solicitud64KiB, answers48KB, respuesta1MB y timeout25s por llamada; lock_timeout2s y statement_timeout15s SQL. Errores seguros, no-store y validación de identidad/organización/versión/orden/microsegundos en las respuestas del servidor.

Las fotos de formularios aún no tienen reserva/almacenamiento propio para incidencias. Se rechazan arrays no vacíos de referencias de foto con `form_photos_not_supported`. Un campo foto obligatorio no puede completarse en esta etapa; se puede usar una versión publicada sin ese requisito. No se inventan URLs ni se asocian fotos de órdenes. Ubicaciones declaradas no acreditan captura física. No se solicita GPS durante estas comprobaciones.

## Evidencia y pendiente

53 pruebas SQL locales PostgreSQL17 sin red aprobadas: permisos, autor/gestor, revocación, replay, conflictos, cierre/desactivación, atomicidad, concurrencia,109 respuestas en páginas100+9, cursores e inmutabilidad.281 pruebas API/regresión aprobadas: validador de Formularios, condiciones, cero/false, unidad/ubicación, fotos sin respaldo, límites, identidades y errores. Build2596 módulos correcto.

Preview leído sin cambios: respuestas de incidencias0 y journal ausente; hashes incidencias `da67fe7a4f2f554ff6b0ab9696777a7a`, respuestas de órdenes `310c4eab207d372e7b68e4fbe6337482`, vínculos `711aa645e816493c7e5f19cfd0df7704`, funciones públicas `eeb6372d9d927f4eb50361999de1194c`.

Publicación confirmada: runtime4e2ac0ea15dbaf1735e86214df7dc26a3b70a57d en Preview, Vercel success. HTTP real GET/POST sin sesión401 y DELETE405. La conciliación posterior conserva los hashes previos; respuestas0 y journal/RPC nuevos ausentes. SQL fuera de migrations, sin aplicación automática; rollback se niega si contiene operaciones y conserva respuestas/configuración anteriores. Interfaz/piloto de captura, fotos, offline y Android quedan pendientes. Sin SQL remoto aplicado, usuarios Auth nuevos, GPS, APK o Producción.

2026-11-30 - SQL5I-D-B exacto autorizado y aplicado exclusivamente en Preview mujwsfhkocsuuahlrssn, migracion20261130203113. SHA256 d7cab23265b2975a7ff375858c9540ba69d31c3bf7be8fed570c5f915d96f2b9. Journal RLS cerrado y cuatro RPC service-only con configuracion segura verificados; cero privilegios directos o ejecucion privada. Respuesta temporal validada con motor compartido y RPC reales como service_role para tracker autor: preparar/guardar/replay/conflicto/listado gestor/detalle/actor no autorizado/journal coherente/recuperacion tras cierre y desactivacion/inmutabilidad aprobados en transaccion revertida. Respuestas y operaciones0 al finalizar; incidencias2/respuestas de orden8/vinculos1 con hashes previos y funciones anteriores intactos. Cero advertencias nuevas; INFO esperado de RLS sin politicas en journal cerrado.53 pruebas SQL locales y281 API/regresion previas conservadas. API Preview publicada y base disponible; interfaz/piloto HTTP autenticado de captura pendientes5I-D-C. Fotos de formulario sin soporte de Storage aun rechazadas. Sin APK/Auth nuevo/GPS ni Produccion. Ver GEOFIELD_INCIDENTS_STAGE5IDB_APPLIED.json.
