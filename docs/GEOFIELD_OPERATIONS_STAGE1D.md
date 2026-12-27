# Operations 1D: interfaz, offline, fotos y Android Preview

## Cierre integral FIX-01 a FIX-08 - Preview web (2026-12-27)

**GO para cerrar el ciclo de correcciones y retomar Evolution.** 7015/7015 pruebas completas (285 archivos), npm test exit 0; npm run build exit 0. Chrome acredita avisos ES/EN/FR sin duplicados, verde con recibo durante 5024 ms, archivo asistido de un UUID nuevo, fechas configuradas y actualizacion real entre versiones sin recarga forzada ni perdida de registros. kg y tm permanecen intactos e inconclusos. Correctivo material acotado a traduccion/deduplicacion de avisos, commit f14fbc63, Vercel Preview READY. [Informe, evidencias y limitaciones](changes/2026-12-27-fix01-fix08-cycle-close.md).

Estado actual: FIX-01, FIX-02, FIX-03, FIX-04, FIX-05, FIX-06, FIX-07 y FIX-08 cerrados en Preview web. Las entradas anteriores conservan su estado historico a la fecha indicada. No se declara Android fisico ni Produccion; no se ejecuta SQL ni se activa operacion permanente. Siguiente entrega: delimitar consumidores y compatibilidad de la Fase 2, modelo canonico de geocercas, antes de cualquier propuesta estructural.


## FIX-08 - Actualizacion coordinada en Preview web (2026-12-27)

Worker por release verificada, sin activacion forzada ni recargas. Coordinacion por ciclo de vida de todos los clientes; aviso ES/EN/FR en web y capturas offline. IndexedDB, fotos, sesiones, colas, recibos y API sin modificaciones. **2268/2268 pruebas afectadas (60 archivos) y build exit 0**; manifiesto del build verificado. [Diagnostico, resultados y limites](changes/2026-12-27-fix08-service-worker-update.md). GO tecnico Preview web; sin SQL ni Produccion, sin certificacion fisica Android/TWA.


## FIX-07 - Fechas de presentacion en Preview web (2026-12-27)

Formato central de Operations, Cuadrillas e historial local, reutilizando reportTime sin modificarlo. Idioma ES/EN/FR, zona configurada en Operations con respaldo de dispositivo/UTC, offsets historicos para DST y raya para fechas invalidas o ambiguas. Solo presentacion: timestamps, calculos, exportaciones, recibos y datos intactos. **92/92 pruebas finales afectadas y build con exit 0**; matriz previa Operations 2123/2123 antes del ultimo ajuste visual del informe, sin sumar ambas. [Informe y publicacion](changes/2026-12-27-fix07-display-time.md). GO tecnico FIX-07 web Preview; sin SQL o Produccion, FIX-08 pendiente.


## FIX-06 - Resolucion local asistida en Preview web (2026-12-27)

Asistente segun los cuatro diagnosticos, por defecto Conservar sin cambios. Archivo local opcional con exportacion completa previa, advertencias de prerrequisitos/relaciones, UUID exacto, motivo y aceptacion explicita. Reutiliza el archivo trazable FIX-02, conserva originales/fotos/historial, bloquea revisiones obsoletas y no reenvia, aplica recibos ni reactiva operaciones. **2108/2108 pruebas en 44 archivos y build con exit 0.** Repeticion final con un trabajador tras timeout preexistente de carga, sin modificar el test ni su limite. [Informe y publicacion](changes/2026-12-27-fix06-assisted-resolution.md). GO tecnico FIX-06 web Preview; sin SQL/nueva arquitectura/IndexedDB real, kg/tm intactos. FIX-07/FIX-08 pendientes; Android fisico y Produccion no validados.


## FIX-05 - Avisos unificados en Preview web (2026-12-22)

Verde solo con recibo validado, visible cinco segundos y descartable; amarillo para guardado local pendiente; rojo especifico persistente hasta cierre o resolucion, tambien durante reintentos; procesamiento accesible. Mensajes ES/EN/FR para las 17 acciones de Operations/Cuadrillas, sin avisos espejo ni confirmacion por HTTP 200/cola vacia. **2057/2057 pruebas en 43 archivos y build con exit 0.** Sin cambios de sincronizacion, validadores, reconciliacion, SQL o IndexedDB real. [Informe y publicacion](changes/2026-12-22-fix05-operation-notices.md). GO tecnico FIX-05 web Preview; FIX-06 a FIX-08 pendientes, Android fisico y Produccion no validados.


## FIX-04B - Cierre integral FIX-04 en Preview web (2026-12-22)

**GO para iniciar FIX-05.** Inspeccion de estructura Preview confirma UNIQUE(org_id,code) para activas/inactivas y escritor identico al contrato local. 15 comprobaciones nuevas de concurrencia/idempotencia/recibo aprobadas en PostgreSQL local aislado; codigo SQL 23505 -> HTTP 409/request_failed seguro, sin inventar unit_duplicate. Mismo UUID/payload recupera el recibo original; payload distinto -> operation_conflict. Evidencia FIX-04A reutilizada, sin repetir suites/build ni pilotos. Sin cambios funcionales o SQL; kg/tm reales intactos e inconclusos. [Informe de cierre y publicacion](changes/2026-12-22-fix04b-server-unit-close.md). FIX-05 a FIX-08 pendientes; Android fisico y Produccion no validados.


## FIX-04A - Prevencion de duplicados de unidades en Preview (2026-12-22)

Catalogo administrativo paginado existente, con codigo y estado activo/inactivo por organizacion; prevencion al editar/enviar, cache por usuario/organizacion y avisos ES/EN/FR. Sin UUID reutilizados, reactivaciones ni cambios SQL; offline e idempotencia conservados. Lectura asesora no bloquea sincronizacion. **2011/2011 pruebas en 42 archivos y build con exit 0.** kg/tm reales no modificados. [Informe y publicacion](changes/2026-12-22-fix04a-unit-duplicates.md). GO tecnico para FIX-04A web Preview; no se cierra el resto de FIX-04 ni se valida Android fisico o Produccion.


## FIX-03 - Errores HTTP seguros en Preview (2026-12-22)

Transporte corregido para conservar status HTTP con respuestas vacias/no JSON/JSON invalido y codigos publicos especificos del servidor. Errores permanentes, temporales y de red distinguidos; politica previa de reintentos conservada. Mensajes seguros ES/EN/FR, sin detalles internos. **1974/1974 pruebas Operations/UI (41 archivos) y build con exit 0.** Sin SQL, cambios de reconciliacion ni IndexedDB real; kg/tm conservan su estado inconcluso documentado. [Informe, alcance y publicacion](changes/2026-12-22-fix03-http-errors.md). FIX-04 a FIX-08 siguen pendientes; Android fisico y Produccion no validados.


## FIX-02H/I/J - Cierre integral FIX-02 en Preview web (2026-12-22)

**GO para iniciar FIX-03.** FIX-02 cerrado en Preview web: revision material sin bloqueos nuevos, npm test **6690/6690 (275 archivos), exit 0**, npm run build **exit 0**. Evidencia funcional G.6 reutilizada sin repetir pruebas manuales. kg/tm permanecen inconclusos e intactos conforme al corte G.6, sin reenvio, confirmacion, archivo o borrado. Riesgos residuales documentados aceptados; sin SQL ni cambios funcionales, sin validar Android o Produccion. [Informe de cierre y publicacion](changes/2026-12-22-fix02hij-preview-close.md) y [contrato tecnico](GEOFIELD_OPERATIONS_HISTORICAL_CONFLICTS.md). FIX-03 a FIX-08 siguen pendientes.


## FIX-02G - Cierre funcional Preview web (2026-12-22)

**GO, validacion real FIX-02G.6.** Interfaz de conflictos y consultas manuales inconclusas verificadas en ES/EN/FR; exportaciones versionadas de kg/tm leidas de forma reversible e identicas al snapshot completo, UUID/revisiones/diagnosticos conservados. Se mantienen dos conflictos inconclusos por falta del JSON original, sin confirmacion, reenvio, archivo o borrado. Alta independiente PRUEBA_FIX02G6_INDEPENDIENTE_01 con un solo POST/HTTP 200, recibo valido, detalle persistido y ningun conflicto nuevo. Se cierra FIX-02G web Preview, no FIX-02 completo, Android ni Produccion. [Informe y evidencias](changes/2026-12-22-fix02g6-preview-functional-close.md).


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
| FIX-02 | Cerrado integralmente en Preview web (H/I/J); kg/tm inconclusos conservados |
| FIX-03 | Implementado y comprobado en Preview web: HTTP/codigos preservados y mensajes seguros |
| FIX-04 | Cerrado en Preview web: UI 4A y proteccion servidor/idempotencia 4B; sin SQL nuevo |
| FIX-05 | Implementado y comprobado en Preview web: avisos de recibo/local/error y procesamiento unificados |
| FIX-06 | Implementado y comprobado en Preview web: resolucion local asistida, sin reenvio ni confirmacion automatica |
| FIX-07 | Implementado y comprobado en Preview web: formato temporal visual con idioma/zona/DST, sin cambiar datos o exportaciones |
| FIX-08 | Implementado en Preview web: releases inmutables, actualizacion sin recarga forzada y aviso ES/EN/FR; pruebas locales aprobadas |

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


## FIX-02G.4C.1 — corrección local acotada

ADV-01 y ADV-02 corregidos en la propuesta SQL de reconciliación: objetivos no visibles indistinguibles de ausentes dentro del contexto autorizado e identidades comparadas mediante UUID, conservando payload y hashes C/W/E/D/P. Suites originales intactas: 127/127 y adversarial 59/70; 39/39 regresiones nuevas. Los once fallos restantes pertenecen a ADV-03…ADV-09, pendientes. **NO-GO para aplicar el conjunto en Preview**. Sin SQL remoto, API/UI/IndexedDB real, commit, push ni deploy; Producción intocable. [Informe y evidencias](changes/2026-12-21-fix02g4c1-preview.md).


## FIX-02G.4C.2 — evidencia temporal e intención de bajas

ADV-03 y ADV-04 corregidos localmente, conservando ADV-01/02: capturas confirmadas usan fechas históricas persistidas vinculadas por hashes, sin reinterpretarlas con reloj/zona actuales; evidencia temporal ausente se marca unknown. Altas, bajas, vinculaciones y desvinculaciones tienen prerrequisitos diferenciados, sin suponer satisfechas referencias o pertenencias ausentes. Ejecutadas las 236 comprobaciones anteriores: 230 aprobadas y seis fallos conservados de ADV-05…ADV-09; nuevas regresiones 56/56. **NO-GO para aplicar el conjunto en Preview**. Sin SQL remoto, API/UI/IndexedDB real, commit, push o deploy. [Informe y evidencias](changes/2026-12-21-fix02g4c2-preview.md).


## FIX-02G.4C.3 — recibos completos y eventos contradictorios

ADV-05 y ADV-07 corregidos localmente: validación estricta de recibos de las 17 acciones, coherencia de identidades/versiones/relaciones y detección de contradicciones materiales en todos los eventos de la operación autorizada. Evidencia inválida o contradicción material impide confirmed; ausencia de evento se advierte por separado. Se conservan ADV-01 a ADV-04 y las pruebas existentes. Ejecutadas 292 comprobaciones anteriores: 289 aprobadas y tres fallos pendientes de ADV-06/08/09. Nuevas regresiones 201/201, incluidas C/W/E/D/P y corrupción privilegiada sintética. **NO-GO para aplicar el conjunto en Preview**. Sin SQL remoto, API/UI/IndexedDB real, commit, push o deploy; Producción intocable. [Informe y evidencias](changes/2026-12-21-fix02g4c3-preview.md).


## FIX-02G.4C.4 — evidencia fotográfica y objetos huérfanos

ADV-06 corregido localmente: distingue recibo histórico, metadatos sin recibo válido, objeto huérfano, ausencia y catálogo no verificable; consulta solo rutas canónicas dentro del contexto autorizado. Objeto presente no confirma una operación ni verifica sus bytes. Se preservan ADV-01 a ADV-05 y ADV-07 y las pruebas existentes. Ejecutadas 493 comprobaciones anteriores: 491 aprobadas y dos fallos pendientes de ADV-08/09; nuevas regresiones 44/44. **NO-GO para aplicar el conjunto en Preview**. Sin SQL remoto, API/UI/IndexedDB real, URLs firmadas, transferencias de fotografías, commit, push o deploy; Producción intocable. [Informe y evidencias](changes/2026-12-21-fix02g4c4-preview.md).


## FIX-02G.4C.5 — rollback reforzado; confidencialidad pendiente en frontera

ADV-09 implementado localmente: catálogo y fuentes SQL/PLpgSQL detectan consumidores directos/indirectos; se aborta ante SQL dinámico opaco, otros clientes, sentencias preparadas, estado parcial o cuerpo no reconocido. Reversión atómica con cuatro DROP RESTRICT y reinstalación del mismo artefacto verificada; límites de SQL dinámico/conexiones futuras documentados. ADV-08 normaliza diagnósticos dentro de la RPC y preserva autorización/fallos inesperados, pero no puede suprimir el contexto del protocolo ni interceptar conversiones UUID previas al cuerpo. Ejecutadas 537/537 comprobaciones existentes y 61 nuevas: 59 aprobadas, dos fallidas bloqueantes. **NO-GO para cierre integral o aplicación en Preview** hasta resolver la frontera autorizada, sin API/UI en esta entrega. Sin SQL remoto, IndexedDB real, commit, push o deploy; Producción intocable. [Informe y evidencias](changes/2026-12-21-fix02g4c5-preview.md).


## FIX-02G.4C.5C.1 — Frontera del router exterior

Implementación local acotada: await de handlers, captura sync/async y del cargador, error público estable sin detail dinámico y sin segunda respuesta tras envío/cierre. Conserva contratos HTTP de Operations/Formularios; autenticación, validadores, transporte y RPC intactos. 148/148 pruebas en seis suites. Las 598 comprobaciones SQL no se modificaron ni reejecutaron; último resultado 596 aprobadas y dos fallidas. GO local para esta entrega; NO-GO para cierre integral de ADV-08 o publicación. Sin SQL remoto, IndexedDB real, commit, push o deploy; Producción intocable. [Informe](changes/2026-12-21-fix02g4c5c1-preview.md).


## FIX-02G.4C.5C.2 — Identidad para futura reconciliación

Resolvedor independiente local: actor/runtime verificados por Auth o sesión persistida, organización activa, membresías y rol canónico vigentes; sin confiar en cuerpo o cabeceras de identidad. Distingue 401, 403, 503 y 500 seguro. Roles múltiples sin elevación; revocación consultada en cada llamada. Consumidores existentes y UUID compartido intactos. 54 pruebas nuevas más 148 HTTP anteriores: 202/202 aprobadas. 598 SQL intactas/no reejecutadas (último resultado 596/598). GO local acotado; cierre integral ADV-08 pendiente. Sin endpoint, esquemas, transporte, SQL remoto, IndexedDB real, commit, push o deploy. [Informe](changes/2026-12-21-fix02g4c5c2-preview.md).


## FIX-02G.4C.5C.3 — Validación histórica independiente

Módulo local para las 17 acciones C/W/E/D/P: campos, UUID compatibles PostgreSQL, versiones, cantidades, enums y límites; distingue altas/bajas/desvinculaciones. Sin mutación, defaults, normalización o ventanas temporales actuales. Fechas, contexto y precisión de unidad quedan explícitamente deferred cuando requieren evidencia SQL. Adaptador interno preparado para futuros escalares numéricos sin pérdida; transporte no implementado. 181 pruebas nuevas más las 202 anteriores: 383/383 aprobadas. 598 SQL intactas/no reejecutadas (último resultado 596/598). GO local estructural; cierre integral ADV-08 pendiente. Sin endpoint, SQL remoto, IndexedDB real, commit, push o deploy. [Informe](changes/2026-12-21-fix02g4c5c3-preview.md).


## FIX-02G.4C.5C.3A — Auditoría adversarial independiente

NO-GO para integrar el validador sin correcciones. PostgreSQL 17.11 local aislado: 65 casos de oráculo y 15 tamaños medidos. 383/383 regresiones anteriores pasan; nuevas 172: 160 pasan y 12 fallan. Cinco hallazgos: tamaño jsonb con exponentes, rango numeric de cero, presupuesto de recorrido, descriptores no enumerables y arrays dispersos; tres medios y dos bajos, sin explotación remota demostrada para los casos de objetos JS. UUID y regex contrastados sin discrepancia en los casos ensayados. Implementación inalterada por SHA256; 598 SQL previas intactas/no reejecutadas. Sin SQL remoto, transporte, endpoint, commit, push o deploy. [Informe y evidencias](changes/2026-12-21-fix02g4c5c3a-preview-audit.md).


## FIX-02G.4C.5C.3B.1 — AUD-01/AUD-02 corregidos localmente

Tamaño numérico jsonb según coeficiente/posición/escala de PostgreSQL y ceros con exponentes válidos; sin convertir valores históricos a Number ni expandir potencias arbitrarias. Payloads/hashes intactos. PostgreSQL 17.11 local: 41 casos base y 30 tamaños. Ejecutadas 555 previas (551 pasan, cuatro fallan de AUD-03/04/05) y 157 nuevas (157 pasan): total 712, 708 aprobadas/cuatro pendientes. Pruebas previas intactas por SHA256; 598 SQL intactas/no reejecutadas. GO local acotado; NO-GO de integración mientras sigan los hallazgos 3, 4 y 5. Sin SQL remoto, transporte nuevo, endpoint, commit, push o deploy. [Informe](changes/2026-12-21-fix02g4c5c3b1-preview.md).


## FIX-02G.4C.5C.3B.2 — Seguridad estructural VAL-03/04/05

Corregidos recursos, descriptores y arrays: presupuestos fijos, recorrido memoizado, corte temprano, rechazo de accesores/proxies sin trampas e índices densos sin propiedades adicionales. Sin mutación del payload; aritmética 3B.1 preservada. Documentados límites de reflexión nativa, memoria ya asignada y adaptador numérico interno de confianza. 712 previas intactas más 62 nuevas: 774/774 aprobadas. 598 SQL intactas/no reejecutadas (último resultado 596/598). GO local acotado; no declara cierre integral de ADV-08 ni endpoint/transporte. Sin SQL remoto, IndexedDB real, commit, push o deploy. [Informe](changes/2026-12-21-fix02g4c5c3b2-preview.md).


## FIX-02G.4C.5C.3C — Auditoría final combinada: NO-GO para 5C.4

774 previas intactas aprobadas; nuevas 157: 156 pasan y una falla. PostgreSQL 17.11 local aceptó 33 solicitudes de las 17 acciones/C-W-E-D-P, con hashes originales comprobados; 27 casos base y 30 tamaños adicionales. Se preservan tamaños, ceros, getters/Proxy y arrays en los casos probados, pero C3C-01 reproduce coste cuadrático en el trim auxiliar de ceros finales de un coeficiente de 100002 dígitos: supera dos segundos bajo el presupuesto lógico. VAL-03 no queda cerrado integralmente; bloquear avance a 5C.4 hasta corregir y repetir. Implementación y once pruebas previas intactas por SHA256; 598 SQL intactas/no reejecutadas. Sin SQL remoto, transporte nuevo, endpoint, commit, push o deploy. [Informe](changes/2026-12-21-fix02g4c5c3c-preview-audit.md).


## C3C-01 — Corrección lineal: GO local para continuar 5C.4

Sustituido exclusivamente el recorte regex de ceros finales por un índice inverso lineal, acotado por el límite de lexema ya existente. Sin cambios de payload, precisión, escala o hashes. 931 previas intactas más 30 nuevas: 961/961 aprobadas; el caso original se rechaza por tamaño en ~2.32 ms y ya no agota dos segundos. El bloqueo C3C-01 de la auditoría 3C queda resuelto. 598 SQL intactas/no reejecutadas (último resultado 596/598). GO para continuar el trabajo local de 5C.4, sin declarar cierre integral ADV-08 ni autorizar publicación. Sin SQL remoto, transporte nuevo, endpoint, commit, push o deploy. [Informe](changes/2026-12-21-c3c01-preview-fix.md).


## FIX-02G.4C.5C.4 — Parser y transporte JSON sin pérdida

Componentes independientes: bytes UTF-8 originales, números de marca privada sin Number, duplicados rechazados, límites previos a materializar y p_data raw sin serializador SDK. Transporte preparado solo para read_operations_reconciliation de Preview, identidad derivada de 5C.2, sin ruta ni invocación remota; respuestas lossless y errores seguros. PostgreSQL 17.11 local confirmó nueve round-trips C/W/E/D/P, diferencias de escala y bigint. 961 anteriores intactas + 134 nuevas: 1095/1095 aprobadas. 598 SQL intactas/no reejecutadas. GO local de componentes; pendientes integración raw HTTP/endpoint y cierre integral ADV-08. Sin SQL remoto, IndexedDB real, commit, push o deploy. [Informe](changes/2026-12-21-fix02g4c5c4-preview.md).


## FIX-02G.4C.5C.5 — Endpoint local: GO para 5C.6

Integrado POST /api/operations-reconciliation mediante función raw independiente: solo Preview mujwsfhkocsuuahlrssn, límites HTTP, identidad 5C.2, validación de 17 acciones y transporte lossless 5C.4. Solo read_operations_reconciliation; recibos/ámbito/actor/versiones y evidencias validados, errores seguros y can_dispatch:false. Sin RPC de escritura ni helpers Storage. 1095 anteriores intactas + 242 nuevas: **1337/1337 aprobadas** en quince suites. 598 SQL preservadas/no ejecutadas (último resultado 596 aprobadas/dos fallidas). **GO local para 5C.6; no declara cierre integral ADV-08 ni autoriza publicación.** HTTP real PostgREST/PostgreSQL reservado a 5C.6. Sin SQL remoto, UI, IndexedDB real, commit, push o deploy. Producción intocable. [Informe](changes/2026-12-21-fix02g4c5c5-preview.md).


## FIX-02G.4C.5C.6 — HTTP real: cierre público local de ADV-08

**GO para la frontera HTTP pública local; no para el protocolo SQL privilegiado ni para publicar.** PostgreSQL 17.11 + PostgREST v14.1 aislados: 349/349 comprobaciones HTTP reales, 17 acciones y C/W/E/D/P; bigint y decimales sin pérdida, UUID/fechas inválidos, 401/403/500/503, revocación, aislamiento, respuestas inválidas, errores asíncronos y límites. 1337/1337 pruebas existentes intactas. **598 SQL ejecutadas: 596 aprobadas y los mismos dos fallos privilegiados**, que no atraviesan la API; no se declara 598/598. Cero escrituras del endpoint y Storage API/helpers, sin conexiones remotas. Auth es una fixture JWT HTTP local; consultas de identidad y RPC son PostgREST/SQL reales. 41 fuentes anteriores idénticas; contenedores/redes eliminados. Sin cambios funcionales, SQL remoto, UI, IndexedDB, commit, push o deploy. [Informe y evidencias](changes/2026-12-22-fix02g4c5c6-preview.md).


## FIX-02G.4C.6 — Auditoría final acotada: GO SQL Preview

GO técnico para instalar únicamente el lector SQL en Preview mujwsfhkocsuuahlrssn, con procedimiento exacto de instalación/validación/rollback lógico y físico. Seguridad, aislamiento, recibos, ausencia de escrituras y compatibilidad conformes; 41 artefactos anteriores intactos. ADV-08 aceptado cerrado en frontera pública local; SQL conserva 596/598 sin reabrir los dos límites privilegiados. **npm test: 6569 aserciones aprobadas, pero exit 1 por auth-router.test.js vacío (271 suites pasan/una vacía falla); CI global no verde.** Se registra como higiene no bloqueante para esta instalación SQL aditiva, no como permiso para publicar; no se borra ni excluye. npm run build correcto, exit 0. Sin nuevas pruebas, cambios funcionales, SQL remoto, commit, push o deploy. [Informe](changes/2026-12-22-fix02g4c6-preview-audit.md) y [procedimiento](GEOFIELD_OPERATIONS_RECONCILIATION_PREVIEW_INSTALL_ROLLBACK.md).


## FIX-02G.4D — Instalación aplicada exclusivamente en Supabase Preview

**GO para 4E.** Proyecto verificado mujwsfhkocsuuahlrssn/pruebatugeo, ACTIVE_HEALTHY. Migración auditada aplicada como **20261222125900 / operations_reconciliation_fix02g4d_preview**, sin editar el archivo. Cuatro cuerpos/firmas/ACL/propiedades exactos; lector solo postgres/service_role, helpers privados, anon/authenticated denegados. Siete comprobaciones RPC en READ ONLY correctas; 13 hashes/conteos de tablas (249 filas), RLS/ACL y seis rutinas anteriores idénticos. Recarga de catálogo enviada. Motor remoto real 17.6; laboratorio anterior 17.11, diferencia documentada. Sin fallo material ni rollback. Sin DML de negocio, fixtures, Storage API, IndexedDB, corrección del test vacío, commit, push o deploy. API HTTP aún no publicada. [Cierre real 4D](changes/2026-12-22-fix02g4d-preview-applied.md).


## FIX-02G.4E — Preparación de publicación Preview

Eliminado solo auth-router.test.js no versionado/vacío tras verificar historial; las 38 pruebas reales del router permanecen. npm test **exit 0, 6569/6569, 271 suites**; npm run build **exit 0**. Diff revisado, sin credenciales detectadas; evidencia remota con identidades permanece local y se publica un resumen. Commits por componente y deployment origin/preview en preparación; validación autenticada pendiente de enlace de Chrome. Sin SQL adicional, IndexedDB, push a main o promoción. [Resultado 4E](changes/2026-12-22-fix02g4e-preview-release.md).


### FIX-02G.4E — resultado real de publicación
6569/6569 pruebas, 271 suites y build: exit 0. Publicados 88ba13c9, 5e86bc64, 91b31804 y 603663de solo en preview. Vercel Ready y SHA verificado. Sesión administrativa real: el endpoint rechaza el JSON válido con HTTP 400 invalid_json_input; NO-GO para cierre 4E, pendientes aislamiento/recibos tras corregir transporte desplegado. Sin SQL adicional, Storage, escrituras de operaciones o cambios en IndexedDB. Véase docs/changes/2026-12-22-fix02g4e-preview-release.md.


## FIX-02G.4E.1 — corrección del cuerpo raw standalone

Causa reproducida: el guard req.body disparaba el getter JSON.parse de Vercel antes de leer el stream original. Corrección aislada mediante descriptor sin ejecutar accessor, sin reconstruir objetos parseados. 1241/1241 pruebas afectadas (14 nuevas), build exit 0. Publicación y POST real pendientes; no se anticipa GO. Sin SQL adicional, otros transportes ni IndexedDB. [Informe 4E.1](changes/2026-12-22-fix02g4e1-preview-raw-body.md).


### FIX-02G.4E.1 — GO del transporte verificado en Preview

7e98e50d publicado exclusivamente en preview; Vercel Ready y SHA exacto, deployment dpl_8PijxvmTm2RzwYePW8ZjkLmsV5su. POST con sesión real: HTTP 200/not_found_as_of/can_dispatch:false, sin recibo inventado. Sin token/inválido 401, organización ajena 403, UUID/claves duplicadas 400. Cantidad raw de seis decimales aceptada y siete rechazada sin redondeo. 1241/1241 pruebas afectadas y build exit 0. GO acotado para 4E.1; no declara validado un recibo histórico remoto ni cierre integral 4E. Sin SQL, Storage, escrituras, IndexedDB o Producción. [Evidencias](changes/2026-12-22-fix02g4e1-preview-raw-body.md).


## FIX-02G.5A - Cliente de lectura separado de la cola

Cliente explicito .reconcileHistorical(key, historicalJson), solo Preview y sesion web autenticada. Requiere payload raw original cotejado con registro persistido; legacy ambiguo o escala no verificable queda inconcluso sin enviar. Reutiliza parser/validador auditados sin serializar a Number; separa confirmed/absent/discrepant/inconclusive, todos readOnly y canDispatch:false. Relee solo mediante transacciones readonly y descarta resultados obsoletos; no confirma, reenvia, archiva, elimina ni altera fotos/estados. Sin UI/Android, SQL o Produccion. Pruebas/publicacion en curso. [Informe](changes/2026-12-22-fix02g5a-preview-client.md).


### FIX-02G.5A - verificaciones locales aprobadas

1817/1817 pruebas Operations/router en 36 suites, exit 0; suite cliente definitiva 71/71 tras integrar isCurrent (conjuntos solapados, no sumar). Build exit 0; cliente presente en bundle sin dependencias Node externalizadas o credenciales de servicio. GO local acotado; push solo preview y Ready pendientes de registrar. No se ejecuta reconciliacion automatica ni se modifica IndexedDB. [Resultado](changes/2026-12-22-fix02g5a-preview-client.md).


### FIX-02G.5A - GO publicado en Preview

258792d9 publicado solo en preview. Vercel READY, deployment dpl_7r13WkesxkhSg2w766oZxajiDKey y SHA exacto verificados. Cliente explicito de lectura y cuatro estados separado de la cola; original JSON obligatorio, sin inferencias ni cambios en IndexedDB. 1817 Operations/router y 71 cliente definitivo aprobados (solapados), build final exit 0. Sin piloto remoto de cliente, UI, Android, SQL o Produccion. [Informe final](changes/2026-12-22-fix02g5a-preview-client.md).


## FIX-02G.5B - Piloto Chrome: kg/tm inconclusos y conservados

Sesion administrativa real y proyecto Preview verificados. Ambos UUID historicos localizados; body es objeto y no hay JSON original verificable en los registros. Cliente 5A desplegado invocado dos veces: inconclusive/historical_payload_required, canDispatch:false, cero llamadas HTTP de reconciliacion. GET de catalogo 200: kg/tm/prueba_1d activos; los IDs actuales de kg/tm difieren de los IDs historicos, sin inferir confirmacion por codigo. Fingerprints completos identicos antes/despues; dos conflictos, mismas revisiones/errores, sin response anadido. GO para avanzar a 5C manteniendo ambos inconclusos; NO-GO para darlos por confirmados o resolverlos automaticamente. Sin codigo, SQL, reenvios, archivo, borrado, commit/push/deploy o Produccion. [Informe 5B](changes/2026-12-22-fix02g5b-preview-pilot.md).


## FIX-02G.5C - Interfaz manual de diagnosticos

Componente reutilizable en conflictos/denegados web: consulta explicita a 5A, cuatro diagnosticos ES/EN/FR, archivo original opcional en memoria, sin reconstruir payloads. Evita consultas simultaneas por scope/operacion y descarta resultados al cambiar revision/identidad. Exportar y Archivar intactos; diagnostico separado del estado local, sin acknowledgment, flush, reenvio o escritura. 139/139 pruebas focalizadas (36 nuevas), seis suites y build exit 0. GO local; publicacion solo preview/Ready pendientes de verificar. Sin SQL, IndexedDB real, Android o Produccion. [Informe 5C](changes/2026-12-22-fix02g5c-preview-conflicts-ui.md).


### FIX-02G.5C - GO publicado en Preview

Interfaz cf18f103 publicada solo en preview; Vercel READY, deployment dpl_3c1fWAgvDx68jjuYyKcRZqgrdibd y SHA exacto verificados. 139/139 pruebas focalizadas, seis suites, build exit 0. Consulta manual ES/EN/FR sin escrituras; Exportar/Archivar intactos. No se repite el piloto 5B ni se declaran resueltos kg/tm, que siguen inconclusos sin original verificable. Sin SQL, main o Produccion. [Cierre 5C](changes/2026-12-22-fix02g5c-preview-conflicts-ui.md).
