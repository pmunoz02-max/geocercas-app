# 3H-B: lectura autenticada y composición observada

Preparada el 11 de diciembre de 2026, exclusivamente para Preview mujwsfhkocsuuahlrssn. No aplicada ni publicada. SQL de revisión: outputs/GEOFIELD_COVERAGE_STAGE3HB_REVIEW.sql, idéntico a la migración 20261211212806. SHA256: edd60f32653ff5ff249421bc965e5f325d95c48d46bb7f7f701a309d1143947a.

## Entregable

Dos RPC STABLE, SECURITY DEFINER con search_path vacío, zona UTC y timeout de 10 segundos. Ejecución únicamente service_role, claim de servicio obligatorio, organización activa/no suspendida y doble membresía administrativa vigente. No privilegios nuevos sobre tablas. El actor se deriva de la sesión HTTP, no de parámetros del cliente.

- read_geofence_reference_history(org,actor,geofence,at): catálogo o versión observada del puente guardado en 3H-A; source_geocerca_id y source_created_at, hash y límites temporales. Un vínculo nulo observado es conocido; antes de observar o después de detener captura es desconocido.
- read_assignment_observed_context(org,actor,assignment,at): compone asignación 3G, puentes 3H y geometrías 3D en una única sentencia/snapshot. Todas las fuentes corresponden al mismo instante solicitado. Nunca consulta asignaciones, geofences, geocercas, activities, personal o posiciones actuales para completar datos históricos. Las tablas de membresías/organización se consultan para permisos actuales.

API GET /api/coverage (ruta de transporte existente), modos reference_history (geofence,at) y assignment_context (assignment,at), además de org_id. Solo web administrativa Preview. Conserva no-store, cancelación/deadline, límite de concurrencia y tamaño. Revalida permisos e identidad después de leer. Valida estrictamente contratos, UUID, fechas, instantáneas, geometrías, estados y referencias antes de responder.

## Semántica y límites

Una referencia directa de la asignación puede recuperar su geometría sin depender del puente. Si hay geocerca de origen, se inspecciona la unión de UUID históricos de geometría y puente en esa organización. Un puente desconocido impide declarar completa esa resolución, aunque todavía existan candidatas directas. Una fila observada nula o eliminada no coincide con el origen; una fila desconocida no se trata como una ausencia.

Se devuelven todas las candidatas distintas, ordenadas por UUID, con indicadores via_direct/via_source y sus versiones guardadas. No se elige una ganadora sin un punto GPS. Hasta 2.000 UUID inspeccionados y 32 candidatas; exceso rechaza la respuesta, no la trunca. Resultado SQL máximo 2,5 MB. Los períodos sin evidencia se conservan incluso si una fuente apareció más tarde: esa cautela puede producir resultados parciales para fechas anteriores.

Estados: complete, partial, assignment_unknown, assignment_deleted, no_spatial_reference, no_candidates. Complete significa que las fuentes observadas necesarias pudieron componerse, no que la asignación estuviera vigente o el trabajo se realizara. Una geometría observada inactiva se conserva como tal. No se reconstruyen posiciones, cobertura efectiva, hectáreas, asistencia ni horas trabajadas. source_created_at se conserva sin retrotraer observaciones ni resolver empates.

## Verificación

- 168 pruebas API/validadores y regresión (9 archivos), aprobadas; build de 2.712 módulos aprobado.
- 33 controles PostgreSQL 17.5 WASM: vínculos antes/después de cambios, nulos, múltiples candidatas, deduplicación, falta de historial, bajas, parada de captura, límites, denegaciones y rollback/reaplicación preservando historias. Se ejecutan las migraciones reales de los lectores, base de asignaciones y captura del puente. Un sustituto de ST_AsGeoJSON para geometría text reemplaza únicamente al serializador PostGIS en el fixture. No prueba PostGIS nativo ni concurrencia nativa.
- Preflight remoto de solo lectura: 47 versiones de asignación, 15 geometrías, 15 referencias; captura de referencias activa y nuevo lector ausente. El contador de posiciones es vivo (32.418 al consultar), no se declara congelado ni se modifica.
- Evidencia privada en outputs/GEOFIELD_COVERAGE_STAGE3HB_LOCAL_CHECKS.json y GEOFIELD_COVERAGE_STAGE3HB_PREFLIGHT.json. Ninguna se publica.

Comandos locales desde el checkout: node supabase/verification/coverage_observed_context_stage3hb_local.mjs ../../outputs/coverage3gc-pg17; node node_modules/vitest/vitest.mjs run src/test/assignment-observed-context.test.js src/test/assignment-history-api.test.js src/test/assignment-history-ui.test.jsx src/test/coverage-history-api.test.js src/test/coverage-history-ui.test.jsx src/test/coverage-api.test.js src/test/coverage-client.test.js src/test/coverage-activity-api.test.js src/test/coverage-export.test.js; node node_modules/vite/bin/vite.js build.

## Aplicación, reversión y siguiente paso

Aplicar únicamente el SQL exacto autorizado en Preview, verificar ejecución administrativa y denegaciones de roles, luego publicar el commit de entrega aprobado. Piloto autenticado de lectura en Test Limite Org con datos existentes; sin registros nuevos ni envío de ubicación. Si se necesita revertir, coverage_observed_context_stage3hb_rollback.sql elimina solo estos dos lectores sin CASCADE y conserva tablas/historial/capturas; requiere autorización separada. La API devuelve no disponible si faltan los lectores.

Este entregable prepara la lectura/composición por API. La interfaz compuesta y su representación en mapa quedan para 3H-C; los paneles históricos y análisis GPS existentes no cambian. Producción, APK, economía y reorganización general de módulos fuera de alcance.
