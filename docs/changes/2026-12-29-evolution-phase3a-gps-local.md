# Evolution Fase 3A — Flujo GPS y bloque local de integridad

## Resultado
GO local para las correcciones de este bloque, no cierre de Fase 3 ni autorización de publicación. Rama preview; base a0a237962bfa7201dbe4d6f27bb580fca4e47e01. **159/159 pruebas afectadas y npm run build exit 0** (46,54 s). Sin SQL remoto, consultas remotas, cambios de esquema, commit, push, deploy, Producción, main o DEMO. No se modificaron posiciones, colas reales ni historial.

Se leyeron el alcance preparado de Fase 3, cierre de Fase 2, backend-send-position.md, android-foreground-tracking.md, hardware-ingestion-preview.md, DB_SCHEMA_MAP.md y sus implementaciones locales. Se reutilizan certificaciones 2B–2E; no se repite auditoría de geocercas.

## Recorrido identificado
| Etapa | Archivos / contrato | Observación material |
|---|---|---|
| Captura Android/TWA | TrackerGpsPage.jsx, puente runtime; antecedente docs/android-patches/runtime-identity/ForegroundLocationService.kt | El archivo Kotlin es antecedente, no checkout certificado de la APK actual. Muestra cola limitada a 500 y hora generada al construir payload; revisar fuente Android actual antes de corregir pérdida/tiempo. No se tocó móvil. |
| Recepción Vercel | api/send-position.js | Sesión runtime, membresía tracker, org/usuario del contexto, validación, búsqueda scoped de client_position_id, asignaciones activas, geofences canónicas por ID/source, evaluación espacial e INSERT tracker_positions. |
| Confirmación e idempotencia | tracker_positions y client_position_id; índice único parcial documentado y recuperación 23505 | Un reintento ya guardado se confirma antes de reevaluar asignaciones. La protección concurrente existente no se sustituyó por deduplicación espacial. Sin UUID no existe igual garantía. |
| Persistencia alternativa | supabase/functions/send_position/index.ts, Tracker.jsx y snapshot insert_tracker_position/copy_tracker_log_to_positions | Edge local escribe positions con contrato distinto. Tracker.jsx no es la ruta principal actual de App. Presencia local no acredita tráfico/revisión desplegada. DB_SCHEMA_MAP.md etiqueta fuentes de modo diferente al receptor actual; no elegir fuente por ese rótulo. |
| Lectura en vivo | trackerApi.fetchLatest/subscribeLatest, useRealtimePositions; lectores propios de TrackerDashboard.jsx | Corregido el hook compartido; no se afirma migración o certificación de todos los lectores del dashboard. |
| Lectura histórica y calidad | server/gps-coverage, lib/gps-coverage.js, lib/gps-movement.js | Paginación/contexto completos, separación por org/persona/geofence/asignación, copia ordenada, precisión/huecos/saltos. Reglas heurísticas de análisis, no filtros de almacenamiento ni certificación de trabajo. |
| Eventos ENTER/EXIT | migración tracker_geofence_events y referencias locales | No se identifica invocación de un escritor transaccional de eventos en el receptor actual. No se presume ausencia de triggers remotos sin inspección. Causalidad/orden/deduplicación pendientes de contrato. |
| Hardware/maquinaria/flotas | lib/hardware/observation.mjs, preview-client.mjs, RPC documentada ingest_hardware_observation_preview | ID de evento estable y vínculo temporal existentes; fix inválido, duplicado y conflicto diferenciados. Simulación no certifica equipo físico ni unifica eventos geográficos. |

## Problemas corregidos en un bloque compatible
1. **Datos de captura:** vacío, booleanos y arrays podían convertirse en coordenada cero; faltaban rangos. lib/gps-sample.js valida coordenadas y precisión no negativa. Cero válido, null desconocido y precisión grande se conservan; no hay límite universal de velocidad o precisión.
2. **Tiempo original:** at del cliente se ignoraba y podía sustituirse por recepción. Ahora es alias de menor prioridad tras recorded_at/recordedAt/timestamp. Fecha/zona verificadas, texto/offset y hasta seis decimales conservados. No se reemplaza una fecha explícita inválida por ahora; sin ventana universal de antigüedad/futuro.
3. **Círculos históricos:** interpretación explícita properties.shape/center/radius_m compatible con catálogo de Fase 2, sin convertir Point en exclusión incorrecta. Haversine acotado frente a redondeo. Geometrías almacenadas intactas.
4. **Respuesta y duplicados:** upsertPositionCompat conserva el client_position_id proporcionado y envía recorded_at original. No genera UUID por cada reintento. readPositionResponse rechaza JSON inválido y stored:false, conserva HTTP/código seguro y admite {ok:true} legado. Esa respuesta legacy no ofrece la evidencia ampliada de clientes modernos; se mantiene compatibilidad, no se inventa recibo nuevo.
5. **Información sensible:** eliminados logs de headers Bearer del cliente y detail interno del catch público del receptor.
6. **Orden temporal en vivo:** un INSERT atrasado podía sustituir la posición más reciente. Merge puro por captura con microsegundos/offsets; llegada/created_at no suplantan adquisición. Distintos puntos en un empate exacto no reciben orden inventado. No se borra su historial.
7. **Respuestas tardías y scope:** hook invalida callbacks/consultas tras cambio de organización o desmontaje; se suscribe antes del snapshot y mezcla sin sobrescribir un evento más nuevo. Nada modifica almacenamiento.

Archivos funcionales: lib/gps-sample.js; api/send-position.js; src/lib/trackerPositionResponse.js; src/lib/trackerApi.js; src/lib/gpsLatest.js; src/hooks/useRealtimePositions.js.

## Pendientes materiales, sin ampliar el bloque por casos marginales
- **Recorrido completo de flotas:** política actual inside-only no inserta puntos fuera de geocerca asignada activa. No cambiarla implícitamente; decidir almacenamiento de observación original separado de elegibilidad de negocio.
- **Idempotencia universal:** legado sin client_position_id, y lookup que confirma ID existente sin comparar cuerpo inmutable. No se declara resuelto mismo UUID/contenido distinto. Verificar emisor/cola Android actual antes de cambios; caminos legacy no se reactivan.
- **Ruido y precisión contextual:** bandas de análisis existentes no equivalen a reglas de trabajador/tractor/vehículo. Preparar incertidumbre y transición configurable/versionada; no descartar puntos por velocidad parecida a conducción, por precisión grande o por cercanía espacial. No se implementó histéresis/dwell universal.
- **Orden y eventos persistentes:** falta contrato certificado entre observación, geofence/versiones y evento, incluyendo atrasados y duplicados concurrentes. No emitir eventos retrospectivos automáticamente.
- **Caminos alternativos:** confirmar consumidores reales de Edge/positions/tracker_logs y sus controles antes de reenrutar o retirar. No se habilitó flujo ni se modificó autorización.

[Estructura y propuesta SQL previa](../sql-proposals/EVOLUTION_PHASE3_GPS_EVENTS_PROPOSAL.md), no implementada ni ejecutada.

## Comprobaciones realizadas
- Primer pase 147/147. Tras identificar el fallo material del hook se añadió su corrección y regresiones; resultado final 159/159 en nueve archivos, exit 0.
- Nuevos: gps-evolution-acquisition.test.js, gps-evolution-response.test.js, gps-evolution-client.test.js y gps-evolution-latest.test.jsx.
- Existentes: send-position-telemetry, send-position-session, sendPositionIdentity, gps-coverage y gps-movement. Sus expectativas no se modificaron.
- Mocks/DOM locales: captura exacta, alias, rangos, precisión, velocidad alta conservada, IDs distintos, respuestas/HTTP, círculo, microsegundos, org/usuario, snapshot y cleanup. No equivalen a piloto de APK ni de servidor remoto.
- npm run build exit 0. Avisos no bloqueantes de Browserslist antiguo, chunks grandes y opciones de compilador coexistentes; no se actualizaron dependencias ni arquitectura para resolverlos.
- Sin suite completa adicional: no necesaria en este bloque focalizado. Se conservan evidencias anteriores; sin pruebas manuales repetidas.

## Continuación
Siguiente bloque: decidir captura fuera de geocercas y diseñar persistencia/evaluación contextual conjunta con metadatos mínimos autorizados, antes de SQL. Implementar localmente y comprobar contrato una vez. Sin nuevo servicio ni operación permanente.
