# Evolution 2F — Detalle para decisión administrativa

Consulta READ ONLY: 2026-12-29T02:39:49.206362+00:00. Solo Preview mujwsfhkocsuuahlrssn. Ninguna corrección ejecutada.

T/F = true/false. En los cinco casos is_deleted=false. Las relaciones se demuestran por source_geocerca_id único y organización; los nombres solo identifican visualmente la fila.

| Organización / geocerca | UUID canónico | UUID legacy | C.active | L.active / activa / activo | Asignaciones / tracker (referencias) | Vigentes hoy | Cuota canónica |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ruebageo / A1 | e62e7026-8e37-46bd-b299-ee6d19f26431 | 6f4658d8-494e-452d-8458-34d669a66bed | False | True / True / False | 24 / 4 | 0 / 0 | 3 / 25 |
| ruebageo / B2 | c40ea0ce-0091-4113-88c4-ddaaa5d31696 | 65e661a5-48a3-4e99-911c-dec45f969b41 | True | True / True / False | 4 / 1 | 0 / 0 | 3 / 25 |
| ruebageo / C5 | 14e83ef7-37cc-402a-a1dc-0090a721ad23 | fc575e8e-9126-4ac3-a4c3-19dde9dcd655 | True | True / True / False | 1 / 0 | 0 / 0 | 3 / 25 |
| ruebageo / Z | 2018c077-9df3-4e54-a313-425482eb04ec | 55bf08a1-cb47-4a78-a3fe-bb03484b0289 | True | True / True / False | 2 / 0 | 0 / 0 | 3 / 25 |
| pruebatugeo / QuitoA1 | 4b658f8a-9176-4029-8d6e-fa09c6fc21e8 | a312146b-8258-4d6d-a644-0675eb3a507d | True | True / True / False | 0 / 0 | 0 / 0 | 4 / 250 |

Organizaciones: ruebageo =5b03d60f-b312-4cd0-b2bc-365a84237d79; pruebatugeo =ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a. El nombre ruebageo se conserva exactamente como está registrado, sin corregirlo.

La vigencia de asignaciones se calculó en local con server/api-lib/assignment-eligibility.js y la fecha UTC de la consulta; no se cambió ni se reescribió ningún registro. Los periodos tracker referenciados están vencidos. Referencias históricas no equivalen a trabajos hoy activos.

## Estado propuesto por caso

- **A1 / ruebageo:** conservar canónica active=false y alinear exclusivamente legacy active/activa/activo=false/false/false. Preservar is_deleted=false, geometrías, UUID, tenant, mapas y todo el historial. Corrige la representación vigente sin reactivar ni desactivar la canónica. Sus24 asignaciones y4 tracker references permanecen intactos;0 vigentes. Cuota canónica3/25 sin cambios; conteo legacy por active pasa6→5, por activo sigue1.
- **B2 / ruebageo:** canónica true; legacy true/true/false. Mantener sin cambios hasta decisión explícita. Si se confirma conservarla activa, alinear aliases a true/true/true mantiene la cuota canónica3/25 y no cambia las4 referencias históricas. No hacerlo automáticamente.
- **C5 / ruebageo:** mismo conflicto y opciones;1 referencia de asignación,0 vigentes, cuota3/25 sin cambio si se conserva activa.
- **Z / ruebageo:** mismo conflicto y opciones;2 referencias de asignación,0 vigentes, cuota3/25 sin cambio si se conserva activa.
- **QuitoA1 / pruebatugeo:** mismo conflicto y opciones;sin asignaciones ni tracker references, cuota4/250 sin cambio si se conserva activa.

## Opciones para cada uno de los cuatro pares activos

1. **Conservar activa:** confirmar individualmente que la canónica true es la intención administrativa; después alinear los aliases legacy a true/true/true con una operación expresamente aprobada y verificación de before-image. No modifica el estado canónico ni sus versiones; hace visible la entidad en el catálogo legacy de activas. No incluye esta opción el SQL de A1.
2. **Desactivar la geocerca:** decisión de negocio diferente de una corrección de alias. Requeriría una transición canónica mediante2D, bajaría en1 el uso canónico de esa organización y generaría su nueva entrada normal de historial. Por la restricción actual de no modificar historial, queda fuera de esta aprobación y necesita autorización separada. Nunca cambiar versiones pasadas ni anular asignaciones históricas.
3. **Posponer:** conservar todos los datos y la advertencia/bloqueo conservador actuales. No permite declarar resueltos esos cuatro casos.

## SQL exacto del único ajuste descendente

[EVOLUTION_2F_A1_DOWNWARD_REVIEW.sql](../sql-proposals/EVOLUTION_2F_A1_DOWNWARD_REVIEW.sql), preparado, no ejecutado ni certificado todavía mediante una ejecución de cambios. No requiere migración, nueva RPC, nuevas tablas, grants o deshabilitar triggers.

La transacción requiere un operador PostgreSQL de confianza y el UUID del actor autenticado aprobado de ruebageo. No se elige automáticamente al propietario ni se suplanta otro usuario. Las dos variables de sesión del encabezado son parámetros/seguro contra ejecución accidental: no conceden autorización; require_writer2B revalida membresías y rol y coordina revocación. El proyecto exacto debe verificarse externamente mediante la conexión Preview, no mediante un GUC falsificable.

Los hashes esperados, source/org, canónica inactiva e historial observado deben coincidir. Se reutilizan las capacidades privadas existentes2B/2D y una sola UPDATE de la representación legacy; el writer público normal sigue fallando cerrado ante discrepancias y no se modifica. Todos los mapas/historiales y referencias de la org se comparan antes/después; cualquier diferencia aborta. También se protege la canónica completa y las restantes filas legacy.

La única actualización directa de negocio afecta a active/activa/activo y updated_by/updated_at del legacy de A1. Los triggers existentes actualizan la caché de control de cupos en org_billing (over_limit, over_limit_reason y sus timestamps); no se alteran planes, suscripciones, precios ni límites. El script protege el resto de campos de org_billing.

## Rollback y aprobación

Antes de COMMIT, cualquier fallo revierte toda la transacción. Después de un COMMIT confirmado, no se restaura true automáticamente: sería una reactivación de representación y exige otra decisión. No hay DDL que desinstalar ni permisos que reabrir; se conserva acta externa con SQL aprobado, actor, resultado y before/after. Reejecutar contra un before-image distinto aborta, sin reintento automático.

**Estado: pendiente de aprobación del ajuste A1 y de confirmar su actor.** No se aplicó SQL de cambios ni se creó una migración. La propuesta anterior de tabla/función nuevas se retira por innecesaria para este mantenimiento puntual. Los otros cuatro pares no cambian sin una elección por nombre/UUID.


## Resolución posterior aprobada
El usuario autorizó los cinco ajustes; ejecutados en una sola transacción. Véase docs/changes/2026-12-29-evolution-2f-phase2-close.md. Las propuestas anteriores quedan como antecedentes, no instrucciones pendientes de ejecución.
