# 4E-D — Fichajes en Android Preview: candidata v26

Fecha: 2026-12-10. Implementación local preparada; publicación, instalación y piloto físico pendientes.

## Comportamiento

La app muestra Fichajes dentro del tracker y añade el menú nativo «Fichajes sin conexión». Con conexión, Preparar descarga únicamente jornadas propias publicadas y conserva la pantalla estática completa para abrirla después de cerrar la app. La preparación dura siete días; los fichajes guardados permanecen hasta confirmarlos o archivarlos. Un formulario sin registrar no se conserva.

Cada entrada/salida se escribe primero en IndexedDB, con organización, usuario y UUID estable. Recuperación GET antes de POST; el reintento reutiliza exactamente el mismo comando. El recibo válido se guarda atómicamente. Un resultado incierto conserva el pendiente. Reconectar habilita sincronización manual; no promete envío en segundo plano. El almacenamiento del navegador y el de la app son distintos.

La identidad se obtiene del puente nativo; el token permanece en Android. Endpoint fijo HTTPS Preview, sin redirecciones ni credenciales web como alternativa. Comprobación de identidad antes del envío, tras renovación, al recibir y antes de confirmar. Un cambio de cuenta aísla la vista y conserva los pendientes anteriores. No se incorpora cifrado adicional a los registros locales: usar un dispositivo de confianza.

La ubicación es opcional y requiere acción explícita; por defecto se envía unavailable. Los horarios son declaraciones del dispositivo, con recepción del servidor separada; no acreditan asistencia ni horas trabajadas. Sin cambios en servicios GPS, arranque o seguimiento de flotas.

## Empaquetado y comprobación

- Package: com.fenice.geofieldgps.preview; versionCode26, versionName1.9-preview-shifts.
- APK final firmado con el certificado debug ya utilizado por v25. SHA256 del certificado: 10e76827e4cc3edba8aca683e38a5150e3be86bd35a3292b5bcc1d9d29164adb. El APK intermedio de Gradle usaba otro debug keystore; el artefacto final de outputs fue firmado y verificado con el anterior.
- 90 pruebas unitarias Android aprobadas; assembleDebug correcto.
- 105 pruebas web distintas aprobadas: 104 en siete archivos y la prueba adicional de reapertura/cambio de identidad incluida en el siguiente pase del archivo UI (10 pruebas).
- Compilación Vite correcta; manifiesto de ocho dependencias estáticas verificado. Pruebas de caché comprueban reapertura y rechazo/reparación de HTML servido como JavaScript, sin borrar cachés ni IndexedDB.
- Prueba de integración puente/cola comprueba GET404→POST con UUID/body original, recibo durable y ausencia de segundo envío; cambio de identidad mantiene pendiente.
- Parche v25→v26 verificado con git apply --check sobre copia del baseline. ZIP de fuentes incluye sólo cuatro archivos Android modificados/nuevos; sin claves, local.properties ni keystore.

No se requiere SQL nuevo. No se ha instalado el APK ni publicado el frontend. Estas pruebas locales no acreditan el comportamiento físico de WebView tras cierre o reinicio.

## Puerta de piloto físico

Publicar el commit de entrega exacto en preview y actualizar v25→v26 sin desinstalar ni borrar datos, tras autorización. Crear una nueva jornada de prueba publicada y asignada al tracker en Test Limite Org: la jornada del piloto web anterior está cancelada y sus dos recibos deben conservarse.

Con el móvil: preparar online; registrar entrada; desconectar Wi-Fi y datos; guardar salida una sola vez; conservar UUID; cerrar completamente la app; reabrir mediante «Fichajes sin conexión»; comprobar el mismo pendiente; reconectar y sincronizar manualmente; verificar cero pendientes y ambos recibos, sin duplicados. Ejecutar sin capturar ubicación. Cerrar la jornada de prueba mediante alcance separado autorizado.

Si WebView no ofrece Service Worker/CacheStorage, Preparar debe mostrar error y no afirmar disponibilidad offline. No borrar datos ni desinstalar para resolver fallos. Conservar/exportar pendientes antes de cualquier intervención.

## Artefactos locales

outputs/GEOFIELD_SHIFTS_STAGE4ED_PREVIEW_V26.apk
outputs/GEOFIELD_SHIFTS_STAGE4ED_ANDROID_SOURCE.zip
outputs/GEOFIELD_SHIFTS_STAGE4ED_LOCAL_RESULT.json
Parche: docs/android-patches/shift-captures-preview/v25-to-v26.patch

Costos comerciales con datos representativos de clientes y clasificación física GPS siguen diferidos según lo acordado.
