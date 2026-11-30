# GeoField 5I-D-C — captura web de formularios de incidencias

Implementación en Preview. Sin SQL nuevo, cambios de producción, GPS nativo o APK.

El detalle de la incidencia permite capturar el formulario configurado, muestra errores rojos por pregunta y consulta respuestas confirmadas de más reciente a más antigua. Cada respuesta conserva su definición original, versión y hash; captura declarada y recepción se presentan por separado en hora local. Autorización vigente en servidor para gestor o tracker autor.

Antes del POST se reserva un comando en IndexedDB, separado por organización/usuario/incidencia. Un fallo o respuesta incierta conserva el mismo identificador y payload para reintentar, exportar o archivar. Archivar conserva el registro y no elimina respuestas recibidas. No hay reenvío automático ni captura offline. Borradores no enviados no son durables; se avisa al abandonar la página. Una respuesta confirmada con fallo posterior de lectura se comunica como confirmada y no invita a duplicarla.

El componente reutiliza la validación de Formularios, conserva cero/false y aplica condiciones. IDs únicos evitan colisiones entre captura e historial. Las fotos de formularios de incidencias siguen pendientes de Storage: no se ofrece selector ni se inventan referencias. Una foto obligatoria visible impide guardar. El histórico sigue disponible al cerrar o desactivar; el servidor mantiene las reglas de acceso y replay.

Validación inicial: 120 pruebas relacionadas aprobadas; seis vistas sintéticas ES/EN/FR, escritorio y móvil, inspeccionadas sin desbordamiento ni errores de página. Simulación de pérdida de respuesta y reapertura: dos intentos idénticos producen una respuesta. Build 2600 módulos correcto. Regresiones ampliadas: 141 pruebas aprobadas.

Publicación Preview a47f471 confirmada con Vercel success. Piloto autenticado completado. Usuario autorizó incidencia PILOTO 5I-D-C con ubicación de Chrome exclusivamente en Test Limite Org de Preview. Baseline remoto: incidencias2, respuestas0, operaciones0, vínculos1.


## Piloto autenticado completado — 2026-11-30

Sesión web existente de pruebatugeo@gmail.com (owner), Test Limite Org. Creada categoría PILOTO 5I-D-C — Captura y vínculo nuevo fb8d8c16-c703-4e2b-9489-41d07db9dab3, revisión1, con versión1 publicada. La configuración 5I-C se conservó. Incidencia 122915f4-edf4-4c0c-b72d-7f016e3ec767 registrada con ubicación real de Chrome autorizada; no simulación GPS. No se reprodujeron coordenadas en este informe.

Formulario vacío mostró tres errores obligatorios. Una respuesta 7d40e7e6-55a0-42f8-96ce-3f8fe221c3c9 confirmada con cantidad0 y booleanofalse. Histórico readonly y hora local America/Guayaquil verificados; recarga y apertura desde historial persistentes. Captura declarada 20:53:15.115Z; recepción20:53:18.443390Z (15:53 local). SQL read-only confirmó una respuesta y una operación, incidencia versión1 sin incremento por responder, tres incidencias y dos vínculos en total; ocho respuestas de órdenes conservadas. No se afirma conciliación de hashes anteriores porque su serialización no se reconstruyó en esta etapa.

La pérdida de respuesta/replay se ensayó con datos sintéticos en seis vistas; no se indujo fallo de red al piloto real. El rol tracker quedó cubierto por API/regresiones, sin piloto UI adicional con esa cuenta. Fotos de formulario, offline y Android de esta captura siguen pendientes. No se cerró ni se desactivó el módulo durante el piloto. Sin SQL nuevo ni Producción.
