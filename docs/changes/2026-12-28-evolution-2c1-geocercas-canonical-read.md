# Evolution 2C.1 - Lectura canonica de Geocercas, GO local

## Alcance y estado

Exclusivamente implementacion local en rama preview, base9a5fc542df8c3e77e3c8d73450cc2b00ec949504. Leidos diagnostico inicial2C, cierre2B.5C, contrato de autorizacion y rutas activas. No SQL remoto, consultas Supabase, reparacion de datos, migraciones, commit, push, deploy, Produccion ni DEMO. GO local; no es certificacion funcional de un deployment.

## Ruta y arquitectura

La ruta /geocercas de src/App.jsx monta src/pages/Geocercas.jsx: antes leia solo listGeocercas legacy y una seleccion reducida sin geometria. /geocerca monta el editor NuevaGeocerca, ya canonico; no se cambia ese editor ni las API de escritura. Tampoco se migran Planificacion, Asignaciones, TrackerDashboard, reportes ni pantallas administrativas antiguas.

Nuevo src/lib/geocercasScreenCatalog.js, exclusivo de esta lectura. El helper anterior src/lib/geocercasCatalog.js conserva su contrato/codigo. Las API existentes siguen verificando actor/org/membresias/rol/asignacion; el cliente no decide ni amplia permisos. Lee GET /api/geofences y GET /api/geocercas con org explicita y Bearer de la sesion actual; no RPC directo, DML, service_role, Storage ni cache de datos. Comprueba identidad inicial/final y scope/id de las respuestas. Ninguna respuesta HTTP200 invalida se convierte en catalogo valido.

## Composicion y compatibilidad

- Geofences es la fuente primaria: UUID, estado, geometria y metadatos originales se conservan.
- Solo source_geocerca_id explicito y unico en el catalogo autorizado permite representar una fila legacy mediante su canonica. No se enlaza por nombre ni por coincidencia accidental de UUID entre modelos. No se infieren mapas que la API no expone.
- Legacy sin correspondencia unica permanece en la lista como Legacy sin correspondencia unica y conserva su UUID. Varias canonicas con la misma fuente conservan tambien la legacy, en vez de elegir arbitrariamente.
- La API legacy list no devuelve geometria completa: se consultan los detalles autorizados de las legacy no sustituidas, con hasta4solicitudes simultaneas. No se modifica ninguna fila. Una ausencia/fallo de detalle provoca error de catalogo completo, no desaparicion silenciosa ni fallback a datos parciales.
- catalog_key=modelo:UUID solo sirve para React/seleccion, nunca sustituye el UUID persistido o de escritura. Dos modelos con UUID coincidentes pueden seleccionarse por separado.
- Se leen estados activos e inactivos autorizados. La UI muestra activa/inactiva/retirada/desconocida o discrepante cuando los flags legacy contradicen; no normaliza estados almacenados. Una fila sin geometria util sigue visible con advertencia.

## Mapa y ciclo de vida

GeoMap recibe preserveCatalogGeometry solo desde /geocercas. Valor por defecto false mantiene la ruta anterior de los otros consumidores. Esta opcion usa GeoJSON completo para huecos, multipoligonos y colecciones, admite polygon_geojson/geom/geometry y arreglos legacy; conserva centros0/radios exactos y Point con radio explicito. No inventa radios cuando falta evidencia. Tooltip nuevo usa texto literal, no HTML del nombre.

Una regresion de montaje real reprodujo que whenCreated no proporciona el mapa en React-Leaflet4 a tiempo para dibujar datos iniciales. La opcion nueva usa ref y notifica disponibilidad para el primer dibujo; las otras rutas no optan a ese cambio. Eventos/callbacks Geoman y contratos de escritura permanecen; no se conectan escrituras nuevas. Una geometria invalida no impide dibujar las otras filas; no se declara validacion PostGIS de datos remotos.

Cambio de org/actor/rol cancela solicitudes, limpia seleccion y vincula resultados al scope de carga; respuestas tardias no llegan a lista/mapa de otra identidad. Mensajes nuevos ES/EN/FR. No se depende de que el selector global corrija el problema observado en2B; los GET usan org explicita y siguen sujetos a autorizacion backend.

## Verificacion reproducible

npm test -- src/test/geocercas-catalog.evolution2c1.test.js src/test/geocercas-page.evolution2c1.test.jsx src/test/geocercas-map.evolution2c1.test.jsx src/components/geocercas/NuevaGeocerca.test.jsx src/test/geofence-authorization.evolution2b2.test.js src/test/geofence-write.evolution2b5a.test.js src/test/geofence-error-clients.evolution2b5b-fix02.test.js

Resultado final: **219/219, 7archivos, exit0**. Incluye lectura GET autenticada/scope, fuente fallida/invalida, detalles incompletos/ajenos, cambio de cuenta, cancelacion, concurrencia acotada, fuentes ambiguas, mismo nombre/UUID, estados discrepantes, seleccion UI, tracker read-only, ES/EN/FR, geometria real Leaflet y montaje React-Leaflet. Suites existentes del editor, autorizacion, escritura y errores conservadas. La prueba inicial de montaje fallo y se mantuvo hasta corregir el ciclo de disponibilidad; no se omitio.

npm run build: **exit0**,2825modulos,10.97s. Avisos existentes de Browserslist y chunks grandes, no errores. git diff --check correcto. No se afirma ejecucion completa de npm test ni piloto remoto; se ejecutaron las pruebas afectadas solicitadas.

## Limites y siguiente paso

Las API existentes no incluyen cursor/total: al alcanzar1000filas en cualquiera de las listas se rechaza la posible truncacion y se muestra error, no exito parcial. No se amplia paginacion/API en esta fase. Las lecturas de catalogos y detalles son peticiones separadas, sin promesa de snapshot SQL unico; cambios concurrentes requieren nueva carga, sin reparar o reenviar escrituras. La visibilidad legacy de tracker sigue restringida a la relacion autorizada por2B: conservar legacy no concede acceso a filas ajenas/no asignadas.

GO para revisar y, cuando se autorice, publicar/probar esta pantalla en Preview. Continuar2C por un consumidor activo cada vez; no retirar legacy, puentes, vistas ni permisos por este cambio.
