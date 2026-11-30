# GeoField 5I-E-D-A — base local para respuestas con fotos sin conexión

Alcance: cliente web y persistencia local en la rama Preview. No hay SQL, cambios de permisos remotos, API nueva ni APK. La captura offline todavía no está disponible en la interfaz.

El cliente prepara mediante GET autenticado un contexto validado del servidor. IndexedDB conserva únicamente incidente, revisión del vínculo, versión publicada, definición y capacidad de fotos; sin credenciales ni enlaces privados. El registro se aísla por organización, usuario e incidencia. Una preparación nueva recibe otro identificador; un formulario abierto con el identificador anterior no se guarda silenciosamente con la nueva versión. La preparación vence a los siete días o si su fecha queda en el futuro respecto al reloj local. Es un límite de uso local, no una autorización de servidor.

queueOffline exige esa preparación, valida respuestas, campos obligatorios y archivos, y reserva atómicamente respuesta, bytes de fotos, SHA256 e identificadores estables en el journal ya existente. No llama a la red ni inicia sincronización automática. Una sola operación pendiente por organización/usuario/incidencia; dos pestañas concurrentes no generan dos comandos. Cero y false se conservan. Los comandos ya guardados no caducan con la preparación.

Al reconectar, resume reutiliza exactamente los cuerpos e identificadores. El servidor sigue verificando sesión, permisos, estado de la incidencia y revisiones, mediante las API existentes. Rechazos403/409 conservan el registro original; no se cambian revisiones ni se reclasifican respuestas automáticamente. La simulación de confirmación perdida después del commit de la foto vuelve a confirmar la misma respuesta/foto sin duplicarlas.

Corrección de cierre de sesión: la limpieza de IndexedDB conserva el journal de respuestas si tiene pendientes o archivos; si no puede comprobarlo, lo conserva. Borra las definiciones preparadas. El cierre normal también limpia esas definiciones sin tocar respuestas/fotos pendientes. Otra cuenta no enumera ni recupera registros del usuario anterior mediante este cliente. La caché local no sustituye autenticación y no contiene tokens.

Validación: 226 pruebas de cliente, interfaz existente, API, renderer y journals; tres pruebas adicionales llaman a la limpieza real de logout. Total229 aprobadas, cero fallos. Build Preview:2603 módulos. Pruebas de base sin red con IndexedDB simulado: preparación/expiración, foto+0/false, reapertura, aislamiento, concurrencia, almacenamiento bloqueado, permisos/conflictos, archivo y reintento exacto. Las pruebas no certifican un piloto offline real ni Android.

Siguiente: 5I-E-D-B, controles de preparar/abrir/guardar localmente, arranque descargado después de cerrar pestaña, identidad local y mensajes ES/EN/FR; después piloto web autenticado sin red y reconexión. Android requiere su transporte, empaquetado y prueba física separados. La interfaz actual de 5I-E-C mantiene captura online.
