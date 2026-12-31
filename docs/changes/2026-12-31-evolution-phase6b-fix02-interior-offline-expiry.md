# Fase 6B FIX02 v28 - interior, desconexion y vencimiento reales

## Resultado y alcance

GO acotado para las cuatro capturas interiores contrastadas con servidor, almacenamiento offline autorizado y cierre conservador tras vencimiento en este dispositivo. No se declara cerrado todo Fase 6: sigue pendiente diagnosticar el rechazo de la consulta web de salud. La sincronizacion de los nuevos pendientes tras reconexion NO se ejecuta, respetando la instruccion sin reenvios. No se repiten las 240 pruebas acreditadas.

Solo Preview `mujwsfhkocsuuahlrssn`, paquete `com.fenice.geofieldgps.preview`, v28. Identidad nativa verificada por huellas: pmunoz02@gmail.com, usuario `49715346-0f7b-4f81-9286-c27000263c0b`, organizacion pruebatugeo `ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a`. No se extraen tokens, coordenadas, geometria de la concesion ni payloads cifrados. No hay cambios funcionales, SQL remoto de modificacion, commit, push o deploy.

## Cuatro capturas contrastadas con Supabase

Consulta READ ONLY filtrada por org, actor y los cuatro client_position_id; devuelve cuatro filas, una por captura, con UUID servidor y fechas. No se consulta ninguna coordenada.

| client_position_id | UUID de posicion persistida |
| --- | --- |
| 985b916f-5564-4e0f-8ff4-2d9932a5bb90 | 89b6e118-087d-4fc4-ab01-5218fb8d3d11 |
| 95c27d77-1c9d-4d36-bae0-057f1eaded7f | 499cfcb7-5ab3-4c6a-9428-9f286651bbaf |
| 4bb43e0e-00bf-4662-bc12-64e4d8be083d | da870d4b-d203-4b26-93ef-76abf49c613b |
| 830b11e1-94e5-47c9-a5d4-14ef459ade34 | 4e39d701-fdfd-4db2-ab1f-404ebe21cd3c |

Fechas de captura 2026-12-31 17:48:16.706Z a 17:51:20.464Z. Concuerdan con las confirmaciones explicitas HTTP200/explicit_stored_ack de la cola nueva. No se reenvia ninguna para comprobarla. Al preparar la desconexion se observan seis confirmadas en total: dos capturas naturales adicionales ya habian terminado; el contador se usa como linea base, no se atribuyen a la prueba offline.

## Desconexion real y conservacion local

Red original Wi-Fi1/datos1. Se desconectan temporalmente y Android acredita Active default network:none. Servicio y GPS no se reconfiguran; no se aumenta frecuencia ni se usa ubicacion simulada. Cache cifrada territorial reciente, ligada al scope correcto, permanece sin renovarse.

Cuatro capturas naturales quedan conservadas en la cola cifrada nueva, sin confirmacion. UUID:
- `da853fa2-301b-4c31-b7a4-8e64801f271d`
- `6afb405c-1c59-4e42-a362-a3172ca651ac`
- `4a1d93a9-19b3-4c89-8513-0b029425f16c`
- `6fa3d4d6-0708-467b-9351-5fefb484011b`

Durante la desconexion el dispatcher existente intenta comunicacion de estas filas NUEVAS; se observan HTTP0/transport_unavailable y aumento de sus contadores de intento. No se presenta como ausencia de intentos locales ni como sincronizacion exitosa. No hay red ni envio acreditado al servidor, no se fuerza flush y no se reenvian historicos. Una consulta READ ONLY encuentra cero posiciones para estos cuatro UUID; se repite al terminar con red restaurada/app pausada, resultado cero.

## Vencimiento con actividad GPS posterior

Ultima escritura de cache 2026-12-31T17:53:24.188+00:00. Vigencia maxima contractual 300000ms; cota superior conservadora 2026-12-31T17:58:24.188+00:00, sin descifrar la concesion ni modificar el reloj.

Antes del limite la cola crece hasta cuatro pendientes. Despues del limite hay callback natural observado a 2026-12-31T17:58:57.758+00:00. Lectura posterior 2026-12-31T17:59:33.424+00:00: sigue habiendo cuatro pendientes y seis confirmados; no se almacenan nuevas capturas tras la cota pese a actividad GPS. El ultimo callback adicional se registra a 17:59:34.744Z; no se usa este ultimo como si hubiera ocurrido antes de la lectura de cola de 17:59:33.424Z. La evidencia suficiente es el callback anterior de 17:58:57.758Z seguido por dicha lectura.

Un primer intento de lectura filtrada de logs fue bloqueado por revision automatica y no se ejecuto. Se adopta un sanitizador en EL DISPOSITIVO que solo emite contadores y primer campo numerico de timestamp; no sale texto de mensajes ni coordenadas. No se desactiva privacidad ni se cambia el software para obtener el pase.

## Integridad y estado final seguro

Los 2651 historicos siguen pending/sent0, max_attempts36, mismos extremos temporales. Ambas bases historicas y sus WAL (incluida ausencia previa) conservan exactamente sus hashes originales antes/despues de la prueba y despues de restaurar red. Los1664 con marca sent legacy no se reinterpretan como recibos de FIX02.

Se fuerza parada solo de GeoField Preview ANTES de restaurar Wi-Fi/datos. Red restaurada a1/1, ruta activa227, servicio Preview ausente en consulta del sistema. Ningun borrado, archivado, migracion de cola ni inyeccion de credenciales. Cuatro nuevos pendientes permanecen conservados; abrir de nuevo la app con red puede reanudar su dispatcher y requiere respetar la instruccion vigente sin reenvios. No se inicia la app al terminar.

3B, retencion y archivo no se activan ni se cambian. Produccion/main/DEMO intactos. No se repiten auditorias ni las 240 pruebas previas.

## Pendientes materiales

- Consulta web de salud devuelve no autorizado; no se atribuye a GPS detenido, a cola vacia ni se elude mediante permisos nuevos.
- Sincronizacion de los cuatro pendientes nuevos retenida deliberadamente por instruccion del usuario; no certificada.
- El piloto acredita comportamiento observado, no revocacion remota instantanea sin red: la autorizacion offline esta limitada por su plazo certificado.

## Evidencia reproducible local privada

Archivos outputs: GEOFIELD_FIX02_SERVER_FOUR_CAPTURES.json; GEOFIELD_FIX02_OFFLINE_LEASE_BASELINE.json; FIRST, MIDDLE, BEFORE_EXPIRY, EXPIRY_EDGE, AFTER_EXPIRY_1, AFTER_EXPIRY_FINAL, PAUSED_FINAL; GEOFIELD_FIX02_OFFLINE_CALLBACK_AFTER_EXPIRY_1.txt y FINAL.txt; GEOFIELD_FIX02_OFFLINE_LEASE_NETWORK_BEFORE.json y NETWORK_RESTORED.json; GEOFIELD_FIX02_OFFLINE_LEASE_HISTORICAL_INTEGRITY.json; GEOFIELD_FIX02_INTERIOR_OFFLINE_EXPIRY_RESULTS.json. Solo metadatos, UUID y hashes; no coordenadas ni credenciales.
