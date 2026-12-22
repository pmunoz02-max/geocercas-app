# FIX-02G.5A - Cliente explicito de reconciliacion de solo lectura

## Alcance y contrato

Leidos /docs, FIX-02G y cierre 4E.1. Exclusivamente Preview mujwsfhkocsuuahlrssn; ninguna migracion, RPC, permiso, esquema o dato remoto se modifica. La capacidad nueva se expone como `operationsTransport({orgId,userId,isCurrent}).reconcileHistorical(key,historicalJson)` y como factory independiente `createOperationsReconciliationClient`. No se invoca al construir el transporte ni se conecta con flushOperations, sincronizacion, acknowledgment o la UI. El transporte anterior de Operations sigue igual.

El cliente obtiene el bearer y usuario de la sesion existente de Supabase, no del cuerpo. Verifica usuario/scope antes de consultar y despues de recibir. `isCurrent` permite cancelar la vigencia del contexto de la pantalla sin cambiar el registro. No admite endpoint/proyecto elegibles desde el payload ni una URL de Produccion. Una sola llamada POST al endpoint fijo, sin retries ni escritura SQL o Storage. Runtime Android devuelve inconcluso/web_session_required; no se declara validacion ni integracion Android.

## Payload historico exacto: limitacion deliberada

Se exige el JSON historico original como texto, suministrado explicitamente por el llamador. **No se fabrica automaticamente mediante JSON.stringify(row.body), metadatos o recibos.** El cliente relee por key el registro existente, reutiliza operationsHistory y exige identidad inequívoca y coincidencia completa del payload con la evidencia persistida. No modifica ni completa UUID, campos ausentes, null, datos, fotos, revisiones o diagnosticos.

Si no se dispone del texto original, o una representacion numerica no puede cotejarse de manera exacta (p. ej. se perdio la escala 10.000000 y solo queda Number 10), devuelve inconcluso sin consultar. No se agrega un campo raw nuevo a IndexedDB ni se migra la cola. El cliente no pretende recuperar informacion historica ya perdida. Esta fase prepara una consulta explicita; no incorpora un boton ni una consulta automatica sobre kg/tm reales.

El texto aceptado se envia literalmente, preservando UUID, fechas, espacios y lexemas. El parser lossless y el validador de respuesta son los mismos auditados para el endpoint: 17 acciones, identidad/ambito/operacion, versiones y recibos. La evidencia de respuesta se devuelve como texto original, no como numeros redondeados. Una version bigint valida y su corrupcion por una unidad se distinguen sin Number.

## Reutilizacion del protocolo en navegador

Se aislan util.types.isProxy, TextDecoder y Buffer en reconciliationPlatform.js; Node conserva exactamente las capacidades originales, incluidos los tests de Proxy. Vite sustituye solo esa interfaz por un adaptador de texto/UTF-8 en el bundle navegador. Este adaptador no pretende detectar Proxy: el cliente solo admite texto y valida los arboles congelados que crea el parser, que no pueden contener Proxy. No se usa para validar objetos arbitrarios suministrados desde JS ni sustituye las comprobaciones de Node.

No se importa al frontend reconciliationJsonTransport, Auth del backend, clientes service_role, nombres de RPC de escritura ni Storage. El build incluye el cliente y no presenta externalizaciones node:util/node:buffer ni credenciales de servicio. No se copian ni se bifurcan los contratos de los 17 recibos.

## Resultado separado de IndexedDB

| Servidor, despues de validacion completa | Cliente |
|---|---|
| confirmed, recibo integro y contexto coincidente | confirmed: evidencia historica, no acknowledgment local |
| not_found_as_of, sin recibo/contradicciones de ausencia | absent: ausencia al corte; no permiso para reenviar |
| payload_mismatch | discrepant: no cambio ni reintento |
| evidence_incomplete | inconclusive |
| HTTP 200 invalido, JSON/recibo/scope corruptos | inconclusive/invalid_response, sin evidencia entregada |
| HTTP 401/403/404/5xx, indisponibilidad o timeout | inconclusive, nunca ausencia o confirmacion |

Todos los resultados tienen readOnly:true, canDispatch:false y localStateChanged:false. El cliente no importa ni llama confirmaciones, archivos, borrado o procesamiento de fotos. Los recibos remotos permanecen separados del estado local original.

readReconciliationRecord abre unicamente la base existente y una transaccion readonly por key. No solicita version ni crea object stores; si falta la base aborta onupgradeneeded, sin persistir una base nueva. Al terminar vuelve a leer y descarta la evidencia si cambiaron scope, cuerpo, revision, tipo o estado. Tras logout/cambio de usuario tambien descarta el resultado. No hay guardado de la evidencia en IndexedDB.

## Pruebas y publicacion

La suite nueva contiene 71 casos: recibos de las 17 acciones, cuatro clasificaciones, HTTP 200 no concluyente, corrupcion/aislamiento de respuesta, identidad local/servidor, representacion numerica/bigint, UUID y raw exactos, falta de payload, concurrencia/logout/timeout y lectura real sobre fake-indexeddb. Fixtures kg/tm representativas, sin tocar los conflictos reales. Las pruebas comprueban todos los campos persistidos y bytes Blob intactos, cero put/delete y transacciones readonly.

Pruebas ejecutadas:

- `npm test -- src/test/operations- src/test/auth-router-boundary.fix02g4c5c1.test.js`: **1817/1817, 36 suites, exit 0**, 73.97 s. Incluye las regresiones anteriores del servidor sin alterar sus expectativas.
- Tras conectar el guard opcional isCurrent en el transporte, suite especifica definitiva: **71/71, exit 0**. Es una repeticion dirigida con una prueba adicional; no se suma a las 1817 como si fueran pruebas independientes.
- `npm run build`: **exit 0**. Cliente incluido en el bundle; sin externalizacion de Node ni credenciales de servicio.
- `git diff --check`: correcto.

**GO local para FIX-02G.5A**, con publicacion exclusiva origin/preview y comprobacion Ready posteriores al commit. No se declara un piloto remoto del cliente sobre conflictos reales. El resultado del despliegue se registrara aparte, sin ejecutar consultas automaticas ni modificar IndexedDB. Las 598 comprobaciones SQL no cambian ni se ejecutan de nuevo; se conserva el antecedente 596 aprobadas/dos limites privilegiados aceptados. No se declara 598/598.


## Publicacion verificada - GO

Publicado exclusivamente en origin/preview: **258792d9ff2d3f2b8598231b2ec5320be5e472f3**. Vercel devolvio **READY** para **dpl_7r13WkesxkhSg2w766oZxajiDKey**, con ref preview y SHA coincidente; consulta limitada a target preview. [Deployment verificado](https://geocercas-app-v3-3nijp2l8d-pietros-projects-338208c7.vercel.app). Build final local: exit 0, 16.29 s.

**GO para cerrar FIX-02G.5A**, como cliente de lectura explicita con contrato cubierto localmente y desplegado en Preview. No se declara piloto autenticado remoto del cliente, consulta sobre kg/tm reales, integracion de UI, actualizacion Android ni certificacion de Produccion. La falta de raw historico verificable sigue siendo inconclusa, no una excusa para reconstruirlo.

Las verificaciones de IndexedDB son exclusivamente de laboratorio fake-indexeddb, con archivos inventados. No se abrio ni modifico IndexedDB real en esta entrega. No se enviaron operaciones para comprobar su estado, no se ejecuto SQL y no se cambio ningun estado local o remoto de negocio. Main y Produccion intactos.
