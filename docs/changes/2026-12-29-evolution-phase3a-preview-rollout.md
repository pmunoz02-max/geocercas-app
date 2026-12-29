# Evolution Fase 3A — Publicación Preview y piloto breve

## Publicación verificada
- Rama exclusiva preview, commit b864286e7f39c7c103966b0cb6e56f326f3b6fbd, push origin/preview correcto.
- Vercel Preview Ready verificado en la sesión existente de Chrome, listado filtrado por preview y ambiente Preview. Deploy 4dtMrwvkCjGiiyWY3xeMSZjgsw45; dominio geocercas-app-v3-fot6wu20b-pietros-projects-338208c7.vercel.app. Enlace de commit en Vercel coincide con SHA completo.
- Evidencia UI: https://vercel.com/pietros-projects-338208c7/geocercas-app-v3/4dtMrwvkCjGiiyWY3xeMSZjgsw45
- La consulta automatizada de Vercel no pudo autenticarse (token local caducado); se reutilizó la sesión web, sin crear credenciales ni modificar configuración.
- Certificación local publicada: 159/159 pruebas afectadas y build exit 0, sin repetirlas después de un commit sin cambios funcionales adicionales.

## Prueba funcional real en Chrome
GeoField Preview abierto con pruebatugeo@gmail.com en pruebatugeo. Se confirmó carga del frontend publicado (script main-PSxIf93I.js). Panel /dashboard: mapa, tabla GPS y estados históricos visibles; tres trackers, ninguno online, un registro con coordenadas/hora histórica y otros sin posición. No se interpreta esa historia como actividad actual.

POST real /api/send-position con muestra sintética, sin credencial runtime: HTTP 401, {ok:false,error:missing_bearer_token}. Prueba correcta del rechazo, no de almacenamiento. No se envió ubicación real ni se crearon posiciones/asignaciones o sesiones.

La sesión administrativa no contiene tracker_access_token ni tracker_runtime_token en localStorage/sessionStorage. No se usa un token de propietario como token runtime, ni se crea una sesión o se cambia de identidad para evitar ese requisito. Se solicitó al usuario sesión tracker o móvil con sesión GPS existente.

## Gate pendiente
GO de publicación y lectura/rechazo seguro. **NO-GO para declarar piloto positivo de captura/reintento**, pendiente de un tracker autorizado y asignación vigente. No se ha probado aún que una muestra nueva conserve timestamp/precisión/UUID en el servidor desplegado. La prueba positiva debe ser breve y reutilizar el mismo UUID al reenviar; sin SQL remoto ni alterar posiciones anteriores.

La implementación de 3B queda pendiente del piloto positivo, según la condición del usuario. Sus tres pendientes siguen agrupados en EVOLUTION_PHASE3_GPS_EVENTS_PROPOSAL.md. No se ha generado una migración nueva ni se publica 3B. Docker requiere ejecución autorizada para acceder a su pipe local; no se ha abierto ni ejecutado SQL remoto para suplir un laboratorio local.

## Límites
Sin Producción, main, DEMO, promoción ni activación permanente. Esta actualización documental queda local, sin nuevo commit/push por sí misma; el único commit publicado en este paso es 3A.


## Reanudación con ventana tracker disponible
Se encontró una ventana incógnita de Chrome con pmunoz02@gmail.com y rol TRACKER, distinta de la ventana administrativa normal. Al observarla, la organización seleccionada era 28b86cea-e91d-4926-8770-755fbc31a5d1, no pruebatugeo. Se intentó seleccionar pruebatugeo por la interfaz, pero no se acreditó cambio efectivo; no se presupone el scope deseado. Al abrir el enlace Tracker existente (/tracker-gps), la pantalla mostró «Sesión de seguimiento no disponible», «No se están enviando posiciones» y «Seguimiento detenido».

Comprobación acotada en consola de esa misma ventana: presencia de tracker_access_token/tracker_runtime_token en localStorage/sessionStorage=false; tracker_org_id=null. No se imprimieron credenciales, no se crearon sesiones y no se accedió a otras organizaciones por API. No hubo POST de posiciones ni consulta SQL remota en esta reanudación.

El usuario refiere seguimiento activo, que puede corresponder al móvil u otra ventana. Se solicitó identificar ese dispositivo/sesión. El piloto positivo y la condición para implementar 3B siguen pendientes; no se concluye duplicación ni fallo de persistencia por esta falta de contexto GPS. No se repitieron tests, build o verificación de deployment ya acreditados.

Registro UTC: 2026-12-29T14:57:12.027723+00:00


## Autorización posterior de desarrollo local
El usuario autorizó diagnosticar la causa operativa y avanzar localmente con 3B sin declarar certificado 3A. [Diagnóstico y pasos](2026-12-29-gps-runtime-operational-diagnosis.md). [3B local](2026-12-29-evolution-phase3b-local.md), sin SQL remoto ni publicación. La condición previa de esperar al piloto positivo para cualquier desarrollo local queda sustituida por esta autorización; no cambia el resultado del piloto real pendiente.
