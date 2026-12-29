# Evolution Fase 4A — Bloque local de lecturas y conservación

## Resultado
**GO local para la mejora de lecturas; Fase4 iniciada, no cerrada.** Propuesta SQL de conservación/archivo presentada, todavía sin implementar ni instalar. No se fija retención comercial nueva ni se elimina automáticamente ningún registro.

Rama preview, base7e2c7719bbc55c6c33f6b9fba60a23e95117109a. Sin SQL remoto, conexiones a Supabase, cambios en la APK/colas/ingesta, commit, push o deploy. Producción/main/DEMO intactos;3B permanece apagada según el cierre anterior.

## Hallazgos materiales del alcance
1. **Consultas operativas repetidas:** fetchLatest y los lectores de último punto del dashboard pueden solicitar la misma instantánea simultáneamente. Cada lector hacía su consulta aunque coincidieran org, sesión y parámetros. Se añadió coordinación solo mientras están en curso, sin caché posterior ni nueva fuente de datos.
2. **Última posición por tracker:** limitar la consulta global a500/1000 puntos y deduplicar después no garantiza representar todos los trackers si uno genera muchas posiciones. No se aumentó el límite ni se multiplicaron consultas por actor para disimularlo. Su resolución correcta requiere el contrato SQL de lectura propuesto; pendiente de aprobación.
3. **Archivo inseparable de recibos/eventos:** receipts.position_id referencia tracker_positions; eventos referencian recibos/posiciones y el estado de evaluación continúa vivo. Retirar posiciones por edad aisladamente rompería referencias o idempotencia. Una copia privada por sí sola no libera almacenamiento de Postgres.
4. **Política antigua:** TRACKING_DATA_RETENTION_POLICY.md describe positions y planes/plazos de ejemplo. Se marcó como antecedente, sin convertir esos ejemplos en límites instalados. No se modificaron Facturación/Paddle ni las tarifas/cuotas actuales.

No se repiten la certificación3A/3B, auditorías de geocercas, pruebas físicas ni inspecciones remotas. No se promete ahorro monetario o de almacenamiento facturado: el ahorro acreditado es de solicitudes idénticas concurrentes en pruebas locales.

## Implementación local
- `src/lib/gpsLatestReader.js`: lector compartido de tracker_positions, con selección explícita, org obligatoria para consulta y límite entero1..1000. Conserva los valores por defecto500 y1000 de sus consumidores; no son nuevas cuotas comerciales.
- Una consulta en curso por sesión/org/límite/filtro idénticos; sin sesión identificable no se comparte. Clave/identidad solo en memoria y nunca en logs/Storage. El registro de solicitudes compartidas está acotado a16; si se llena, las solicitudes independientes siguen su lectura normal. No se declara que16 sea un límite global de concurrencia de la base.
- Se elimina la entrada al terminar o fallar. No TTL ni caché de resultados/errores; una lectura posterior consulta de nuevo. Cambiar de token/cerrar sesión invalida la entrega de respuestas previas. Filas de otra org, respuesta inválida o exceso de filas fallan sin dar éxito parcial.
- Copias independientes de filas para consumidores; los campos GPS seleccionados y timestamps se conservan, incluidos microsegundos/offset. Sin filtro de antigüedad que oculte una última posición vieja ni cambio de orden/cronología de3A.
- `src/lib/trackerApi.js`: fetchLatest reutiliza el lector y mantiene su proyección por usuario.
- `src/pages/TrackerDashboard.jsx`: la lectura inicial canónica y el fallback histórico canónico reutilizan la misma consulta compartida con coordenadas no nulas. Ventanas recientes y fallbacks legacy permanecen separados; no se cambian mapa, rutas, RLS ni escrituras.

## Arquitectura y SQL propuestos antes de implementar
[Propuesta completa: estructura, impacto y rollback](../sql-proposals/EVOLUTION_PHASE4_LIFECYCLE_PROPOSAL.md).

Único bloque: lectura eficiente de la última posición por actor + políticas versionadas de conservación + manifiestos privados verificables. Reutiliza Postgres, esquema privado3B, autoridad de Facturación y permisos; no crea servicios nuevos. Plazos por plan sin configurar hasta aprobarlos: Gratis/free,Equipo/pro,Operaciones/enterprise,Enterprise100/enterprise_100. No activar por un cambio de plan ni interpretar configuración ausente como eliminación inmediata.

La primera instalación futura solo permitiría diagnóstico/dry-run y control de copia; el archivo preservaría originales/recibos/eventos/tipos/tiempos. Sin extracción real ahora. La retirada física requiere otra decisión de contrato para preservar FKs, replay, acceso autorizado y recuperación; no DROP CASCADE ni borrar claves idempotentes. No se añade una tabla SQL auxiliar con una fila por cada punto solo para duplicar el inventario.

## Resultados de comprobaciones imprescindibles
- `npm test -- src/test/gps-lifecycle-latest-reader.test.js src/test/gps-evolution-latest.test.jsx src/test/gps-evolution-client.test.js src/test/gps-evolution-response.test.js`: **54/54**,4 archivos,exit0. Prueba local:10 consumidores idénticos concurrentes realizan1 consulta; después del resultado la siguiente consulta es nueva. Se cubren separación de org/sesión/parámetros,sign-out,errores,ausencia de caché,aislamiento de objetos,topes y timestamps originales.
- `npm run build`: **exit0**,39.31s. Avisos preexistentes de chunks grandes,Browserslist y opciones de compilador; no se cambian dependencias por ellos.
- No suite completa ni pruebas3B/SQL repetidas: no se modificó ingesta,eventos ni contratos remotos.
- La reducción10→1 se refiere al caso simultáneo probado, no a todas las consultas ni una reducción monetaria medida. No se midió rendimiento remoto ni se ejecutó un archivo/restauración real.

## Pendientes materiales en un único bloque
Aprobar la propuesta para implementar localmente el contrato SQL de lectura y control de ciclo de vida, junto con comprobaciones focalizadas de permisos,identidad,referencias y recuperación. No instalar ni ejecutar hasta autorización específica posterior. Si los metadatos locales no bastan, presentar una inspección remota READ ONLY antes de solicitar su ejecución. No reabrir las fases2/3 ni adelantar monetización o servicios externos.

**NO-GO para activar retención/archivo o declarar ahorro físico en esta entrega.** La mejora de consultas queda lista solo en local, sin publicación.
