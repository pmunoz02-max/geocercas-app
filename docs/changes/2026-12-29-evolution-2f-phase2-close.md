# Evolution 2F — Cierre de Fase 2 en Preview web

## Resultado real
GO para cerrar 2F y Fase 2 en Preview web. Transacción única completada el 2026-12-29 a las 02:52:19 UTC, verificación posterior 02:52:55 UTC. Proyecto verificado mujwsfhkocsuuahlrssn; rama preview.

Autorización explícita del usuario: las cinco geocercas son de prueba; A1 false/false/false, B2/C5/Z/QuitoA1 true/true/true. [SQL exacto ejecutado](../sql-proposals/EVOLUTION_2F_FIVE_PROJECTIONS_APPROVED.sql). No es una migración ni debe volver a ejecutarse: las imágenes previas ya cambiaron.

## Autorización y ejecución
Operador de base de datos mediante conexión administrativa al proyecto Preview. Se verificaron cuentas no eliminadas/bloqueadas, propietarios vigentes y roles coherentes en memberships/org_members:
- ruebageo: ruebageo@gmail.com, actor 63fff025-a7f8-4bbb-b1c0-436573ba8192.
- pruebatugeo: pruebatugeo@gmail.com, actor e0075bde-e518-4898-aabe-c34ecc3deb29.

Son contextos de autorización/atribución de mantenimiento aprobados; no se afirma que esos usuarios iniciaran una petición HTTP. require_writer revalidó y bloqueó organización/membresías contra revocación, en orden determinista. canonical_scope fase projection permitió únicamente las representaciones explícitas. No se deshabilitaron triggers, RLS ni permisos.

## Resultado por registro
| Organización | Nombre | Canónica conservada | Legacy final | Bloqueo de discrepancia |
|---|---|---|---|---|
| ruebageo | A1 | false | false/false/false | no |
| ruebageo | B2 | true | true/true/true | no |
| ruebageo | C5 | true | true/true/true | no |
| ruebageo | Z | true | true/true/true | no |
| pruebatugeo | QuitoA1 | true | true/true/true | no |

Cinco huellas canónicas idénticas antes/después. Cuotas canónicas conservadas: ruebageo 3/25 y pruebatugeo 4/250. Cero capacidades privadas persistentes al finalizar.

La transacción comparó antes/después las filas canónicas completas, mapas, versiones geométricas y de referencias, asignaciones, tracker_assignments y org_tenant_map de ambas organizaciones; también todas las filas legacy no objetivo y campos de org_billing salvo la caché derivada de cuota. Las comparaciones pasaron. Cada legacy objetivo conservó todos sus campos salvo active/activa/activo y updated_by/updated_at. No se alteraron UUID, geometrías, asignaciones, planes, límites ni historial. Los triggers existentes refrescaron únicamente su caché de comprobación de cuota.

## Comprobaciones acotadas y límites
Se reutilizaron las certificaciones 2B/2C/2D/2E. Sin nuevas auditorías ni escrituras de prueba adicionales para demostrar ausencia del bloqueo: se verificaron sus predicados exactos y readiness 2D true. Una primera consulta posterior tuvo un error de sintaxis de agregación; era READ ONLY, se corrigió la consulta, sin repetir la transacción de cambios.

Evidencia local reproducible del antes, ejecución y después: outputs/EVOLUTION_2F_FIVE_PROJECTIONS_EVIDENCE.json (no publicada por contener identificación administrativa). No se ejecutaron suites ni build por este cierre documental; no hay cambio de código de aplicación.

Permanecen correspondencias ausentes ya clasificadas: ocho pares sin fila de mapa y seis legacy sin source canónico, sin vincular por nombre/geometría ni ocultarlos. No bloquean el uso certificado; no se declara retirado el modelo legacy. La discrepancia adicional de alias fuera de estos cinco no demostró impacto material y no fue autorizada. No se reescribió historia para hacer uniformes modelos retrospectivos.

## Recuperación
Cualquier error material dentro del bloque habría revertido las cinco mutaciones. No ocurrió. Tras COMMIT no hay rollback automático que restablezca estados contradictorios; cualquier cambio posterior requiere autorización e imagen previa nueva. Sin DDL que revertir.

## Continuación
[Preparación de Fase 3](2026-12-29-evolution-phase3-initial-scope.md): diagnóstico acotado del motor GPS, deduplicación, jitter, filtrado espacial e idempotencia, incluyendo personas y flotas. No implementado ni activado por este cierre.

Publicación documental exclusivamente origin/preview. No Producción, main, DEMO, promoción, nuevas migraciones ni operación permanente. La evidencia Vercel Ready/SHA se informa al finalizar el despliegue de este cierre.
