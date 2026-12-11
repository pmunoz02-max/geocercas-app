# 4G-C — Interfaz administrativa y piloto preparado

Preparación local:10 de diciembre de2026. No hay SQL nuevo. Interfaz NO publicada y piloto real pendiente.

## Interfaz

Jornadas owner/admin muestra Revisión administrativa de declaraciones en planes con contexto publicado, incluidos cancelados. Consulta explícita de estado/fuente/historial; muestra los recibos actuales, fechas locales, revisión y huella. Selección de decisión y motivo obligatorio con errores rojos; confirmación separada con jornada, revisión esperada, decisión, motivo y hash antes de enviar. Aceptar sin recibos y reabrir sin revisión anterior están deshabilitados, sin sustituir los controles SQL.

La decisión no acredita asistencia ni horas trabajadas, ni sanción/ausencia/salario. No se cambian fichajes o estados de jornadas; no se interpreta GPS ni se altera seguimiento de vehículos. Interfaz ES/EN/FR. No reestructura Inicio, módulos o recursos comerciales.

## Envío durable y conflictos

Base IndexedDB geofield-shift-reviews-web-v1, aislada por org/user. Una operación pendiente por identidad para evitar sustitución silenciosa entre pestañas/jornadas. Reserva y UUID/body estables se confirman en almacenamiento antes de toda petición. GET por el mismo UUID antes de POST; solo404 autoriza enviar el original. Tras validación estricta del recibo, confirmación local atómica conserva comando y recibo. Pérdida de conexión, permiso, timeout, recibo inválido o conflicto conservan el original; no hay generación automática de otro UUID.

Pendiente visible con destino y UUID originales, recuperación manual y exportación JSON. Archivo local requiere confirmación explícita y avisa que no cancela una decisión servidor. Conserva datos y solo libera la ranura pendiente. Cierre de sesión conserva comandos/recibos, incluso ante fallo de lectura de retención. No hay nuevo cifrado local: usar navegador/dispositivo de confianza. Formulario sin confirmar/enviar no se conserva.

Cambio de cuenta/jornada desmonta y aborta las consultas, descarta respuestas tardías y aísla registros locales. Desconexión cierra la confirmación y exige actualizar al volver. Respuesta403 limpia fuente visible. Nueva consulta elimina datos previos; al confirmar guarda recibo antes de actualizar. Fallo posterior de lectura se indica como confirmado pendiente de actualizar.

Historial descendente, páginas10. Antes de agregar continuación comprueba misma revisión más reciente/huella, continuidad de antecesores e IDs sin duplicados. Si cambia, invalida el formulario y pide actualizar; no exporta o combina un historial incoherente.

## Validación

90 pruebas aprobadas en cinco archivos: nuevo cliente/journal/UI, API4GB, logout de fichajes y permisos de página Jornadas. Incluye carreras locales de reserva, misma operación después de POST sin confirmación, UUID/body persistidos antes de HTTP, aislamiento, errores401/403/409/422/503, logout real, fallos de almacenamiento, confirmación separada en tres idiomas, reapertura de pendientes, conflicto de fuente, respuestas tardías y paginación cambiante. Build2704 módulos aprobado; advertencias previas de bundle/Browserslist no corregidas en este alcance.

Vista local claramente sintética revisada en Chrome: selector/motivo, bloqueo de campos durante confirmación, jornada/motivo/fuente visibles y Volver sin enviar. Sin peticiones a Preview ni decisiones guardadas. Servidor/fixture temporal retirados. Piloto HTTP web autenticado todavía pendiente.

## Piloto concreto propuesto

Solo Test Limite Org5500b0ab-fa37-4232-89ae-31d70ccc56a9 de Preview mujwsfhkocsuuahlrssn; sesión owner pruebatugeo@gmail.com. Jornada cancelada PILOTO4E-D Android9cccb43d-e911-45ee-89c5-b8834de1307e, con dos recibos que no se modifican.

Tras publicación del commit exacto: consultar estado (revisión0), comprobar validación del motivo sin envío; guardar needs_clarification con motivo explícito PILOTO4G-C; actualizar y verificar revisión1; recargar y comprobar recuperación sin duplicado; guardar reopened con motivo PILOTO4G-C cierre técnico/no decisión operativa; verificar cadena1→2 y ambos snapshots. Reconsultar fuente y verificar que los dos fichajes y la jornada cancelada conservan hashes/estado originales. Conservar las dos revisiones de prueba como auditoría; no borrar ni ejecutar limpieza destructiva. No capturar ubicación, crear fichajes ni aceptar asistencia.

Publicación/piloto pendientes de autorización concreta. No APK, GPS, SQL, facturación, automatización ni Producción nuevos.
