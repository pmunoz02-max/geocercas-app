# FIX-03 - Conservacion de HTTP y errores seguros de Operations

## Alcance y causa

Exclusivamente Preview, tras el cierre integral FIX-02 H/I/J. Se revisaron operationsTransport, operationsOffline, operationsWords y server/operations/index.js. La causa era ejecutar response.json() antes de construir el error HTTP: un cuerpo vacio, HTML o JSON invalido arrojaba SyntaxError sin status. El puente Android producia la misma perdida al evaluar su json asincrono.

No se requiere SQL ni cambio de arquitectura. La API actual ya conserva sus codigos publicos mediante operationsError; se mantiene intacta. No se cambia reconciliacion, recibos, dependencias, archivo/exportacion, identidad ni el contenido historico de IndexedDB.

## Implementacion

- readOperationsResponse captura fallos de decodificacion y conserva el status recibido. Respuesta HTTP fallida sin codigo publico valido: request_failed y status original. JSON valido con codigo publico conocido: mismo codigo especifico, sin detail/stack/message arbitrario.
- Respuesta 2xx vacia, no JSON, null, array o primitiva: invalid_response con status original; nunca se considera recibo. Los objetos JSON exitosos siguen pasando a los validadores de recibos existentes.
- Fallo de fetch sin respuesta HTTP: network_error sin status inventado. Timeout del puente: timeout. El puente limpia listener/timer tanto al responder como al fallar o agotar el tiempo; no se altera su envelope ni payload.
- operationsErrors centraliza la clasificacion y los mensajes seguros. La UI no muestra cuerpo HTML, SyntaxError, SQL, stack ni mensajes internos. Textos ES/EN/FR para sesion, red, temporal, respuesta invalida y timeout; conflicto y rechazo reutilizan los textos existentes. Tras recuperacion, la advertencia de transporte se limpia.
- La lista de codigos publicos deriva del contrato actual de server/operations/index.js; cadenas no reconocidas se sustituyen por request_failed. El status HTTP especifico se conserva siempre que exista.

## Politica de reintento preservada

| Resultado | Cola existente |
|---|---|
| 400, 403, 404, 422 | denied; conservar registro/evidencias, no reenvio automatico |
| 409 | conflict; conservar registro/evidencias, no reenvio automatico |
| 401 | pendiente; mensaje de iniciar sesion; no convertir en rechazo permanente |
| 408, 413, 415, 425, 429, 5xx y otros no incluidos en lista permanente | politica previa conservada: pendiente, sin nuevo bucle ni backoff |
| Red/timeout o 2xx invalido | pendiente, sin confirmacion; reglas existentes de sincronizacion |

No se amplia la lista permanente a todos los 4xx. No se anaden reintentos internos al transporte. Un intento posterior usa el mismo UUID/payload, y solo un recibo valido permite el acknowledgment ordinario. network_error se incluye entre diagnosticos transitorios de fotos para que su nuevo codigo no cree conflictos artificiales.

## Conservacion e aislamiento

Regresiones con fake-indexeddb exclusivamente: historicos equivalentes kg/tm intactos con sus revisiones; usuario ajeno aislado; payload/UUID/fotos/revision sin reconstruccion; fallos temporales sin mutacion del registro; conflictos permanentes nuevos conservan body y fotos. No se abre IndexedDB real ni se consulta, reenvia, archiva, elimina o confirma kg/tm reales. Su estado inconcluso se hereda del corte G.6, no de un nuevo piloto.

Puente Android probado solo mediante simulacion de eventos en tests; no se declara validacion fisica, actualizacion de APK ni Produccion.

## Resultados

- Nueva suite focalizada inicial: 121/121, exit 0.
- npm test -- operations Operations: 1974/1974 pruebas, 41/41 archivos, exit 0, 94.20 s. Incluye las 121 nuevas de transporte y cinco nuevas de UI, asi como las regresiones previas FIX-01/FIX-02 y reconciliacion; ninguna prueba anterior modificada u omitida en esas suites. No se declara una nueva ejecucion de toda la suite global ni SQL.
- npm run build: exit 0, 21.98 s; avisos de bundle/Browserslist no bloqueantes.
- Sin SQL remoto/local adicional, sin pruebas manuales ni cambios funcionales ajenos.

## Publicacion y decision

**GO FIX-03 en Preview web.** Suites afectadas y build aprobados. Publicado exclusivamente en origin/preview:

- Commit de implementacion: 49f82511197db5d299293b16b8dc215b1684cad0.
- Vercel: dpl_8zJH7xUVeY6MGudyz1fMXZeYMrv1, READY, ref preview y SHA identico verificados por lectura del servicio.
- Deployment: https://geocercas-app-v3-8ffu7mak5-pietros-projects-338208c7.vercel.app.
- Este registro se entrega en un commit documental posterior, sin cambios al codigo probado.

No se ejecutaron solicitudes escritoras de piloto, SQL, capturas, cambios en IndexedDB real ni promocion. main y Produccion intactos. FIX-04 a FIX-08 continúan pendientes.
