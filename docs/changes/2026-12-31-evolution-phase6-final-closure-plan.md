# Fase 6: preparación del cierre definitivo y disposición GPS legacy

## Decisión actual de cierre

**GO en Preview**, después de ejecutar la minimización autorizada del lote, verificar cero referencias y saneamiento, conservar los diez confirmados/sesión y comprobar reinicio sin reimportación. [Informe definitivo](2027-01-01-evolution-phase6-authorized-legacy-close.md). Los límites de producto no acreditados siguen documentados; no se amplía el alcance.

## Decisión de preparación, antecedente

GO del piloto físico de salud y reconexión v29, ya acreditado. GO para el diseño del tratamiento universal legacy. **NO-GO para declarar resuelta la privacidad legacy o cerrado definitivamente este pendiente de Fase 6**: implementación local v30 aprobada por 100 pruebas y build; faltan clasificar el lote físico, aprobar y ejecutar la disposición de las coordenadas heredadas y verificar que no se reimportan. Este trabajo prepara ese cierre; no cambia datos.

## Criterios del piloto revisados, sin repetir pruebas

| Criterio | Evidencia disponible | Estado |
| --- | --- | --- |
| Servicio real, permisos y conectividad diferenciados de GPS guardado | Piloto físico, lectura nativa y estados observados de 6B; permiso background NO documentado | GO dentro del alcance observado; no certifica continuidad permanente en segundo plano, reinicio ni consumo de batería. |
| Interior y persistencia auténtica | Cuatro capturas v28 contrastadas por UUID y recibos; cierre físico posterior | GO, reutilizado. |
| Exterior de personas excluido | Captura natural excluida sin nueva persistencia, contrato territorial instalado | GO, reutilizado; no ampliar seguimiento. |
| Offline autorizado y vencimiento | Cuatro nuevas retenidas, callback después de vencer sin crecimiento de cola | GO, reutilizado. |
| Consulta de salud con credencial vigente | HTTP 200 real en GpsReviewActivity v29, propio actor/org | GO. No se deduce servicio activo del GET. |
| Reconexión exacta y sin confirmaciones falsas | Cuatro UUID revisados, una confirmación del lote; ACK explícito y una fila por UUID | GO. Diez confirmados y cero pendientes en cola nueva. |
| Conservación de legacy durante actualización/sincronización | 2.651 intactos por hashes/contadores; 1.664 marcas antiguas separadas | GO para conservación; NO acredita legitimidad o ausencia de coordenadas no autorizadas. |
| No recreación de fuentes tras su disposición | No se ha ejecutado disposición ni gate nuevo | Pendiente material, no acreditado por el hold actual. |
| Eliminación de coordenadas legacy sin base autorizada | Datos originales conservados por instrucción; sin clasificación individual | Pendiente material sujeto a manifiesto y aprobación. |
| Métricas independientes de evaluación, eventos y rendimiento | Sin fuente independiente instrumentada; se muestran unknown/deshabilitado | No medido. No se declara cumplida una medición numérica ni se activa 3B para fabricar evidencia. Mantener en el inventario de capacidades de observabilidad; no es un fallo probado del piloto. |

Las limitaciones de segundo plano y métricas desconocidas no se convierten en una nueva campaña de pruebas aquí. Tampoco se borran de los límites del producto: el cierre no promete monitorización continua, rendimiento medido ni generación de eventos que no se acreditó.

## Único bloque pendiente de resolución

[Contrato universal de disposición GPS legacy](../GPS_LEGACY_QUEUE_DISPOSITION_CONTRACT.md): separar legitimidad y persistencia; aprobar un manifiesto por ámbito; preservar capturas legítimas; retirar todas las copias locales aprobadas; conservar solo decisiones no espaciales y bloquear reimportación. No hay una orden genérica de borrar 2.651 filas.

La lectura metadata de operador existente sirve de antecedente. Un lector seguro por lote para actores normales o una garantía remota ante pérdida total de estado no están implementados por este contrato. Se presenta su propuesta antes de cualquier ampliación SQL/API y nunca se suplanta con una llamada de escritura GPS.

## Puerta de cierre definitivo

Para cerrar este pendiente de Fase 6 se exige: inventario y partición revisados; implementación y regresiones nuevas sintéticas; aprobación explícita del manifiesto; saneamiento real de todas sus copias controladas; auditoría mínima; conservación de legítimos y ausencia de reimportación en actualizaciones soportadas. Si una garantía excede los contratos actuales, declararla pendiente y no certificarla por el mero borrado local.

Una vez cumplida esa puerta podrá registrarse el cierre definitivo con alcance y límites explícitos. La Fase 7 de desmantelamiento de tablas/estructuras legacy del servidor sigue siendo otra fase: no se adelantan sus migraciones, reparaciones o retiradas globales.

## Estado y límites de este trabajo

Solo revisión de documentación, fuente y evidencias ya guardadas. Sin nuevas lecturas del móvil o de bases remotas; sin extracción de coordenadas, clasificación real de filas, borrados, cifrado/movimiento de originales, reimportaciones o reenvíos. Sin SQL remoto, cambios funcionales, commit, push o deploy. No se modifica Producción, main o DEMO. GPS permanece en la pausa acreditada al final del piloto; 3B, retención y archivo no se activan.

Referencias internas: [piloto v29](2026-12-31-evolution-phase6b-v29-physical-close.md), [interior/offline/vencimiento](2026-12-31-evolution-phase6b-fix02-interior-offline-expiry.md), [alcance de Fase 6](2026-12-31-evolution-phase6-scope.md) y SYSTEM_OBSERVABILITY_AND_MONITORING.md.

## Avance local v30, sin disposición física

[Implementación y evidencias](2026-12-31-evolution-phase6b-legacy-contract-local.md): 100/100 pruebas y build Android exit 0. GO clasificación física, todavía NO-GO para privacidad resuelta o Fase 6 cerrada. Sigue pendiente evidencia por fila cuando exista, cobertura real de copias, manifiesto exacto, aprobación y ejecución. No se confunde falta de prueba con exclusión. [Procedimiento de clasificación sin borrado](2026-12-31-evolution-phase6b-legacy-classification-runbook.md).

## Resultado físico v30

Instalación e inventario realizados, originales conservados. 2.651 pendientes, 1.664 marcas antiguas y una copia propia: 4.316 referencias no verificables/HOLD; cero evidencia histórica independiente adjunta. Manifiesto exacto generado, sin aprobación ni disposición. Los diez confirmados conservados, GPS pausado. GO instalación/inventario, NO-GO verificación histórica independiente o cierre de privacidad. [Informe real y límites](2026-12-31-evolution-phase6b-v30-physical-classification.md).
