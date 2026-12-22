# Operations - Contrato tecnico de conflictos historicos (FIX-02)

## Estado de este documento

**FIX-02 cerrado integralmente en Preview web (H/I/J), GO para iniciar FIX-03.** Revision material sin bloqueos nuevos, 6690/6690 pruebas en 275 archivos y build con exit 0. Evidencia real G.6 reutilizada; kg/tm inconclusos e intactos en su corte de integridad. [Informe definitivo y publicacion](changes/2026-12-22-fix02hij-preview-close.md). Android y Produccion no validados.

## Fronteras que no se deben mezclar

1. Un registro local pendiente/conflictivo conserva su UUID, payload, revision, fotos, diagnosticos y scope. Ni su exportacion ni un archivo local prueban confirmacion del servidor.
2. Un recibo historico valido prueba el resultado original autorizado de una operacion, no la existencia o version actual de la entidad ni la satisfaccion actual de todos sus prerrequisitos.
3. La entidad y sus prerrequisitos actuales son evidencias independientes. Un codigo de unidad coincidente o un objeto Storage presente no identifica el UUID original ni confirma sus bytes.
4. La reconciliacion es una lectura, sin dispatch, reparacion, importacion o acknowledgment automatico. Incluso confirmed en la interfaz mantiene sin cambios el registro local.

## Matriz FIX-02A a FIX-02G

| Etapa | Contrato material conservado | Implementacion / evidencia |
|---|---|---|
| A | Regresiones reales de prerrequisito archivado, exportacion incompleta, recibo invalido y legacy ambiguo; controles positivos distinguen riesgos de fallos reproducidos | operations-historical-conflicts.fix02a.test.js y fixtures originales |
| B / HIST-04 | Normalizador puro: fuentes estructurales concordantes, UUID recuperable, contradiccion/accion desconocida en cuarentena. Archivado por UUID exacto y scope, sin modificar body | operationsHistory.js; operations-history.fix02b.test.js |
| C / HIST-01 | Archivar un productor sin recibo valido no libera dependientes de una creacion inexistente. Conflictos sobre un recurso no se convierten en dependencias causales; operaciones independientes siguen admitidas | operationsDependencies.js, operationsOffline.js, archivedPrerequisiteBlocker y operations-history.fix02c.test.js |
| D / HIST-03 | response truthy no confirma. Recibo valido por accion, identidad, relaciones y version, con tratamiento especifico de evidencia fotografica asincrona | operationsReceipts.js y operations-receipts.fix02d.test.js |
| E / HIST-02 | Relectura persistida antes de exportar; grafo versionado reversible conserva campos desconocidos/ausentes/undefined y binarios exactos; compatibilidad legacy; decodificar no importa a la cola | operationsExport.js y operations-export.fix02e.test.js; dos exportaciones reales en G.6 |
| F | Decision local unica, scope/UUID/motivo/UTC, estados y revisiones antes/despues; preserva original y decisiones previas; transaccion/idempotencia/concurrencia, sin confirmacion inventada | appendLocalArchiveDecision y operations-decisions.fix02f.test.js |
| G SQL | Lector service_role/postgres, SECURITY DEFINER, search_path vacio, STABLE, sin DML ni locks explicitos; variantes C/W/E/D/P, autorizacion original, recibos/eventos/Storage separados | Migracion auditada 20261221053000; instalacion 4D ya realizada, sin reaplicacion |
| G HTTP | Preview/proyecto exactos, actor verificado, limites, UUID/payload antes de RPC, parser y transporte lossless, respuesta/recibo estrictos y errores publicos seguros | reconciliationApi/Identity/Validation/JsonTransport/Response; 4E.1 evita el getter JSON.parse de Vercel |
| G cliente/UI | Lectura explicita con JSON original verificable; cuatro diagnosticos ES/EN/FR; deduplicacion y descarte de resultados obsoletos; exportar/archivar siguen siendo acciones manuales separadas | operationsReconciliation*, OperationReconciliation y 5A/5C |
| G.6 | Piloto real Chrome: consultas inconclusas en tres idiomas, exportacion integra, revisiones intactas y una orden independiente confirmada sin reenvio de los historicos | [Cierre funcional G.6](changes/2026-12-22-fix02g6-preview-functional-close.md) |

El checkout no contiene informes individuales A-F bajo docs/changes. Su trazabilidad se apoya en los contratos y suites originales existentes, los encargos de esas fases y el antecedente 538/538 registrado en el informe G.4A. Esta matriz no inventa ejecuciones o informes historicos ausentes. Los informes de G y sus correcciones siguen siendo fuentes versionadas independientes.

## Seguridad: cadena autorizada

El frontend solo envia a /api/operations-reconciliation en Preview, con bearer de su sesion y texto historico original; no obtiene una credencial de servicio. El endpoint exige VERCEL_ENV preview y Supabase mujwsfhkocsuuahlrssn. El actor y runtime proceden del contexto autenticado; org activa, membresia, rol y restricciones se vuelven a validar. La RPC comprueba tambien el acceso a la entidad. No se exponen operations_requests/operations_events al navegador ni se amplia RLS/ACL.

Un UUID ajeno no permite distinguir existencia/inexistencia autorizando un actor incorrecto. Las comparaciones UUID auxiliares no reescriben el contenido usado para hashes. La API conserva diferencias entre 401, 403, 500 y 503 y no publica detalles SQL, stack, hints o secretos.

## Datos, revisiones y recibos

El cuerpo original no se completa desde metadatos o recibos. Si falta el texto verificable, el resultado permanece inconclusive/historical_payload_required; un objeto JS o una exportacion completa no recupera sus lexemas perdidos. Los cinco contratos de hash y las fechas historicas conservan sus preimagenes; no se aplican ventanas del reloj actual para reinterpretar una captura confirmada.

La exportacion geofield.operations.evidence v1 declara source persisted o detached_legacy y utiliza el grafo como fuente autoritativa. readOperationExport es un lector portatil, sin abrir IndexedDB ni insertar trabajo. Campos ausentes no se llenan y los binarios no se sustituyen por una proyeccion JSON incompleta.

Las transacciones de archivo local preservan el original, la decision y su revision. El despacho ordinario reevalua recibos/prerrequisitos; un archivo local no produce existencia ni una confirmacion de servidor. Las respuestas tardias no deben convertirse en cambios fuera de su UUID/revision/scope. La lectura remota nunca llama esos mutadores.

## Riesgos residuales ya aceptados

- Historial sin raw original o con identidad ambigua: inconcluso/cuarentena, sin reconstruir ni reenviar. kg/tm se mantienen intactos segun la evidencia G.6; no se autoriza archivarlos o eliminarlos.
- Existencia en Storage y metadata no certifican bytes, autor de subida o lugar de captura. La reconciliacion no descarga, firma URLs, repara ni elimina objetos.
- Dos fallos del protocolo SQL privilegiado ADV-08 permanecen documentados: 596/598 en su ejecucion historica. La frontera HTTP publica los sanea/valida; no se declara 598/598 ni se vuelve a exponer la RPC al cliente.
- Rollback conservador puede abortar ante consumidores indirectos/SQL dinamico opaco o estado no garantizado. No usar CASCADE ni forzar eliminacion; conservar funciones inertes hasta una ventana adecuada.
- Dependencia de disponibilidad de Auth/RPC/navegador, diferencias entre laboratorio y servicio gestionado, avisos de tamano/Browserslist/build y limites de cobertura Android/Produccion. No se transforman en falsas ausencias/confirmaciones ni se abren campañas teoricas nuevas.

No hay un riesgo material nuevo de seguridad, perdida de datos o confirmacion falsa que exija modificar codigo en este cierre. Los controles anteriores y la suite global vigente sustentan la decision; las limitaciones aceptadas permanecen visibles, no ocultas.

## Limite frente a FIX-03 y FIX-06

Este cierre corresponde a FIX-02 en Preview web. FIX-03 y FIX-06 conservan sus entradas pendientes; no se incorporan funciones de esos encargos ni se infiere su cierre. La importacion a la cola, reparacion automatica, reenvio o acknowledgment a partir del diagnostico no forman parte de FIX-02. Android y Produccion requieren su autorizacion y validacion propias.
