# Canal local de inicio manual — piloto finito

4 de diciembre de 2026. Implementado y piloto real finito completado en la laptop, tras inicio manual del usuario con la cuenta owner/admin esperada de Test Limite Org. No hay despliegue de servicio ni cambio SQL.

## Resultado real

Tres GET autenticados a Preview confirmados el4 de diciembre a las09:46:08.959735,09:47:10.994687 y09:48:13.061897 America/Guayaquil. Todas las muestras: inactive, señales vacías, seis ticks inspeccionados, cero discrepancias, siete runs principales, historial no truncado y cero acciones ejecutadas. rehearsal=false; cuenta y organización coincidentes con la sesión esperada. Los intervalos son60s después de cada lectura, no minutos de calendario.

Proceso Node finalizado correctamente, listener loopback cerrado y credencial liberada por dispose; no se ejecutaron nuevos comandos de negocio ni se activó el scheduler. No se afirma borrado forense de memoria ni revocación automática de la sesión de Supabase. Archivo y ancla SHA256 se conservan únicamente en outputs: GEOFIELD_OBSERVER_LOCAL_PILOT_20261204.json y .sha256, hash `f59a10a142143b486f5917f0a98327201ea5779030dec514f5f77ec5124168fb`.

Este piloto acredita tres lecturas reales desde el proceso local. No se ha probado todavía cierre físico de la pestaña durante la ventana, caída del host, despliegue permanente, aviso externo, revocación remota durante la ejecución o recuperación de un informe parcial. No se anuncia vigilancia continua ni monitor operativo permanente. Production sin cambios.

Actualización posterior: preservación incremental y recuperación local implementadas y probadas con50 controles y proceso hijo interrumpido; ver GEOFIELD_AUTOMATION_OBSERVER_RECOVERY.md. Esta protección nueva no estaba en el piloto remoto citado arriba. No se repitió autenticación remota ni se prueba caída del host por terminar un proceso de ensayo.

`scripts/automation-observer-local.mjs <config-publica.json> <informe-nuevo.json>` arranca `server/automation/observer-local.js`. Solo escucha en 127.0.0.1 con puerto aleatorio y ruta aleatoria de 192 bits. Host y Origin se cotejan exactamente; endpoint de sesión acepta JSON acotado con un único campo access_token, una sola vez. No hay CORS abierto, cookies, lectura de Chrome ni persistencia de sesión. No admite campos password/email en ese endpoint. Config solo contiene clave pública habilitada, usuario/org esperados; nunca service_role o clave secreta.

La página usa CSP restringida, no-store, no-referrer y form-action none: la contraseña se transmite directamente por HTTPS al endpoint de Auth del proyecto Preview, no al proceso local. Sin recursos externos. El usuario debe marcar el consentimiento que identifica la entrega de la sesión al proceso de esta laptop y las tres lecturas. La contraseña se vacía del campo al enviar; no se guarda en localStorage, logs o archivos. El refresh token de la respuesta se descarta. Son medidas de no persistencia; no prueban borrado forense de memoria ni impiden que el usuario guarde credenciales en su gestor del navegador.

El access token se entrega por POST al receptor loopback tras el login manual. Viaja por HTTP dentro de la laptop: confiar solo en el host local y no exponer el puerto a la red. Es una sesión nueva de usuario normal; no se acortan sus permisos originales ni se revoca automáticamente la sesión de Auth al cerrar. No se guarda refresh token, por lo que el observador no puede renovarla. Verificación real de usuario y membresías permanece en la API de Preview en cada GET.

Tras aceptar la sesión se ejecutan tres lecturas con intervalo60s y deadline total200s. Puede cerrarse la pestaña: el proceso Node continúa independientemente del navegador. No acciona el trabajador, cron, materializaciones o informes. Dispose y cierre del listener al terminar, rechazo de replay. Sin login expira en10min y deja informe incompleto explícito. Un fallo del proceso puede dejar archivo parcial; no sobrescribirlo ni anunciar éxito.

Controles locales:40 pruebas en tres archivos (HTTP loopback, credencial y observador). El transporte del API fue simulado y los JWT sintéticos: no son un piloto remoto ni prueba de autenticación real. Incluyen host/ruta privada, origen ajeno, cuerpo password rechazado, clave administrativa rechazada, entrega única, tres muestras y ausencia de token en informe. No se enviaron contraseñas en las pruebas.

Clave pública habilitada obtenida del conector de Supabase para el proyecto Preview y guardada con org/usuario en outputs/GEOFIELD_OBSERVER_LOCAL_PUBLIC_CONFIG.json. No se obtuvieron claves secretas. Informe del piloto real previsto únicamente en outputs, no versionado/publicado. La URL local de capacidad no debe compartirse; el usuario hace personalmente la entrada y confirmación. No extraer credenciales mediante herramientas de navegador.

Referencia de autenticación: [Supabase signInWithPassword](https://supabase.com/docs/reference/javascript/auth-signinwithpassword). El canal no incluye cambio de contraseña, correos de recuperación o configuración de Auth. Ante MFA, CAPTCHA, error de credenciales o falta de contraseña, detener y resolver por el flujo normal del usuario; no desactivar protecciones ni pedir tokens en el chat.
