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
La comprobación de dependencias y el alta comparten una transacción IndexedDB readwrite:
dos pestañas no pueden reservar simultáneamente la misma versión mientras exista un
pendiente. Las versiones confirmadas en caché del mismo alcance también se comprueban
antes de insertar una nueva operación. Web Locks continúa protegiendo el despacho;
el alta conserva su exclusión transaccional incluso cuando Web Locks no está disponible.

Una confirmación de avance y la versión confirmada se guardan en una sola transacción
IndexedDB. La proyección persistida nunca retrocede por un replay tardío. Las fotografías
solo se retiran de la cola cuando cada adjunto queda confirmado; una subida parcial no
redeclara cantidades. Una foto rechazada permanentemente puede archivarse por separado tras
confirmación explícita: conserva bytes, UUID y diagnóstico en la evidencia exportable sin
archivar la operación principal ni reintentar automáticamente ese adjunto. Web Locks coordina pestañas cuando está disponible; el ledger SQL
sigue siendo la autoridad contra duplicados. La identidad se revisa antes de cada envío y
se vuelve a comprobar antes de modificar la cola tras una respuesta.

401/503/timeouts conservan el pendiente para reintentar con sesión/conexión válidas.
400/403/404/409/422 conservan el registro y detienen solo sus dependientes para revisión;
las operaciones independientes continúan. Un conflicto no se sobrescribe con otra versión.
Exportación JSON incluye el cuerpo y las fotos del dispositivo. El usuario
puede archivar explícitamente solo la operación seleccionada por su UUID y alcance local:
conserva su cuerpo y fotos en el archivo local exportable, sin borrar evidencia ni archivar
dependientes automáticamente. El archivo no infiere la orden desde la selección actual.
Para corregir, primero se reconcilia con el servidor y luego se registra una nueva operación consciente.

Un service worker exclusivo de Preview precarga el shell y los assets de la aplicación;
solo mantiene navegación /operaciones o /tracker-gps y recursos estáticos /assets. Nunca
cachea API, Authorization, objetos privados, URLs firmadas o recursos de otro origen.
La persistencia local depende del almacenamiento del navegador/WebView: borrar datos de
la aplicación o desinstalar puede perder pendientes; la UI ofrece exportación antes de ello.
No se ha certificado el arranque completo de Auth/WebView sin red en un teléfono.

## AUD-05: dependencias causales (2026-12-20)

Se corrigió el ciclo entre operaciones administrativas de una orden y `start`. El inicio
depende de la orden y del participante; crear/editar la orden, asignar el participante y
publicar pueden producir esos prerrequisitos. El cambio de estado/versión de la orden
provocado por `start` es un efecto secundario, no un prerrequisito de esas operaciones.

Reglas vigentes del clasificador y del despacho:

- `chains` serializa operaciones de la misma entidad y conserva sus versiones: órdenes,
  sesiones, avances, cuadrillas y participantes según corresponda.
- `dependsOn` declara prerrequisitos explícitos; `writes`/`creates` identifica quién los
  produce. Una dependencia entre entidades se respeta aunque el productor se haya encolado
  después del consumidor.
- `touches` describe efectos secundarios, como el cambio de la orden por ejecución. No
  crea una dependencia inversa sobre operaciones administrativas de esa misma orden.
- `start` espera `save_order`, `set_participant` y `publish` cuando producen la orden o
  participante referenciado. `pause`, `resume`, `finish` y `record_progress` conservan la
  cadena/versiones de su sesión; cambios en otras órdenes, sesiones o cuadrillas no bloquean.
- Un conflicto conserva su registro y bloquea sus dependientes; no detiene operaciones
  independientes. Archivar explícitamente el padre no archiva automáticamente sus dependientes.

Validación local: `npm test -- Operations operations` aprobó **345 pruebas en 20 suites**,
sin fallos. Se conservaron las expectativas de las dos pruebas que reproducían el ciclo:
participante → inicio y creación → participante → publicación → inicio. Ahora ambas pasan;
las regresiones de conflictos, orden causal, versiones, fotos y entidades independientes
también pasan. No se modificaron SQL ni transporte; no se afirma piloto remoto ni Android físico.

## AUD-10: confirmaciones válidas antes de retirar datos locales

La cola valida el recibo real por acción antes de reconocer una operación o una foto.
Configuración, unidades y órdenes exigen `ok:true`, UUID de operación, entidad e ID
coincidentes y datos confirmados; órdenes y cuadrillas comprueban versiones causales.
Ejecución exige orden, sesión y avance coherentes con la solicitud; las RPC de ejecución
no devuelven `operation_id` de nivel superior. Las escrituras con `captured_at` también
exigen `device_capture` coherente. `attach_photo` no devuelve `operation_id` de nivel
superior: exige `photo` con UUID, avance, organización, actor, hash, ruta, MIME y tamaño
coherentes. Una desvinculación de cuadrilla admite `data:null` como confirmación válida.

Respuestas vacías, incompletas o inválidas conservan el UUID, el cuerpo y las fotos para
reintento idempotente; no se convierten en conflictos permanentes ni eliminan bytes.
El reconocimiento directo también valida antes de mutar IndexedDB. Un registro histórico
marcado `photos` con recibo vacío vuelve a confirmar el padre antes de enviar adjuntos.
Validación local: `npm test -- Operations operations` aprobó **374 pruebas en 21 suites**.
No se modificaron SQL ni transporte; no se afirma piloto remoto ni Android físico.

AUD-10A completa la confirmación de fotos: Web Crypto (`SHA-256`) verifica los bytes
base64 canónicos realmente enviados y `byte_size` debe coincidir con su longitud decodificada.
El recibo exige `attached_at` y `received_at` válidos, identidades de foto/avance/organización/
actor coherentes y ruta canónica; si el borrador conserva `attached_at`, debe representar
el mismo instante. Un fallo de digest, tamaño, identidad o disponibilidad de Web Crypto
conserva la operación y la evidencia para reintento; no se usa un fallback silencioso.
El reconocimiento de la última foto tampoco elimina un padre aún sin recibo válido.
AUD-10B amplía esa guarda a llamadas directas, fotos concurrentes y registros históricos;
una foto independiente puede reconocerse por UUID de foto u operación sin afectar su padre.

## AUD-11: versiones confirmadas al encolar (2026-12-20)

El alta atómica compara `expected_version` con la mayor versión verificable de la misma
entidad y del mismo `org_id:user_id`. La comprobación usa la caché confirmada de sesión
y, cuando existen, el detalle/listado de órdenes, los avances de un detalle y la caché
de cuadrilla. Las identidades de entidad y orden/sesión deben coincidir; organización y
actor explícitos, cuando existen, no pueden pertenecer a otro alcance. Las cachés sin
identidad o versión verificable se ignoran; sin caché se conserva el funcionamiento offline.

Una versión inferior a la confirmada se rechaza como `version_conflict`, sin insertar ni
reescribir UUID, cuerpo, fotos o `expected_version`. Una versión igual o posterior se
conserva intacta: las posteriores permiten continuar cadenas locales pendientes. Una
`save_order` que omite `expected_version` se rechaza solo si una caché verificable ya
confirma esa misma orden. Las copias idénticas aún pendientes siguen siendo idempotentes.
El reconocimiento actualiza únicamente cachés existentes de órdenes y avances;
la caché confirmada de sesión conserva su comportamiento existente y nunca retrocede.
Validación local: `npm test -- Operations operations` aprobó **383 pruebas en 21 suites**.
No se modificaron SQL ni transporte; no se afirma piloto remoto ni Android físico.

AUD-11A aísla sesiones por alcance, orden y UUID: conserva la clave histórica
`session:<orden>` como alias compatible y guarda claves por sesión, incluso cuando varias
sesiones comparten una orden. Una revisión de avance no modifica la caché de sesión de otro trabajador.
Las asociaciones ambiguas se ignoran; no se reemplaza una sesión verificable distinta ni se
retrocede una versión. La lectura offline usa la caché específica de cada sesión propia.

Validación conjunta tras AUD-10A/B: `npm test -- Operations operations` aprobó **397 pruebas
en 21 suites**. No se modificaron SQL ni transporte.
Validación conjunta tras AUD-11A: **403 pruebas en 21 suites**.

AUD-11B persiste versiones confirmadas de cuadrillas por alcance y UUID, incluso sin caché
previa: lecturas completas y autorizadas de cuadrillas y recibos válidos de `save_crew`/
`set_crew_member`. Una lectura o replay más antiguo no retrocede la versión ni sustituye
metadatos más recientes; `set_crew_member` conserva nombre/estado previos y puede crear
una caché mínima si aún no existe. La UI usa la versión confirmada máxima al refrescar.
Validación conjunta: **411 pruebas en 21 suites**; sin SQL ni transporte modificados.

AUD-11C exige un alcance verificable para usar `participantOrders`: el contexto o el propio
mapa debe identificar el mismo `org_id:user_id`. Las asociaciones de otro alcance, inválidas
o ambiguas se ignoran; evidencia `set_participant` del mismo alcance prevalece sobre un
mapa externo incorrecto. Los registros históricos conservan su orden explícito o la
asociación recuperable desde operaciones del mismo alcance. Validación conjunta: **415
pruebas en 21 suites**; sin SQL ni transporte modificados.

AUD-11D valida todo el contexto antes de reutilizarlo: `orderId` externo solo se usa para
candidatos nuevos con alcance verificable; nunca se asigna a un registro histórico desde
una selección ajena o no verificada. `dependencyContext` conserva el alcance real de la
cola y solo incorpora asociaciones verificadas del mismo scope. Una vinculación histórica
sin orden conocido no espera cualquier orden anterior; conserva dependencias explícitas
de participante/orden y evidencia de `set_participant` del mismo alcance. La regresión
exacta de la auditoría despacha la vinculación aunque exista una publicación conflictiva
`wrong` y el contexto pertenezca a otro scope. Validación conjunta: **418 pruebas en 21
suites**; sin SQL ni transporte modificados.

AUD-12 revalida el registro persistido antes de cada envío fotográfico, tanto anidado como
independiente. Si el padre se archivó, no se despachan fotos posteriores; las confirmaciones
o fallos tardíos no modifican el archivo y una foto ya reconocida por otra pestaña no se
reenvía. Se conservan UUID, bytes y diagnóstico; las operaciones independientes continúan.
Validación conjunta: **423 pruebas en 21 suites**; sin SQL ni transporte modificados.

AUD-13 calcula la sincronización con todos los fallos del despacho y la cola persistida.
Los conflictos permanentes prevalecen sobre errores transitorios anteriores: si también hay
pendientes o progreso, Panel y Cuadrillas muestran sincronización parcial y el conflicto
explícito; si solo quedan conflictos, muestran conflicto; sin pendientes ni fallos, completa.
Los errores conservan UUID de operación/foto y se agregan sin ocultar resultados posteriores.
Validación conjunta: **426 pruebas en 21 suites**; sin SQL ni transporte modificados.

## Cierre funcional FIX-01 en Preview web — 2026-12-21

**Veredicto: GO. FIX-01 cerrado como validado funcionalmente en Preview web**,
para el escenario real de creación de una orden independiente con dos conflictos
históricos conservados. Este cierre sustituye el estado anterior limitado a validación
local; no convierte todos los escenarios unitarios en pruebas remotas.

### Versión, entorno y antecedentes locales

- Commit verificado: `661067812fc6ac5a60878091a32840e8705c2042` (`66106781`), rama `preview`.
- Alias: `https://preview.tugeocercas.com`; despliegue Preview
  `dpl_4ncwsakFBEaJFcm8cfJGmfivf1DB`, estado Ready.
- Frontend cargado: `assets/main-D1DIDYvZ.js`, coincidente con el despliegue exacto.
  El recurso servido por la caché del navegador coincide con ese archivo actualizado.
- Supabase exclusivamente Preview: `mujwsfhkocsuuahlrssn`.
- Organización de la prueba: `5500b0ab-fa37-4232-89ae-31d70ccc56a9` (Test Limite Org).
- Antecedentes locales ya documentados: **426/426 pruebas Operations en 21 suites**
  y **5230/5230 pruebas generales en 255 suites** aprobadas. No se repitieron durante
  la validación funcional web. Los avisos de compilación anteriores no se declaran resueltos.

### Evidencia de la prueba real

1. Se leyó IndexedDB antes de actuar, sin borrar ni archivar operaciones.
2. Se pulsó **Actualizar y sincronizar**. Las consultas de catálogo/órdenes devolvieron
   HTTP 200; no se reenviaron los conflictos históricos.
3. Catálogo confirmado en Supabase: `kg`, `tm` y `prueba_1d`, las tres unidades activas.
4. Antes de crear, no existía ninguna orden titulada `PRUEBA_FIX01_ORDEN_01`.
5. Se creó desde la interfaz **una única orden**, actividad **Cosecha**, unidad
   **Comprobaciones de prueba** (`prueba_1d`) y meta **10**. La interfaz muestra el
   símbolo `prueba`; el código `prueba_1d` se verificó en Supabase.
6. Se observó **un POST** a `/api/operations`, acción `save_order`, con respuesta **HTTP 200**.
   Recibo válido: `ok: true`, `entity: order`, versión **1**, organización e identificadores
   coincidentes con la solicitud.
7. La lectura de Supabase confirmó **exactamente una orden** con ese título,
   estado `draft`, actividad/unidad/meta correctas y los mismos identificadores del recibo.
8. La orden apareció en la lista y en el detalle: **Borrador · Meta: 10 prueba**.
   La interfaz mostró **Sincronizado** para el alta. El aviso global de conflicto siguió
   visible por los dos registros históricos; no indica fallo de la orden nueva.
9. La comparación completa de los dos registros históricos de IndexedDB antes/después
   dio igualdad exacta: cuerpo, UUID, alcance, estado, revisión y diagnóstico conservados.
   Quedaron **dos conflictos históricos y cero conflictos nuevos**; la operación de alta
   confirmada dejó de estar pendiente y la orden quedó en la caché confirmada.

| Evidencia | Valor |
|---|---|
| Orden | `5f40b0c9-494c-4660-adad-a29205655cd6` |
| Operación idempotente | `14305503-ed55-4c68-af02-3b1ad05659a4` |
| POST observado | `https://preview.tugeocercas.com/api/operations` |
| Request ID del navegador | `25616.1111` |
| Recepción/creación del servidor UTC | `2026-12-21T04:15:08.00056+00:00` |
| Hora local America/Guayaquil | 2026-12-20 23:15:08 |
| Unidad | `cd21fa1a-1711-41d8-82f0-c725122edbe3` / `prueba_1d` |
| Actividad | `cdbe8fc4-6cc8-4c40-a47e-121d876272b5` / Cosecha |
| Conflicto histórico kg | `9a8a4bd4-b7df-42da-86e4-50ec2de9a718` / `create_unit` / `conflict` |
| Conflicto histórico tm | `728e299d-8b05-4a4a-be07-8b03b69602da` / `create_unit` / `conflict` |

### Límites del cierre y correcciones pendientes

| Corrección | Estado |
|---|---|
| FIX-01 | Cerrado: validado funcionalmente en Preview web en el escenario documentado |
| FIX-02 | Pendiente |
| FIX-03 | Pendiente |
| FIX-04 | Pendiente |
| FIX-05 | Pendiente |
| FIX-06 | Pendiente |
| FIX-07 | Pendiente |
| FIX-08 | Pendiente |

FIX-02 a FIX-08 no se dan por implementados ni validados con esta prueba; sus alcances
no se inventan en este cierre. **No se declara validación Android, prueba física GPS ni
validación o promoción a Producción.** La validación no modificó código, SQL estructural
ni documentación, ni hizo commit, push o deploy; las consultas directas a Supabase fueron
de solo lectura. La escritura de negocio fue únicamente la creación autorizada desde UI.
Esta actualización posterior modifica únicamente ROADMAP, PROGRESS y STAGE1D, sin commit
ni push y sin tocar los conflictos conservados.

## Cierre documental FIX-01 — 2026-12-20

**Antecedente local; el estado vigente figura en el cierre funcional anterior.**

Verificación local de los **19 hallazgos** (AUD-01 a AUD-13, incluidos los sufijos):

| Hallazgo | Cobertura y evidencia verificada |
|---|---|
| AUD-01 | Panel refresca catálogo, órdenes y detalle aunque haya fallo parcial; Cuadrillas también se refresca. |
| AUD-02 | Estados completo, parcial, pendiente, conflicto y operación no guardada; el alta rechazada no anuncia guardado. ES/EN/FR. |
| AUD-03 | Fotos pendientes/rechazadas/archivadas diferenciadas; exportación con `photoErrors` y archivo explícito solo de evidencia rechazada, conservando bytes, UUID y diagnóstico. |
| AUD-04 / AUD-06 / AUD-07 | Archivo por UUID exacto y alcance, sin inferir una orden de la selección ni archivar dependientes; `save_order` histórico sin metadatos y claves legacy cubiertos, con conservación de evidencia y protección frente a confirmaciones tardías. Estos tres IDs se registran juntos en el cierre: el historial disponible no los asigna individualmente a cada caso de archivado. |
| AUD-05 | Clasificador de dependencias y versiones: `start` espera productores reales de orden/participante sin ciclos inversos; conflictos encadenados no bloquean entidades independientes. |
| AUD-08 | Aislamiento por organización y usuario, incluidos registros mixtos/históricos y recursos compartidos; identidades contradictorias no bloquean otro alcance. |
| AUD-09 | Comprobación de dependencias y alta en una transacción IndexedDB `readwrite`; concurrencia con y sin Web Locks; UUID y cuerpo/fotos idempotentes, sin sobrescritura. |
| AUD-10 | Recibos reales por acción: respuestas vacías/incompletas/inválidas conservan UUID, cuerpo y evidencia; confirmación válida antes de retirar datos. |
| AUD-10A | SHA-256 y `byte_size` frente a bytes enviados; Web Crypto, identidades, ruta y `attached_at`/`received_at` según SQL. |
| AUD-10B | `acknowledgePhoto` directo, última foto, múltiples fotos, históricos y concurrencia: nunca elimina un padre sin recibo válido. |
| AUD-11 | Versión confirmada de caché del mismo alcance e identidad antes del alta; no se reescribe `expected_version` y se conserva offline sin caché. |
| AUD-11A | Caché de sesión por alcance, orden y UUID; `review_progress` no sustituye la sesión de otro trabajador; compatibilidad histórica y sin retrocesos. |
| AUD-11B | Cuadrillas confirmadas desde lecturas autorizadas y recibos, incluso sin caché previa; alcance/UUID y sin retrocesos. |
| AUD-11C | `participantOrders` exige alcance verificable; asociaciones ambiguas, incorrectas o ajenas se ignoran, sin perder dependencias históricas verificables. |
| AUD-11D | Contexto completo verificado; un `orderId` ajeno no puede bloquear una vinculación histórica. Regresión exacta reproducida con publicación conflictiva `wrong`. |
| AUD-12 | Revalidación persistida antes de cada foto; archivado detiene los despachos posteriores, también con Web Locks y confirmaciones tardías. |
| AUD-13 | Todos los fallos y la cola persistida determinan sincronización; 503 seguido de 409 conserva ambos y muestra parcial/conflicto en Panel y Cuadrillas. |

El cierre de código local no cambia SQL, transporte ni dependencias. Las 19 entradas
anteriores incluyen los dos P1 de archivado y los tres riesgos posteriores de contexto,
fotos y sincronización; las regresiones cubren los escenarios exactos de la auditoría.
El histórico `create_unit kg / request_failed` queda conservado: el 409 del catálogo
no se atribuye a una causa concreta sin lectura remota de la unidad y su código.
El SQL impone unicidad `(org_id,code)` incluso en unidades inactivas; la API traduce
`23505` a 409 y un mensaje no reconocido a `request_failed`. El código `kg` duplicado es
la hipótesis principal; también puede corresponder a otra clave única, por lo que no se
declara confirmado el origen remoto.
El conflicto no vuelve a enviarse automáticamente ni bloquea operaciones independientes.

TEST-01: catálogo real de navegación compartido y versionado, con inventario independiente
en tests y sin mockup externo; **21 pruebas** de navegación aprobadas. TEST-02: CSV validado
en memoria, sin escribir en `C:\outputs`; **78 pruebas** del módulo aprobadas, con las
212 filas sintéticas conservadas. La generación de evidencia queda separada y se comprobó
en un directorio temporal: **212 filas, 52 columnas y BOM UTF-8**.

Validación local final: `npm test -- Operations operations` aprobó **426 pruebas en 21 suites**;
`npm test` aprobó **5.230 pruebas en 255 suites**; `npm run build` aprobó, con **2.803 módulos**
transformados; `git diff --check` sin errores. Las advertencias de build siguen pendientes:
Browserslist con datos de 9 meses, chunks mayores de 500 kB tras minificar, opciones
`esbuild`/`oxc` simultáneas (se usa `oxc`) y tiempo significativo en plugins. Vitest también
emite los diagnósticos simulados de mocks/errores de `ProductivityRoute`; no son fallos de
suite. En una corrida anterior de Operations hubo dos timeouts de UI; pasaron aislados y en
dos ejecuciones completas posteriores. Este riesgo de inestabilidad de pruebas permanece
registrado, sin defecto funcional reproducible en los tres escenarios de cierre.

**Veredicto histórico de este cierre local: GO local; entonces FIX-01 no se declaraba desplegado.**
El estado vigente es el cierre funcional Preview web del 2026-12-21 registrado arriba.
Esta verificación no publicó código, no ejecutó piloto autenticado remoto ni prueba física
Android/GPS y no modifica Producción. Persisten revisión visual autenticada y piloto físico
de 1D; el SQL/HTTP/Storage de la etapa histórica no acredita este código actual en Preview.
Los avisos del build no se silencian con cambios de dependencias.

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
