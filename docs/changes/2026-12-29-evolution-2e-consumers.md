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

Pendientes de completar antes del GO para2F. Se usarán entidades existentes del piloto2D.2 y el círculo histórico ya acreditado, sin altas ni modificaciones. No repetir auditorías SQL ni pilotos de escritura2B–2D.

## Decisión

GO local; GO/NO-GO para2F pendiente de Ready/SHA y lectura web breve. No se necesita propuesta SQL.
