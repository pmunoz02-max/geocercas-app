# Evolution 2F — Propuesta puntual, sin migraciones

**Preparada, no aprobada ni ejecutada.** Esta revisión sustituye el diseño anterior de nueva función/tabla: no son necesarias para corregir un único par con las capacidades privadas2B/2D existentes.

- [Detalle de los cinco pares, estado, asignaciones y cuota](../changes/2026-12-29-evolution-2f-administrative-decisions.md).
- [SQL exacto para A1 de ruebageo](EVOLUTION_2F_A1_DOWNWARD_REVIEW.sql).
- [Diagnóstico previo](../changes/2026-12-29-evolution-2f-discrepancies.md).

## Estructura

Transacción de mantenimiento privilegiada, sin DDL. require_writer2B valida actor/org/roles y locks; canonical_scope2D delimita una proyección exacta. No cambiar el writer público ni sus guardas. Una sola UPDATE de negocio sobre legacy6f4658d8-494e-452d-8458-34d669a66bed, source de canónicae62e7026-8e37-46bd-b299-ee6d19f26431; ambos en org5b03d60f-b312-4cd0-b2bc-365a84237d79.

## Impacto

Conservar canónica inactive en el sentido active=false; alinear aliases legacy a false/false/false. Preservar is_deleted=false, tenant, UUID, geometrías, otras filas, mapas e historial. Refresco derivado de caché de cupos por triggers existentes, sin cambios de suscripción/límite ni de uso canónico3/25. Acta externa de mantenimiento y auditoría updated_by/updated_at vigente; no se inventa un recibo RPC o una decisión histórica ausente.

## Guardas

Operador/actor explícitamente aprobados, autorización2B, source/org y unicidad, canónica y última observación false, tenant existente bloqueado sin crearlo, hashes exactos de ambas before-images, comparación antes/después de canónicas, otras legacy, mapas, versiones, asignaciones, tenant y campos de billing distintos de su caché. Abortará si falta aprobación, cambia la evidencia o aparecen modificaciones no previstas. SQL sin ejecución de cambios hasta aprobación; no se afirma prueba mutadora.

## Rollback

Excepción antes de COMMIT revierte todo. No hay objetos nuevos ni cambios de permisos. Tras confirmación no restaurar true automáticamente; cualquier reversión de negocio exige otra aprobación porque reactivaría la representación. Conservar el acta externa y los hechos existentes, sin DROP CASCADE ni borrado de datos.

Los cuatro casos canónicamente activos quedan fuera del SQL. Conservar activa/alinear true requiere confirmación individual; desactivar implicaría otra transición canónica y un evento nuevo, fuera de la restricción actual de historial. Mapas ausentes y huérfanos no se reparan.


## Resolución posterior aprobada
El usuario autorizó los cinco ajustes; ejecutados en una sola transacción. Véase docs/changes/2026-12-29-evolution-2f-phase2-close.md. Las propuestas anteriores quedan como antecedentes, no instrucciones pendientes de ejecución.
