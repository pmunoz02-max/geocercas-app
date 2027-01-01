Estado actualizado: piloto físico v29 ejecutado con GO. Salud HTTP 200, cuatro UUID confirmados y únicos en servidor, 2.651 históricos intactos y GPS pausado. [Evidencias del cierre](2026-12-31-evolution-phase6b-v29-physical-close.md). El contenido de preparación siguiente conserva la secuencia acreditada.

# Fase 6B FIX02 - salud con sesion nativa vigente y reconexion revisada

## Resultado

GO local: correccion web y Android, pruebas focalizadas y builds exit 0. NO se declara todavia GO fisico de salud/reconexion ni cierre Fase 6. Web autorizada para publicar en preview; APK v29 generado, firmado con la misma clave de Preview, NO instalado. Movil permanece pausado y conserva cuatro pendientes nuevos y 2.651 históricos.

## Causa y diagnostico acotado

TrackerHealthClient usaba fetch con runtimeSession.runtimeToken de la pagina. RuntimeSessionRenewal renueva/rota access_token dentro de Android y GpsFix02Controller usa esa credencial vigente. La pagina no recibe esa rotacion: selectRuntimeSession/TrackerGpsPage mantiene la copia de entrada, y el cliente de salud no utilizaba el transporte nativo. identifyVisitActor busca el hash exacto activo y rechaza correctamente una copia obsoleta. No es motivo para aceptar hashes antiguos, saltar autenticacion, ampliar RLS o debilitar aislamiento.

Lecturas de metadatos por PostgREST (sin ejecutar SQL remoto): para pmunoz02/pruebatugeo hay una membresia tracker no revocada, org_members tracker activo, organizacion activa no suspendida y runtime activo. Se descarta la hipotesis inicial de multiples membresias como causa de ESTE caso. Ambas consultas metadata de salud responden HTTP200 con fechas, sin coordenadas. La sesion fue creada 2026-12-31T17:47:16.637822Z y tiene renovacion registrada, vencimiento 2027-01-01T17:47:18.661354Z. La rotacion nativa ocurre despues de la emision inicial y antes de la consulta rechazada de la captura del usuario.

La causa se contrasta con fuente, metadatos de renovacion y regresion determinista copia-web-obsoleta/credencial-nativa-vigente. No se extrajeron ni compararon tokens reales. Una prueba auxiliar que pretendia usarlos dentro del telefono fue rechazada por revision automatica y NO se ejecuto; no se sustituyo por otra extraccion. La validacion HTTP autenticada real del arreglo queda para el flujo normal de la app actualizado, antes del envio del lote.

## Correccion

Web: nativeTrackingHealth usa trackingHealthRequest para runtime en Android. Solo entrega request_id/org/user; ningun token sale del canal nativo. El servidor y sus controles permanecen SIN CAMBIOS. Administracion web conserva el GET habitual. Un Android antiguo sin el nuevo metodo devuelve actualizacion requerida426 local con mensajes ES/EN/FR; NO hace fallback usando una credencial web obsoleta.

Android: TrackingHealthRead obtiene el snapshot corriente y realiza exclusivamente GET a la ruta fija Preview de salud; no renueva, no toca last_seen_at, no inicia servicio, no abre colas y no usa Storage. Se verifica origen/ruta antes/despues, usuario/org, epoch y credencial de la misma sesion; cambios A-B-A/rotaciones descartan respuestas. Limites de tiempo/tamano, sin redirects; errores seguros y respuesta estricta, sin coordenadas. Un HTTP200 de salud nunca confirma capturas ni sincronizacion.

La nueva GpsReviewActivity es una pantalla de revision Preview. Abrirla con servicio pausado establece una pausa manual persistente para captura/dispatcher; no inicia GPS ni envia datos. Botones separados para salud y para revisar lote, con confirmacion visible de UUID. Intents externos no seleccionan actor, destinatario, IDs, endpoints ni activan envios. El servicio/dispatcher respetan la pausa incluso tras boot. Reanudar seguimiento es otra accion explicita y se impide mientras haya pendientes nuevos elegibles.

GpsReviewedSync fotografia una seleccion de UUID/revision del almacen cifrado NUEVO, exacta org/usuario y máximo 20. Cada claim vuelve a comprobar revision, estado, plazo de reintento e identidad. No incorpora llegadas posteriores ni sustituye una fila cambiada por otra. Una respuesta incierta/rechazada detiene el lote; no hay bucle de reintento automatico, ni renovacion de identidad en ese flujo. Recibos usan el clasificador existente y finish CAS; no se inventan ACK. El contrato HTTP legacy responde stored/duplicate sin repetir UUID: la correlacion local es la solicitud exacta; la certificacion de persistencia se hara por UUID en una lectura metadata separada.

## Tratamiento definitivo operativo de los historicos

Los 2.651 se mantienen historical_held: originales segregados e inmutables, no enviables automaticamente, sin importacion a la cola nueva y sin convertir sent legacy en confirmacion. No se reconstruyen UUID, payloads o autorizaciones territoriales retroactivas. Tampoco se borran por conteo, antiguedad, error, cambio de actor o actualizacion.

El flujo de salud/reconexion revisada no abre el almacen historico. La pausa manual y la seleccion revisada no constituyen una autorizacion para migrarlos. Un futuro cierre de conservacion/privacidad requerira una decision explicita e inventario, minimizacion y recuperacion acordados; no se activa purga, archivo ni retencion automatica. Operativamente queda prohibido reutilizar el dispatcher v27 o hacer downgrade que lo reactive.

## Pruebas y builds

- Web:64/64 en4 archivos; despues11/11 del panel, incluidos 3 casos ES/EN/FR nuevos. Total67 distintas, no 75.
- Android:12/12 TrackingHealthReadTest y11/11 GpsReviewedSyncTest;23 nuevas, cero fallos/errores.
- npm run build: exit 0,2.844 módulos.
- testDebugUnitTest filtrado y assembleDebug: BUILD SUCCESSFUL, exit 0.
- No se repiten240 pruebas, exterior, interior, vencimiento ni capturas acreditadas.
- Los primeros intentos Android detectaron una importacion de pruebas ausente y un nombre que ocultaba un paquete; se corrigieron en las pruebas, sin desactivar expectativas. El build APK habia compilado, pero no se declaro GO hasta las23 pruebas finales.
- Avisos previos de chunks/Browserslist/Gradle permanecen no bloqueantes.

Cobertura nueva: credencial web obsoleta sin enviarla, canal nativo actual, Android antiguo sin fallback,401/403/503, respuestas ajenas/corruptas, timeout/cancelacion, cambio de token/actor/epoch, no inicios de servicio por salud, plan exacto de 4 sin llegadas posteriores, CAS/revisiones, consumidores concurrentes, no forzar next_retry, parar ante fallo temporal/ACK invalido y original historico sintetico intacto.

## Artefactos locales

APK: outputs/GEOFIELD_EVOLUTION_PHASE6B_HEALTH_PREVIEW_V29.apk
Paquete com.fenice.geofieldgps.preview; versionCode 29 / versionName 1.12-preview-health-session.
SHA256 f007f760ab85f5b1dffde21d0b7f8613ff504c80a34b21d86e9da4279f4604c1.
Certificado SHA256 10e76827e4cc3edba8aca683e38a5150e3be86bd35a3292b5bcc1d9d29164adb, coincide con v28.
Fuente Android modificada y pruebas: outputs/GEOFIELD_PHASE6B_HEALTH_V29_ANDROID_SOURCE.zip; SHA25655b4c50830e826cb4951eed822f32be0916b5493031d42d7337c94547ba817f6. Whitelist de 13 archivos, sin keystore/local.properties/gradle.properties/configuracion privada. El proyecto Android de trabajo es externo al repo web; no se presenta como codigo Android publicado en Git.

## Estado del dispositivo verificado sin reactivarlo

Lectura metadata final:2.651 sent=0, 1.664 con marca sent legacy, bases historicas/WAL con hashes identicos; cola nueva: 6 confirmadas anteriores y 4 temporary/HTTP 0. Esos 4 conservan UUID/revision respecto al final de la prueba offline. Servicio Preview ausente. No se extrajeron coordenadas, claves ni fotos. No se ejecuto install/start/flush durante esta correccion.

## Publicacion y limitaciones

Commit funcional web bdce1fe836d9c6805b5cfa4df06a1ea6a717df75. El despliegue/alias se registra despues de push autorizado a origin/preview. APK se entrega solo local; no GooglePlay, Produccion, main o DEMO. Sin SQL remoto, permisos nuevos, cambios de backendGPS, tarifas, consentimiento, geocercas ni asignaciones. 3B, retencion y archivo se mantienen apagados.

La validacion real con el movil debe pasar primero por la pantalla aislada de revision, nunca por el launcher que inicia seguimiento. Ver runbook asociado. No se afirma que el arreglo este certificado fisicamente mientras v28 siga instalado.

## Publicación web verificada

Push exclusivamente a origin/preview. Vercel Ready: dpl_5ji2EGhKhE82uzAR52jdkeEKbCmL, target preview, SHA dfe949be25e5f359e6ad3ed93a27b722c6ba5a8b (incluye corrección funcional bdce1fe8). Alias preview.tugeocercas.com y alias de rama Preview confirmados. El alias entrega HTTP 200 para la pantalla y su asset main-BiO5p8xY.js, que contiene el canal geofield-tracking-health y trackingHealthRequest. Consulta sin credencial: HTTP 401 authentication_required, Cache-Control no-store, private. No se presenta este rechazo esperado como una prueba autenticada del móvil.

Prueba física pendiente: v29 no instalado y servicio pausado. Los cuatro UUID, revisiones y diagnósticos nuevos siguen iguales al final offline; los 2.651 históricos conservan las huellas originales. Evidencias locales: GEOFIELD_PHASE6B_HEALTH_PREVIEW_HTTP_RESULTS.json, GEOFIELD_PHASE6B_HEALTH_PREVIEW_DEPLOYMENT.json y GEOFIELD_FIX02_HEALTH_FIX_DEVICE_PRESERVED.json. Esta adenda documental no modifica el código funcional certificado ni activa el teléfono.
