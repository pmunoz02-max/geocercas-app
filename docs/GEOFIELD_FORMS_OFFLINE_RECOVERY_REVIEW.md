# Corrección de la vista de pendientes offline

Se encontraron tres condiciones que podían producir un cero engañoso sin borrar los registros:

- La página local escuchaba todos los eventos de localStorage, incluidos refrescos de sesión en otra pestaña. Vaciaba su lista, pero si la identidad conservaba el mismo scope, el efecto de lectura no se ejecutaba otra vez.
- Visitar Formularios en otra organización sobrescribía la selección offline, aunque esa organización no tuviera ninguna captura descargada.
- Antes de terminar la lectura de IndexedDB se mostraba el contador inicial cero.

La corrección ignora cambios de almacenamiento ajenos a la identidad offline y no limpia la vista cuando org/usuario no cambian. La selección preparada solo cambia al abrir una captura autorizada, preparar explícitamente el modo local o elegir una organización local de la misma cuenta. La preparación requiere un formulario descargado.

La página local muestra un indicador de lectura, permite actualizar registros y vuelve a leer al recuperar visibilidad. Añade un selector de organizaciones guardadas para la misma cuenta, con aviso de pendientes en otra organización. No devuelve datos de otros usuarios ni cambia la organización global/GPS. No sincroniza, archiva, cambia IDs ni borra registros como parte de la recuperación.

Validación: 26 pruebas de UI, almacenamiento, journal, logout y aislamiento aprobadas. Incluye reproducción de evento de sesión ajeno, identidad sin cambios, mantenimiento de respuestas sin guardar, recuperación del mismo UUID en otra organización, exclusión de otra cuenta y reapertura/actualización de página. Compilación Preview con configuración pública verificada.

La conciliación de servidor identificó el mismo UUID del pendiente observado en el móvil, con respuesta versión 3 y foto ready. El recibo original se conserva en un archivo local de resultados separado. No hubo SQL nuevo, actualización de APK ni cambios en Producción. La comprobación de reapertura sin red de la página corregida todavía requiere al usuario.
