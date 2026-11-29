# Fase 3A — base de lectura y calidad GPS

Estado: APLICADA y verificada en Preview el 2026-11-29. Destino exclusivo: Supabase Preview mujwsfhkocsuuahlrssn y rama preview. No se habilita un mapa nuevo ni una API de cobertura en esta entrega.

## Resultado de la revisión

La fuente canónica sigue siendo tracker_positions. La RPC existente get_tracker_route_positions_preview aplica ST_Covers y el contexto de asignaciones vigente. Se reutiliza, sin modificar su lógica, en lugar de crear otra tabla de posiciones o sustituir el pipeline GPS. TrackerDashboard conserva su funcionamiento.

Esta fuente devuelve recorridos condicionados por las asignaciones y geometrías actuales. Una asignación terminada/eliminada o un polígono editado puede cambiar la vista histórica. El resultado no es un historial espacial inmutable ni permite atribuir automáticamente una labor ejecutada. Las asignaciones superpuestas se resuelven con la prioridad existente; esa selección no demuestra qué labor se realizó.

La consulta actual de rutas devuelve un conjunto sin un contrato explícito de continuación para el consumidor. La nueva base devuelve páginas JSON para que un límite de filas del gateway no parezca un recorrido completo. Nunca se calculan resultados a partir de páginas incompletas.

Se inspeccionaron en Preview columnas, índices, constraints, triggers, RLS, políticas, permisos y la definición de la RPC reutilizada. service_role ya tiene SELECT sobre las seis dependencias; no se amplían privilegios de tabla. La nueva función es SECURITY INVOKER, STABLE, con search_path explícito y zona UTC. Se verificó PostGIS en extensions y ausencia de CREATE en public para authenticated. La política vigente de tracker_positions no incorpora revocación en todas sus ramas: esta propuesta comprueba nuevamente membresías activas del gestor antes de cada página y no modifica políticas ajenas.

## SQL exacto para revisión

GEOFIELD_COVERAGE_STAGE3A_REVIEW.sql añade exclusivamente public.read_gps_coverage_page. No añade tablas, índices, extensiones, datos, políticas, escrituras GPS, facturación ni ajustes Android.

Firma: organización, actor verificado por API, intervalo, usuario/geocerca opcionales, tamaño de página, corte de recepción, contexto y cursor (recorded_at,id). Solo service_role puede ejecutar. PUBLIC, anon y authenticated no reciben permiso. Se exige owner/admin vigente tanto en org_members como en memberships; un tracker o gestor ajeno no puede leer. La futura API debe derivar actor de Auth y no aceptar un actor de la petición. En 3A no hay endpoint público nuevo.

Ventanas finitas de hasta 24 horas, 1–1000 filas por página y hasta 10.000 filas candidatas por consulta. Si se supera el presupuesto, se rechaza la consulta y se debe reducir intervalo o seleccionar una persona; no se devuelve un truncamiento silencioso. El intervalo es [inicio,fin), y el fin no puede superar el corte de recepción. El filtro de persona exige membresía vigente; no se presenta como búsqueda de antiguos integrantes.

Cada lectura fija un corte de recepción (created_at), con vigencia de 15 minutos, y devuelve un digest del contenido y contexto espacial. Una llegada offline posterior queda para una nueva lectura. Una edición/eliminación relevante entre páginas produce conflicto y exige recomenzar; la revocación se comprueba incluso al reintentar. Los puntos sin recepción conocida se omiten y su número se informa. El cursor conserva el texto timestamptz completo, incluidos microsegundos.

El corte más digest es una protección de consistencia durante la paginación; no es un snapshot histórico persistido, una firma de autenticación ni una autorización. La fuente espacial se vuelve a consultar para validar cada página. El límite de filas acota salida/procesamiento posterior, pero no garantiza por sí solo tiempo constante de la consulta espacial. La API 3B tendrá que acotar concurrencia y tiempo y medir con volúmenes reales antes de ampliar periodos.

SHA256 del SQL propuesto: **55AC9B34266BA92007E48E9F650681E8746485BEBA1FE785AA275280F62006D4**.

## Reglas de calidad preparadas

lib/gps-coverage.js recibe únicamente una colección paginada completa y del mismo org. Cuenta puntos recibidos, aceptados y excluidos; distingue precisión desconocida, precisión insuficiente, simulación declarada, coordenadas inválidas y estado mock desconocido. No convierte un NULL en precisión cero ni en mock=false.

Los tramos se separan por persona, geocerca y asignación. Una exclusión de calidad interrumpe la continuidad. Por defecto se requieren precisión declarada <=50 m, huecos <=300 s y velocidad entre puntos <=180 km/h. Son parámetros de análisis que deben mostrarse, no una clasificación de movimiento ni una validación de productividad. La precisión cero es válida como dato declarado, no prueba de exactitud.

Se conserva el conteo de puntos aunque un salto impida unirlos. La distancia es la suma estimada de enlaces aceptados sobre una esfera, no distancia certificada ni superficie recorrida/trabajada. Una línea entre dos puntos dentro del polígono puede atravesar una zona exterior si el polígono es cóncavo; 3B/3C debe recortar o marcar la geometría antes de colorear cobertura. No se calculan áreas, porcentaje trabajado, asistencia, horas laborales, unidades por hora ni nómina.

Los conteos describen el conjunto de rutas asignadas que devuelve la fuente, no todas las capturas GPS del dispositivo. Un periodo sin puntos significa datos insuficientes; no demuestra ausencia de trabajo ni cero presencia. El ingreso GPS actual puede descartar puntos fuera de geocercas; esa ausencia de datos tampoco prueba que un área no se visitó.

## Validación realizada

27 comprobaciones en PostgreSQL 17 con PostGIS real y dependencias mínimas aisladas: paginación de 1.205 posiciones, empates temporales, roles, aislamiento entre organizaciones, revocación, cambios de contexto, llegada offline tardía, punto de borde/interior/exterior, precisión desconocida, asignaciones superpuestas, límite de presupuesto y reversión sin perder posiciones. Tiempo de un EXPLAIN ANALYZE en el fixture pequeño: aproximadamente 98 ms; no es una prueba de carga ni una garantía para Preview.

29 pruebas de módulo cubren lectura completa, microsegundos, páginas repetidas, cancelación, identidad, cortes de señal, saltos, cero, NULL, antimeridiano y separación de contextos. Regresión de helpers Tracker y build se registran en el resultado de preparación. En la preparación no se ensayó integración remota; la verificación posterior autorizada se registra al final. Las dependencias del fixture no reproducen todos los triggers/políticas reales.

La inspección agregada del piloto muestra histórico disponible y diferencia entre hora declarada y recepción. La ventana móvil de últimas 24 horas estaba vacía en el momento de lectura. El primer ensayo de mapa deberá elegir expresamente un periodo con capturas; las respuestas de formularios y sus fotos no se reutilizan como posiciones del tracker.

## Siguiente paso y reversión

SQL exacto aplicado tras autorización exclusivamente en Preview. Función, permisos y lectura paginada comprobados sin alterar posiciones. 3B añadirá API de gestor y mapa con filtros, exclusiones visibles y tramos separados, reutilizando Leaflet e i18n. 3C estudiará cuadrícula/huella GPS y geometrías históricas; cuadrilla/labor requieren atribución histórica verificable antes de mostrar esas dimensiones.

El rollback retira solo la función nueva, sin CASCADE ni borrado de posiciones, geocercas o asignaciones. Si existe una API posterior dependiente, deshabilitarla antes de retirar la RPC. El piloto Android 2C-C ya validado y la APK v24 permanecen intactos.

Fuentes oficiales: [PostgreSQL LIMIT/orden determinista](https://www.postgresql.org/docs/17/queries-limit.html), [PostGIS ST_Covers y puntos de borde](https://postgis.net/docs/ST_Covers.html). Las limitaciones de asignaciones actuales proceden de la inspección del código y de Preview.

Verificación final de preparación: 55 pruebas de módulo/regresión Tracker aprobadas y compilación Preview correcta. Contenedor local de pruebas retirado. Lectura remota de metadatos confirma UTC, USAGE de extensions para service_role y ausencia de la función nueva; el SQL sigue sin aplicar.


## Aplicación autorizada y verificación remota — 2026-11-29

Migración gps_coverage_read_foundation_stage3a_preview, versión 20261129213546. Hash del SQL autorizado sin cambios: 55AC9B34266BA92007E48E9F650681E8746485BEBA1FE785AA275280F62006D4. Proyecto confirmado pruebatugeo / mujwsfhkocsuuahlrssn, ACTIVE_HEALTHY.

Se conserva SECURITY INVOKER/STABLE, search_path explícito y UTC. anon y authenticated no pueden ejecutar; service_role sí. Se comprobaron rechazos reales de anon, authenticated, tracker, actor desconocido, límite inválido y contexto alterado. Las lecturas administrativas hacen referencia al gestor existente de la organización sin crear sesión Auth ni usuarios/permisos nuevos.

La lectura histórica acotada reunió 390 puntos únicos en dos páginas separadas y conservó el contexto y el corte de recepción. El conteo coincide con la fuente espacial original para ese mismo intervalo/corte. Esto verifica la RPC desplegada mediante el conector administrativo; no equivale a una API web o un mapa ya habilitados.

Los conteos antes/después permanecen iguales: 26.644 posiciones canónicas, 15 geocercas y 47 asignaciones. La definición de get_tracker_route_positions_preview conserva el mismo hash. No se modificaron datos GPS ni reglas existentes. El SQL exacto se conserva sin editar, aunque su comentario inicial registre el estado de propuesta.

Security Advisor conserva los conteos previos: INFO RLS sin políticas 51; WARN search_path 85, extensiones 3, definer anon 286, definer authenticated 293 y protección de contraseñas 1. Se registran sin atribuirlos a esta función ni corregir objetos ajenos. Referencias: [search_path](https://supabase.com/docs/guides/database/database-linter?lint=0011_function_search_path_mutable), [funciones definidoras](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable).

Estado final 3A: base validada en Preview. Siguiente: 3B, API de gestor y mapa. Sin cambios de Producción, APK o interfaces existentes. Evidencia estructurada: GEOFIELD_COVERAGE_STAGE3A_APPLIED.json.
