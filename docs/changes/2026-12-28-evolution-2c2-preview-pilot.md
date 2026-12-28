# Evolution 2C.2 - GO, cierre del catalogo Geocercas en Preview web

Estado vigente: GO para cierre2C y continuar2D. Los pendientes/NO-GO del cuerpo son pasos intermedios, sustituidos por el cierre final. Exclusivamente preview. Paquete aprobado2C.1 publicado:2d64f327a2b01b81e5ff726c0fb291f4da7af92f. Deployment dpl_36CTeB4mBDjSPZsBMc5GFi4a8Lpx, target Preview, READY, branchpreview y SHA exacto verificados por CLI. URL geocercas-app-v3-gnaijpum1-pietros-projects-338208c7.vercel.app. Sin SQL remoto ni reparaciones.

## Evidencias administrativas reales

Chrome real owner pruebatugeo@gmail.com, org ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a. Se cerro la unica pestaña GeoField y se reabrio con conexion por aviso SW de actualizacion; sin borrar datos. Frontend nuevo /geocercas carga asset main-ADMHghlJ.js y la lista nueva.

GET autenticados /api/geofences y /api/geocercas200. Catalogo canonico5filas, legacy3filas: las tres tienen source_geocerca_id explicito/unico; UI5identidades canonicas, sin duplicacion. Incluye PILOTO_EVOLUTION_2B5B_FIX02_01 inactiva fca81784-5065-44ea-bf6e-979456591041. Mapa5pathsSVG; seleccion exclusiva del piloto muestra solo esa geometria. Geometrias Polygon/MultiPolygon/FeatureCollection autorizadas conservadas. No hay legacy sin vinculo en pruebatugeo; tampoco hay legacy en las otras dos org administrativas autorizadas consultadas. La rama legacy huerfana tiene regresiones locales acreditadas, no un caso real remoto inventado. No se rompen vinculos ni se repara DB para crear uno.

POST update limitado a descripcion de la geocerca sintetica inactiva: HTTP200, recibo contract_version1/kind geofence_write_result, mode updated, actor e0075bde-e518-4898-aabe-c34ecc3deb29/org/id exactos. Geometria identica y active=false preservado, updated_at2026-12-28T21:16:12.874005Z. No otras escrituras ni activacion del piloto; contratos2B intactos.

## Ajuste material en lectura

GET autorizado de Test Limite Org /api/geofences?action=get id2c7c6765-e1a3-49ab-b260-ffe4274bd0ed200: circulo historico inactivo con geojson FeatureCollection, una Feature Polygon aproximada y properties.shape=circle, center y radius_m1500. El adaptador2C.1 priorizaba la geometria Polygon sin interpretar los metadatos explicitos de circulo. Correccion acotada de representacion: Feature/coleccion de una sola Feature explicitamente marcada con centro/radio validos se dibuja L.Circle; nunca se infiere por nombre ni se colapsa una coleccion mixta. Payload/geometria almacenada no cambian. Pendiente publicar/verificar correccion y lectura tracker antes de GO final.

Correccion local:224/224 pruebas afectadas (7archivos), build exit0,2825modulos,10.74s. Cinco nuevas regresiones para circulos historicos/metadata incompleta/colecciones mixtas y L.Circle real. No se alteraron las pruebas anteriores. API de escritura y autorizacion2B sin cambios. Pendiente verificacion de deployment correctivo.

## Deployment correctivo y verificacion administrativa

3dd2e04c9ca9d31ace487643492edd792547859d publicado solo preview. Vercel dpl_7mD3UWkWqNyonnnmK18f3sSkwFax READY, branchpreview y SHA exacto; URL geocercas-app-v3-4cpzvm3ig-pietros-projects-338208c7.vercel.app. Actualizacion SW ordinaria, cierre/reapertura tras aviso preparado; sin skipWaiting ni borrado de almacenamiento. Asset final observado main-BkHf5w4n.js.

UI real en Test Limite Org muestra A inactiva y B activa con UUID originales. Ambos circulos historicos generan paths SVG con arcos (a20,20 y a131,131 a la escala observada), en lugar de anillos poligonales. A conserva radio1500 en metadata original. Al cambiar de org desaparecen las filas de pruebatugeo; regreso a pruebatugeo correcto. No se modifica ningun circulo historico.

## Legacy sin correspondencia: fixture temporal de transporte, no fila Supabase

Ante ausencia de legacy huerfanas reales en los scopes autorizados, se ejecuto en el frontend desplegado una prueba explicita con Fetch CDP limitado a GET /api/geocercas (resourceType Fetch, no documentos). Lista legacy real autorizada mas una fila sintetica con id71b61e91-7ca7-451e-ac05-056df56832cb, mismo org y nombre A1 igual a una canonica, circulo centro0/0 y radio50. Solo se respondieron en navegador su GET list y GET detail; no POST/RPC/DML ni persistencia. No es una evidencia de autorizacion backend ni una fila remota real.

UI mostro6identidades:5canonicas y A1 Legacy sin correspondencia unica con UUID sintetico distinto. Nombre igual no produjo vinculacion/ocultamiento. Seleccion por UUID de la legacy dejo un unico path circular en mapa. Se retiro la interceptacion con Fetch.enable patterns=[] segun API soportada y se recargo:5filas reales y fixtureVisible=false. Ninguna respuesta sintentica permanece, no se creo ni reparo correspondencia alguna.

Pendiente imprescindible: lectura en la nueva pantalla con sesion tracker real. Autorizacion y rechazos de escritura2B se reutilizan; no se repiten pruebas de seguridad ya acreditadas. NO-GO temporal para cierre2C hasta completar ese paso. Diagnostico2D preparado sin implementacion. No SQL remoto, main, DEMO, Produccion ni promocion.

## Tracker real y cierre final

Chrome normal, sesion real pmunoz02@gmail.com, actor49715346-0f7b-4f81-9286-c27000263c0b verificado antes de consultar. Mismo frontend main-BkHf5w4n.js del deployment correctivo. GET /api/geofences?action=list&onlyActive=false&orgId=ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a200 devuelve exclusivamente QuitoA0504daca-3d69-4175-985d-179ed71a874b, activa/default y source4b596338-3d47-4ed7-b50d-056f2e202646. GET /api/geocercas del mismo org200 devuelve solo esa fuente legacy4b596338-3d47-4ed7-b50d-056f2e202646. No se expone A1/E/QuitoA1 ni el piloto inactivo; tampoco aparece el fixture temporal retirado.

El catalogo administrativo /geocercas no se abre como tracker: redirige /tracker-gps. Se verifico src/App.jsx, TRACKER_BLOCKED_PATH_PREFIXES y TrackerRoleGuard: la prohibicion previa incluye /geocercas, /geocerca y /geofences. Se conserva esa autorizacion, sin ampliar rutas/roles para lograr una prueba. No se declara que el tracker vea la pantalla administrativa; se acredita rechazo UI existente y lectura API autorizada. Se volvio a Inicio sin aceptar permisos ni iniciar una prueba GPS. La UI Inicio vuelve a la org default28b86... durante inicializacion; los GET anteriores utilizan org explicita pruebatugeo y se verifico org_id de cada resultado. La persistencia del selector global sigue siendo el pendiente ya descrito, no se declara corregida.

Se reutilizan los rechazos reales403 de escrituras tracker y acceso entre orgs de2B.5C, sin repetir POST negativos ni modificar su mecanismo. API/RPC/RLS/SQL de autorizacion y escritura sin cambios2C. En esta fase no se ejecutaron consultas SQL remotas ni reparaciones.

**GO para cerrar2C (migracion de lectura de /geocercas) y avanzar2D**. Administracion real, catalogo canonico, identidad/deduplicacion, estados/mapa, circulos historicos y edicion exacta del piloto correctos. Legacy sin vinculo comprobada con fixture temporal de transporte en el frontend desplegado, no mediante una fila historica remota: distincion conservada como limite de evidencia. Ninguna inferencia de vinculo por nombre/UUID accidental. La unica escritura real de2C.2 fue descripcion del piloto sintetico, manteniendo geometria/UUID/inactividad.

224/224 pruebas afectadas y build exit0 acreditados; no se repiten suites completas ni pruebas manuales ajenas para cerrar DOCS. No es cierre de toda la Fase2 ni validacion Android/Produccion. Limites de listados sin cursor/snapshot y selector global conservados de2C.1. El siguiente alcance propuesto es [diagnostico2D](2026-12-28-evolution-2d-initial-diagnosis.md), sin implementacion aun. Rama exclusivamente preview; no main, DEMO, promocion ni activacion de automatizacion permanente.
