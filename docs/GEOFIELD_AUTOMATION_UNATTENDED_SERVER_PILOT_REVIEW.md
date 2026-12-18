# Piloto acotado desde el servidor Preview

Piloto de un informe autorizado por el usuario en Test Limite Org; todavía NO ejecutado. La instalación anterior permanece apagada.

## Vía de ejecución

La revisión automática rechazó descargar la configuración de Vercel a un archivo local porque podría copiar credenciales privilegiadas sin autorización específica. El comando fue rechazado antes de iniciarse: no se descargaron secretos, no se abrió la ventana y no se generó ningún informe. No se intenta otra forma de extraerlos.

La alternativa implementada utiliza las credenciales que ya tiene el servidor Preview. POST /api/automation-unattended admite ahora el comando cerrado run_once con org_id y operation_id. Sigue exigiendo sesión web administrativa real; no hay token de máquina público. Acepta exclusivamente Test Limite Org, y la política debe delegar en el mismo usuario autenticado, permitir una plantilla, un trabajo diario, 2 MiB de reserva y vencer en no más de tres minutos. Una política apagada no inicia trabajo.

El comando llama al motor existente con maxJobs=1 y deadline de 35 segundos. En finally deshabilita la política exacta mediante versión esperada y operación estable derivada del despertar. El cierre usa conexión/señal independiente, con ocho segundos de margen, para que la desconexión del navegador no lo omita. Si se pierde su respuesta, consulta el estado para confirmar el apagado; si tampoco puede hacerlo, informa closed=false y se utiliza el cierre manual preparado. No promete limpieza tras muerte abrupta del proceso: la delegación breve sigue venciendo por sí misma.

Productividad añade una sección inicialmente cerrada, visible solo en Test Limite Org para la administración web: «Piloto de automatización desatendida». El botón «Ejecutar un informe y cerrar» conserva el UUID antes del POST, usa la sesión habitual y no transmite claves del servidor. No envía peticiones al abrir la página. Mensajes ES/EN/FR distinguen informe confirmado, ventana apagada y resultado/cierre incierto. Cerrar o cambiar de cuenta/organización aborta la petición local; el servidor conserva su cierre independiente.

No hay SQL de esquema nuevo, credenciales nuevas, cron, correo, destinatarios, cambios Android ni cambios de Producción. El permiso administrativo para configurar y el motor no se amplían fuera de la organización del piloto con este comando.

## Recorrido preparado

1. Publicar esta corrección de servidor e interfaz, sin abrir ninguna política.
2. Crear una programación propia con la plantilla CSV existente 42a0dfd8-455b-45d3-a17b-04dfdb6b8a41. La fuente ya comprobada conserva la versión original vigente; no se crean avances, órdenes o cantidades.
3. Esperar su vencimiento de inicio (65 segundos después de preparar); abrir una delegación efectiva de dos minutos, un trabajo y 2 MiB. No instalar un disparador periódico.
4. Ejecutar desde la sesión del propietario e0075bde-e518-4898-aabe-c34ecc3deb29, con el despertar estable 58a8bde0-d51f-4c58-91e2-67717acc6c0d. Confirmar un solo artefacto nuevo y comprobar sus metadatos/bytes mediante el trabajador existente.
5. Verificar política apagada y ausencia de reservas activas o cron nuevos. Si no hubo despacho y la programación sigue pendiente, cancelarla con su versión actual. Conservar el informe, recibos y auditoría; no borrar registros.

Archivos privados preparados, aún sin ejecutar: outputs/GEOFIELD_AUTOMATION_UNATTENDED_PILOT_PREPARE.sql, GEOFIELD_AUTOMATION_UNATTENDED_PILOT_OPEN.sql y GEOFIELD_AUTOMATION_UNATTENDED_PILOT_CLOSE.sql. El cierre usa el mismo identificador que el finally del servidor. La apertura rechaza una política ya existente; las guardas se revisarán antes de ejecutar, sin ampliar el alcance del piloto autorizado.

## Evidencia y pendiente concreto

18 pruebas dirigidas de motor/API/interfaz aprobadas: una ejecución/cierre, fallo y desconexión, respuesta perdida al cerrar, límites/cuenta/organización incorrectos, política apagada, identidad administrativa y UUID conservado antes de enviar. Se reutilizan las pruebas nativas del SQL ya aplicado; no se repiten pilotos históricos. Una compilación de entrega en outputs/GEOFIELD_AUTOMATION_UNATTENDED_SERVER_PILOT_BUILD.log.

El preflight remoto comprobó org activa, propietario vigente en ambas membresías, política ausente, cero reservas, diez solicitudes, cuatro ejecuciones, tres artefactos, trece programaciones y cero cron Preview activos. Las plantillas CSV existentes conservaban fuentes vigentes. Es un snapshot, no un piloto positivo. Ningún script de apertura o generación fue ejecutado.

Pendiente: autorización del commit correctivo de publicación. La autorización del piloto de un informe y cierre ya está dada; no se solicita exportar credenciales ni autorizar nuevamente la generación.
