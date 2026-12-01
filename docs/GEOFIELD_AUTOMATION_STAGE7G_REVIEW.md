# Fase 7G — Ejecución manual desde el historial

2026-12-01. Interfaz Preview, sin SQL nuevo. Reutiliza POST /api/automation-worker y permisos/lease/límites7C–7D.

El detalle de una solicitud aún no ejecutada o ready permite iniciar explícitamente el trabajador. Conserva su operación en sessionStorage antes de enviar; doble clic bloqueado. Respuesta incierta conserva la misma operación, incluso al reabrir el detalle de una reserva con operación local. No se crean identificadores nuevos por timeout. Se verifica estrictamente identidad, job, operación y manifiesto público antes de consultar de nuevo el estado/archivo por las API7E. La descarga sigue separada y comprueba SHA256.

Cambio de usuario/organización/job desmonta, aborta y descarta respuesta tardía. Denegación401/403 retira historial/detalle. Si no se puede guardar la operación no envía. Deadline cliente65s cubre lectura JSON y comprobación; no reintento automático. El trabajador mantiene45s, reservas e intentos máximos3 ya implementados en servidor. Sin tokens/rutas privadas en interfaz.

Alcance: iniciar y reconciliar la misma ejecución. No permite iniciar desde succeeded/failed/cancelled/conflict/exhausted/retry_wait ni genera un nuevo intento después de un fallo conocido. La administración de nuevos intentos y cancelación requiere entrega posterior. sessionStorage conserva identificadores en la pestaña, sin prometer recuperación tras cerrarla. Sin cron/programación ni entregas externas.

243 pruebas aprobadas en10 archivos, incluidas incertidumbre/reserva, almacenamiento, revocación, identidad tardía, estados terminales, respuesta de otro job/operación y timeout sin repetición automática. Build Vite2630 módulos aprobado, advertencias conocidas de bundle/Browserslist. Textos ES/EN/FR. Publicada en Preview, runtime fef44369e4acf2609e450d33d47404bb5491b5eb, Vercel success. Piloto Chrome owner de Test Limite Org: solicitud7F42a0dfd8-455b-45d3-a17b-04dfdb6b8a41 pasa de aún no ejecutada a succeeded,1/3 intentos. CSV2041 bytes descargado con SHA256 a6229f8a11d1da27b379029418618c42c6a4e03eff6db3a6161077529f673ec7 coincidente en manifiesto, WebCrypto y archivo local. Botón de iniciar desaparece al confirmar. No nueva solicitud, SQL ni Producción. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7G_WEB_PILOT.json.

