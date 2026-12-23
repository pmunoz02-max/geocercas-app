# FIX-05 - Avisos unificados de Operations y Cuadrillas en Preview

## Alcance

Leidos /docs y cierres FIX-01 a FIX-04. Se centraliza la presentacion de avisos de las 17 acciones compatibles de Operations/Cuadrillas, sin SQL, cambios de backend, sincronizacion, validadores de recibos, dependencias, payloads, UUID, fotos, reconciliacion o IndexedDB real. Produccion y main fuera de alcance.

## Contrato visual

- Verde: solo tras validar un recibo de escritura mediante validateOperationsReceipt existente, con org, operation_id cuando el contrato lo incluye, identidad/version/relaciones y contexto local correspondiente. Para fotos se conserva la validacion asincrona de sus bytes. No se sustituye el validador ni el acknowledgment ordinario.
- Amarillo: guardado durable local pendiente de confirmacion, o envio en curso. Enqueue rechazado nunca se presenta como guardado.
- Rojo: rechazo/error especifico, con codigos publicos y mensajes permitidos ES/EN/FR. Nunca se presenta el message/detail/stack arbitrario del servidor. Se conserva el diagnostico original de cola; el aviso contiene solo codigo/status seguros.
- Procesamiento: indicador visible y accesible mientras hay solicitudes, guardado, preparacion de fotos o sincronizacion en curso. No habilita/deshabilita ni modifica reglas de envio.
- Exitos verdes: visibles cinco segundos desde su presentacion; cierre manual disponible. Refrescos/renderizados y cambios de idioma no reinician el contador del mismo recibo.
- Errores: sin expiracion automatica; durante un reintento conservan el rojo y su motivo, con indicador de procesamiento, hasta un resultado valido o cierre; permanecen hasta cierre manual o resolucion observable (recibo valido posterior, archivo local que retira el registro del conjunto de operaciones, recuperacion de la consulta). Cerrar el aviso no altera el registro ni oculta las herramientas de conflicto/exportacion/reconciliacion.

Una consulta GET exitosa o cola vacia no produce verde. El resumen neutral dice que se reviso la sincronizacion y que solo un recibo valido confirma una operacion. Las acciones locales de exportacion/archivo y los informes no se convierten en confirmaciones remotas. Sus errores reutilizan la presentacion comun cuando corresponde.

## Arquitectura de presentacion

OperationsFeedback.jsx contiene el componente de aviso, el observador de resultados y la composicion central. El wrapper de API devuelve el mismo resultado o rechaza con el mismo error que el transporte original. La validacion adicional solo observa y publica estado React, no espera la resolucion del verificador asincrono ni cambia el contrato del transporte. No invoca API adicionales, mutadores de cola ni Storage. GET solo participa en el indicador de actividad.

La capacidad reconcileHistorical se conserva por identidad de funcion, sin envolverla ni usar sus diagnosticos como confirmaciones. No se consulta automaticamente la reconciliacion.

El aviso por operation_id pasa de local a enviando, confirmado o error. Una misma operacion no genera tarjetas duplicadas; el replay de un recibo ya mostrado no genera otro exito en esa sesion de UI. Cambios de scope/transporte invalidan respuestas tardias. El contexto de orden para recibos de atribucion de cuadrilla procede de las filas leidas por el flujo existente, sin reconstruir ni modificar payloads.

El panel integrado de Cuadrillas delega los estados globales al aviso central y conserva sus errores de lectura. Su uso independiente utiliza el mismo componente para avisos locales y estados, sin inventar verde a partir del resultado generico de un callback. Las fichas de cola siguen mostrando sus evidencias y opciones; no se consideran notificaciones duplicadas ni se retiran.

## Idiomas y especificidad

Textos ES/EN/FR para las 17 acciones: configuracion, unidades, ordenes/participantes/publicacion/cancelacion/archivo, cuadrillas/integrantes/atribucion, inicio/pausa/reanudacion/finalizacion, avances/revision y fotos. Los estados se combinan con la accion correspondiente. Codigos conocidos de acceso, modulo desactivado, campos/referencias/asignaciones, cantidad, estado/version, operacion, limites, revision propia, fotos y captura declarada tienen explicacion especifica. Los demas usan el fallback seguro de FIX-03.

## Pruebas

Suite focalizada nueva inicial: 40/40 aprobadas; incluye las 17 acciones con recibos validos, respuestas invalidas, paso inalterado de resultado/error, GET/reconciliacion sin verde, identidad ajena, respuestas tardias, deduplicacion/replay, procesamiento, temporizador de cinco segundos y error persistente/descartable en ES/EN/FR. Dos regresiones integradas adicionales comprueban configuracion confirmada con un solo POST y respuesta ok incompleta que conserva la operacion pendiente en rojo.

Las pruebas previas de interfaz que exigian el espejo de avisos de Cuadrillas, el texto generico Sincronizado o Sincronizacion completa sin recibo se actualizan al contrato visual solicitado. Sus aserciones de orden independiente, caches, estados pendientes/conflictos, recibos y conservacion historica se mantienen; no se altera FIX-02A ni pruebas SQL. La comprobacion de desaparicion del estado pendiente espera la actualizacion asincrona de la vista, sin modificar la sincronizacion.

Resultados finales reales:

- npm test -- operations Operations: **2057/2057 pruebas**, **43/43 archivos**, **exit 0**, 85.13 s. Incluye **46 casos nuevos** (44 en la nueva suite y dos integrados en OperationsPanel), las regresiones anteriores de cola, recibos, fotos, catalogo, API y reconciliacion.
- npm run build: **exit 0**, 19.84 s. Avisos de bundle/Browserslist no bloqueantes.
- La cobertura adicional incluye el temporizador al cambiar de idioma, permanencia del error durante el reintento y fotos pendientes/rechazadas dentro de la fila del avance padre; se comprueba que el snapshot original no se modifica.
- Logs completos locales ignorados: outputs/fix05-final-tests.log y outputs/fix05-final-build.log, con archivos separados de exit. Los intentos iniciales con expectativas visuales anteriores se conservan en outputs/fix05-initial-ui.log, outputs/fix05-focused-ui.log y outputs/fix05-operations.log; no se ocultan ni desactivan pruebas.
- Diff sin cambios en operationsOffline, operationsReceipts, operationsTransport, cliente/endpoint de reconciliacion, backend o SQL. No se declara una nueva ejecucion de la suite global ni de las comprobaciones SQL. Sin pruebas manuales ni IndexedDB real.

## Limites

Avisos/deduplicacion en memoria de la sesion de UI, aislados por scope; no son una nueva auditoria persistida ni mecanismo de recuperacion de operaciones. Un recibo valido acredita su resultado historico, no sustituye la consulta del estado actual de una entidad. kg/tm conservan su estado inconcluso documentado y no se accede a su IndexedDB real. No se declara validacion Android fisica ni Produccion.

**GO FIX-05 en Preview web.** Pruebas afectadas y build aprobados. Publicacion exclusivamente origin/preview:

- Commit funcional: 288ae1b55e2252c6fb4229dbd289e4515cac4888.
- Deployment dpl_3Nayrovpy8yH2KgNwYnQoQSoRXHG, READY; ref preview y SHA exacto verificados por lectura de Vercel.
- URL: https://geocercas-app-v3-liyxwtprt-pietros-projects-338208c7.vercel.app.
- Esta evidencia se publica en un segundo commit documental, sin modificar el codigo probado.

Sin SQL, mutaciones reales de IndexedDB, pruebas manuales ni promocion. main y Produccion intactos. FIX-06 a FIX-08 siguen pendientes.
