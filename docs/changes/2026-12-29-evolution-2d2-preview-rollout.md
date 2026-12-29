# Evolution 2D.2 — Instalación y piloto Preview

**GO Preview web**: instalación única, publicación Ready/SHA, piloto administrativo y comparación de integridad completados. Tiempos de este informe en UTC.

## Identidad y paquete

Rama preview, HEAD base f54e9cb8969f625a0bf0976e4eec577caa1b7a30 y origin/preview iguales antes del trabajo. Proyecto verificado por conector: mujwsfhkocsuuahlrssn, host db.mujwsfhkocsuuahlrssn.supabase.co, ACTIVE_HEALTHY, PostgreSQL17.6. Solo Vercel geocercas-app-v3/prj_XAitX89OyfR7Jh79yZw4Mi1O3TmM, entorno Preview.

Única migración instalada: 20261228220000_evolution_2d1_canonical_authority_preview.sql, SHA-256 c6fcb77138dda3d3bf2801974a40aa546d3ce98e59b3b9575eae1e951f2c59be. No se reinstalaron las cuatro migraciones 2B. apply_migration success=true, 2026-12-29 UTC. [Implementación local](2026-12-28-evolution-2d1-canonical-authority-local.md), [rollback](../EVOLUTION_GEOFENCE_CANONICAL_AUTHORITY_LOCAL.md).

## Precondiciones e integridad

Inspección READ ONLY de columnas, PK/índices únicos, FK/CHECK, defaults, triggers, dependencias declaradas y ACL. Contrato anterior ready=true, hashes esperados del escritor/puente. No había canonical_scope. Coinciden índices de fuente única por org y default activo; mapa con timestamps obligatorios y defaults now(), compatible con INSERT explícito de tres columnas. CHECK legacy de presencia geométrica/radio positivo y trigger adicional de refresco de uso conservados; el adaptador existente alinea geometrías enviadas. pg_depend no lista consumidores del escritor/puente; no se infiere ausencia de consumidores PL/pgSQL a partir de ese catálogo: se revisó también el trigger y el código API.

Baseline global: geofences16, geocercas15, mapa1, versiones geométricas17, versiones de referencias16, asignaciones48, tracker_assignments7. Cero geometrías inválidas, fuentes o extremos de mapa incorrectos; seis discrepancias históricas entre flags legacy, conservadas sin regularizar.

Gate de escritura de la variable exclusiva Preview/branch preview cambiado temporalmente a false. Redeploy del mismo SHA: dpl_4NuJfgBpc9cZ8zPPtNXuQMTnVmKS, READY. POST de control con UUID deliberadamente inválido:503/geofence_write_contract_unavailable/outcome not_attempted; no mutación posible ni incluso con gate abierto. Primera solicitud Runtime.evaluate agotó la espera corta; solo se repitió esa entrada inválida/no escribible. El control inicial con un UUID planificado fue rechazado por revisión automática y no se ejecutó; se sustituyó por la alternativa no escribible.

Tras instalar, verificador 2D READ ONLY correcto: ready=true, authority_revision evolution-2d1-v1, protocolo compatible evolution-2b5a-v1. **Conteos y SHA-256 de las siete tablas idénticos al baseline**. Nuevas capacidades privadas, FORCE RLS y ACL postgres-only; escritor público conserva solo postgres/service_role. Sin ampliación de permisos.

Evidencias locales en outputs/2D2_PREFLIGHT.json, 2D2_STRUCTURE.json, 2D2_BASELINE.json, 2D2_INSTALL.json, 2D2_VERIFY.json, 2D2_AFTER_INSTALL.json, 2D2_AFTER_INSTALL_COMPARISON.json y 2D2_PERMISSIONS.json. Contienen agregados/metadatos, no credenciales. No se confunde la prueba local HTTP con el piloto real remoto pendiente.

## Publicación y piloto

Completados. Cuenta administrativa existente pruebatugeo@gmail.com, owner, org pruebatugeo ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a,4 activas/250; selección realizada sin cerrar sesión. Test Limite Org5500b0ab-fa37-4232-89ae-31d70ccc56a9 está1/1 y queda solo para rechazo de cuota.

Solo altas sintéticas nuevas para el piloto, edición y desactivación al terminar; sin reparación de datos anteriores. Comparar después huellas de filas originales excluyendo únicamente las entidades nuevas del piloto y sus versiones.

## Límites

Sin Producción, main, DEMO, promoción, cambio de planes/cuotas ni automatización permanente. Recuperación segura preparada y autorizada ante fallo material. El paquete local conserva208/208 comprobaciones,20/20HTTP,286/286Vitest y build exit0; no se repiten suites sin un cambio funcional.

## Publicación acreditada

Commit de implementación/documentación `bcfb8daa607d0e0e9deca4edf0eaa606f742a276`, publicado únicamente origin/preview. Deployment inicial con gate cerrado `dpl_6fRiw8hfqnn2K5SDwvj3UcydS48m`, READY/SHA exacto. Solo después de verificarlo se restauró el gate Preview y se redesplegó ese mismo SHA: `dpl_LQ51fc1DudWR6yn4RpCdKRgiQib1`, READY, branch preview, target no productivo. Alias preview.tugeocercas.com comprobado contra ese ID y SHA. URL de piloto: https://geocercas-app-v3-2bpheys04-pietros-projects-338208c7.vercel.app.

La versión de historial de migración registrada por Supabase es `20261229020111`, nombre evolution_2d1_canonical_authority_preview; el timestamp del archivo local identifica el paquete, no se simula que ambos timestamps sean iguales. No se reinstalaron contratos anteriores ni se ejecutaron otros cambios estructurales.

Un intento de activar el gate antes del push fue bloqueado por revisión automática y no se ejecutó. Se siguió la alternativa segura: push con gate OFF, verificar Ready/SHA y solo después activar mediante redeploy. El primer intento de redeploy con target literal preview fue rechazado400 por Vercel; no creó deployment. Se utilizó el redeploy del deployment Preview conocido heredando target no productivo, sin tocar Production. No quedaron bloqueos pendientes.

## Piloto HTTP administrativo real

Chrome/sesión existente, cuenta owner pruebatugeo@gmail.com, actor e0075bde-e518-4898-aabe-c34ecc3deb29. Solicitudes manuales únicas desde el origen Preview mediante CDP y autenticación existente, sin extraer tokens. Geometrías inventadas alrededor de0/0: no se capturó ubicación real. Ocho POST HTTP200, recibos contract_version1/kind geofence_write_result con actor/org/modelo/acción/UUID exactos, y automatic_retry=false:

1. Alta canónica `19eed6d4-1ba2-4f0c-b2c7-7166d7e25b9e`, nombre PILOTO_EVOLUTION_2D2_CANONICA_01.
2. Edición geométrica/descripción de esa misma identidad.
3. Desactivación canónica: active=false; no borrado físico.
4. Alta legacy `b76be3cc-01da-418d-84be-dd73a59ef517`, nombre PILOTO_EVOLUTION_2D2_LEGACY_01. Creó canónica distinta `278c1df0-fc01-4d87-880b-5ab398f3f017` y exactamente un mapa explícito en la org del piloto.
5. Edición canónica del segundo registro: descripción CANONICA_CONSERVADA_2D2 proyectada a legacy.
6. Edición solo de visible=false por API legacy: conserva esa descripción canónica, sin versión geométrica adicional.
7. Edición geométrica legacy: misma identidad canónica y una sola nueva versión.
8. Desactivación legacy: canónica y aliases active/activa/activo=false, is_deleted=true.

Noveno POST en Test Limite Org1/1: HTTP409, P0001/plan_limit_exceeded, outcome rejected, sin reintento ni recibo de confirmación. UUID del intento `8aece3bd-8049-485d-9fbc-9e0bd2461184`: ausencia de fila confirmada posteriormente por SELECT.

Ambos pilotos quedaron inactivos y aparecen una sola vez cada uno en el catálogo canónico visible de Chrome,7 identidades en pruebatugeo (5 anteriores+2 nuevas). La fila legacy no se presenta como duplicado. Instrumento temporal en memoria eliminado y página recargada sin limpiar sesión, IndexedDB o almacenamiento. Un error de sintaxis al compilar un resumen no envió solicitudes: la evidencia se recuperó del resultado ya capturado, sin repetir el piloto.

## Integridad posterior

| Tabla | Antes | Después |
| --- | ---: | ---: |
| assignments | 48 | 48 |
| geocercas | 15 | 16 |
| geofences | 16 | 18 |
| geometry_history | 17 | 23 |
| map | 1 | 2 |
| reference_history | 16 | 18 |
| tracker_assignments | 7 | 7 |

Los incrementos son exclusivamente2 canónicas,1 legacy,1 mapa,6 versiones geométricas y2 de referencias, todos del piloto. Cada canónica nueva tiene versiones1→2→3 (alta, edición geométrica, desactivación), previous_version_id enlazados, geometría válida y una versión de referencia. La descripción/visibilidad no añaden versiones geométricas. Cuota activa final pruebatugeo **4/250**, igual al inicio. Seis discrepancias históricas de flags siguen presentes; no se repararon.

**Las filas originales de las siete tablas mantienen sus conteos y SHA-256 exactos.** La exclusión posterior incluye solo los dos UUID canónicos nuevos (uno resuelto por source legacy explícito), la fila legacy nueva, su mapa y sus versiones; no excluye otras filas. Asignaciones y tracker_assignments se comparan completas y permanecen idénticas. Instalación sin datos alterados ya acreditada antes del piloto. Cero capacidades write_scope/canonical_scope residuales; ready=true al cierre.

Evidencias adicionales: outputs/EVOLUTION_2D2_HTTP_SUMMARY.json, outputs/2D2_ORIGINALS_BASELINE.json, outputs/2D2_ORIGINALS_AFTER.json, outputs/2D2_PILOT_PERSISTENCE.json y outputs/EVOLUTION_2D2_FINAL_RESULTS.json. Metadatos del deployment documental final en outputs/EVOLUTION_2D2_FINAL_DEPLOYMENT.json una vez comprobado Ready/SHA; no se atribuye al piloto una ejecución contra ese commit documental posterior.

## Decisión final

**GO para cerrar Evolution2D.2 en Preview web.** No hubo fallo material ni fue necesario ejecutar rollback remoto. Se conservó el procedimiento probado localmente y el gate cerrado durante instalación/publicación previa a activación. Sin reparación histórica, Producción/main/DEMO, promoción ni operación permanente. Seguridad2B y suites2D.1 reutilizadas; no se repitieron validaciones locales ya acreditadas ni se modificó código funcional para el piloto.

Siguiente pendiente acotado: detalle/navegación por identidad de2D, tal como consta en el diagnóstico inicial; no se declara cerrada toda la Fase2 por este rollout.
