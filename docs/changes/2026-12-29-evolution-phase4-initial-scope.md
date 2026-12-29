> Estado actualizado: Fase4 iniciada en local; ver [bloque4A](2026-12-29-evolution-phase4a-local.md). El alcance inferior se conserva como referencia. Sin SQL remoto ni archivo/retención activos.

# Evolution Fase 4 — Preparación inicial del ciclo de vida de datos

## Estado y objetivo
Preparada tras el [cierre de Fase 3](2026-12-29-evolution-phase3-close.md). Sin implementación, SQL remoto, nuevas migraciones, extracción ni movimiento de datos.

Alcance del plan maestro: políticas de retención, archivo de posiciones históricas, consultas temporales eficientes y conservación de eventos para análisis de largo plazo. El inventario debe partir del flujo real certificado: tracker_positions para posiciones y tracker_geofence_events para eventos; no elegir positions como fuente por un nombre histórico del roadmap.

## Primer bloque integrado propuesto
1. Reutilizar DB_SCHEMA_MAP.md, las migraciones instaladas y el runbook 3B para delimitar fuentes y dependencias. Distinguir tracker_positions, positions y tracker_logs por consumidores demostrados, no unificarlos ni borrarlos por inferencia.
2. Definir conservación conjunta de observaciones, recibos/payload original, cursor/contexto y eventos. 3B tiene FK receipts.position_id hacia tracker_positions, y eventos/recibos están relacionados: una purga aislada rompería evidencia o sería rechazada. El archivo debe conservar causalidad, UUID, timestamps, scope e idempotencia; no liberar un UUID confirmado para que un reintento vuelva a crear la posición.
3. Proponer ventanas de consulta y retención por necesidad operativa, manteniendo acceso autorizado y recuperación de evidencia. Retención no equivale a cambiar límites de planes ni cobros. No fijar una caducidad definitiva sin decisión explícita.
4. Preparar un único diseño de archivo/recuperación y optimización de consultas temporales que pueda revisarse antes de cambios. Priorizar consultas e índices existentes; solo proponer cambios estructurales si hay una necesidad material. No convertir el diseño en una nueva campaña de validaciones.

## Entregable inicial
Diagnóstico local y propuesta de conservación con tablas/consumidores afectados, reglas de retención, relación de posiciones-recibos-eventos, impacto y recuperación. Si se necesitan metadatos remotos, presentar la consulta READ ONLY y obtener autorización; la orden actual los prohíbe.

No iniciar aún borrados, archivos reales, particionamiento, backfill, nuevos servicios, contratación o automatización periódica. Sin Producción/main/DEMO ni promoción. La operación 3B permanece en el estado de cierre acreditado, sin reactivación por inferencia.
