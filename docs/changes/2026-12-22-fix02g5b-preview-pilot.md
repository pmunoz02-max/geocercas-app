# FIX-02G.5B - Piloto funcional conservador en Preview

## Resultado y recomendacion para 5C

**GO para avanzar a 5C manteniendo kg y tm como inconclusos.** El piloto verifica el bloqueo esperado cuando falta el payload original y la conservacion integral de los registros. **NO-GO para declarar reconciliadas, confirmadas o ausentes estas operaciones**, para reenviarlas o para cambiar su estado. No se ha obtenido un diagnostico remoto de reconciliacion para ninguno de los dos UUID.

Esto no valida en vivo el camino positivo de un recibo confirmado, una ausencia o un payload_mismatch: siguen pendientes para un caso con JSON historico verificable. El GO no autoriza resolver silenciosamente los conflictos ni transformar el resultado en acknowledgment local.

## Entorno y metodo real

Leidos /docs, informe 5A, cliente, almacen readonly y transporte desplegados. Checkout preview, HEAD 83c4885a al inicio, sin cambios locales anteriores. Chrome existente en https://preview.tugeocercas.com/operaciones?lang=es; proyecto comprobado desde el frontend: mujwsfhkocsuuahlrssn. Sesion administrativa existente verificada con Auth getUser; el actor coincide con el usuario de los dos scopes de IndexedDB y la organizacion seleccionada corresponde a Test Limite Org. No se exporto el token ni se accedio a Produccion.

No se pulso Actualizar y sincronizar, exportar, archivar ni ningun formulario. Se utilizo CDP de Chrome para lecturas de diagnostico autorizadas. El transporte real de 5A se localizo en el useMemo de OperationsPanel; su metodo reconcileHistorical estaba disponible. Se invoco esa misma funcion, sin copiarla, reemplazar fetch, parchear React o introducir una implementacion alternativa.

Se tomaron snapshots por transacciones readonly de la base existente geofield-operations-v1/records y se conservaron temporalmente en un objeto del depurador. El objeto se libero al finalizar. No se crearon globals de pagina, object stores, esquemas ni registros auxiliares.

## Conflictos identificados

| Campo | kg | tm |
|---|---|---|
| UUID de operacion | 9a8a4bd4-b7df-42da-86e4-50ec2de9a718 | 728e299d-8b05-4a4a-be07-8b03b69602da |
| Accion | create_unit | create_unit |
| UUID de unidad del payload | bd364d01-fdc8-4719-928d-74c479532396 | 51a6f749-178e-464f-8dcc-3cd5914255a6 |
| Revision | f56a33f7-90ac-4266-aa9b-61fc5d268660 | c4493738-73d5-4acf-b9c0-d7f308511874 |
| Estado y tipo | conflict / operation | conflict / operation |
| Diagnostico local | request_failed; error_status ausente | request_failed; error_status 409 |
| Fotos | 0 | 0 |
| Campo response | ausente | ausente |
| Formato de body | object | object |
| JSON original verificable | no localizado en el registro | no localizado en el registro |

Las identidades se cotejaron entre key, scope, body.org_id y body.operation_id y el actor autenticado. body contiene org_id, operation_id, action y data; data conserva codigo, id, label, symbol, dimension custom y decimal_places 2. Los registros no contienen campo raw, request JSON textual ni historial original con una copia textual. Tener un objeto body consistente no acredita los bytes o lexemas de la solicitud original.

No se uso JSON.stringify(body) para reconstruir una solicitud, no se recupero un UUID desde la unidad existente y no se completo error_status ausente con null o un valor inventado.

## Invocacion real del cliente

Para cada key existente se llamo al cliente desplegado con el argumento de JSON original ausente. Es el dato realmente disponible; no se fabrico una entrada para conseguir un HTTP 200.

| Codigo | Resultado cliente | Motivo | HTTP de reconciliacion | Diagnostico remoto |
|---|---|---|---|---|
| kg | inconclusive | historical_payload_required | no emitido | no obtenido |
| tm | inconclusive | historical_payload_required | no emitido | no obtenido |

Ambas respuestas: readOnly true, canDispatch false y localStateChanged false. La identidad se verifico separadamente en el piloto; este guard temprano del cliente evita incluso la consulta remota cuando falta raw. Network de CDP registro **cero solicitudes /api/operations-reconciliation** en el intervalo de las dos invocaciones, sin truncamiento ni paginas de eventos pendientes.

El motivo es local, no un error devuelto por Supabase. No se etiqueta como not_found_as_of, evidence_incomplete remoto o payload_mismatch. La ausencia del JSON no demuestra ni exito ni fracaso de la operacion original.

## Contraste con unidades existentes

Se consulto con el mismo transporte autenticado **GET /api/operations?org_id=<organizacion>&mode=units**. HTTP 200, tres items activos y next_cursor null. La vista setup previa no expone code; por eso se uso el catalogo units para el contraste por codigo.

| Codigo del catalogo actual | UUID actual | Comparacion con el payload historico |
|---|---|---|
| kg | d1111e23-2543-4d43-bcc4-4c970e053cee | diferente de bd364d01-fdc8-4719-928d-74c479532396 |
| tm | 3131a607-dcd3-48d5-8153-4a211e95e6f0 | diferente de 51a6f749-178e-464f-8dcc-3cd5914255a6 |
| prueba_1d | cd21fa1a-1711-41d8-82f0-c725122edbe3 | contexto del catalogo; no prueba ninguno de los dos UUID de operacion |

Coinciden codigo/etiqueta/simbolo de kg y tm, pero las identidades de unidad son distintas. Esto no es un recibo, no confirma el operation_id original y tampoco equivale a payload_mismatch de la RPC. No se infiere que una entidad no exista fuera del catalogo mostrado. No hubo solicitud a un escritor ni SQL adicional; solo se utilizo la lectura HTTP existente del catalogo.

## Conservacion comprobada antes/despues

Fingerprint SHA-256 de una codificacion de integridad del registro completo, incluyendo campos ausentes, undefined, -0, revisiones, diagnosticos y tipos/binarios si existieran. **No es el request_hash C/W/E/D/P ni una preimagen de la RPC**. Las lecturas reales muestran cero fotos en estos dos casos; no se afirma una prueba fotografica remota nueva.

| Registro | Fingerprint inicial y final (iguales) |
|---|---|
| kg | baa10ed5f974c32feae32e425ad35067ca0be0b2a8929bf3c40e22ee72ab1e1e |
| tm | e72776777b18e10fe1080e9de398b6d96c7f8993d3df12fb5eb14169a1b1a038 |

Se compararon despues del cliente y nuevamente despues del catalogo; igualdad completa en ambos cortes. Comprobacion final UTC **2026-12-22T18:01:05.710Z**. Siguen dos conflictos en el scope, las mismas revisiones, body/UUID/errores intactos, sin response anadido y con la ausencia original de error_status de kg conservada.

El trafico observado de Operations fue GET; la pagina existente tambien realizo sus lecturas habituales. El piloto no disparo sincronizacion ni operaciones POST de escritura. No se afirma que todas las caches de la aplicacion permanezcan sin variacion: la comprobacion de integridad corresponde a los dos registros objetivo.

## Evidencias y limites

Resumen local sin token, correo, key completa ni volcado bruto: outputs/GEOFIELD_OPERATIONS_FIX02G5B_PILOT_RESULT.json. La evidencia JSON de resumen no convierte body a un supuesto payload original. Documentacion local actualizada; sin commit, push o deploy en esta entrega.

No se modificaron codigo funcional, SQL, IndexedDB objetivo, permisos ni esquemas. No hubo reenvios, archivados, eliminaciones, reconocimiento local, operaciones Storage o acceso a Produccion. No se repitieron suites/build porque este paso solo contiene diagnostico real y documentacion; se mantienen los resultados previos de 5A, sin presentarlos como pruebas ejecutadas de nuevo.
