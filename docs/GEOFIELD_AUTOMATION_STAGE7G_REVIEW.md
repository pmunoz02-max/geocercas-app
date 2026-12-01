# Fase 7G — Ejecución manual desde el historial

2026-12-01. Interfaz Preview, sin SQL nuevo. Reutiliza POST /api/automation-worker y permisos/lease/límites7C–7D.

El detalle de una solicitud aún no ejecutada o ready permite iniciar explícitamente el trabajador. Conserva su operación en sessionStorage antes de enviar; doble clic bloqueado. Respuesta incierta conserva la misma operación, incluso al reabrir el detalle de una reserva con operación local. No se crean identificadores nuevos por timeout. Se verifica estrictamente identidad, job, operación y manifiesto público antes de consultar de nuevo el estado/archivo por las API7E. La descarga sigue separada y comprueba SHA256.

Cambio de usuario/organización/job desmonta, aborta y descarta respuesta tardía. Denegación401/403 retira historial/detalle. Si no se puede guardar la operación no envía. Deadline cliente65s cubre lectura JSON y comprobación; no reintento automático. El trabajador mantiene45s, reservas e intentos máximos3 ya implementados en servidor. Sin tokens/rutas privadas en interfaz.

Alcance: iniciar y reconciliar la misma ejecución. No permite iniciar desde succeeded/failed/cancelled/conflict/exhausted/retry_wait ni genera un nuevo intento después de un fallo conocido. La administración de nuevos intentos y cancelación requiere entrega posterior. sessionStorage conserva identificadores en la pestaña, sin prometer recuperación tras cerrarla. Sin cron/programación ni entregas externas.

243 pruebas aprobadas en10 archivos, incluidas incertidumbre/reserva, almacenamiento, revocación, identidad tardía, estados terminales, respuesta de otro job/operación y timeout sin repetición automática. Build Vite2630 módulos aprobado, advertencias conocidas de bundle/Browserslist. Textos ES/EN/FR. Piloto web pendiente de cierre.
