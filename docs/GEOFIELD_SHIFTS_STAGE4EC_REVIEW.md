# 4E-C: entrada/salida web y cola durable

2026-12-10 — Cierre4E-C autorizado y ejecutado exclusivamente en Test Limite Org de Preview mujwsfhkocsuuahlrssn. Jornada sintética cancelada/version3 mediante RPC existente, operación6a203053-1576-481d-bf02-43ad27d15b38, un evento de cancelación. Dos recibos íntegros: SHA256 de toda la historia idéntico antes/después95c88c634edec36d45d114644cfeb7424c2ad40eb8f2df2bf0e7fdd81f46165a. Ubicación unavailable/coordenadas nulas conservadas. Piloto4E-C web funcional y cierre completados. Primera transmisión Unicode falló en guardia de título sin efectos; lectura exacta JSON-ASCII permitió ejecución intacta. Sin nuevos permisos, APK, borrados, automatización permanente ni Producción. Evidencia privada outputs/GEOFIELD_SHIFTS_STAGE4EC_PILOT_CLOSED.json. Android, reapertura offline garantizada y contraste físico4D continúan pendientes; costos comerciales diferidos.

2026-12-10 — Piloto web tracker4E-C funcional aprobado en Test Limite Org de Preview: entrada online confirmada, salida offline persistida, mismo UUID tras reconexión/recarga y confirmación manual; dos recibos sin duplicados ni ubicación, pendientes0 y conexión restaurada. Corregida selección local de organización en /fichajes, commit9da1995 publicado/Ready,17 pruebas y build aprobados. Cierre del plan de prueba rechazado por revisión automática por falta de autorización explícita: sigue publicado/version2, dos recibos intactos y cero eventos de cancelación. Operación exacta preparada en outputs/GEOFIELD_SHIFTS_STAGE4EC_PILOT_CLOSE_REVIEW.sql. Evidencia privada outputs/GEOFIELD_SHIFTS_STAGE4EC_WEB_PILOT_RESULT.json. Web funcional verificada; cierre piloto pendiente, Android/reapertura offline y contraste físico4D siguen pendientes. Costos comerciales diferidos hasta clientes reales.

Preparación local del 4 de diciembre de 2026. SQL 4E-A/4E-B ya aplicados en Preview mujwsfhkocsuuahlrssn. SQL de lectura 4E-C, publicación y piloto autenticado todavía pendientes de autorización/verificación. No declara Fase4 completa.

## Interfaz y alcance

Ruta /fichajes, pestaña Fichajes para owner/admin/tracker con sesión web de Preview. ES/EN/FR. Muestra únicamente jornadas propias publicadas y vigentes, zona horaria planificada y horas declaradas/recepción separadas. Entrada y salida son declaraciones: no acreditan asistencia ni horas trabajadas. Ubicación opcional, solicitada solo por botón; se descartan callbacks de una jornada anterior y puntos de más de60s requieren recaptura o elección explícita sin ubicación. No interpreta movimiento GPS como caminar, trabajo o inactividad; soporte de flotas conservado.

No hay APK ni interfaz runtime Android nueva en4E-C. API4E-B conserva soporte runtime. El navegador móvil puede usar la ruta web; la integración nativa queda pendiente.

## Cola local y recuperación

IndexedDB geofield-shift-captures-v1 separa organización/usuario. Preparación explícita con conexión, vigente siete días según reloj local, nunca sustituye permisos del servidor. Hasta2000 planes propios, paginados100 por consulta; si se supera el límite o falla una página, no se reemplaza por una lista parcial.

Un UUID y cuerpo inmutable se guardan antes de enviar. Índice único por identidad/jornada/tipo evita duplicados entre pestañas. Sin almacenamiento durable no se envía. Recuperación GET por UUID antes de POST; solo404 permite reenviar exactamente el mismo cuerpo. Confirmación validada y persistida atómicamente con el recibo. Tiempo límite, desconexión,401/403/409/422/503 conservan el pendiente; sin reenvío automático al recuperar conexión. Sin cambio silencioso de identidad, hora o versión. Una revocación bloquea nuevas capturas y conserva recuperación explícita.

Cerrar y abrir la página vuelve a leer registros persistidos. **Para capturar sin red se debe mantener la página abierta: no se entrega aquí una nueva carcasa/service worker que garantice reapertura offline.** La preparación y los registros son cosas distintas. Cierre de sesión retira preparación y conserva pendientes, confirmados y archivados. Archivo requiere revisión explícita; retiene cuerpo y no cancela una petición ya recibida por el servidor. Confirmar tampoco borra. Exportación JSON individual disponible.

Usar dispositivo de confianza: datos locales no cifrados por esta función; incluyen ubicación cuando se declara. Borrar datos del navegador o desinstalar puede eliminarlos. No se almacenan tokens en esta cola. No se calculan ausencias, retrasos, descansos, varias parejas o nómina.

## SQL revisable

20261204180406_shifts_capture_stage4ec_preview.sql agrega solo list_shift_capture_plans, lectura de planes propios con capture_authorize existente, identidad actual y snapshot publicado coincidentes, persona/orden/participación vigentes. Owner/admin también reciben solo sus propios planes. RPC EXECUTE exclusivo service_role, search_path vacío, timeouts y paginación UUID100+1. Sin tabla nueva, escritura, habilitación, usuarios ni ampliación de roles cliente. API GET mode=plans valida respuesta y actor.

Rollback separado elimina solo esta RPC; conserva4E-A/B y recibos. Requiere autorización separada si fuera necesario. Copia exacta revisable en outputs/GEOFIELD_SHIFTS_STAGE4EC_REVIEW.sql; SHA256 F2491E28E9B3D7340F96CD088C2C83E644994D106B0C88800176C0EB1DD25AB2. Verificar antes de aplicar exclusivamente Preview.

## Evidencia local

53 controles PostgreSQL locales:45 de4E-B más8 de planes propios, identidad/roles/vigencia, módulo apagado, paginación107 filas y denegaciones reales anon/authenticated. Contenedor aislado sin red; base temporal eliminada. No equivale a ejecución en Preview.

81 pruebas JS de API/interfaz/cola/logout y regresión de formularios/incidencias aprobadas:80 iniciales, más una prueba de callback de ubicación tardío con repetición focalizada9/9. Build Vite aprobado; avisos existentes de tamaño/Browserslist. Revisión visual Chrome con datos y transporte sintéticos: preparación, entrada, salida y traducción francesa, sin consultas Preview ni ubicación real. No equivale a piloto autenticado. Evidencia SQL local outputs/GEOFIELD_SHIFTS_STAGE4EC_LOCAL.json.

## Piloto pendiente y acotado

Después de autorizar SQL exacto y commit de entrega: verificar RPC/grants, despliegue y sesión real. Solo Test Limite Org en Preview, una jornada de prueba identificada PILOTO4E-C para P M existente, sin nuevos usuarios/permisos. Capturas con ubicación unavailable (sin enviar posición precisa). Verificar entrada con conexión, salida guardada sin red, persistencia tras recarga con conexión, recuperación por mismo UUID, dos recibos y cero duplicados. Cancelar al finalizar únicamente el plan de prueba, conservando capturas/auditoría. Si la sesión tracker requiere intervención, pedir acceso en ese punto. Ningún dato de producción.

Costos comerciales, atribución por cliente y conciliación se retoman con clientes reales y período representativo. Piloto físico4D permanece diferido. Sin automatización permanente ni cambios de facturación.


## Estado remoto y corrección de transporte

SQL4E-C autorizado/aplicado como20261204220851 y commitfa8de9c desplegado Ready en Preview. Una jornada PILOTO4E-C publicada para P M en Test Limite Org, sin capturas ni ubicación. La lectura inicial HTTP detectó GET400 por Content-Type JSON sin cuerpo; consultas sin credenciales válidas aislaron la causa, RPC propia funciona. Corrección: declarar Content-Type solo para POST, conservando validación estricta del servidor.67 pruebas focalizadas y build aprobados. Corrección de transporte preparada localmente; publicación adicional y piloto de capturas todavía pendientes. Evidencia privada outputs/GEOFIELD_SHIFTS_STAGE4EC_APPLIED.md.
