# GeoField 5G-C: interfaz de acciones correctivas y piloto web

2026-11-30. Exclusivamente Preview. Reutiliza RPC/API5G-B aplicada y verificada; sin SQL nuevo ni APK.

## Interfaz

Panel Acciones correctivas dentro del detalle de Incidencias para owner/admin web. La activación exige desarrollo o preview.tugeocercas.com y excluye puentes Android/runtime. Trackers no montan ni consultan el panel. Creación pendiente, edición, inicio, completar/cancelar con explicación y motivo, responsable vigente o snapshot histórico, plazo opcional UTC/zona y versión propia. Las acciones terminales e incidencias cerradas se muestran en consulta; reabrir la incidencia permite gestionar sus acciones pendientes, sin reabrir acciones terminales.

Estados, mensajes y validaciones ES/EN/FR. Errores rojos antes de enviar; no se guarda un comando inválido. Vencimiento local con zona IANA explícita; reutiliza resolución de Jornadas para rechazar huecos DST y exigir elegir offset cuando la hora se repite. Edición de otros campos conserva microsegundos del vencimiento original. Fechas del historial muestran hora local y zona, sin modificar UTC almacenado.

Listado y directorio paginados100 con Cargar más; detalle e historial100 por versión descendente, con before/after y motivo desplegables. No se interpreta completar una tarea como cierre de incidencia, horas trabajadas o asistencia. Se conserva Medidas tomadas y la gestión previa de prioridad/responsable.

## Comandos inciertos

IndexedDB independiente geofield-incident-actions-v1. Reserva atómica de un comando por cuenta/org/incidencia antes del envío; otra pestaña no sustituye una reserva existente. UUID de acción/operación y dos versiones esperadas se conservan en el cuerpo original. Respuesta incierta/conflicto/permisos mantiene el comando: reintentar exactamente, exportar JSON o archivar conservando. Confirmación/archivo compara operation_id antes de retirar la reserva; nunca borra historial del servidor. Archivos locales separados por scope. No hay envío automático ni fusión por conflicto. No se declara captura offline completa de este módulo; el formulario sin guardar no se conserva.

La identidad del envelope y respuesta, acción, campos escritos y versiones se verifican antes de confirmar el comando local. Si falla IndexedDB no se envía un comando nuevo. Solicitudes con aborto y plazo30s; unmount/cambio de cuenta o incidencia cancela la vista. Inicialización compatible con StrictMode. Cambiar o abandonar el editor es una acción explícita; las reservas inciertas permanecen aunque se cierre el panel.

## Validación

Seis casos locales Chrome con HTTP simulado e IndexedDB real: ES/EN/FR escritorio1280 y móvil390. Validación requerida, respuesta perdida tras commit simulado, recarga, replay idéntico sin duplicar acción/auditoría y finalización de solo lectura. Sin errores JS ni desbordamiento global. Inspeccionadas visualmente capturas escritorioES y móvilFR; fixtures retirados antes de compilación/publicación. No se confunde esta simulación con piloto autenticado.

Pruebas de UI/cliente, API, prioridad, catálogos, captura e integración de Incidencias; resultados exactos en GEOFIELD_INCIDENTS_STAGE5GC_TEST_RESULT.json. Incluyen identidad, conservación de comando, aislamiento de cuenta, reserva concurrente, conflicto/archivo, almacenamiento bloqueado, aborto, permisos, DST y precisión temporal. Sin modificaciones de schema SQL, GPS, Auth, facturación o Producción.

Piloto autenticado previsto en sesión owner existente de Test Limite Org: incidencia legacy abierta, crear acción PILOTO5G-C, editar/iniciar/completar; crear otra para cancelar; conservar ambas con auditoría y conciliar conteos/after_state/hashes anteriores. Sin nuevas incidencias, ubicación ni fotos. El resultado real se registrará después de la publicación validada.

Validación final local:294/294 pruebas aprobadas; build2590 módulos correcto. Seis vistas simuladas aprobadas. Un fallo de espera de la prueba de reintento se corrigió esperando que el botón quedara habilitado; regresión final completa correcta. Fixtures retirados antes de compilar. Publicación/piloto autenticado en curso.

Piloto inicial: sesión owner existente en Test Limite Org. Validación de formulario vacío correcta; primera acción creada una sola vez con responsable P M. Se detectó que la entrada datetime-local operada por Chrome no actualizaba el estado antes de otro campo, por lo que el primer vencimiento quedó null. Ajuste onInputCapture publicado como ebcd2055190adc3a8794c66f982d53306c798ea2,18 pruebas focalizadas y build2590 correctos. Se verificará la edición explícita del vencimiento en esa misma acción, sin duplicarla.

## Publicación y piloto autenticado completados

Runtime inicial10db0cf17e702628f96c1f8c038af42c36db7a3b y ajuste finalebcd2055190adc3a8794c66f982d53306c798ea2 publicados exclusivamente en Preview, Vercel success. Piloto Chrome owner existente de Test Limite Org: requerido vacío rojo sin envío, crear acción de flota con P M, editar descripción/vencimiento, iniciar, rechazar finalización sin explicación, completar con explicación y crear/cancelar segunda acción. Vencimiento corregido explícitamente en v2 a2026-12-02T17:00:00Z / America/Guayaquil; se conserva al iniciar/completar y tras recargar. Acción completada v4 y cancelada v2 persisten, editor terminal deshabilitado; cero pendientes de acciones y cero alertas finales.

Conciliación remota solo lectura:2 acciones conservadas,6 eventos y6 operaciones, sin duplicados. Último after_state coincide con cada fila actual y cada respuesta de journal con su evento. Dos incidencias anteriores, prioridad/responsable general y funciones públicas mantienen hashes exactos. No se modificaron estados de incidencias, no se creó incidencia nueva, no se capturó GPS ni se adjuntaron fotos. Sin SQL nuevo, APK, cuentas Auth nuevas ni Producción.

294 pruebas de regresión finales aprobadas antes del ajuste de captura temporal;18 pruebas focalizadas y build2590 módulos aprobados después. Seis vistas simuladas ES/EN/FR escritorio/móvil aprobadas e inspección visual descrita arriba. Replay por respuesta perdida se validó con HTTP simulado e IndexedDB real; no se indujo una respuesta perdida en el piloto autenticado. Evidencia GEOFIELD_INCIDENTS_STAGE5GC_WEB_PILOT_RESULT.json. Alcance validado5G-C web; no declara toda la Fase5 completa ni integración Android/offline transversal.
