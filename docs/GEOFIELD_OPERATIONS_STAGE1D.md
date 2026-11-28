# Operations 1D: interfaz, offline, fotos y Android Preview

Estado: SQL 1D autorizado, aplicado y validado por HTTP en Preview. Prueba física Android
pendiente: el usuario indicó que no hay dispositivo disponible. No se declara 1D completada.
Entorno exclusivo: rama preview y Supabase mujwsfhkocsuuahlrssn. Fecha local: 2026-11-27.

## Interfaz y contratos

Ruta /operaciones, acceso desde los módulos y panel integrado en /tracker-gps de Preview.
Navegación y página bloqueadas fuera de Preview (salvo desarrollo local). Administración:
activación explícita, unidades, órdenes, participantes, publicación y revisión de avances.
Tracker: órdenes asignadas, inicio/pausa/reanudación/cierre, cantidades incrementales, notas
y hasta tres fotografías opcionales. Totales declarados/aprobados/rechazados distinguen
orden completa de datos propios. No se infiere una meta individual de la meta de la orden.
Textos completos ES/EN/FR; nuevas claves añadidas sin reemplazar namespaces existentes.

Se amplía la misma API /api/operations, sin una nueva función Vercel ni cambios en GPS.
read_operations_setup lista catálogos administrativos de actividades/personas/unidades por
organización en páginas de 100. La UI carga esas páginas para seleccionar referencias
existentes, sin duplicar catálogos. Los contratos 1B/1C previos siguen disponibles.

Las escrituras de ejecución nuevas incluyen data.captured_at y se dirigen a
save_work_execution_device; sin captured_at conservan save_work_execution de 1C. Lecturas
execution_device/progress_device usan read_work_execution_device. La RPC nueva envuelve
la existente en la misma transacción, conserva sus permisos/versiones/ledger y agrega una
bitácora inmutable de declaraciones del dispositivo, vinculada a la solicitud original.
No se reemplazan ni reescriben las funciones aprobadas en las etapas anteriores.

## Offline y conservación

IndexedDB geofield-operations-v1 separa org_id:user_id. Antes de enviar se persisten el
cuerpo inmutable, operation_id, fecha declarada y fotos completas. Los mismos UUID y datos
se reutilizan después de timeouts, reinicios o reconexión. No se guardan tokens en la cola.
Las cadenas por sesión respetan expected_version. La UI proyecta las transiciones locales
pendientes sin presentarlas como confirmadas por el servidor. Un inicio offline exige una
orden publicada previamente descargada y un participante propio disponible en la caché.

Una confirmación de avance y la versión confirmada se guardan en una sola transacción
IndexedDB. La proyección persistida nunca retrocede por un replay tardío. Las fotografías
solo se retiran de la cola cuando cada adjunto queda confirmado; una subida parcial no
redeclara cantidades. Web Locks coordina pestañas cuando está disponible; el ledger SQL
sigue siendo la autoridad contra duplicados. La identidad se revisa antes de cada envío y
se vuelve a comprobar antes de modificar la cola tras una respuesta.

401/503/timeouts conservan el pendiente para reintentar con sesión/conexión válidas.
400/403/404/409/422 conservan y detienen la cola para revisión. Un conflicto no se sobrescribe
con otra versión. Exportación JSON incluye el cuerpo y las fotos del dispositivo. El usuario
puede archivar explícitamente toda la cadena de una orden: conserva sus bytes en el archivo
local exportable, sin borrarlos ni volver a declarar cantidades. Para corregir, primero se
reconcilia con el servidor y luego se registra una nueva operación consciente.

Un service worker exclusivo de Preview precarga el shell y los assets de la aplicación;
solo mantiene navegación /operaciones o /tracker-gps y recursos estáticos /assets. Nunca
cachea API, Authorization, objetos privados, URLs firmadas o recursos de otro origen.
La persistencia local depende del almacenamiento del navegador/WebView: borrar datos de
la aplicación o desinstalar puede perder pendientes; la UI ofrece exportación antes de ello.
No se ha certificado el arranque completo de Auth/WebView sin red en un teléfono.

## Relojes y cantidades

captured_at es una declaración no verificada del dispositivo. received_at y los tiempos
originales de 1C siguen siendo del servidor. La RPC admite capturas de hasta 30 días,
hasta cinco minutos de adelanto y secuencia monotónica por sesión; rechaza cambios de
reloj incompatibles y revierte también la mutación de 1C. Un replay confirmado conserva
su recepción original y no cambia por vencer después la ventana de capturas nuevas.

La lectura calcula device_declared_seconds solo sobre tramos cerrados start/resume hasta
pause/finish, ordenados por versión de sesión. No incluye pausas ni extrapola un tramo
abierto. Se muestra como no validado. El tiempo del servidor no se convierte en tiempo
real de campo por procesar una cola, y el reloj del dispositivo no se usa para nómina,
asistencia ni prueba de presencia. Captura y recepción de cada avance se muestran separadas.

## Evidencia fotográfica

SQL propuesto: work_progress_photos y work_device_events, RLS cerrada y sin acceso directo
para PUBLIC/anon/authenticated/service_role; cinco RPC service-only y un helper privado,
con search_path vacío. FKs RESTRICT preservan evidencia. Bucket operations-evidence privado,
JPG/PNG y límite 2 MB. No se agregan políticas Storage: el backend verifica identidad,
organización y propiedad antes de usar su credencial de servidor.

attach_photo valida UUID, base64 canónico, firma de archivo, tamaño, MIME, fecha y ubicación
con el validador existente de Incidencias. Almacena una ruta org/avance/foto/SHA256 inmutable,
sin upsert, y metadatos/auditoría idempotentes. Máximo tres adjuntos por avance. Managers no
pueden adjuntar como un trabajador; un avance revisado ya no acepta evidencia nueva.
Los replays confirmados siguen autorizándose con identidad y vínculos vigentes. La lectura
administrativa conserva acceso histórico; tracker solo puede leer evidencia propia autorizada.

Las URLs firmadas duran 120 segundos, se obtienen bajo demanda y no se persisten en la cola.
Una URL ya emitida puede seguir funcionando hasta su expiración tras una revocación. La
interfaz puede mostrar la imagen dentro de la página, evitando depender de navegación
externa del WebView. La ubicación al adjuntar no acredita el lugar donde se tomó la foto.

Un timeout ambiguo entre Storage y SQL conserva el objeto para reconciliar y reintentar;
no se borra evidencia ante una respuesta incierta. La repetición reconoce objetos ya subidos.
Antes de un piloto se debe reconciliar cualquier objeto huérfano no referenciado; no hay
un borrado automático programado de huérfanos en esta entrega. La prueba HTTP preparada
retira su objeto mediante Storage API y después requiere limpiar metadatos y fixtures.

## Android

Se trabajó sobre una copia aislada del proyecto geocercas-twa-preview; el original permanece
intacto. Parche reproducible: docs/android-patches/operations-stage1d-preview.patch.
operationsRequest usa destino fijo HTTPS Preview, valida origen, aplicación .preview,
org y usuario antes/después de renovar sesión; deshabilita redirecciones y limita query
al conjunto mode/id/cursor/kind. El token permanece nativo; x-operations-user impide
procesar una respuesta bajo otra identidad. El transporte web no recurre a tokens JavaScript
si detecta un bridge Android antiguo sin operationsRequest: requiere actualizar la aplicación.

Se reutiliza el selector de imágenes ya existente y restringido al origen Preview. La APK
es com.fenice.geofieldgps.preview, versión 22 / 1.5-preview-operations, variante debug.
No se copió ni usó un keystore de publicación. No está instalada en dispositivo alguno.
Una firma debug distinta puede impedir actualizar una instalación existente: no desinstalar
ni borrar datos para resolverlo sin antes respaldar pendientes y revisar la firma.

Compilación assembleDebug y testDebugUnitTest correctas: 15 suites, 74 pruebas, cero fallos,
errores u omitidas. Se usó un Gradle home y un Android user home dentro del workspace.
Los avisos de Gradle/Kotlin/D8 de dependencias existentes quedan en el log de construcción;
no se actualizaron versiones para silenciarlos. Esto no sustituye la prueba física GPS.

## Verificación y pendientes

- SQL local PostgreSQL 17: 52 regresiones 1C, 31 fotos/catálogos y 19 cronología offline.
  El catálogo Storage local mínimo no prueba el transporte real del servicio Storage.
- Suite web completa y pruebas específicas de cola, interfaz, fotos y shell registradas en
  GEOFIELD_OPERATIONS_STAGE1D_VALIDATION.json. El build local compila.
- Prueba HTTP Preview preparada en scripts/test-operations-stage1d-preview-http.mjs;
  ejecutada después de autorización: 47 comprobaciones aprobadas. Usa organización/usuarios
  sintéticos, confirma acceso privado y replays, cierra sesiones y retira su objeto Storage.
- Inspección visual pendiente: el navegador disponible no accedió al servidor local y la
  superficie nativa no estaba disponible. Pruebas de componentes no equivalen a revisión visual.
- Android físico pendiente por falta de dispositivo, confirmado por el usuario. No se
  certifican selector, persistencia tras cierre del proceso, GPS ni reconexión en teléfono.
- SQL 1D aplicado solo en Preview: 20261128043707; bucket privado y permisos verificados.
  Cero datos de prueba/activaciones tras limpieza. Producción no fue consultada ni modificada.

Instalación autorizada completada exclusivamente en mujwsfhkocsuuahlrssn: objetos/grants
verificados y prueba HTTP aprobada; objeto/metadata/device events/ledger/fixtures retirados.
Sigue pendiente revisar visualmente ES/EN/FR.
Para cerrar 1D hace falta además el protocolo físico de GEOFIELD_OPERATIONS_STAGE1D_ANDROID_QA.md.
Rollback-empty se niega si hay fotos, eventos o archivos; no borra evidencia ni modifica 1C.
El bucket vacío permanece privado y se retira únicamente mediante Storage API tras revisión.

Referencias oficiales revisadas: https://supabase.com/changelog.md y
https://supabase.com/docs/guides/storage/security/access-control .

SQL concreto entregado para autorización: SHA256 50F71E2F1B0EAB5EA293BD738C6F68500686440FBBD77CADEB414308F627F492.

## Aplicación autorizada y comprobación remota

2026-11-27 (fecha local): usuario autoriza aplicar el SQL 1D. Se verifica SHA256
50F71E2F1B0EAB5EA293BD738C6F68500686440FBBD77CADEB414308F627F492 y proyecto
ACTIVE_HEALTHY; se aplica operations_offline_evidence_stage1d_preview, versión 20261128043707.
El archivo aprobado permanece inalterado; copia exacta en applied.sql. Dos tablas RLS sin
acceso directo de aplicación, cinco RPC EXECUTE service_role y helper sin EXECUTE para ese
rol; todos con search_path vacío. Bucket privado 2 MB JPG/PNG confirmado.

Run a722578e-4cfd-48a4-8ac8-b0b62564a3e9: 47 comprobaciones HTTP aprobadas. Tres usuarios
Auth y una organización sintéticos. Validaron catálogos administrativos, tracker web/runtime,
cronología no verificada del dispositivo, declaraciones/revisión separadas, subida PNG,
replay sin duplicados, conflictos, URLs firmadas y rechazo de acceso público sin firma.
No hubo correos ni pruebas con clientes reales.

Conciliación: orden completed v9, dos avances (12,25 declaradas/10 aprobadas y 2 rechazadas),
una foto, seis eventos de dispositivo y quince solicitudes/eventos globales. La foto se
retiró por Storage API; luego se limpiaron registros mediante transacción con guardas de
identidad y cantidades; sesiones web cerradas, runtime revocado y tres usuarios Auth retirados.
Verificación posterior: cero registros Operations, objetos del bucket, organización, usuarios,
runtime, membresías y billing del fixture; cero organizaciones activadas. Logs del proveedor
pueden conservar el rastro habitual de prueba: no se borraron esos logs.

Advisor: 43 INFO RLS sin políticas (41 anteriores + dos tablas cerradas nuevas). WARN
conservan sus conteos: 85 search_path, 3 extensiones, 286 definer anon, 293 definer authenticated
y 1 protección de contraseñas filtradas desactivada. No equivale a auditoría global limpia.
Referencia de las tablas cerradas intencionalmente:
https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy .

API/persistencia/Storage de 1D comprobados en Preview. El cierre completo de 1D permanece
pendiente de revisión visual autenticada y pruebas físicas Android/GPS del protocolo.

## Corrección observada en prueba física offline

El usuario reportó tres pendientes tras repetir Guardar tres veces al ver un error de red.
La comprobación remota seguía mostrando solo el primer avance de 1 unidad; los nuevos
intentos permanecían locales. Se reprodujo que el botón esperaba red después del commit
local. Corregido: termina tras IndexedDB, sincroniza en segundo plano y evita red si
navigator.onLine=false. Se muestra cantidad pendiente junto al formulario y se separan
totales confirmados por servidor. Un segundo avance mientras hay otro pendiente exige
confirmación expresa de intención adicional; no se deduplican cantidades legítimas por
contenido. UUID/cuerpos/fotos/archivo se conservan. Pasan 39 pruebas focalizadas y build.

Se propuso pausar temporalmente Operations solo en Test Limite Org antes de reconectar
para evitar que los tres intentos se sincronicen como avances adicionales. El control
automático rechazó la pausa por falta de autorización expresa para desactivar una
organización compartida. NO se ejecutó ni se eludió. El módulo sigue activo y el móvil
debe permanecer offline hasta resolver la autorización. SQL concreto de pausa preparado
para revisión; no se han archivado, borrado ni modificado los pendientes del dispositivo.
