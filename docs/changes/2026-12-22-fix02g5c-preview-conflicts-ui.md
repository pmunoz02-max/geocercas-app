# FIX-02G.5C - Consulta manual en conflictos de Operations

## Alcance

Leidos ROADMAP, PROGRESS, STAGE1D e informes 5A y 5B. Se integra exclusivamente la capacidad de lectura ya desplegada en la lista existente de conflictos/denegados de Operations web, sin distinguir acciones o codigos particulares. El informe 5B y sus entradas DOCS pendientes quedan versionados como antecedente; no se repite ni se amplian sus consultas reales.

Nuevo componente reutilizable OperationReconciliation. OperationsPanel pasa el registro actual, scope, idioma y api.reconcileHistorical. No se cambia el cliente 5A, su transporte lossless, autenticacion, endpoint, esquema ni SQL. No se incorpora una ruta de escritura ni nuevas acciones en OperationsCrews.

## Comportamiento

Cada conflicto web tiene un boton explicito de consulta. Montar, actualizar datos de la pantalla, cambiar idioma o leer un archivo no ejecuta consultas automaticamente. La ausencia de JSON original se pasa como ausencia al cliente: muestra inconcluso/historical_payload_required sin reconstruir JSON.stringify(body), recibos o metadatos. Los casos reales kg/tm de 5B siguen inconclusos; este cambio no les agrega payload ni evidencia.

El apartado opcional Solicitud original acepta un archivo JSON original, hasta 262144 bytes. Se lee en memoria con UTF-8 estricto, sin parsearlo o volverlo a serializar en la UI; conserva espacios, saltos y lexemas. No acepta una exportacion del registro como sustituto automatico del original. El cliente existente sigue cotejando payload, identidad y evidencia. Elegir el archivo no lo consulta ni lo guarda en IndexedDB; solo la accion manual utiliza su texto.

| Diagnostico | Interpretacion mostrada |
|---|---|
| Confirmado | Existe un recibo historico verificado; no cambia el estado local |
| Ausente | No encontrado al corte de consulta; no autoriza reenviar |
| Discrepante | Solicitud distinta de la evidencia historica; no cambia el registro |
| Inconcluso | Evidencia insuficiente, falta de original, error o resultado no verificable |

Mensajes completos en ES/EN/FR, incluidos explicaciones, carga, original ausente, autenticacion, disponibilidad y cambio de contexto. No se muestran errores internos ni evidencia JSON cruda. Las respuestas numericas HTTP 200 o sin las marcas/contexto del cliente se presentan como inconclusas, nunca como confirmacion.

## Duplicados y resultados tardios

Coordinador en memoria por scope/operacion. El ref de la vista impide doble click antes de actualizar React. Varias vistas de la misma operacion comparten la consulta solo si coinciden capacidad, original y version de vista; un original/contexto distinto queda inconcluso/query_in_progress sin una segunda llamada. La entrada se elimina al terminar y el reintento posterior siempre es manual.

El componente se remonta al cambiar scope, key, revision o estado. Las generaciones descartan respuestas/lecturas de archivo pendientes tras desmontaje o cambio de capacidad. Los resultados se mantienen solo en estado React; no se agregan campos a los registros, historial, exportacion o caches. El cliente 5A conserva su propio control de identidad y relectura de revision.

## Acciones existentes e integridad

Exportar y Archivar conservan botones, handlers y condiciones anteriores. Consultar no los invoca ni cambia sus condiciones segun un resultado remoto. No hay callback de acknowledgment, confirmacion, flush, reenvio, archivo o borrado en el componente/coordinador. Tampoco hay acciones especiales para unidades duplicadas.

La capacidad de consulta se muestra solo en los conflictos web, no en la ruta runtime Android. No se declara validacion Android ni cambio de Produccion. El contexto Preview y proyecto exacto siguen protegidos por 5A y por el endpoint.

## Pruebas focalizadas

**139/139, seis suites, exit 0**, 23.99 s:

- OperationsReconciliation.test.jsx: 35 casos nuevos, estados e idiomas, original ausente/verbatim, doble click y varias vistas, archivo distinto, revision/usuario/capacidad cambiantes, respuesta invalida, errores seguros, limites de archivo y ausencia de consultas automaticas.
- OperationsReconciliationPanel.test.jsx: un caso integrado nuevo con una accion de cuadrilla generica, IndexedDB sintetico, diagnostico manual sin POST escritor, registro original identico y Exportar/Archivar disponibles.
- OperationsPanel.test.jsx, OperationsPanelDependencies.test.jsx y OperationsCrews.test.jsx: regresiones anteriores sin cambios.
- operations-reconciliation-client.fix02g5a.test.js: contrato y aislamiento del cliente anterior sin cambios.

**npm run build: exit 0**, 14.41 s. Advertencias ordinarias de tamano/plugins, sin fallo de compilacion. git diff --check correcto. Ninguna prueba anterior fue eliminada o alterada. No se repiten SQL ni suites generales ajenas; las 598 SQL mantienen su antecedente documentado y no se declaran nuevamente aprobadas.

## Publicacion

GO local para 5C, sujeto a verificar el deployment Preview del commit publicado. Se publicara exclusivamente origin/preview. No se realizo un nuevo piloto en Chrome ni se modifico IndexedDB real. Resultado Ready y commit pendientes de registrar.


### Cierre de publicacion - GO

Commit de interfaz **cf18f1032c696ff47c5d6814369bbc1809a22d67**, publicado exclusivamente origin/preview. Vercel confirmo **READY**, deployment **dpl_3c1fWAgvDx68jjuYyKcRZqgrdibd**, ref preview y SHA exacto. [Deployment verificado](https://geocercas-app-v3-et6nbj5u3-pietros-projects-338208c7.vercel.app).

**GO para cerrar FIX-02G.5C** dentro del alcance de interfaz manual web, pruebas focalizadas y deployment Preview. No se declara un nuevo piloto autenticado de la interfaz sobre kg/tm, ni confirmacion de sus operaciones, ni validacion Android/Produccion. Estos historicos siguen inconclusos mientras falte un JSON original verificable.

No hubo SQL, cambios de esquema, reenvios, modificaciones de IndexedDB real, acknowledgment automatico, push a main o promocion a Produccion.
