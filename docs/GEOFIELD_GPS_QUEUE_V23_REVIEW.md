# Corrección GPS Android Preview v23 — revisión

Destino exclusivo: com.fenice.geofieldgps.preview, TECNO CH7n. Base instalada v22 (1.5-preview-operations); candidata v23 (1.6-preview-gps-queue).

## Problema y cambio

La muestra pendiente más antigua del 5 de noviembre queda fuera de B y acumula 785 intentos. Una muestra reciente está dentro de B y tiene cero intentos. Selección ascendente más interrupción por rechazo de política retrasa la entrega de capturas actuales.

Cada ciclo seleccionará primero la muestra elegible más reciente y después el histórico por orden ascendente, con un máximo de cuatro filas examinadas. Se respetan next_retry_at, cuarentena, identidad original y el bloqueo existente contra ciclos simultáneos. Únicamente los tres rechazos explícitos de política conocidos (fuera de geocerca, sin asignación activa, sin geocerca activa) permiten seguir con otra fila después de programar backoff. Errores de red, autenticación, límite de peticiones, respuestas ambiguas y errores de servidor detienen el ciclo. Solo ok=true/stored=true permite confirmar una fila exacta.

No cambia el esquema SQLite ni Supabase. No se borran filas, no se marcan rechazos como enviados y no se cambia B, asignaciones o frecuencia de captura. Conserva la interfaz Operations v22. El ritmo queda acotado por ciclo; no garantiza vaciar inmediatamente el histórico ni acepta puntos fuera de B.

## Fuentes reproducibles

Parche gps-queue-fairness-preview.patch: servicio, selección SQLite, política de respuesta y pruebas de regresión. Se comprobó aplicación contra copias de la fuente base, normalizadas a UTF-8/LF; no se modifica el checkout Android original. Metadatos de build cambian versionCode 22 a 23 y versionName 1.5-preview-operations a 1.6-preview-gps-queue, manteniendo applicationId Preview.

## Validación física propuesta tras autorización de instalación

1. Consultar conteos y quick_check antes de actualizar.
2. Actualizar con adb install -r, sin desinstalar ni limpiar datos, y verificar firma/versionCode y conservación de colas.
3. Pedir apertura normal de la app; no detener ni reiniciar automáticamente el seguimiento.
4. Confirmar un nuevo client_position_id recibido en Preview con captura reciente dentro de B, y su acuse local exacto. La cola histórica puede seguir pendiente.
5. Confirmar Operations, archivos locales conservados y prueba independiente de persistencia de avance/foto tras reapertura sin red.

La aplicación de esta candidata al teléfono requiere autorización expresa de actualización v22 a v23 conservando datos. No se instala como parte de la preparación. Producción permanece fuera de alcance.

## Resultado de preparación

Build y pruebas Android aprobados: 78 pruebas, 16 suites, cero fallos/errores. Firma de APK verificada y compatible con el teléfono: 10e76827e4cc3edba8aca683e38a5150e3be86bd35a3292b5bcc1d9d29164adb. APK GEOFIELD_GPS_QUEUE_V23_PREVIEW_DEVICE.apk; SHA256 F082745C81DC46211E56FDD5D6D6A42FCE1338096DA7C276B7F1D87D52A12564. No instalada; pendiente autorización de actualización y prueba física.
