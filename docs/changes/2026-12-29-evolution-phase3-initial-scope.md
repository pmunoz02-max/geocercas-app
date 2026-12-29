> Estado actualizado: Fase 3 cerrada GO en Preview según la [matriz de cierre](2026-12-29-evolution-phase3-close.md). El alcance inicial inferior se conserva como antecedente. Fase 4 únicamente preparada, sin activación.

# Evolution Fase 3 — Preparación inicial

Estado: preparado para iniciar; sin implementación ni cambios de SQL/GPS. Prerrequisito: [cierre Fase 2](2026-12-29-evolution-2f-phase2-close.md), GO Preview web.

Objetivo del roadmap: robustecer el motor de seguimiento con evaluación canónica, deduplicación de eventos, tratamiento de jitter, selección eficiente de geocercas e idempotencia.

## Primer entregable 3A
Inventariar el recorrido real de una posición hasta su evento: ingreso web/Android/GPS, identidad y asignaciones, validación de coordenadas/tiempo, selección de candidatos, evaluación espacial y persistencia del evento. Localizar tablas, funciones, índices y contratos efectivos antes de proponer cambios. Reutilizar evidencias de Fase 2; no volver a auditar autorización ya certificada salvo dependencia material.

Distinguir ruido GPS de desplazamiento válido de vehículos. No descartar puntos por velocidad sin un contrato justificado. Conservar precisión, timestamps, UUID, recibos, colas offline e historial. Definir una clave idempotente y criterios reproducibles para entradas/salidas sin inventar eventos retroactivos.

## Secuencia prevista
1. 3A: diagnóstico y propuesta acotados, solo lectura.
2. Correcciones materiales en local con regresiones focalizadas: puntos repetidos/desordenados, límites de geocerca y jitter.
3. Si procede SQL, presentar estructura, impacto y rollback antes de instalación.
4. Piloto Preview autorizado y breve, con conservación de evidencia; sin Producción ni automatización permanente.

Este documento prepara el inicio, no certifica Android físico, rendimiento masivo ni la implementación de Fase 3.
