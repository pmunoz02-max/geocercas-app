# FIX-06 - Resolucion asistida y archivo local trazable en Preview web

## Alcance y decision tecnica

Leidos /docs y cierres FIX-01 a FIX-05. Se reutilizan sin modificaciones el cliente de reconciliacion, el normalizador, la clasificacion de dependencias, la exportacion versionada completa y el archivado transaccional trazable de FIX-02. No se necesita SQL ni cambio de arquitectura: sin nuevos endpoints, tablas, almacenes, importacion, transporte o roles. Publicacion exclusivamente preview; main y Produccion fuera de alcance.

El alcance es **decidir sobre el trabajo local con asistencia segun diagnostico**, no resolver contradicciones del servidor. No se aplican recibos remotos a la cola, no se marca confirmed, no se corrigen cuerpos y no se habilita reenvio ni reactivacion. El asistente nunca convierte ausencia o coincidencia de codigo en permiso para enviar.

## Flujo visible ES/EN/FR

Tras una consulta manual del diagnostico existente aparece Resolucion asistida, con cuatro orientaciones:

| Diagnostico | Orientacion |
|---|---|
| Confirmado | Existe evidencia historica; conservar o archivar la copia local sin aplicar el recibo a la cola |
| Ausente | Conservar/exportar y solicitar revision; not_found_as_of no autoriza reenviar |
| Discrepante | Preservar el original y revisar; no corregir ni reenviar desde este flujo |
| Inconcluso | Recomendado conservar; archivo local solo como retiro consciente del trabajo, sin resolver el diagnostico |

La opcion inicial es siempre **Conservar sin cambios**. Ninguna consulta, apertura de panel o seleccion de diagnostico escribe datos. Identidad ambigua, fuente invalida/ajena/obsoleta, permisos de consulta rechazados o registro ya archivado bloquean la preparacion asistida; no se interpreta un resultado invalido como Confirmado.

Para retirar el registro local se exige:

1. Elegir expresamente el archivo local.
2. Exportar el registro persistido completo con FIX-02E; la descarga se inicia desde esa accion del usuario.
3. Revisar cantidad de dependientes con prerrequisitos, otras operaciones relacionadas, fotos y advertencias sobre registros ambiguos.
4. Escribir el UUID completo exacto, un motivo de hasta 500 caracteres y aceptar que se conserva la exportacion y que el archivo no confirma, reenvia ni satisface dependencias.
5. Confirmar el archivo local de ese UUID. Se conserva el registro original y se registra una decision nueva mediante el mecanismo FIX-02F.

El navegador no certifica que la descarga quedo en disco: se indica comprobarla y la aceptacion incluye esa declaracion del usuario. Una exportacion versionada del registro no sustituye el JSON original de solicitud para reconciliacion; nunca se reconstruye ese JSON.

## Integridad y trazabilidad

operationsResolution.js coordina las capacidades existentes. Cada revision mantiene una copia separada del registro seleccionado; vuelve a leer la clave persistida y compara identidad, tipo, estado, revision y exportacion canonica completa, incluidos bytes y campos desconocidos/ausentes. La preparacion se invalida si cambia la evidencia o el conjunto de dependencias observado. Cancelacion y doble click no producen decisiones automaticas.

Al confirmar se releen registro y dependencias y se vuelve a exigir la misma exportacion. archiveOperationsOrder recibe scope, UUID verificado, expectedRevision y un decisionId nuevo. Su transaccion conserva el estado vigente completo, originales/historial y la decision de archivado; una decision concurrente no se atribuye al nuevo solicitante ni se duplica. El motivo incluye fuente FIX-06, diagnostico informativo, razon declarada y flags confirmsServer:false/canDispatch:false. Las fechas e identidad conservan el significado local declarado de FIX-02F; no se inventa verificacion remota.

El CAS de revision es el existente: no se promete bloquear las otras pestanas ni convertir el diagnostico en un estado remoto permanente. El registro capturado por el archivo es el vigente en su transaccion. Las advertencias de dependencias son conservadoras; las guardas de FIX-02C siguen reevaluando prerrequisitos al despachar. Archivar un productor sin recibo valido no satisface sus dependientes aunque el diagnostico remoto se haya mostrado como confirmado.

La normalizacion solo proyecta UUID recuperables para identificar/mostrar el objetivo y nombrar la exportacion, incluidos legacy con UUID verificable en clave y campo ausente en body. No se rellena ni modifica ese campo original. Las identidades ambiguas permanecen en cuarentena. Las operaciones archivadas no disponen de reactivacion en este flujo.

El resultado se muestra como **archivado local**, sin aviso verde de confirmacion remota. Si falla solo el refresco de pantalla despues de completar el archivo, se indica que el archivo ya se completo y que hay que actualizar; no se declara fallida la decision persistida ni se repite automaticamente.

## Dependencias

Se reutiliza operationRequiresProducer para separar prerrequisitos de creacion/version de conflictos de recursos compartidos. Las relaciones se calculan con scope y contexto de participantes existentes. No se muestran UUID de otros actores/organizaciones ni se opera sobre dependientes. Registros ambiguos producen advertencia, no una inferencia favorable. Una nueva dependencia detectada exige volver a exportar y revisar.

## Pruebas

Primer foco: 83 pruebas aprobadas en tres archivos (incluidas las anteriores de interfaz/consulta). La integracion adicional detecto un nombre local pending que ocultaba la funcion de refresco: se corrigio renombrando el indicador de fotos, sin cambiar su significado o sincronizacion. La prueba posterior se ajusto para seleccionar la clave archivada exacta, sin confundir una fila cache de la lista con el registro objetivo. No se omiten las comprobaciones de integridad o de no reenvio.

Las pruebas nuevas usan exclusivamente fake-indexeddb y datos inventados o copias separadas de fixtures. Cubren los cuatro diagnosticos, rechazo de identidad/fuente obsoleta, UUID legacy, originales con campos desconocidos/undefined/ArrayBuffer/Blob, fotos/diagnosticos, confirmacion explicita, motivo, decision original, dos pestanas, cambios sin revision, dependencias nuevas, cancelacion, doble click, descarga fallida, refresco fallido e integracion ES/EN/FR. Una prueba demuestra que un productor archivado tras diagnostico confirmado no libera a su dependiente sin recibo local valido y no llama al transporte.

El desarrollo inicial comenzo el 22 de diciembre y se retomo el 27. En la ejecucion del 27, simultanea con build, la prueba preexistente operations-reconciliation-c3c01 excedio su limite inalterado de 2000 ms al iniciar un proceso Node (ETIMEDOUT): 2107 aprobadas/una fallida. No se modificaron ese test, su limite ni el algoritmo. Se repiten las mismas suites sin compilacion concurrente y con --maxWorkers=1, sin exclusiones. El build de esa version termino con exit 0 (33.19 s).

Resultado final real:

- npm test -- operations Operations --maxWorkers=1: **2108/2108 pruebas, 44/44 archivos, exit 0**, 327.70 s. Mismas suites sin exclusiones, una sola tarea en paralelo y sin build concurrente; pasa tambien el proceso aislado con su limite original de dos segundos.
- **51 casos nuevos FIX-06**, mas todas las regresiones anteriores seleccionadas de Operations, recibos, dependencias, archivo/exportacion, mensajes y reconciliacion.
- npm run build: **exit 0**, 33.19 s. Avisos de bundle/Browserslist y disponibilidad de nueva version npm no bloqueantes; no se cambian dependencias ni el runtime.
- Logs completos locales ignorados: outputs/fix06-final-serial-tests.log y outputs/fix06-final-build.log; codigos de salida en archivos separados. El intento concurrente con ETIMEDOUT queda en outputs/fix06-final-tests.log. No se oculta ese resultado ni se aumenta el limite del test.
- Sin cambios en operationsOffline, operationsHistory, operationsExport, operationsDependencies, operationsReceipts, transporte, endpoint/cliente de reconciliacion o SQL. El cambio de integracion en OperationReconciliation solo conserva el resultado de consulta para presentarlo al asistente separado; no modifica la consulta.

No se declara una nueva ejecucion global de todos los modulos ni de pruebas SQL. Sin SQL, pruebas manuales, IndexedDB real o conexiones de prueba al servidor remoto.

## Limites conservados

kg/tm reales permanecen inconclusos segun el corte G.6: no se accede a IndexedDB real ni se consultan, reenvian, confirman, archivan o eliminan esos registros. Sus fixtures solo se planifican/exportan/cancelan en la prueba nueva; las decisiones de escritura del asistente usan otros casos sinteticos. No hay reglas especiales por codigo de unidad.

No se entrega importacion a la cola, correccion automatica, aplicacion de recibos, reenvio asistido ni cambios de la entidad remota. Cualquier ampliacion de ese alcance necesita su diseno/autorizacion separados. No se certifica Android fisico o Produccion. FIX-07/FIX-08 siguen pendientes.

**GO FIX-06 en Preview web, en su alcance de resolucion local asistida.** Pruebas afectadas y build aprobados. Publicacion exclusivamente origin/preview:

- Commit funcional: df1a142718ae3a47743d1d22b29b94fc172db2aa.
- Deployment dpl_6c6x1Hza1LLPCsvxSTZs5HBKZHCe, READY; ref preview y SHA exacto verificados por lectura de Vercel.
- URL: https://geocercas-app-v3-ccytzkz8d-pietros-projects-338208c7.vercel.app.
- Esta evidencia se publica en un segundo commit documental sin cambiar el codigo probado.

Sin SQL, nueva arquitectura, IndexedDB real ni promocion. main y Produccion intactos. FIX-07/FIX-08 siguen pendientes.
