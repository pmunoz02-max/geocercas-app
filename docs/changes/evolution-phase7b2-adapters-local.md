# Evolution 7B.2 — Adaptadores GPS y geocercas consolidados en local

## Resultado y alcance

GO local, pendiente de aprobación para publicar. Base preview 9af77a96cb94c4f7ec7702ce1472c556dd94ffa3; 7B.1 cerrado tras piloto tracker real y evidencias administrativas anteriores. No commit, push, deploy, SQL remoto o retirada de datos/APIs/tablas. No se repiten las 219 pruebas de 7B.1.

## Duplicaciones demostradas y cambios

| Antes | Consolidación local | Diferencias preservadas |
|---|---|---|
| gpsLatestReader y gpsAdminLatestReader mantenían cada uno mapa de promesas, liberación y copia de resultados | Nuevo gpsReadPool.js compartido, un registro privado por lector, solo solicitudes en curso | Snapshot limitado sigue RLS/DB y parámetros exactos; administración sigue API 4B y paginación completa. No comparten registros entre lectores ni intercambian autoridades. |
| geofencesApi y geocercasApi repetían cabeceras JSON, parseo, construcción de errores y serialización | Nuevo geofenceClient.js con transporte mecánico común | Canónico conserva bearer SDK obligatorio y X-Api-Version propio; legacy conserva cookie y su versión. Ningún fallback entre modelos ante rechazo/error. |
| Ambos clientes repetían clonado y exclusión de campos server-owned | Función común stripGeofenceServerFields | Cada API mantiene su conjunto original de exclusiones; no homogeneiza payloads, identidades o contratos de escritura. |

Archivos funcionales modificados: src/lib/gpsLatestReader.js, gpsAdminLatestReader.js, geofencesApi.js y geocercasApi.js. Dos helpers nuevos: src/lib/gpsReadPool.js y geofenceClient.js. Sin cambios en api/, server/, supabase/, contexto de identidad, tablas, cuotas, contratos RPC, rutas o consumidores públicos.

## Garantías conservadas

- GPS snapshot: mismo límite 1–1000, org explícita, filtros y columnas, orden recorded_at, validación y texto temporal original. Sin identidad no comparte lecturas. Al llenarse el registro mantiene lecturas independientes sin cachearlas, como antes.
- GPS administrativo: mismo actor/token/rol/org, hasta 20 páginas, cursor validado por trackingPage, hasta 16 lecturas distintas, plazo total 25 s y respuesta máxima 1 MB por página. No devuelve parcial como completo; 403 no activa lectura alternativa. Arranque HTTP inmediato y consulta DB diferida conservados.
- Compartición solo durante ejecución; no caché de resultados o errores terminados. Cada consumidor revalida contexto y recibe sus propias copias de filas. Sin persistencia, logs de claves/tokens/coordenadas, escritura o reintento automático.
- Geocercas: firmas exportadas, URLs, orgId, UUID, source explícito, geometría/círculos, estados, filtros onlyActive y límites de consulta intactos. No vincula por nombre ni transforma UUID o fechas.
- Escrituras no cambian semántica: siguen sus endpoints y contrato transaccional instalado. Se comprueba con solicitudes simuladas que cabeceras, cuerpo, campos excluidos y retornos son equivalentes. No se ejecuta ninguna escritura real.
- Conservado el contrato HTTP existente: status/code/outcome/automatic_retry y resultado null de JSON vacío/inválido satisfactorio en estos adaptadores compatibles. El catálogo estricto 2C conserva su validación/completitud propia, sin sustituirlo por un cliente permisivo.
- No se retiran servicios antiguos con uso incierto ni geocercasCatalog.js. No se alteran historia/realtime, send-position, guard territorial, recibos, antirreintentos, colas offline ni Android. Este bloque no decide una futura sustitución de tracker_positions.

## Pruebas y build

**105/105**, ocho suites, exit 0, 11.26 s. Nuevas pruebas de helpers y equivalencia de APIs; regresiones existentes afectadas sin modificar expectativas. Cubren aislamiento, concurrencia y liberación, límites de registro, cambio de identidad/token/rol, preservación temporal/UUID, denegación sin fallback, páginas y 501 trackers, geometrías/históricos/legacy sin vínculo y errores de cuota/clientes.

~~~text
npm test -- src/test/gps-read-pool.evolution7b2.test.js src/test/geofence-adapters.evolution7b2.test.js src/test/gps-lifecycle-latest-reader.test.js src/test/phase5-local.test.js src/test/geofence-error-clients.evolution2b5b-fix02.test.js src/test/geocercas-catalog.evolution2c1.test.js src/test/geofence-detail.evolution2e.test.js src/components/geocercas/NuevaGeocerca.test.jsx
~~~

Build: PowerShell $env:VERCEL_ENV='preview'; npm run build — **exit 0**, 2.848 módulos, 7.59 s. Helpers compartidos incluidos en el bundle. Advertencias previas de Browserslist y opciones esbuild/oxc, no bloqueantes. Vite describe su modo de compilación como production; es salida local Preview, sin publicar ni acceder a Producción.

## Documentación, límites y recuperación

ROADMAP, PROGRESS e inventario actualizados; cierre 7B.1 local documentado sin repetir pilotos certificados. Árbol conserva el trabajo pendiente de documentación de la publicación anterior. Sin pruebas manuales de 7B.2 desplegado porque este bloque no se publica.

Recuperación previa a publicación: descartar únicamente el diff aprobado de los cuatro adaptadores y sus dos helpers, preservando otras modificaciones/documentación; no requiere rollback SQL ni limpiar almacenamiento. Una publicación posterior requiere autorización separada. No se afirma mejora de coste o volumen de consultas medida: se elimina duplicación de mantenimiento y se conservan límites existentes.

3B, retención y archivo mantienen OFF según cierre vigente, sin consulta ni cambio de flags remotos. Producción/main/DEMO intactos. Fases 1–6 y 7B.1 cerradas; Fase 7 sigue abierta, sin aprobar retirada de tablas/APIs/datos.
