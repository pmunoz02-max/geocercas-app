# Evolution 2E — Consumidores de geocercas, bloque integrado

## Alcance y revisión material

Exclusivamente rama preview, base7385f63d50ae506882911417d33767c9694aac89. Se reutilizan certificaciones2B (autorización/RLS),2C (catálogo/geometrías) y2D (autoridad transaccional e historial). Sin SQL ni cambio de contratos de escritura. Producción/main/DEMO y operación permanente intocables.

| Consumidor | Revisión y decisión |
| --- | --- |
| Catálogo Geocercas / editor vigente | Ya utiliza catálogo2C y escritor2B/2D por identidad. Conservar |
| Planificación y TrackerDashboard | Consultan geofences con org explícita; tracker activo y RLS certificado. Conservar GPS/runtime |
| Reportes / Costos / dashboard costos | listGeofences(currentOrg.id), referencias por UUID/source; las etiquetas guardadas e IDs históricos no se convierten en correspondencias nuevas. Conservar |
| Asignaciones API | Verifica UUID canónico/source y org; rechaza vínculo contradictorio. Conservar |
| send-position | Busca canónicas activas por UUID o source legacy explícito y org. Conservar GPS |
| Operations / formularios / incidencias / cobertura e historiales | Mantener RPC y referencias certificadas, sin reescribir colas ni atribuir historia usando nombres actuales |
| Servicios/formularios legacy no importados por rutas vigentes | DML anterior falla cerrado por2B. No se presenta como bypass ni se reconstruyen pantallas sin uso |
| Detalle /geocercas/:id y /geofences/:id | Inconsistencia material: ambos usaban getGeofence sin distinguir modelo y sin recarga al cambiar org/actor; círculos no seguían el intérprete2C. Corregido |

## Cambio

`src/lib/geofenceDetail.js` consume el catálogo autorizado2C. Ruta canónica selecciona solo UUID canónico; ruta legacy resuelve exclusivamente source_geocerca_id único o conserva el registro legacy autorizado sin vínculo. No usa nombre ni igualdad accidental de PK entre modelos. Ambigüedad/ausencia/catálogo incompleto falla cerrado. Reutiliza autenticación, aislamiento y cancelación2C; no crea transportes ni permisos nuevos.

`src/pages/VerGeocerca.jsx` incluye org/actor/rol/modelo/UUID en el ámbito visible. Limpia datos inmediatamente y cancela/ignora respuestas anteriores; los errores públicos no muestran detalles internos. Usa catalogMapShape para polígonos completos, huecos/multipolígonos, círculos históricos y geometría legacy compatible; una geometría ausente se advierte sin ocultar una entidad autorizada. Mantiene los contratos de las URLs. No hay POST, reenvío, edición, reparación ni escritura de cachés en este consumidor.

El detalle reutiliza la lectura completa del catálogo2C y sus límites de completitud; no inventa una paginación nueva. No se declara una nueva certificación Android, GPS, offline o SQL: esos componentes permanecen intactos.

## Pruebas

**228/228**, siete suites, exit0;16 nuevas (10lector y6interfaz). Identidad de ambas rutas, fuentes únicas/ambiguas, colisión de UUID entre modelos, legacy sin vínculo, conservación de campos, ámbito/cancelación, cambio de org/actor, respuestas tardías, error seguro y círculos. Suites originales de catálogo/página/mapa2C y autorización/escritura2B sin cambiar expectativas.

`npm run build`: exit0,2826módulos, asset local main-CIs2NUp0.js. Advertencias previas de Browserslist/tamaño de bundle. Primer intento detectó retorno accidental del mock en el beforeEach de una prueba nueva; corregido el hook, sin alterar expectativas ni implementación para ocultar fallos.

## Publicación y lectura breve

Completados exclusivamente en Preview. Commit06b770b309e88b35ad48b3f14224cdbc1d5a2a62, deployment dpl_7euUrkV8VunwaxTaQAr3CXXZQCMV READY, branch preview y SHA exacto. Se reutilizaron entidades existentes2D.2 y el círculo histórico; sin altas, modificaciones, SQL ni pilotos de escritura.

Chrome real, cuenta owner pruebatugeo@gmail.com. El aviso de actualizaciónFIX08 se respetó cerrando únicamente la pestaña GeoField en lectura y reabriéndola con conexión; sin borrar almacenamiento/SW ni forzar recargas durante operaciones. Asset nuevo observado main-PSxIf93I.js.

- /geocercas/b76be3cc-01da-418d-84be-dd73a59ef517 muestra PILOTO_EVOLUTION_2D2_LEGACY_01 como Catálogo canónico, resuelto al source único278c1df0-fc01-4d87-880b-5ab398f3f017. Geometría del piloto existente visible.
- Cambiar a Test Limite Org retira inmediatamente ese detalle y muestra error seguro, sin conservar el nombre anterior.
- /geofences/2c7c6765-e1a3-49ab-b260-ffe4274bd0ed muestra la geocerca histórica A y un único SVG path con arcos de círculo; reutiliza metadata radius_m1500 ya acreditada2C.
- Restaurada pruebatugeo; /geofences/19eed6d4-1ba2-4f0c-b2c7-7166d7e25b9e muestra PILOTO_EVOLUTION_2D2_CANONICA_01 con su geometría. Sesión conservada, sin capturar ubicación, cambiar filas, reenvíos ni limpieza de IndexedDB.

La rama legacy sin vínculo se acredita con regresiones locales: no se crean huérfanos remotos para probarla. Evidencia compacta: outputs/EVOLUTION_2E_FUNCTIONAL_RESULTS.json. Ready/SHA del cierre documental posterior se guarda en outputs/EVOLUTION_2E_FINAL_DEPLOYMENT.json; el piloto se atribuye al commit funcional anterior, no a ese cierre.

## Decisión

**GO para iniciar2F**: revisión integrada y correcciones materiales de consumidores completadas,228/228 pruebas/build y lectura web breve acreditados. No se necesita propuesta SQL. Se conservan módulos funcionales, GPS, offline, seguridad e historial; no se reabren auditorías2B–2D ni se declara certificación nueva Android.
