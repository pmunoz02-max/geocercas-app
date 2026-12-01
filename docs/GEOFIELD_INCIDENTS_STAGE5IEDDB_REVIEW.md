# 5I-E-D-D-B — Candidata Android Preview v25

2026-11-30. Paquete com.fenice.geofieldgps.preview, versionCode 25, versionName 1.8-preview-incidents.

## Comportamiento

El tracker puede abrir las respuestas de formularios de su incidencia desde el panel de Incidencias. La nueva capacidad incidentResponseRequest habilita captura, historial y fotos; las APK anteriores siguen sin exponer este flujo. No se reutiliza el transporte genérico /incidents para estas solicitudes.

Android elige exclusivamente /api/incident-form-responses y /api/incident-form-photos de preview.tugeocercas.com. Consulta la identidad nativa, renueva la sesión con el mecanismo existente y comprueba usuario/organización antes y después. La credencial permanece nativa. Cada callback queda ligado al identificador, página y cuenta originales; no hay fallback a la sesión Auth web dentro de Android. El servidor publicado en 5I-E-D-D-A vuelve a comprobar el runtime y los permisos existentes del autor de la incidencia.

La preparación verifica el service worker y descarga el documento y sus dependencias antes de anunciar disponibilidad. El menú Android Incidencias sin conexión abre /incident-responses-offline.html sin requerir el arranque autenticado; su retorno es /tracker-gps. La identidad preparada debe coincidir con la identidad nativa actual. Un puente antiguo, identidad distinta o WebView sin soporte no anuncia captura preparada.

La respuesta, sus fotos y las operaciones originales se conservan en el journal IndexedDB existente de WebView. Se mantiene el plazo de siete días para preparaciones, no para pendientes guardados. Al reconectar, el reintento conserva respuesta, UUID y bytes; el servidor decide permisos y conflictos vigentes. Las colas de Chrome y WebView son independientes. No se migran ni borran datos.

## Validación

- 283 pruebas web aprobadas: API, cliente, identidad nativa, rutas, callbacks, aborto/timeout, almacenamiento offline, foto con 0/false, reapertura y pérdida de confirmación con replay sin duplicados; regresiones Forms/Incidents/worker.
- 84 pruebas Android aprobadas, cero fallos/errores; incluye tres pruebas de política del nuevo puente y las regresiones existentes de GPS y Forms.
- Build web correcto, 2610 módulos. AssembleDebug y testDebugUnitTest correctos sin red.
- Firma APK verificada; SHA256 del certificado 10e76827e4cc3edba8aca683e38a5150e3be86bd35a3292b5bcc1d9d29164adb, idéntico al de v24.
- Dos esperas de interfaz agotadas durante compilación concurrente pasaron al repetir la suite con un solo worker; el resultado final es 283/283. Persisten advertencias previas de Gradle/Kotlin, Browserslist y tamaño de chunks.

No se ha instalado v25 ni ejecutado un piloto físico. La compatibilidad real del WebView, selector de fotos y reapertura con la app cerrada requiere el móvil. No hay SQL nuevo, escrituras nuevas en Supabase, cambios del servicio GPS, Producción ni publicación en Google Play.

## Piloto físico pendiente

Actualizar v24 → v25 con adb install -r, misma firma y paquete, conservando datos. Preparar dentro de la APK con conexión y la cuenta tracker autora de una incidencia habilitada. Guardar una sola respuesta con foto sin red, cerrar/reabrir desde el menú, comprobar un pendiente, reconectar y reintentar una vez. Verificar respuesta/foto confirmadas y apertura privada después de recargar. Conciliar IDs/operaciones para descartar duplicados. No desinstalar, borrar datos ni iniciar/detener GPS como parte de esta prueba.

Fuentes Android revisables: docs/android-patches/incident-responses-preview. La APK queda en outputs/GEOFIELD_PREVIEW_v25_incidents.apk, fuera del repositorio.

2026-11-30 — Instalada candidata5I-E-D-D-B en TECNO: Preview v24→v25 mediante adb install -r Success. Firma instalada/candidata idéntica, fecha primera instalación conservada. Dos bases quick_check ok; cero IDs GPS previos ausentes. 97 archivos WebView/preferencias conservados sin cambios;16 IndexedDB/Local Storage idénticos. No se abrió automáticamente la app. Piloto funcional de incidencias offline pendiente. Evidencia GEOFIELD_INCIDENTS_STAGE5IEDDB_DEVICE_RESULT.json.
