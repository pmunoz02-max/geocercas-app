# Fase 6B FIX02 - actualizacion fisica v28 y piloto exterior

## Resultado acotado

GO actualizacion v27->v28 y conservacion de datos. GO rechazo exterior observado con captura natural, sin posiciones nuevas. NO-GO cierre integral Fase6: usuario confirma que esta fuera de la geocerca (opcion2); quedan pendientes interior real, concesion territorial valida, almacenamiento offline autorizado y su vencimiento. No se sustituye esa evidencia por simulacion o por servicio activo.

Solo package com.fenice.geofieldgps.preview, TECNO CH7n y proyecto mujwsfhkocsuuahlrssn. Web/SQL previamente instalados en Preview se reutilizan; HEAD de partida 7c17d93b. Ningun SQL remoto de modificacion, cambios funcionales, publicacion Android/Google Play o acceso a Produccion/main/DEMO en este paso.

## Conexion e instalacion reales

Al inicio Windows veia TECNO CAMON18P como WPD, pero adb no mostraba dispositivo. Se solicito reconectar USB/transferencia de archivos/depuracion; tras respuesta del usuario se detecto correctamente, sin reiniciar ni borrar datos.

APK instalado previo v27/1.10-preview-health extraido como APK solamente y firma contrastada: SHA256 certificado 10e76827e4cc3edba8aca683e38a5150e3be86bd35a3292b5bcc1d9d29164adb, igual a candidata v28. Se pausa la app con force-stop exclusivamente durante actualizacion para evitar procesamiento del dispatcher viejo; no se borran preferencias ni colas. install -r finaliza Success.

Version posterior28/1.11-preview-gps-fix02. firstInstallTime conserva 2026-10-07 17:26:46; lastUpdateTime2026-12-31 11:43:45. ALLOW_BACKUP ya no aparece; DEBUGGABLE se conserva por ser APK de prueba, no una build comercial certificada. SHA256 APK91c8682625a747a3e451afe4750ef35fba24af0c82f894069c7c542fe0bfa70d; destino compilado Preview ya verificado.

## Conteo real y conservacion exacta

La linea base inmediatamente anterior a instalar contiene **2651 pendientes**, no2330: v27 habia acumulado321 adicionales desde el diagnostico anterior. Se preservan TODOS, sin eliminar para ajustar un contador. Hay ademas1664 registros con marca legacy sent=1: no se presentan como recibos confirmados de FIX02.

Se comparan bytes/tamano/SHA256 de ambas bases SQLite originales y WAL si existe, tracker_prefs.xml y TrackingServicePrefs.xml. Los seis grupos de archivos conservan exactamente su estado/huella antes y despues de instalar, antes de abrir. La sesion se comprueba mediante huella del archivo completo, nunca exportando sus valores. El lector solo abre SQLite con OPEN_READONLY y devuelve agregados; no consulta columnas de coordenadas ni exporta DB/payloads.

Una primera ejecucion del recolector fue rechazada por revision automatica porque seleccionaba campos de credenciales aunque la salida fueran hashes. No se ejecuto esa accion. Se corrigio para EXCLUIR esos campos, manteniendo la comprobacion de conservacion mediante hash de archivo, y el camino mas seguro fue aceptado. No hubo copia de credenciales.

Tras abrir v28 y durante desconexion, las cuatro huellas de bases/WAL historicos siguen identicas. Pendientes2651, sentlegacy1664, maximo historico36intentos: no aparecen nuevos intentos ni importacion de originales a cola protegida. Las preferencias pueden agregar estado de la nueva version despues de abrir; no se confunde ese cambio legitimo con modificacion de cuerpos GPS.

## Exterior real

Usuario confirma estar fuera de geocerca asignada. Servicio ForegroundLocationService presente/isForeground=true. Captura natural produce preauthorization state=excluded, reason=outside_assigned_geofence, HTTP200 (stored:false segun contrato), observada 2026-12-31T16:46:09.347000+00:00. No se fuerza ubicacion ni reenvio.

Cola nueva gps_secure_queue_fix02.db creada por el servicio pero sin filas. Cache territorial inexistente. No hay nueva confirmacion ni coordenadas persistidas. Los historicos siguen intactos por hash, no solo por contador.

Supabase Preview, lectura agregada: cero posiciones nuevas de este tracker/org desde2026-12-31T16:43:45Z. Las34065 posiciones anteriores conservan digestf1e75e68da39c2e58623a89f7b4dd84e;17tombstones conservados, 3B/lifecycle=0. No se consultan ni devuelven coordenadas ajenas.

## Desconexion sin concesion previa

Estados iniciales observados wifi_on=1/mobile_data=1. Se deshabilitan temporalmente Wi-Fi/datos para el piloto, sin tocar GPS, cuenta, asignacion, USB o permisos. Android confirma Active default network:none; el ajuste global mobile_data sigue1 y NO se usa por si solo para afirmar conectividad (el fabricante puede guardar el estado por SIM).

Observacion offline 2026-12-31T16:50:33.296000+00:00: sin cache territorial, cola nueva vacia y huellas historicas iguales. No se atribuye este caso al vencimiento de una concesion valida: nunca se habia emitido una para el punto exterior. Tampoco se acredita almacenamiento offline interior. No se genera captura artificial ni aumenta frecuencia para producir evidencia.

Restauracion realizada 2026-12-31T11:52:14.2481565-05:00: wifi_on=1/mobile_data=1, iguales a los estados globales previos; Android confirma red predeterminada activa nuevamente (214). No se afirma una medicion independiente de todas las configuraciones por SIM. Observacion final tras reconexion: bases/WAL historicos con huellas identicas a la linea base, cola nueva vacia, sin cache territorial y ultimo diagnostico excluded/outside_assigned_geofence. Las huellas de identidad y preferencias GPS legacy seleccionadas permanecen iguales. No hay confirmacion nueva ni reenvio historico.

La observacion offline final tambien conserva todos los historicos. Este tramo acredita desconexion real sin concesion; no acredita el vencimiento de una concesion que nunca se obtuvo. El servicio activo no sustituye evidencia de captura/persistencia interior.

## Continuacion necesaria

Con el telefono fisicamente dentro de geocerca activa/asignada/vigente y red, esperar captura natural y permiso real. Solo entonces comprobar recibo y persistencia interior. Desconectar con concesion reciente: comprobar nuevas capturas interiores cifradas sin confirmacion; mantener desconexion hasta vencimiento real (maximo5min) y verificar que no persisten capturas nuevas posteriores. Reconectar y comprobar solo cola nueva, nunca los2651 historicos. No ampliar geocerca, alterar planes, fabricar permisos ni usar ubicacion simulada.

No se repiten las240 pruebas locales ya acreditadas; se compila exclusivamente el lector de metadatos, no cambios de producto. Evidencias privadas locales: GEOFIELD_FIX02_DEVICE_BEFORE.json, AFTER_INSTALL.json, V28_INSTALL_COMPARISON.json, DEVICE_PILOT_START.json, DEVICE_OFFLINE.json y archivos de estados de red. No se publican bases, payloads, claves, credenciales o coordenadas.

3B, retencion y archivo permanecen OFF. No se cierra Fase6 ni se inicia Fase7.


## Siguiente accion del usuario

Avisar cuando este fisicamente dentro de una geocerca activa asignada a la misma cuenta. Mantener la misma sesion y no modificar geometrias/asignaciones para facilitar el piloto. Mientras tanto v28 queda instalada y conectividad restaurada; pendientes de cierre interior y offline/vencimiento con concesion. Documentacion de este tramo actualizada localmente, sin nuevo commit/push/deploy.


## Continuacion interior: contexto nativo pendiente de vincular

Al continuar, la app nativa estaba vinculada a Test Limite Org, aunque el piloto solicitado es pruebatugeo. Se restaura red y pausa el tramo, conservando todas las huellas historicas. Las confirmaciones de otra organizacion no acreditan este piloto. Ver [contexto y flujo legitimo necesario](2026-12-31-evolution-phase6b-fix02-interior-context.md). Pendiente enlace/codigo de activacion de pruebatugeo en el movil; no basta el selector visual. No se cierra Fase6.
