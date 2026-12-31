Actualizacion: autorizada publicacion web y piloto fisico v27; [seguimiento real del piloto](2026-12-31-evolution-phase6b-physical-pilot.md). El informe siguiente conserva la evidencia local previa. No equivale a cierre fisico.

# Evolution 6B - estado nativo verificado, implementacion exclusivamente local

## Resultado y limites

GO local: 25/25 pruebas web nuevas y 26/26 pruebas Android focalizadas (14 nuevas de salud, 8 de acknowledgements, 4 de drain policy), exit 0. Total del pase final: 51 comprobaciones distintas. No se repiten las 148 pruebas 6A.

Build web final exit 0, 24.72 s, 2843 modulos. Gradle :app:testDebugUnitTest y :app:assembleDebug exit 0, 46 s, solo debug local. No instalado/publicado Android; no incremento de version ni cambio de firma. Las advertencias Gradle/Kotlin y chunks grandes existentes no bloquean este alcance.

6A quedo publicada y validada previamente: funcional 2e57f420dc14f36118904205eb6ec5fe23402688; documentos dbbd8ba10025cd2fd69161b702bebb7538fa9cf1. Despliegue final dpl_CHBR9AWvjUd3jqrzLK97e9YAS5P7, Ready/Preview/SHA/alias verificados en Chrome; preview.tugeocercas.com y alias git-preview apuntan al despliegue documental (16 s). No contiene los cambios funcionales 6B. [Piloto 6A](2026-12-31-evolution-phase6a-preview-rollout.md).

## Fuente nativa y archivos

Se reutiliza el proyecto local de entrega v26 certificado anteriormente: C:/Users/pmuno/Documents/Codex/2026-11-27/files-pasted-by-the-user-proyecto/work/android-stage1d. applicationId com.fenice.geofieldgps.preview, versionCode 26 intacto. Se descarto el arbol antiguo C:/dev/geocercas-app-starter/geocercas-twa-preview, que aun declara v21; no se modifico ese arbol ni Produccion. Este proyecto nativo no es repositorio git, igual que la entrega Android anterior: se conserva paquete reproducible de fuentes en outputs, no se afirma un commit nativo.

Nativos: GpsHealthSnapshot.kt nuevo; WebViewActivity.java puente interno realmente registrado Android/AndroidBridge; ForegroundLocationService.kt ciclo de vida y punto posterior a confirmacion de fila; AndroidManifest.xml permiso normal ACCESS_NETWORK_STATE; GpsHealthSnapshotTest.kt. No se modifica AndroidBridge.java suelto (no es el puente interno utilizado por WebViewActivity), cola SQL, version de DB, reglas de envio/reintento o migracion.

Web locales sin commit: src/lib/nativeGpsHealth.js, src/lib/nativeGpsHealthWords.js, src/components/NativeGpsHealthPanel.jsx, integracion en TrackerGpsPage.jsx y src/test/phase6b-native-health.test.jsx. Panel separado del contrato servidor 6A, sin cambiarlo ni atribuir evidencia de un dispositivo al servidor.

## Contrato y evidencias

- gpsHealthRequest(id, org, user), solo package Preview y pagina HTTPS exacta Preview, comprobada antes y despues del trabajo asincrono. Evento geofield-gps-health, nonce por peticion; una lectura simultanea por puente. La lectura valida org/usuario/credencial presentes en tracker_prefs y vuelve a comprobar contexto al terminar. Identidad no se acepta del solicitante como autoridad; se compara con la nativa. No devuelve tokens ni hashes.
- DTO schema_version 1/kind native_gps_health, identidad y fecha de observacion local; listas cerradas de campos en web. Respuestas invalidas/identidad cambiante/timeout se muestran como no verificadas, nunca activas/vacias/confirmadas. Contexto cambiado aborta/oculta resultado; no hay consultas automaticas al montar ni duplicadas durante procesamiento.
- Servicio: instancia viva del ForegroundLocationService en el proceso actual, enlazada a org, usuario y token internos; foreground refleja startForeground realizado y location_updates la confirmacion asincrona existente de registro de actualizaciones, no la llamada startTracking. Ninguna instancia verificable implica unknown; no implica detenido ni fallo. No certifica que lleguen capturas ni se guarden posiciones.
- Permisos consultados al SO, sin solicitarlos ni modificarlos: precisa/aproximada/background/notificaciones; null donde no aplica. Conectividad desde ConnectivityManager sin sondas; red validada por Android no demuestra comunicacion con GeoField. API 21/22 sin evidencia de validacion devuelve unknown.
- Cola: lectura SQLite OPEN_READONLY del archivo existente, corte v5 verificado. Una consulta agregada y parametrizada, solo org y usuario actuales, sin seleccionar coordenadas/payloads. Pendientes y cuarentena separados. Archivo ausente, corte no acreditado o error implican unknown, no cero. coverage scoped_sqlite_only; legacy sin identidad o aun sin migrar queda explicitamente fuera del contador. La consulta no crea DB, no migra ni archiva filas, no vacia preferencias y no renueva credenciales.
- Ultima sincronizacion: evidencia local nueva registrada solo despues de la ruta existente HTTP 2xx con ok:true/stored:true y confirmPayloadSent de la fila exacta (UUID/org/usuario). Se conservan en preferencias privadas separadas identidad minima, UUID de captura y hora local de acuse; sin coordenadas ni cuerpo. La web recibe fecha y tipo de evidencia, sin UUID de captura. HTTP 200, ok:true legacy, stored:false, red disponible o fila sent historica sin esta evidencia no inventan confirmacion. No se reconstruye una confirmacion antigua. La hora es del dispositivo al observar el acuse, no una fecha servidor ni prueba de cola global vacia.
- Diagnosticos: se retiran dos lineas raw lat/lng y el bloque Sending position que exponia coordenadas, antes de la comprobacion territorial. El logger estructurado existente ya usa enumeraciones/metadatos sin coordenadas. No se alteran posiciones originales, deduplicacion, payloads/UUID, colas, diagnosticos historicos, fichajes ni recibos.
- Clientes anteriores sin gpsHealthRequest: unknown y aviso ES/EN/FR, sin arrancar servicio ni caer a inferencias legacy. No se invoca HTTP desde esta lectura ni se agrega heartbeat, timer periodico, listener de red, wake lock o tarea en segundo plano. Un timeout corto del cliente solo existe durante lectura manual.

No requiere SQL: reutiliza metadatos locales y permisos/contratos existentes. Sin propuesta de tablas, RPC, RLS ni grants. La salud remota administrativa sigue mostrando unknown para servicio/cola; transmitir estas senales al servidor queda fuera de este bloque y requeriria contrato autorizado separado.

## Evidencia reproducible

```powershell
# Web, checkout Preview
npm test -- src/test/phase6b-native-health.test.jsx
npm run build
# Android, work/android-stage1d; JAVA_HOME = Android Studio/jbr
./gradlew.bat :app:testDebugUnitTest --tests com.fenice.geofieldgps.GpsHealthSnapshotTest --tests com.fenice.geofieldgps.GpsDeliveryAcknowledgementTest --tests com.fenice.geofieldgps.GpsDrainPolicyTest :app:assembleDebug --offline --console=plain
```

Los XML locales del pase final acreditan 14/0/0 salud, 8/0/0 acknowledgement y 4/0/0 drain. Se uso la cache Gradle existente en C:/Users/pmuno/.gradle. Un primer intento con otra cache quiso descargar Gradle y fallo por DNS; se resolvio con --offline/cache existente, sin instalar dependencias. Una regresion nueva de ciclo de vida tuvo un nombre de fixture que ocultaba el paquete org.robolectric; se corrigio su import, sin cambiar expectativas ni codigo funcional para forzar el pase.

Cobertura: aislamiento org/usuario/token del servicio, lectura sin migrar/crear/escribir, preservacion de preferencias/payloads, pendientes y cuarentena de otras identidades excluidos, permisos reales, falta de recibo, recibo legacy y policy-deferred sin falso positivo, secreto/coordenadas fuera del DTO, respuesta adicional/corrupta/fechas no representables, cancelacion/cambio de identidad, clientes viejos, ES/EN/FR y duplicados manuales.

Paquete local de cinco fuentes y manifiesto SHA256: C:/Users/pmuno/Documents/Codex/2026-11-27/files-pasted-by-the-user-proyecto/outputs/GEOFIELD_EVOLUTION_PHASE6B_ANDROID_SOURCE_LOCAL.zip.
SHA256 ZIP: edaa2d1120637bcc84ae3ea6b6d56455aee9b41f8b38e82b8f2c9512e2baad1e.
No incluye claves, local.properties, keystore, datos reales, DB ni APK. No sustituye el baseline ni se publica. El APK debug generado se deja en el directorio normal de build, sin copiarlo a entregables de instalacion.

## Recuperacion y siguiente puerta

6B permanece sin commit/push/deploy. Para retirar este bloque local, retirar el panel/cliente/puente y hooks de observacion, conservando guard territorial y toda la cola, recibos y preferencias. No reinstalar ni borrar datos. Las preferencias nuevas son evidencia minima privada y no deben reinterpretarse como GPS original.

Pendiente material: futura autorizacion de publicacion web y actualizacion Android para un piloto fisico corto. No se declara validado el servicio en un movil, persistencia tras reinicio ni consumo energetico medido. El diseno evita trabajo periodico nuevo; no promete una reduccion de bateria no medida. No se publica ni instala v26 modificada sobre el movil. Fase 6 sigue abierta para ese piloto y las metricas de evaluacion/eventos que no tienen fuente independiente.

3B, retencion y archivo permanecen OFF. Sin SQL remoto, Produccion, main, DEMO, suscripciones, compras o servicios nuevos.
