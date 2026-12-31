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

## Resultados reales de instalacion y despliegue

Web commit 6a751c5e3a1c6147de6517c10676cfdfc9409b67, solo preview. Vercel dpl_HfwRezTcxhMG1GdzdYwexDG8pcqT Ready, 16 s, SHA exacto y alias preview.tugeocercas.com / geocercas-app-v3-git-preview-pietros-projects-338208c7.vercel.app verificados en Chrome. No promocion.

adb install -r termino Success. Verificacion posterior: versionCode 27, versionName 1.10-preview-health; firstInstallTime conserva 2026-10-07 17:26:46 y lastUpdateTime 2026-12-31 06:58:43. Comparacion inmediatamente antes/despues, sin abrir la app: todos los campos de identidad/credencial seleccionados conservan su hash y ambos archivos gps_position_queue.db/position_queue_v2.db conservan exactamente su SHA256. No se copio contenido GPS a diagnosticos. La sesion sigue con identidad y credencial runtime presentes.

Evidencia local privada minima outputs/GEOFIELD_EVOLUTION_PHASE6B_INSTALL_EVIDENCE.json contiene hashes y booleanos, nunca token, coordenadas ni payload. No se desinstalo, vacio almacenamiento, cambio identidad o archivo filas. Primera consulta del SO tras instalar: permisos precisa/aproximada concedidos; background no concedido; ACCESS_NETWORK_STATE concedido. No se modificaron permisos para forzar pase. Sin servicio visible en esa lectura previa a apertura: no se interpreta como fallo ni como seguimiento activo.

Se solicito al usuario abrir GeoField Preview y pulsar Consultar dispositivo, aun sin desconectar redes. Pendiente respuesta real y recorrido offline/reconexion. GO instalacion y despliegue; NO-GO temporal para cierre fisico/Fase 6 mientras falte esa evidencia. No se repiten suites aprobadas.

## Piloto 07:59:16 y bloqueo material

Usuario confirma servicio activo, actualizaciones registradas, red validada, permiso background NO, 2326 pendientes, cero cuarentena y sin acuse explicito. Lectura posterior solo de metadatos: 2330 pendientes desde 29 dic, hasta 36 reintentos. Logs existentes Preview muestran outside_assigned_geofence; cliente reprograma esos rechazos y tambien HTTP 410. Privacidad local insuficiente para cierre: coordenadas en SQLite sin cifrado propio, copias legacy y ALLOW_BACKUP. No se modifican ni borran datos. NO-GO para cerrar Fase 6. [Diagnostico, limites y solucion permanente propuesta](2026-12-31-evolution-phase6b-queue-diagnosis.md).

## FIX02 local, sin nueva instalacion

[La candidata local FIX02](2026-12-31-evolution-phase6b-fix02-local.md) conserva historia sin despacho y protege nuevas capturas, pero exige verificador SQL privado primero propuesto. No esta instalado y no se declara piloto aprobado por mocks. Telefono sigue v27; NO-GO cierre Fase 6, 3B/retencion/archivo OFF.


## FIX02 integral - SQL/web instalados y nueva candidata v28

Ver [instalacion integral y secuencia fisica](2026-12-31-evolution-phase6b-fix02-preview-install.md). Funcion nueva instalada exclusivamente en Preview; pruebas reales de permiso/identidad/vigencia/exterior sin persistencia. Web funcional 9ec7840b, Vercel Ready/SHA/alias verificados. APK v28 misma firma Preview y backend compilado comprobados. No se repiten 240 pruebas. Falta conectar el telefono y actualizar preservando originales antes de certificar interior/exterior/offline/vencimiento. No se declara aun v28 instalada ni cierre Fase6.


## Actualizacion fisica v28 efectuada

Instalacion -r Success, sin desinstalar. Linea base real2651 pendientes y1664 marcassentlegacy; archivos originales identicos antes/despues de instalar y bases/WAL iguales tras abrir/desconectar/reconectar. Primera captura exterior excluida sin guardar coordenadas. Offline real sin concesion no genera filas nuevas; redes restauradas. Ver [evidencias y limites](2026-12-31-evolution-phase6b-fix02-v28-physical-pilot.md). No se cierra Fase6: faltan interior y offline con concesion/vencimiento.
