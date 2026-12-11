# 3I-A: resolución histórica por observación GPS

Preparada el11 de diciembre de2026, exclusivamente para Supabase Preview mujwsfhkocsuuahlrssn. No aplicada, publicada ni conectada a una API/interfaz. SQL exacto outputs/GEOFIELD_COVERAGE_STAGE3IA_REVIEW.sql, idéntico a migración20261211220048; SHA256 ba6d9baeb42de6fea8e4b14a2e44e563009d8bafdf4c3e287f28a61c45daab96.

## Pendiente que atiende

Fase3 conserva pendiente la atribución histórica por actividad/equipo.3D/3G/3H ya conservan geometrías, asignaciones y vínculos y permiten componerlos en un instante, pero el análisis GPS de3A/3B sigue usando la ruta de asignaciones actuales.3I-A prepara la resolución por observación antes de integrar una consulta por intervalo. No cambia get_tracker_route_positions_preview ni read_gps_coverage_page ni su semántica actual. La dimensión cuadrilla/equipo todavía no se atribuye: las pertenencias actuales no pueden reclasificar posiciones antiguas.

## Contrato de lectura

read_gps_observed_attribution(org,actor,position,max_accuracy=50) es STABLE, SECURITY DEFINER, search_path vacío, zona UTC y timeout10s. Solo service_role puede ejecutar; comprueba claim de servicio, organización activa/no suspendida y ambas membresías administrativas vigentes. Actor futuro derivado de sesión HTTP, nunca confiado desde cliente. Sin grants nuevos sobre tablas, sin journal ni tabla nueva.

Lee una observación guardada tracker_positions, siempre dentro de la organización. La fecha base es recorded_at declarada por el dispositivo, NO verificada. created_at se conserva como recepción guardada; no convierte por sí sola el punto en prueba física. El registro de posición se lee en el snapshot actual, no se supone inmutable ni se reconstruye una versión anterior de ese registro. position_sha256 identifica exactamente la fila usada (con representación UTC). No se devuelven coordenadas ni GeoJSON, sino referencias de versiones y hashes.

Rechaza como excluded recepción ausente/no finita/futura, declaración temporal ausente/no finita/futura, usuario ausente, coordenadas inválidas, simulación declarada o precisión ausente/inválida/superior al umbral. Precisión entre0 y umbral inclusive; umbral entero1–1000m. Mock nulo queda advertido explícitamente, sin afirmar posición física. No filtra por velocidad, no presupone caminata y conserva el alcance de vehículos/flotas.

Inspecciona hasta2.000 asignaciones históricas de la organización al recorded_at del punto. Usa usuario directo o vínculo persona-usuario observado, estado de asignación y baja lógica observados, y límites declarados de fecha/hora inclusivos. Fechas en UTC, explícitamente. No fuerza la asignación que el dispositivo declaró en asignacion_id. source_period/org_people_id no se reinterpretan: la política temporal/identidad se explicita y mantiene los campos usados por la ruta previa. La actividad y sus etiquetas salen de la versión guardada; su marca active no certifica ejecución.

Para cada asignación elegible compone el contexto3H al mismo instante. ST_Covers evalúa exclusivamente la versión histórica de geometría (incluye bordes, excluye interiores de huecos). Una geometría no marcada activa se conserva como observada y su active se devuelve; no se certifica vigencia. Hasta128 candidatas inspeccionadas en total y32 por contexto3H. Límites excedidos rechazan, sin truncar; respuesta máxima2,5MB. Misma sentencia/snapshot para todas las fuentes y permisos.

Política1 conservadora: resolved solo cuando existe una coincidencia única y ninguna fuente relevante desconocida; ambiguous conserva múltiples coincidencias sin desempatar; unmatched indica cero coincidencias con fuentes conocidas; unknown conserva candidatas posibles si hay asignaciones o contextos sin historia; excluded no escanea historia. No usa prioridad actual ni nombre actual para escoger ganadora. Un UUID que apareció después puede volver desconocida una consulta anterior: no se infiere inexistencia previa por created_at. Estos estados son compatibilidad espacial/temporal con observaciones guardadas, NO atribución certificada de trabajo, asistencia, horas o hectáreas.

Contrato JSON incluye esquema/política, corte, base temporal, huella de posición, umbral, metadatos del punto sin coordenadas, conteos y matches con UUID/número de versiones de asignación/geometría, actividad guardada, hash/active de geometría, referencia histórica y procedencia directa/origen. Validador compartido estricto listo para3I-B, aún no integrado a HTTP.

## Verificación

47 controles PostgreSQL17.5 WASM aprobados, con migraciones históricas reales y datos sintéticos: resolución, exclusiones, identidad, estado/período, referencia antigua tras relink, conservación de versión anterior, ambigüedad, desconocidos, parada, tope128, roles/revocación, lectura sin mutaciones y rollback/reaplicación conservando fuentes. Cada respuesta de diagnóstico pasa por el validador real. El operador espacial local es un fixture rectangular y ST_AsGeoJSON un sustituto: NO equivale a probar el lector completo en PostGIS nativo ni una carrera nativa.

161 pruebas JS de contrato/API/regresión en6 archivos aprobadas. Sin cambio de frontend ni compilación web necesaria para esta entrega. Cinco consultas espaciales sintéticas de solo lectura en PostGIS Preview comprobaron punto interior, exterior, borde exterior, interior de hueco y borde de hueco. Todos los resultados esperados correctos. Preflight:47 versiones de asignación,15 geometrías,15 referencias y función nueva ausente. No se escribió negocio ni se capturó ubicación.

Evidencias privadas: outputs/GEOFIELD_COVERAGE_STAGE3IA_LOCAL_CHECKS.json y GEOFIELD_COVERAGE_STAGE3IA_PREFLIGHT.json. Reproducción: node supabase/verification/coverage_point_attribution_stage3ia_local.mjs ../../outputs/coverage3gc-pg17; node node_modules/vitest/vitest.mjs run src/test/gps-observed-attribution.test.js src/test/assignment-observed-context.test.js src/test/assignment-history-api.test.js src/test/coverage-api.test.js src/test/gps-coverage.test.js src/test/coverage-geometry.test.js.

## Puertas y siguientes pasos

Pendiente autorización del SQL exacto. Tras aplicarlo solo en Preview: comprobar permisos/claim y diagnóstico con posiciones existentes; no insertar casos de negocio sin autorización específica. Si no hay observación con una coincidencia positiva histórica, registrar esa limitación; los casos locales no sustituyen un piloto real positivo. Reversión independiente coverage_point_attribution_stage3ia_rollback.sql elimina solo el lector, sin CASCADE, conservando todas las fuentes y lectores anteriores; requiere autorización separada.

Siguiente3I-B: API HTTP autenticada de diagnóstico por observación y recuperación de fuentes; después interfaz/piloto y consulta histórica por intervalo. Ni cuadrillas históricas ni costos comerciales, clasificación física, activación permanente, APK, main o Producción se incorporan en esta entrega. El rediseño integral continúa diferido.
