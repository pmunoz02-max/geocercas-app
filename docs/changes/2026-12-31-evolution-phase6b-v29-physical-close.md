# Android Preview v29: instalación y piloto físico de salud y reconexión

## Conclusión

**GO** para instalar y usar v29 en este piloto Preview: consulta de salud autenticada corregida y cuatro registros offline sincronizados con recibo explícito y persistencia única. El servicio GPS permanece pausado. No se inicia otra fase ni se activa seguimiento exterior, retención o archivo.

Proyecto exclusivo `mujwsfhkocsuuahlrssn`; usuario pmunoz02 en pruebatugeo. No se accede a Producción, main o DEMO. No se ejecuta SQL remoto: las comprobaciones del servidor usan la API PostgREST existente, solo identificadores y fechas. Los únicos envíos son los cuatro autorizados desde la app, sin coordenadas en diagnósticos.

## Instalación conservadora verificada

- Paquete `com.fenice.geofieldgps.preview`, actualización v28 → v29 / `1.12-preview-health-session` mediante install -r.
- Certificado instalado y candidato coinciden: SHA256 `10e76827e4cc3edba8aca683e38a5150e3be86bd35a3292b5bcc1d9d29164adb`.
- APK SHA256 `f007f760ab85f5b1dffde21d0b7f8613ff504c80a34b21d86e9da4279f4604c1`. Los destinos Preview de salud y envío GPS se comprueban dentro del APK compilado; el base URL del WebView está fijado a Preview.
- firstInstallTime conserva `2026-10-07 17:26:46`; lastUpdateTime pasa a `2026-12-31 16:41:37` (hora local del dispositivo).
- Antes de instalar: Wi-Fi/datos desconectados, ruta `none`; force-stop al terminar, sin launcher normal. Esto evita envíos por MY_PACKAGE_REPLACED durante la actualización.
- Ambas bases históricas, sus WAL y los dos archivos originales de preferencias conservan exactamente sus huellas antes/después de instalar. Los cuatro pendientes nuevos conservan UUID, estado y revisión hasta la confirmación autorizada. No se desinstala ni borra almacenamiento.

La primera apertura de revisión encontró el móvil bloqueado. No se pulsó ningún botón ni se envió el lote. Se pausó Preview, se restauró la red y el usuario desbloqueó la pantalla. Después se abrió exclusivamente GpsReviewActivity y se comprobó la ausencia del servicio.

## Salud real con sesión nativa vigente

Se pulsa «Consultar salud (sin iniciar GPS)» en la pantalla nativa de revisión. Respuesta real HTTP200, `kind=tracker_health`, organización, actor y sujeto propios. Fecha del servidor: `2026-12-31T21:44:20.544Z`.

La respuesta muestra comunicación y persistencia `observed`; servicio y sincronización remotos siguen `unknown`, que es correcto: esta consulta no demuestra proceso en ejecución ni cola vacía. No renueva la sesión, no inicia GPS y no cambia los pendientes. El fallo previo por usar la copia web obsoleta no se reproduce en este flujo nativo actualizado. No se extrajeron credenciales para la prueba.

El piloto usa la pantalla aislada de revisión para respetar GPS pausado; no se abre el launcher de seguimiento para producir capturas nuevas. La integración web del canal ya tiene sus pruebas focalizadas y despliegue acreditados; no se repiten.

## Lote cerrado y recibos

La API metadata del servidor devuelve cero filas para estos cuatro UUID antes del envío. El diálogo nativo muestra exactamente cuatro registros y sus UUID; se valida la selección y se confirma «Sincronizar este lote» una sola vez. El código no permite reemplazar una revisión cambiada por otra fila ni añadir llegadas posteriores.

| UUID original del cliente | UUID persistido en servidor | Filas | Evidencia local |
| --- | --- | --- | --- |
| 4a1d93a9-19b3-4c89-8513-0b029425f16c | 007cd561-8e8a-4b21-a86d-ccdd51d98615 | 1 | HTTP 200 / explicit_stored_ack |
| 6afb405c-1c59-4e42-a362-a3172ca651ac | db685f5e-40f6-46e8-bda7-35b8e3da7ee2 | 1 | HTTP 200 / explicit_stored_ack |
| 6fa3d4d6-0708-467b-9351-5fefb484011b | 72570851-a7d9-429b-9bc3-034f11d18e10 | 1 | HTTP 200 / explicit_stored_ack |
| da853fa2-301b-4c31-b7a4-8e64801f271d | 9fa18787-1cc9-4263-9901-02bdd47a0580 | 1 | HTTP 200 / explicit_stored_ack |

Por cada UUID se observa un único incremento de intento y revisión +2 (claim/finish CAS). La interfaz muestra confirmed/HTTP200 y el registro persistido conserva `reason=explicit_stored_ack`, que solo se produce tras validar el ACK `ok:true, stored:true`. El ACK HTTP heredado no repite el UUID; la correlación se comprueba mediante la solicitud exacta y una lectura independiente del servidor. No se reconstruye un JSON de recibo que no fue retenido.

Resultado del servidor: una fila por UUID, cuatro filas en total. Todas las inserciones de este actor y organización desde la confirmación corresponden a esos cuatro UUID; cero identificadores inesperados. Las fechas originales de captura, 17:54:23.245Z a 17:57:25.422Z, se conservan; recepción real entre 21:45:32.018Z y 21:45:39.647Z del 2026-12-31. Así se distingue captura offline de sincronización posterior.

## Integridad y estado final

- Cola cifrada nueva: diez registros antes y después; pasa de seis confirmados + cuatro temporales a diez confirmados, cero pendientes. No se crean capturas adicionales.
- Los seis confirmados anteriores mantienen sus metadatos completos sin cambios.
- Los 2.651 históricos sent=0 conservan huellas de ambas bases/WAL, mismos extremos temporales y máximo de 36 intentos. Las huellas coinciden también con la línea base anterior a v28.
- Los 1.664 con marca sent legacy permanecen intactos; no se reinterpretan como recibos nuevos.
- Los dos archivos originales de preferencias conservan su huella: sesión e identidad no se reemplazan. El nuevo indicador de pausa y los ACK se guardan en sus archivos de diagnóstico separados.
- Al terminar se hace force-stop de Preview; servicio ausente y `gps_manual_review.held=true`. Wi-Fi/datos restaurados a 1/1, ruta activa 231.
- No se pulsa «Reanudar seguimiento». No se borra, importa ni reenvía ningún histórico. No se cambia 3B, retención ni archivo, que deben seguir apagados.

## Históricos: regla permanente

Los 2.651 quedan segregados como historical_held y fuera de toda sincronización automática, del lote revisado y de la importación a la cola nueva. No se inventan UUID, permisos de captura o recibos para rescatarlos. Se conserva el original; cualquier retirada futura exige una decisión explícita y un procedimiento propio. No se activa una purga o archivo automático para resolver el contador.

## Evidencias reproducibles

Archivos locales privados en outputs: GEOFIELD_V29_BEFORE_INSTALL.json, AFTER_INSTALL.json, INSTALL_INTEGRITY.json, COMPILED_TARGETS.json, HEALTH_AUTHENTICATED.json, REVIEWED_FOUR_DIALOG.json, REVIEWED_SYNC_UI.json, AFTER_REVIEWED_SYNC.json, SERVER_BEFORE_SYNC.json, SERVER_AFTER_SYNC.json, FINAL_INTEGRITY_AND_RECEIPTS.json, FINAL_PAUSED_STATE.json y PHYSICAL_PILOT_RESULTS.json (todos con prefijo GEOFIELD_V29_). Sin coordenadas ni credenciales. El volcado temporal de interfaz del teléfono se retira; no se tocan datos de la app.

Se reutilizan las 67 pruebas web y 23 Android ya aprobadas, junto con las certificaciones interior, exterior, offline y vencimiento. No se repiten suites ni builds, no se modifica código o SQL y no se hace nuevo commit, push o deploy en este paso.
