# 7M-C: HTTP e interfaz de solicitudes desde plantilla

En preparación local, 2026-12-13. Sin SQL nuevo. Publicación y piloto remoto pendientes de autorización del commit final.

Ruta Preview GET/POST /api/automation-templates, actor verificado desde Bearer, hint de usuario coherente, doble comprobación de permisos, respuesta no-store y límites/timeout/abort. El plan sigue ligado al actor autenticado; no admite tokens tracker ni producción.

Interfaz en Plantillas compartidas de Productividad: preparar desde revisión vigente, consultar versiones exactas por API de productividad de solo lectura (se descartan métricas), revisar parámetros guardados y confirmar. Sin formatos alternativos, trabajador, despacho, cron, archivo generado ni ubicación.

Diario IndexedDB separado por organización/usuario: una operación pendiente, reserva antes de POST, GET antes de reintentar y POST solo tras 404; mismo cuerpo/UUID. Se conserva en recarga/logout y permite archivar sin borrar datos. Archivos solo consultan GET. Si cambia de organización/usuario se desmonta y aborta la interfaz. PDF/comparaciones muestran límite explícito.

Validación local: 127 pruebas aprobadas en seis archivos, incluyendo contrato HTTP/identidad/revocación, timeouts, cola IndexedDB y retención en logout, GET antes de POST, bloqueo de reenvío tras403, preparación fresca, revisión y cambios de cuenta/revisión, PDF/comparaciones y regresión de plantillas compartidas. Build Preview aprobado. Inspección Chrome con datos sintéticos etiquetados y contenedor angosto: ES/EN/FR, revisión y confirmación simulada; agrupación localizada. No equivale a piloto remoto con sesión real.

La confirmación conserva el comando en el historial local (no guarda el recibo ni resultados), lo que permite consultar el original tras recargar. Archivar no cancela una solicitud que haya llegado al servidor. Solo queda un pendiente por usuario/organización. Si no puede conservarse el comando antes del POST, no se envía. Una respuesta fallida después de enviarlo conserva el mismo UUID.

Evidencias privadas: outputs/GEOFIELD_AUTOMATION_STAGE7MC_TESTS.json y GEOFIELD_AUTOMATION_STAGE7MC_BUILD.log. Fixture de pruebas copiada de recibos PostgreSQL locales sintéticos de 7M-B, sin datos reales.

 Piloto propuesto: crear plantilla sintética PILOTO 7M-C, registrar una solicitud y verificar recuperación original tras recarga/retiro en Test Limite Org; no ejecutar ni generar informes. Conservar historial.
