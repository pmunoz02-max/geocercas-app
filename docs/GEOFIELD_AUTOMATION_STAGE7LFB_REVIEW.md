# 7L-F-B — Ejecutor transaccional privado

2026-12-03, America/Guayaquil. SQL autorizado, aplicado y verificado en Preview mujwsfhkocsuuahlrssn; ver cierre al final. Sin cron, endpoint HTTP, configuración inicial, organizaciones admitidas ni nueva delegación.

## Resultado y alcance

run_tick() procesa una sola organización y una página por transacción. Invoca el escritor delegado existente, usa el plan durable y sus UUID por candidata, materializa lo permitido y completa el ciclo. Tick, efectos, journals y cursores confirman juntos. Un error de efecto revierte el subbloque completo; fuera de él queda un tick normalizado de fallo y el bloqueo cuando corresponde. Un error en ese registro final revierte toda la sentencia, no deja efectos huérfanos.

Recuperación por read_tick(slot) o repetición del mismo minuto: devuelve el tick confirmado, sin repetir efectos. Slot único y advisory lock global no bloqueante impiden dos ejecuciones concurrentes. busy es una respuesta transitoria sin recibo, no un éxito ni una nueva reserva. Sin configuración efectiva devuelve disabled y no agrega ticks de inactividad.

Una reserva o ciclo running previo, aunque esté caducado, provoca needs_attention y bloqueo de esa organización. No lo reclama, detiene ni sustituye silenciosamente; la resolución supervisada existente sigue siendo necesaria.

## Identidad: cambio explícito de dos helpers compartidos

El sistema anterior exige request.jwt.claims.role=service_role en require_actor y require_recurrence_reader. Se conserva ese camino HTTP y sus comprobaciones originales de organización activa y membresía owner/admin vigente en ambos catálogos.

Se añade una alternativa interna solamente cuando session_user Y current_user son postgres y coinciden contexto privado de organización/delegado y geofield.project_ref=mujwsfhkocsuuahlrssn. El ejecutor no escribe request.jwt.claims ni fabrica un JWT. Obtiene el delegado de la política actual, establece contexto acotado durante la transacción y restaura los valores anteriores al salir. Los errores revertidos tampoco filtran el contexto.

session_user permite distinguir una conexión directa de infraestructura de una función SECURITY DEFINER invocada desde la sesión de API. La prueba local de gateway con GUC falsificados confirma el rechazo aun entrando a un wrapper definer. Los roles de API no tienen USAGE del esquema ni EXECUTE sobre los helpers. No se crean usuarios, roles ni credenciales remotos.

El identificador de proyecto es una declaración explícita de infraestructura, no una prueba criptográfica de identidad del servidor: la aplicación y el futuro job deben verificarse contra el proyecto Preview por el operador autorizado. Ausente o distinto falla cerrado. Tampoco se afirma aislamiento frente a postgres, que ya es un operador privilegiado.

Solo cambian cuatro definiciones existentes: los dos helpers de identidad y guard_config/guard_tick de A. El resto se conserva. El SQL exige las cuatro huellas previas esperadas normalizando únicamente CRLF→LF; se verificaron coincidentes local/remoto. Cualquier otra divergencia detiene la preparación.

## Límites y configuración

- Entrada directa exige statement_timeout entre1 y15000ms y lock_timeout entre1 y2000ms, configurados antes de la sentencia. No depende de intentar imponer un timeout efectivo desde dentro de la función. El futuro cron deberá incluirlos en su comando y probar su identidad real.
- Inicialización global deshabilitada y organización no admitida, obligatorias por trigger. Sin filas iniciales; la migración exige base A completamente vacía.
- Control global y admisión mantienen vencimientos de hasta30min. Renovar ventana o cambiar límites exige primero deshabilitar/desadmitir. Cada ventana global nueva recibe un pilot_id generado por el servidor.
- Hasta2 ciclos confirmados y1 materialización total por piloto global; también límites por organización, sin reiniciarlos al alternar habilitación. Una renovación explícita crea otro piloto y no reinicia la rotación de reglas. No son límites de disponibilidad comercial general.
- Intervalo, cuota de hora móvil, presupuesto de día UTC, actor, generación y corte siguen aplicándose mediante 7L-D-B. No se copian esas comprobaciones a contadores del navegador.
- Si una página excede el presupuesto restante, se revierte adquisición y cursor y se registra pilot_effect_budget. No se procesa un subconjunto ni se salta esa página para gastar el resto en otra.
- El agotamiento del presupuesto global detiene nuevas adquisiciones, incluso páginas vacías en modo con presupuesto positivo ya agotado. No se garantiza atender todas las ventanas futuras.

Se añaden pilot_id y límites globales al control, y pilot_id/control_version/organization_version al tick para identificar su contexto de ejecución. Los límites diarios anteriores no se reinician por renovar la ventana piloto. Un contador de fallo o bloqueo conserva auditoría por versión de admisión.

## Concurrencia, cortes y fallos

El lock global del ejecutor precede control compartido y admisión; ninguna ruta web toma ese lock. Los efectos conservan el orden heredado actor/membresía → política → operación → ciclo → efecto. Cambiar el control global puede esperar a una transacción en curso; después de confirmar su deshabilitación no pasan nuevas entradas activas. El corte por organización conserva la serialización de 7L-D-B. No se promete abortar un commit previo.

Bloqueo transitorio o deadlock: retry_later, un nuevo intento en un despertar posterior; al tercer fallo consecutivo queda bloqueada la organización. Error determinista, fuente o contrato rechazado: needs_attention desde el primero. Intervalo/cuotas reconocidos y presupuesto insuficiente se registran como skipped. Los errores no incluyen SQLERRM ni texto libre potencialmente sensible en el journal.

La cancelación total de sentencia no se transforma en un éxito ni se atrapa como excepción genérica: revierte el tick completo y debe observarse por infraestructura. La monitorización del futuro job sigue pendiente y deberá detectar también ausencia de journal. No hay reintentos internos ilimitados, heartbeats, despacho, archivos ni entregas.

## Pruebas locales

**68 controles aprobados, cero fallos**, PostgreSQL17.12 en contenedor network=none:
- Compilación, reversión vacía con restauración de las definiciones anteriores, reaplicación y preservación de todos los helpers ajenos a los cuatro previstos.
- Script remoto de verificación compilado/ejecutado localmente sobre base vacía.
- Roles de API, contexto ausente, proyecto incorrecto, timeout sin límite, gateway con contexto falso y lectura HTTP sin JWT rechazados.
- Configuración inicial deshabilitada obligatoria; ciclo vacío y una candidata positiva con programación real en la base local; recuperación y replay exactos.
- Máximos de ciclo y efecto, intervalo mínimo, corte, delegado inactivo/revocado y organización suspendida.
- Un ciclo previo no se roba; dos sesiones reales del runner producen un único tick.
- Fallo inyectado después del INSERT de ocurrencia revierte ciclo, ocurrencia, programación y cursor; deja bloqueo auditado.
- Tres fallos transitorios y cancelación real de sentencia200ms: ningún efecto parcial.
- Contexto restaurado también dentro de la misma transacción.
- Seis reglas activas vencidas: visitas5→1→5 entre renovaciones explícitas; rotación global entre tres organizaciones, incluidas políticas ausentes.
- No hay nuevas solicitudes de informe, ejecuciones ni despachos.

Las dependencias iniciales incluyen tablas sintéticas de organización/personas y migraciones anteriores reales. Envejecimiento de filas, reglas vencidas y fallos inyectados son fixtures locales explícitos; no forman parte del SQL de aplicación. No se alteró el reloj del servidor. Estas pruebas no certifican el cron real, rendimiento de Preview ni un piloto con sesión de usuario.

Evidencia: outputs/GEOFIELD_AUTOMATION_STAGE7LFB_SQL_TESTS.json y GEOFIELD_AUTOMATION_STAGE7LFB_REVIEW.json. Generador reproducible, runner, pruebas, verificación y reversión en supabase/preview-releases/automation-stage7lfb/.

## Estado remoto y aplicación propuesta

Lectura17:44:53Z: runner ausente; control/admisiones/eventos/ticks/posición0/0/0/0/0; política14; cero running; solicitudes9/programaciones12/ocurrencias5/ejecuciones4. No se escribió en Preview.

Archivo exacto: outputs/GEOFIELD_AUTOMATION_STAGE7LFB_REVIEW.sql. SHA256 **b86205ad95cedca9b401eb8ef2dde1e2eb1fe8d76dd78a88e6c80fd514833335**. No hay archivo nuevo de migración aplicado.

Después de autorización exacta: verificar proyecto/estado/huellas, registrar migración, aplicar solo Preview y ejecutar remote-readonly-checks.sql. Mantener las cinco tablas vacías, comprobar9 funciones privadas invoker cerradas, datos y demás funciones intactos. No ejecutar run_tick remotamente ni habilitar configuración como efecto de aplicar.

La reversión rechaza cualquier configuración o historial y restaura A y sus gates HTTP; sin CASCADE ni borrado de auditoría. Con uso posterior hace falta una reparación que conserve historia.

Siguiente7L-F-C: lectura e interfaz de operación y recuperación compatibles. Después7L-F-D, instalación inactiva y prueba del rol/timeout reales, antes del piloto temporal autorizado. Producción permanece fuera.

Referencias oficiales consultadas: https://www.postgresql.org/docs/17/functions-info.html y https://www.postgresql.org/docs/17/runtime-config-client.html.

## Cierre de aplicación

2026-12-03 — 7L-F-B exacta autorizada/aplicada exclusivamente Preview, migración20261203175028_automation_stage7lfb_preview.sql, SHA256b86205ad95cedca9b401eb8ef2dde1e2eb1fe8d76dd78a88e6c80fd514833335. Verificación remota de solo lectura aprobada: nueve funciones privadas invoker cerradas;84 intentos reales de API sobre tablas/funciones denegados en transacción revertida. Cinco tablas privadas vacías; política14 deshabilitada sin delegado y cero running. Solicitudes9/programaciones12/ocurrencias5/ejecuciones4 y hashes de datos intactos; huella de funciones ajenas a las cuatro sustituciones0196123989f28b8110a5f91e94387c6b conservada. Sin avisos nuevos de seguridad.68 pruebas locales conservadas. No se ejecutó un ciclo remoto, no se concedió delegación ni se instaló cron. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7LFB_APPLIED.json. Siguiente7L-F-C: lectura e interfaz de operación/recuperación; Producción sin cambios.
