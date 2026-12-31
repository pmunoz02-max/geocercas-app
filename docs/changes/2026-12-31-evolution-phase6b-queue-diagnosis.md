# Evolution 6B - diagnostico de acumulacion GPS v27 y solucion permanente

## Resultado

NO-GO para cerrar Fase 6. El piloto acredita lectura real de servicio/permisos/conectividad/cola y ausencia de confirmacion inventada, pero descubre defectos materiales de clasificacion de rechazos, acumulacion y privacidad local. Solo diagnostico/propuesta: no se cambia codigo funcional, esquema local/remoto, estados, preferencias o permisos; sin commit/push/deploy.

## Evidencias y metodo acotado

Reporte del usuario: 2026-12-31 07:59:16, v27, servicio activo, actualizaciones de ubicacion registradas, red validada, permiso de segundo plano NO; 2326 pendientes, cero cuarentena, sin confirmacion explicita. Actualizacion de v26 ya conservaba sesion/ambas DB por hashes inmediatos; no atribuir la cola a una perdida causada por instalar v27.

Lectura nativa posterior: queried_at_ms 1798722179988, 2026-12-31T13:02:59.988Z (08:02:59.988 UTC-5). Se ejecuto un auxiliar diagnostico local mediante app_process bajo run-as del paquete Preview, usando SQLiteDatabase.OPEN_READONLY. Solo SELECT de metadatos agregados, sin seleccionar lat, lng, payload_json, source_queue_item_json ni cuerpos; la DB completa NO se extrae. No se invoca servicio GPS, red, renovacion, migracion o despacho. El auxiliar queda en cache/gps_queue_read_only_6b.jar; no cambia la APK ni escribe la cola. Su fuente local esta en outputs/phase6b-queue-diagnostic, sin credenciales. El SO/servicio siguen funcionando por su cuenta; no se congelan ni se atribuyen sus cambios naturales a esta lectura.

Ambito nativo actual verificado: org ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a, usuario 49715346-0f7b-4f81-9286-c27000263c0b. NO es el Test Limite Org del piloto web 6A; no mezclar sus contadores ni atribuir el nombre de otra organizacion. No se cambia de cuenta/org para investigar.

| Metadato del ambito actual | Resultado |
| --- | --- |
| Pendientes sent=0/pending | 2330 |
| Antiguedad minima | 2026-12-29T15:35:47.484Z; 10:35:47.484 UTC-5, unas 45.45 horas |
| Captura pendiente mas reciente | 2026-12-31T13:02:00.483Z; 08:02:00.483 UTC-5 |
| Nunca intentados | 101 |
| Con al menos un intento | 2229 |
| Maximo de intentos fallidos registrado | 36 |
| 29 dic UTC | 752 pendientes |
| 30 dic UTC | 1522 pendientes |
| 31 dic UTC | 56 pendientes |
| Cuarentena del ambito | Ninguna fila agrupada; consistente con cero informado |
| Filas marcadas sent=1 en este ambito | 1664; banderas locales historicas, NO se consulto ni se vuelve a acreditar el servidor |
| Version SQLite | 5 |
| Archivo GPS completo | 34709504 bytes, 33.10 MiB; incluye otras filas, no es el tamano exclusivo de los 2330 |
| SQLite legacy completo | 45056 bytes |
| Copias JSON legacy importadas en las filas de este ambito | 0 source_queue_item_json no nulos |
| Filas sin org/user en tabla inspeccionada | 0 |

La diferencia 2326 a 2330 son dos muestras en momentos distintos con el servicio activo, no prueba duplicacion. No se compararon coordenadas para deducir duplicados. attempt_count aumenta al programar retry; no es contador de POST exitosos ni evidencia suficiente del motivo de cada rechazo.

Los mensajes de advertencia existentes del telefono, filtrados EN el dispositivo antes de salir, contienen 30 entradas HTTP 2xx without stored=true. No aparecen HTTP 410 en esa muestra de buffer. El buffer no es un historial completo: ausencia de 410 ahi NO demuestra que nunca ocurrio. No se extraen otros logs, stack, tokens o cuerpos. Un primer guardado del agregado uso una ruta outputs inexistente bajo el proyecto nativo; se corrigio la ruta y se guardaron solo contadores, sin ampliar la lectura.

Vercel Runtime Logs de SOLO dpl_HfwRezTcxhMG1GdzdYwexDG8pcqT, Preview 6a751c5e, consulta de logs existentes: mensajes position_not_stored con reason outside_assigned_geofence, assignments_checked 1, geofences_checked 1. Ejemplos 08:05:06.83, 08:05:08.21, 08:05:09.90 y 08:05:11.61 (hora mostrada por Vercel). No contienen coordenadas. No se genero ninguna solicitud GPS de comprobacion. Este mensaje saneado no incluye actor/UUID: evidencia rechazo territorial en el despliegue y es compatible con el buffer nativo, pero no permite asignar individualmente los 2330 motivos a este telefono.

No hay respuesta por fila persistida en la cola: columnas attempt_count/next_retry_at/sent/queue_state, sin last_http_status/last_reason. Por tanto NO se inventa una distribucion historica por 200/410/422/401, ni se reconstruyen respuestas por coincidencias.

## Causa y contratos comprobados

1. **Rechazo territorial no terminal.** API send-position devuelve HTTP 200 ok:true, stored:false y motivo territorial conocido. GpsDrainPolicy lo llama POLICY_DEFERRED. processPendingPositions ejecuta schedulePayloadRetry para todo resultado distinto de STORED; conserva sent=0/queue_state=pending, payload y coordenadas, e incrementa intentos. El continue solo permite pasar a otra fila: no resuelve la anterior. Es un bucle reproducible por lectura del contrato y ya cubierto por una prueba existente que exige conservar/reprogramar el rechazo; no se repite ni altera esa prueba.
2. **410 ignorado como definitivo.** postQueuedPosition solo usa GpsDrainPolicy.classify para 2xx. Para 410 llega a HTTP result=410; SQLite row kept for retry y retorna RETRY_LATER, aun si el cuerpo dice gps_position_withdrawn/retryable:false. Ademas classify aislado devuelve RETRY_LATER para todo no-2xx. El servidor ya dispone de checkGpsWithdrawal ANTES de replay/3B/gate territorial y de guard PT410: mantiene la proteccion antirrecreacion con 3B OFF. El defecto es nativo; no justifica modificar ese guard ni probar reenviando un UUID retirado.
3. **Acumulacion ilimitada con consumo recurrente.** enqueuePosition se declara unbounded y conserva cada captura admisible por el productor ANTES del veredicto territorial servidor. Backoff por fila hasta 15 minutos, sin terminalidad. El watchdog corre cada 30 s; cada pase examina hasta 4 filas y puede ademas dispararse por callbacks/arranque/sesion. La ranura preferLatest ayuda a capturas nuevas pero no elimina la acumulacion ni el coste reiterado. Retrasos/backoff no solucionan rechazos definitivos.
4. **Sin confirmaciones falsas en lo observado.** GpsDeliveryAcknowledgement requiere 2xx + booleanos ok:true/stored:true. Nuevo metadato de ultima sincronizacion se escribe DESPUES de confirmPayloadSent exacto. stored:false/410 no se convierten en guardado; esto es correcto. La ausencia de acuse explicito en v27 no demuestra que nunca se guardo GPS: hay 1664 banderas sent historicas y el nuevo metadato no reconstruye confirmaciones antiguas.
5. **No es explicable por permiso background NO.** El servicio y registro de actualizaciones fueron acreditados por el usuario, y hay comunicacion/rechazos del servidor. El permiso puede limitar continuidad en escenarios del SO, pero no convierte stored:false en fallo de red. No se amplia el permiso para ocultar este defecto.

Configuracion escalar actual leida sin secretos: tracker_enabled=true, gps_diagnostic_mode_enabled=false, frequency_minutes ausente. El codigo recurre a frecuencia JWT y, si falta, DEFAULT_FREQUENCY_MINUTES=1. No se extrajo/decodifico el token para probar frecuencia efectiva; el buffer no retuvo LOCATION_REQ. No afirmar que corre a 5 min ni a 1 min como hecho fisico. Tampoco atribuir el volumen a modo diagnostico ON: esta OFF en la lectura. Registrar frecuencia efectiva no sensible en la futura salud resolveria esta falta de evidencia.

## Privacidad local: lo garantizado y lo pendiente

- DB y preferencias en almacenamiento privado del paquete, bajo identidad Android. El dispositivo informa ro.crypto.state=encrypted, ro.crypto.type=file. Esto NO equivale a cifrado propio de la app ni evita acceso dentro de un dispositivo desbloqueado con depuracion ya autorizada.
- SQLite se abre con SQLiteDatabase estandar sin clave. Schema v5 contiene lat/lng, payload_json y source_queue_item_json. El encolado guarda datos originales antes del control territorial remoto: puede conservar posiciones exteriores aunque el servidor las rechace. No se miraron sus valores ni se comprobo la ubicacion de ninguna fila.
- Preferencias privadas conservan pending_position_queue (287514 caracteres), quarantined_position_queue (63917) y last_sent_position (473). Sus tamanos se midieron DENTRO del telefono, sin exportar contenido. Son representaciones con datos de posicion segun el codigo; su ambito y equivalencia exacta con SQLite no se asumen ni se atribuyen todos al tracker actual. Copy-only cutover conserva esos originales deliberadamente; cuarentena cero de la vista actual no significa que no existan otras colas historicas.
- El paquete instalado informa DEBUGGABLE y ALLOW_BACKUP. El manifiesto no declara allowBackup=false ni exclusiones fullBackupContent/dataExtractionRules. No hay prueba de una copia de respaldo realizada, pero falta excluir explicitamente localizacion/credenciales del respaldo o transferencia. Debuggable es propio de este piloto; no se extrapola a Produccion, que no se inspecciona.
- No se borra ninguna copia ni se cifra/migra ahora. Tampoco se lee el historial de coordenadas para clasificarlo. Sanitizar el DTO/log no sanea el almacenamiento: son protecciones distintas.

## Solucion permanente propuesta, sin aplicarla

### A. Clasificacion unica de entrega y estados persistentes

Usar el mismo clasificador en TODOS los codigos HTTP, no solo 2xx. Resultado tipado distinto de confirmacion:

| Evidencia de respuesta | Estado local propuesto | Despacho automatico |
| --- | --- | --- |
| 2xx, ack stored:true valido por contrato/identidad exacta | confirmed | No; conservar evidencia valida |
| 200 stored:false y motivo territorial cerrado/verificado | excluded_policy, NO guardado | No para esa captura; cambio posterior de zona no reactiva historia |
| 410 con error gps_position_withdrawn, stored:false/retryable:false y contrato valido | retired, NO guardado | Nunca recrear ni generar nuevo UUID |
| 422 gps_privacy_restricted reconocido | rejected_policy, NO guardado | No; diagnostico/revision explicita |
| 401/403 | waiting_auth/authorization | Pausar contexto; sin vaciar sesion/cola ni usar otra identidad |
| 429, 5xx, fallo de red | retry_wait | Acotado con Retry-After/backoff/jitter y presupuesto de red |
| Respuesta inesperada/corrupta o 410 no verificable | inconclusive/held | Sin confirmacion ni reenvio agresivo; revision con evidencia |

Detener reintentos NO es confirmar, archivar ni borrar. En esta propuesta se conservan los registros actuales hasta una decision autorizada de privacidad. Guardar atomicamente con revision/CAS UUID, scope, resultado seguro, HTTP, motivo allowlist, fecha de intento/acuse, ultimo error clasificado y contador. No guardar cuerpos de respuesta, stack ni coordenadas como diagnostico. Respuestas tardias y otra identidad no pueden cambiar estado. Presupuesto por pase ya existente se conserva y se refuerza con presupuesto temporal/diario por dispositivo; no activar workers extra.

Necesita migracion LOCAL aditiva (SQLite v5 -> v6 propuesta): columnas metadata de resultado/revision/fechas, indices por scope/estado/retry; estados nuevos excluidos del dispatcher. Nada de SQL remoto para corregir este bucle. Migracion sin reinterpretar sent=1 como recibo nuevo; filas viejas sin motivo siguen unknown. No clasificar retrospectivamente todos los pendientes como exteriores a partir de logs agregados. No realizar reenvios masivos para reconstruir motivos.

### B. Privacidad antes de persistir nuevas capturas

Reutilizar una fuente autorizada de geocercas/asignaciones vigentes para una politica local ligada a org/actor/modalidad/version/vigencia. Personas restringidas por defecto; ninguna ampliacion exterior. Fuera, sin politica verificable o con decision incierta: no crear un historial local de coordenadas; solo motivo/metadato no espacial. El servidor sigue siendo autoridad y revalida siempre. Flotas solo con modalidad exterior explicitamente autorizada por servidor, nunca por un switch local generico.

Una cache offline no puede garantizar revocacion remota instantanea. Debe definirse explicitamente vigencia maxima/condiciones de uso; si se exige conocimiento actual del servidor y no esta disponible, fallar de forma restringida, no afirmar autorizacion. No inventar una vinculacion geografica ni reconstruir capturas antiguas. No aplicar un umbral de precision universal que pierda posiciones legitimas sin regla aprobada.

Cifrar los registros que legitima y temporalmente deban permanecer en el dispositivo mediante clave protegida por Android Keystore; excluir DB, preferencias de posicion y credenciales de backup/transferencia. No generar nuevas copias plaintext al migrar. Mantener los datos existentes intactos hasta aprobar su tratamiento especifico. No activar retencion/archivo automaticos ni purgas como arreglo de emergencia.

### C. Datos actuales y recuperacion

Inventario existente solo de metadatos y scope; no barrer/exportar coordenadas. Futura correccion debe primero detener bucles nuevos sin reasignar ni recrear filas. Los originales se conservan hasta aprobar una retirada/transformacion exacta y transaccional. Para retiradas verificadas, preservar identificadores minimos antirreintentos, no coordenadas; nunca fake stored=true. La politica de saneamiento de copias legacy requiere aprobacion separada y no se mezcla con el cambio de clasificacion.

Rollback de la futura version no debe volver a un binario que reintente filas retired/excluded. Mantener una puerta de compatibilidad de version de cola y parada segura; sin downgrade destructivo, uninstall, borrado ni restauracion de permiso vulnerable. Si falla lectura de una cola cifrada/version nueva, mostrar unavailable y detener despacho, no tratarla como vacia.

### D. Salud y criterios acotados de aceptacion

Mostrar pendientes enviables separados de excluidos, retirados, bloqueados por auth, inconclusos y cuarentena; antiguedad, ultima respuesta segura y alcance parcial legacy. Ultima sincronizacion solo por acuse valido; cero pendientes enviables no significa todas guardadas. Mostrar fuente/hora/frecuencia efectiva sin tokens ni coordenadas.

Regresiones imprescindibles futuras: 200 territorial y 410 salen del despacho sin stored=true; UUID/payload/identidad preservados; 503/red siguen reintentables; 401/403 no cruzan scope; respuestas tardias/concurrencia no reactivan terminales; reapertura conserva estados; migracion no pierde originales; lectura/log/export diagnostico sin coordenadas; backups excluidos/cifrado funcional y recuperacion segura. Un piloto corto con trafico normal, sin forzar UUID retirados ni cambiar territorios. No repetir las 51 pruebas ya aprobadas salvo cambios materiales que las afecten.

## Alcance de esta ejecucion

Evidencia local: outputs/GEOFIELD_EVOLUTION_PHASE6B_QUEUE_METADATA.json; GEOFIELD_EVOLUTION_PHASE6B_QUEUE_RESPONSE_COUNTS.json; GEOFIELD_EVOLUTION_PHASE6B_CAPTURE_CONFIG.json; GEOFIELD_EVOLUTION_PHASE6B_EFFECTIVE_INTERVAL.json (sin entradas, no inventa frecuencia).
Solo consultas de metadatos locales y logs Preview existentes. Sin SQL remoto, descargas DB, coordenadas, cuerpos/payloads, credenciales, borrados, archivados, reenvios forzados, ajustes del telefono, cambios de app o backend, commit, push o deploy. Se anade solo documentacion diagnostica y auxiliar local. 3B/retencion/archivo OFF; Produccion/main/DEMO intactos.
