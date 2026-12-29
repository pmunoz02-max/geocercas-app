# Evolution Fase 3 — Propuesta previa de persistencia y eventos

Solo diseño local. Ningún SQL remoto, migración, DDL o cambio de datos. La autoridad de geofences y permisos de Fase 2 se reutiliza.

## Estructura existente
- Receptor api/send-position.js: tracker_positions y client_position_id. Índice único parcial documentado (org_id,user_id,client_position_id) WHERE client_position_id IS NOT NULL; confirmar definición vigente antes de modificar SQL.
- Caminos locales alternativos: positions, tracker_logs y sus puentes/RPC históricos. No duplicar escrituras para uniformar nombres ni asumir que todos están desplegados.
- tracker_geofence_events: org, usuario, geocerca_id referida a geofences, ENTER/EXIT, coordenadas/source/created_at. El archivo original es de ámbito DEMO; no se ha ejecutado ni modificado DEMO. Faltan contratos certificados de posición causal, reglas/versión, orden y unicidad transaccional del escritor actual.
- Hardware: observaciones y RPC con ID persistente y vínculo temporal; reutilizar arquitectura, no reemplazarla por otra cola.

## Cambio propuesto antes de escribir una migración
1. **Ingreso transaccional único:** conservar posiciones originales, fecha de captura/recepción y UUID. Reutilizar unicidad existente y comparar contenido inmutable antes de declarar duplicate; mismo ID/contenido distinto devuelve conflicto. Sin backfill de IDs históricos inventados.
2. **Separación de políticas:** decidir expresamente conservación del recorrido fuera de geocercas. El almacenamiento original no debe perderse por una regla derivada de asistencia/trabajo; no cambiar inside-only sin esa decisión.
3. **Eventos derivados:** reutilizar tabla existente si sus consumidores lo permiten. Proponer referencia a posición fuente, geofence canónica y contexto/versiones de geometría/regla. Unicidad por org/tracker/geofence/posición/tipo/regla según contrato definitivo; no tabla paralela por defecto.
4. **Estado de evaluación:** última muestra/hora de captura y estado estable/pendiente por (org,tracker,geofence), con serialización de esa clave y unicidad. Atrasados quedan en historial sin retroceder el estado actual. Reprocesamiento histórico separado y autorizado.
5. **Precisión/ruido:** evaluación interior/exterior/incierto, precisión declarada, perfil configurable/versionado. Dwell e histéresis según necesidad de trabajador/maquinaria/flota; sin velocidad máxima universal ni deduplicación por proximidad.
6. **Candidatos espaciales:** asignaciones autorizadas y geofences canónicas, bbox indexado más predicado espacial exacto. Semántica de borde, huecos y círculos acordada y contrastada una vez con PostGIS local.

## Impacto y rollback
Solo cambios aditivos que se demuestren necesarios tras inspección de columnas, índices, triggers y firmas consumidoras. No cambiar posiciones/historial/mapas anteriores ni crear eventos retroactivos. Activación separada y autorizada. Parada operativa deshabilita nueva evaluación conservando originales y eventos auditados; consumidores retirados antes de objetos nuevos. Nunca DROP CASCADE ni borrar eventos como rollback cosmético.

## Siguiente inspección mínima propuesta
Solo metadatos de las tablas/RPC involucradas en Preview READ ONLY, sin consultar posiciones ni secretos. No ejecutada en este bloque. Después presentar SQL exacto, validación y rollback antes de instalar. No repetir autorización de geofences de Fase 2 ni pruebas ya acreditadas.


## Implementación local posterior autorizada
El bloque está implementado y probado solo en local. Véanse [resultados](../changes/2026-12-29-evolution-phase3b-local.md) y [SQL definitivo, impacto y rollback](../EVOLUTION_GPS_PHASE3B_LOCAL_RUNBOOK.md). Ninguna instalación ni activación remota. La certificación 3A continúa pendiente.
