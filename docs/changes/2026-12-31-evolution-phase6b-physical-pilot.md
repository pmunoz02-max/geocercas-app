# Evolution 6B - piloto fisico Preview, en curso

No declara GO fisico ni cierre Fase 6 hasta completar el recorrido real. Se reutilizan las 25 pruebas web y 26 nativas ya aprobadas; no se repiten.

## Candidata autorizada

APK outputs/GEOFIELD_EVOLUTION_PHASE6B_PREVIEW_V27.apk, package com.fenice.geofieldgps.preview, versionCode 27, versionName 1.10-preview-health. assembleDebug exit 0, 36 s; cambio de version para actualizar v26, sin cambios funcionales sobre el bloque probado.
SHA256 APK: 5eb55f301a78c844af55f31b56a1801cb60bf3e702cb28d8c00ca4dc1bf20dc8.
Certificado SHA256: 10e76827e4cc3edba8aca683e38a5150e3be86bd35a3292b5bcc1d9d29164adb; coincide con el APK v26 REAL extraido del telefono, no solo con un artefacto anterior.
Telefono conectado por USB y depuracion autorizada, TECNO CH7n. Instalado al inicio: versionCode 26, firstInstallTime 2026-10-07 17:26:46, lastUpdateTime 2026-12-10 10:22:50. El respaldo local contiene solo APK, sin sesion/DB.

Backend fijo HTTPS preview.tugeocercas.com para WebView y envio GPS; unico proyecto permitido de evidencias Supabase mujwsfhkocsuuahlrssn. No dominio Produccion. Main service ForegroundLocationService; TrackingService legacy tambien apunta Preview. Paquete diferente a Produccion. Solo permiso normal adicional ACCESS_NETWORK_STATE, sin ampliar permisos de ubicacion ni seguimiento territorial.

## Secuencia de piloto

1. Publicar consumidor web existente de 6B solo preview y comprobar Ready/SHA/alias.
2. Registrar hashes locales minimos de sesion/cola, sin mostrar credenciales ni coordenadas. Actualizar mediante adb install -r, nunca uninstall/clear. Comparar inmediatamente antes de reabrir la app.
3. Abrir GeoField Preview y consultar Estado local de Android: servicio, registro de actualizaciones, permisos, conectividad, pendientes/cuarentena por identidad y ultimo acuse explicito. Datos desconocidos siguen desconocidos.
4. Desconectar Wi-Fi y datos con ayuda del usuario; no desactivar GPS ni USB. Observar ausencia de red, conservacion de cola/sesion y ausencia de confirmacion nueva inventada. No forzar posiciones fuera de geocercas ni crear credenciales/capturas artificiales.
5. Reconectar y volver a consultar. El contador puede conservar pendientes por privacidad territorial; no prometer cero. Sin nueva captura interior aceptada, la ultima sincronizacion debe seguir sin evidencia o conservar su valor anterior. Distinguir recuperacion de red/servicio de GPS realmente guardado.
6. Cierre solo con evidencias reales y limites explicitos. Si falta una captura legitima o acceso al telefono, dejar pendiente, sin cerrar Fase 6 por inferencia.

3B, retencion y archivo OFF; sin cambios de variables ni SQL remoto/Google Play/Produccion/main/DEMO. No reactivar operacion permanente ni borrar registros para fabricar un pase.
