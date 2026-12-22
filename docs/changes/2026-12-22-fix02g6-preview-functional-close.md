# FIX-02G.6 - Cierre funcional real en Preview web

## Dictamen

**GO para el cierre funcional de FIX-02G en Preview web**, dentro del alcance de consulta conservadora, interfaz manual, exportacion integra y aislamiento respecto del trabajo independiente. Todos los puntos de este piloto fueron comprobados con Chrome y la sesion administrativa existente.

kg y tm **siguen inconclusos y conservados**, no confirmados ni resueltos: carecen de JSON historico original verificable. Se cierra la funcionalidad de gestion/consulta segura, sin inventar el resultado de estas operaciones ni autorizar su archivo, borrado, reconocimiento local o reenvio. No se declara cierre de FIX-02 completo, Android o Produccion.

## Entorno y acciones

Leidos /docs e informes 5A, 5B y 5C. Checkout inicial preview/47cfbf7b835df3c46caddf947d6d53264e680454. Chrome existente en https://preview.tugeocercas.com/operaciones?lang=es; proyecto mujwsfhkocsuuahlrssn verificado en el frontend. Identidad administrativa validada con Auth getUser y coincidente con ambos scopes locales. Token mantenido en navegador, sin exportarlo.

Se utilizaron botones y selectores reales de la interfaz, no una llamada directa a la funcion de React como en 5B. CDP se empleo solo como observador de HTTP y para snapshots readonly de IndexedDB. No se pulso Actualizar y sincronizar, Archivar ni eliminar los historicos. Se activo la consulta manual seis veces, dos por idioma. El idioma ES se restauro al final y se dejo vacio/cerrado el formulario del alta de prueba.

## Resultados de interfaz ES/EN/FR

Los dos UUID eran visibles con el mismo prefijo y su estado de conflicto:

- kg: 9a8a4bd4-b7df-42da-86e4-50ec2de9a718.
- tm: 728e299d-8b05-4a4a-be07-8b03b69602da.

| Idioma | Boton real | Diagnostico de ambos | Explicacion visible |
|---|---|---|---|
| ES | Consultar diagnostico | Inconcluso | Falta el JSON historico original verificable. No se reconstruye desde el registro local. |
| EN | Check reconciliation | Inconclusive | The verifiable original JSON is missing. It is not reconstructed from the local record. |
| FR | Consulter le diagnostic | Non concluant | Le JSON original verifiable est absent. Il n'est pas reconstruit depuis l'enregistrement local. |

La tabla transcribe los mensajes sin marcas tipograficas; la UI mostro los acentos y apostrofos localizados. En los tres idiomas se explica que la consulta es de solo lectura y no reenvia ni modifica el registro. Cambiar idioma tradujo tambien el diagnostico ya visible. No aparecieron claves de traduccion sin resolver, SQL, stack o errores internos.

Las seis pulsaciones fueron manuales. Se observaron **cero solicitudes /api/operations-reconciliation**: el guard historical_payload_required actua antes de enviar porque no existe el original. El resultado es un diagnostico local inconcluso, no not_found_as_of ni evidence_incomplete obtenido del servidor. No se completo ni se serializo body para simular una solicitud historica.

## Exportacion real e integra

Se pulso Exportar registro pendiente en cada fila. Ambos eventos download fueron observados, sin cambios en el diagnostico o la cola. El conector no facilito rutas (path null) y rechazo el acceso al historial interno chrome://downloads; no se intento eludir ese bloqueo. El usuario facilito la carpeta/ruta de los archivos y se leyeron solo esos dos artefactos locales para compararlos.

| Archivo | Bytes | Escritura UTC | SHA-256 del archivo |
|---|---:|---|---|
| operations-9a8a4bd4-b7df-42da-86e4-50ec2de9a718.json | 4635 | 2026-12-22T18:21:41.746Z | c598308cbaea17d23f96c5faafb4f42294283799311db0aaae826251210c15cd |
| operations-728e299d-8b05-4a4a-be07-8b03b69602da.json | 4818 | 2026-12-22T18:21:57.031Z | 451bbc5d6617ab7a10950e38db98b08b0537433729299be5cb3e22361ae2f51f |

Formato **geofield.operations.evidence**, version **1**, source **persisted**, grafo autoritativo presente. Se uso el lector real readOperationExport y se comparo el registro restaurado completo con el snapshot inicial del navegador. **Igualdad exacta de ambos registros**, no solo de una proyeccion de campos conocidos.

Se conservaron key, scope, UUID, body, created, revision, state, orderId/sessionKey (incluidas sus ausencias/undefined), photos, diagnosticos y campos presentes/ausentes. error_status sigue ausente en kg y presente con 409 en tm; no se agrego response. Los dos registros tienen photos vacio: no se atribuye a este piloto una prueba de transferencia de fotos que no existian.

La exportacion es evidencia completa del registro, no recuperacion del JSON original perdido y no importacion a la cola. Los archivos permanecen locales; no se publicaron volcados de IndexedDB, tokens o datos de sesion.

## Conservacion antes/despues

| Registro | Revision conservada | Fingerprint completo inicial, exportado y final (igual) |
|---|---|---|
| kg | f56a33f7-90ac-4266-aa9b-61fc5d268660 | baa10ed5f974c32feae32e425ad35067ca0be0b2a8929bf3c40e22ee72ab1e1e |
| tm | c4493738-73d5-4acf-b9c0-d7f308511874 | e72776777b18e10fe1080e9de398b6d96c7f8993d3df12fb5eb14169a1b1a038 |

Estos fingerprints SHA-256 son una codificacion de integridad del registro completo, no request_hash C/W/E/D/P ni evidencia de confirmacion remota. Comparacion final UTC **2026-12-22T18:26:05.343Z**: ambos type operation/state conflict, mismas revisiones, sin response anadido, cero registros historicos archivados y exactamente dos pendientes/conflictos originales. No hubo archivo, eliminacion o reenvio de kg/tm.

## Operacion independiente real

Para verificar funcionamiento normal sin limitarse a una lectura, se creo **una sola orden manual** por la interfaz de Administracion. No se alteraron ni reutilizaron UUID de los conflictos.

| Evidencia | Valor |
|---|---|
| Titulo | PRUEBA_FIX02G6_INDEPENDIENTE_01 |
| Actividad | Cosecha |
| Unidad | Comprobaciones de prueba, codigo prueba_1d |
| Meta | 1 |
| Operacion nueva | 9e2b68d1-7da2-432b-b593-cb27672972e2 |
| Orden nueva | 8eeebf9c-ca8f-492f-8876-ad42d16fddaf |
| POST observado | /api/operations, requestId 30556.1259 |
| Resultado | HTTP 200, ok true, entity order, operation_id e id coincidentes |
| Estado/version | draft / 1 |
| Creacion servidor UTC | 2026-12-22T18:23:31.338348+00:00 |
| Lectura posterior | GET mode=order, requestId 30556.1270, HTTP 200 |

Un solo click Crear orden, un solo POST save_order. La orden aparecio en la lista y se abrio su articulo de detalle: Borrador, Meta 1 prueba. El GET posterior devolvio los mismos ID/titulo/version/meta y confirma persistencia mediante la API autenticada de Preview. No se repitio la solicitud. La operacion nueva dejo de estar pendiente al recibir su recibo valido, mientras los dos conflictos originales permanecieron intactos.

El mensaje Sincronizado del alta y el aviso global de conflicto coexistieron: el segundo corresponde a kg/tm, no a un fallo del alta nueva. Esta confirmacion pertenece al flujo normal de una orden creada manualmente, no al diagnostico de reconciliacion ni a un acknowledgment de los historicos.

La orden queda en Preview como evidencia, en borrador y sin participantes. No se publico, ejecuto ni limpio mediante otro cambio remoto. El formulario fue vaciado y cerrado al finalizar para evitar otra alta accidental.

## Trafico y limites del cierre

Captura sin truncamiento ni paginas pendientes: **un solo POST escritor**, exclusivamente la orden nueva manual; **cero POST de kg/tm**, **cero consultas remotas de reconciliacion**. Los cambios de idioma y la pantalla realizaron sus GET habituales. No se infiere que todas las caches de la aplicacion sean inmutables; la igualdad comprobada corresponde a los dos registros historicos completos.

Sin SQL directo, migraciones, cambios de permisos/esquema, cambios funcionales de codigo, main o Produccion. No se reabrieron auditorias teoricas ni se repitieron suites/build sin una modificacion funcional que lo justificase. Los resultados anteriores se conservan como antecedentes, no como pruebas ejecutadas de nuevo en 6. Los dos limites privilegiados SQL aceptados en ADV-08 mantienen su alcance documentado; este piloto no declara 598/598 ni expone la RPC al navegador.

## Evidencia local

- outputs/GEOFIELD_OPERATIONS_FIX02G6_RESULT.json: matriz de comprobaciones y limites.
- outputs/GEOFIELD_OPERATIONS_FIX02G6_EXPORT_INTEGRITY.json: archivos recibidos, formato y comparacion reversible completa.
- outputs/GEOFIELD_OPERATIONS_FIX02G6_NEW_ORDER_HTTP.json: solicitud original observada y recibo/resumen de lectura del alta independiente, sin headers de autenticacion.

Documentacion actualizada localmente; sin commit, push o deploy en esta entrega. No se afirma validacion Android ni Produccion.
