# Evolution 2C.2 - Piloto Preview en curso

Exclusivamente preview. Paquete aprobado2C.1 publicado:2d64f327a2b01b81e5ff726c0fb291f4da7af92f. Deployment dpl_36CTeB4mBDjSPZsBMc5GFi4a8Lpx, target Preview, READY, branchpreview y SHA exacto verificados por CLI. URL geocercas-app-v3-gnaijpum1-pietros-projects-338208c7.vercel.app. Sin SQL remoto ni reparaciones.

## Evidencias administrativas reales

Chrome real owner pruebatugeo@gmail.com, org ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a. Se cerro la unica pestaña GeoField y se reabrio con conexion por aviso SW de actualizacion; sin borrar datos. Frontend nuevo /geocercas carga asset main-ADMHghlJ.js y la lista nueva.

GET autenticados /api/geofences y /api/geocercas200. Catalogo canonico5filas, legacy3filas: las tres tienen source_geocerca_id explicito/unico; UI5identidades canonicas, sin duplicacion. Incluye PILOTO_EVOLUTION_2B5B_FIX02_01 inactiva fca81784-5065-44ea-bf6e-979456591041. Mapa5pathsSVG; seleccion exclusiva del piloto muestra solo esa geometria. Geometrias Polygon/MultiPolygon/FeatureCollection autorizadas conservadas. No hay legacy sin vinculo en pruebatugeo; tampoco hay legacy en las otras dos org administrativas autorizadas consultadas. La rama legacy huerfana tiene regresiones locales acreditadas, no un caso real remoto inventado. No se rompen vinculos ni se repara DB para crear uno.

POST update limitado a descripcion de la geocerca sintetica inactiva: HTTP200, recibo contract_version1/kind geofence_write_result, mode updated, actor e0075bde-e518-4898-aabe-c34ecc3deb29/org/id exactos. Geometria identica y active=false preservado, updated_at2026-12-28T21:16:12.874005Z. No otras escrituras ni activacion del piloto; contratos2B intactos.

## Ajuste material en lectura

GET autorizado de Test Limite Org /api/geofences?action=get id2c7c6765-e1a3-49ab-b260-ffe4274bd0ed200: circulo historico inactivo con geojson FeatureCollection, una Feature Polygon aproximada y properties.shape=circle, center y radius_m1500. El adaptador2C.1 priorizaba la geometria Polygon sin interpretar los metadatos explicitos de circulo. Correccion acotada de representacion: Feature/coleccion de una sola Feature explicitamente marcada con centro/radio validos se dibuja L.Circle; nunca se infiere por nombre ni se colapsa una coleccion mixta. Payload/geometria almacenada no cambian. Pendiente publicar/verificar correccion y lectura tracker antes de GO final.

Correccion local:224/224 pruebas afectadas (7archivos), build exit0,2825modulos,10.74s. Cinco nuevas regresiones para circulos historicos/metadata incompleta/colecciones mixtas y L.Circle real. No se alteraron las pruebas anteriores. API de escritura y autorizacion2B sin cambios. Pendiente verificacion de deployment correctivo.
