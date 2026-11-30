# GeoField 5I-D-C — captura web de formularios de incidencias

Implementación en Preview. Sin SQL nuevo, cambios de producción, GPS nativo o APK.

El detalle de la incidencia permite capturar el formulario configurado, muestra errores rojos por pregunta y consulta respuestas confirmadas de más reciente a más antigua. Cada respuesta conserva su definición original, versión y hash; captura declarada y recepción se presentan por separado en hora local. Autorización vigente en servidor para gestor o tracker autor.

Antes del POST se reserva un comando en IndexedDB, separado por organización/usuario/incidencia. Un fallo o respuesta incierta conserva el mismo identificador y payload para reintentar, exportar o archivar. Archivar conserva el registro y no elimina respuestas recibidas. No hay reenvío automático ni captura offline. Borradores no enviados no son durables; se avisa al abandonar la página. Una respuesta confirmada con fallo posterior de lectura se comunica como confirmada y no invita a duplicarla.

El componente reutiliza la validación de Formularios, conserva cero/false y aplica condiciones. IDs únicos evitan colisiones entre captura e historial. Las fotos de formularios de incidencias siguen pendientes de Storage: no se ofrece selector ni se inventan referencias. Una foto obligatoria visible impide guardar. El histórico sigue disponible al cerrar o desactivar; el servidor mantiene las reglas de acceso y replay.

Validación inicial: 120 pruebas relacionadas aprobadas; seis vistas sintéticas ES/EN/FR, escritorio y móvil, inspeccionadas sin desbordamiento ni errores de página. Simulación de pérdida de respuesta y reapertura: dos intentos idénticos producen una respuesta. Build 2600 módulos correcto. Se amplían regresiones del renderer antes de publicación.

Piloto autenticado pendiente de publicación. Usuario autorizó incidencia PILOTO 5I-D-C con ubicación de Chrome exclusivamente en Test Limite Org de Preview. Baseline remoto: incidencias2, respuestas0, operaciones0, vínculos1.
