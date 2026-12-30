# Evolution Fase 5 - primer bloque local

## Alcance y estado

Implementacion local exclusiva de la rama preview, basada en el cierre de Fase 4 y en read_tracking_latest_preview ya instalada. Sin consultas SQL remotas, migraciones, escrituras de datos, commit, push ni deploy. No se ha realizado un piloto remoto ni se declara certificacion Android. Produccion/main/DEMO no utilizados.

## Lectura GPS administrativa

Nueva ruta GET /api/auth?route=tracking-latest, limitada por VERCEL_ENV=preview y el proyecto mujwsfhkocsuuahlrssn. Identidad obtenida del contexto autenticado; requiere manager y coincidencia con x-gps-user. Runtime tracker rechazado. Solo invoca read_tracking_latest_preview con actor/org verificados, pagina fija de 500 usuarios y cursor UUID. La RPC instalada vuelve a verificar organizacion activa y doble membresia. Errores publicos seguros y respuestas privadas sin cache.

Cliente paginado acotado: hasta 20 paginas/10000 trackers, plazo total de 25 segundos, hasta 16 lecturas distintas en curso; comparte exclusivamente solicitudes simultaneas con el mismo usuario, token, rol y organizacion. Sin cache de resultados terminados. Valida identidad, tenant, orden creciente, duplicados, coordenadas, fechas y continuidad del cursor antes de entregar resultados. Cambiar usuario, token, rol u organizacion descarta la lectura. Fallo, denegacion o limite agotado no entrega un conjunto parcial como completo y no inicia una lectura alternativa.

TrackerDashboard usa el lector para ultimas posiciones administrativas en Preview/local. La proyeccion temporal filtra despues la ultima posicion por tracker; no usa un limite global de observaciones. La lectura legitima del tracker conserva su via existente y RLS. No se cambia la consulta de recorridos historicos ni realtime. Las representaciones legacy existentes solo pueden usarse tras una lectura canonica autorizada, nunca como recuperacion de un rechazo administrativo. No se modifican posiciones, timestamps, recibos o proyecciones persistidas.

Limite contractual existente: cada pagina tiene su propio snapshot_at; no es una transaccion unica entre paginas. La consulta devuelve ultimas posiciones de usuarios elegibles al leer cada pagina, no una certificacion historica de todas las membresias a un instante congelado. No se promete lo que la RPC no ofrece y no se requiere SQL nuevo para este bloque.

## Derechos y mediciones

PlanUsagePanel muestra por separado plan_code, max_trackers y max_geocercas derivados de org_entitlements/org_entitlements+org_billing mediante el hook existente. Una fuente fallback, un tenant distinto, un error o una carga pendiente se presenta como derechos sin verificar. No se convierten las propuestas comerciales en permisos ni se modifican los controles actuales del hook. Los limites efectivos respetan la fuente servidor existente, incluidos overrides que esa fuente ya aplica.

El selector de planes sigue siendo comparacion informativa. No se cambian precios, productos, IDs, checkout, webhooks, suscripciones ni el proveedor seleccionado. Dodo y Paddle conservan su configuracion y flujo.

La API de consumo existente conserva su contrato. La presentacion distingue medicion, desconocido y alcance parcial: registros cubren las seis fuentes confirmadas instrumentadas; almacenamiento cubre managed_work_files_v1, no todos los bytes del proveedor. No se muestra una suma parcial cuando faltan tamanos: sigue desconocida. GPS y transferencia siguen sin medicion/null, nunca cero inferido. El estado del plan es una lectura actual separada del corte de consumo, no un snapshot comercial historico.

CSV version 2: conserva las columnas originales en su orden y agrega coverage_status y measurement_scope, derechos efectivos separados del plan de referencia y estado unknown si no se verificaron. Mantiene enteros exactos y periodos originales. El CSV es informativo, no un recibo firmado ni una autorizacion de escritura.

## Archivos

- api/auth/index.js y server/operations/tracking-latest-api.js: ruta administrativa de lectura.
- lib/tracking-latest.js: contrato compartido de pagina.
- src/lib/gpsAdminLatestReader.js y src/pages/TrackerDashboard.jsx: consumidor paginado aislado.
- src/lib/planUsageScope.js, src/components/PlanUsagePanel.jsx y src/lib/planUsageCsv.js: derechos y alcance comunes para pantalla/exportacion.
- src/test/phase5-local.test.js, phase5-usage-panel.test.jsx y plan-usage-csv.test.js: regresiones focalizadas.

## Dependencias y seguridad conservadas

No requiere SQL nuevo: reutiliza el lector/indice 4B y las fuentes comerciales ya existentes. Sin service_role en el navegador, nuevas vias de insercion o fallback privilegiado. El guard GPS de personas y el contrato permanente antirreintentos no se modifican. 3B, retencion y archivo permanecen apagados: no se cambia ningun flag, politica, job o manifiesto. No se repitieron auditorias anteriores.

## Verificacion

104/104 pruebas focalizadas, nueve suites, exit 0. Incluyen paginacion de 501 trackers, aislamiento por tenant/actor, cambio de rol/sesion durante solicitudes compartidas, cursores repetidos, respuesta corrupta, rechazo runtime/revocacion, fallos de dependencia saneados, derechos efectivos frente a fallback, mediciones desconocidas/parciales, CSV exacto y ES/EN/FR. Se reutilizan suites de lectura GPS, router y planes/Paddle.

npm run build: exit 0. Avisos existentes de tamano de chunks, Browserslist y configuracion esbuild/oxc no impiden compilar. Sin actualizacion de dependencias fuera del alcance.

GO local para revisar/publicar este bloque cuando se autorice. NO se declara despliegue ni verificacion funcional remota. Siguiente etapa de Fase 5: decidir los limites/derechos adicionales realmente faltantes y presentar cualquier contrato SQL transaccional necesario antes de introducir bloqueos. Sin activacion automatica de tarifas, limites, retencion o archivo.
