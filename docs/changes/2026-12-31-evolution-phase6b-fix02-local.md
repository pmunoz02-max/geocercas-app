> Actualizacion local: el verificador y la autorizacion offline estan implementados; ver [informe territorial](2026-12-31-evolution-phase6b-fix02-territorial-local.md). No equivale a instalacion remota ni piloto fisico.

# Evolution Fase 6B FIX02 - candidata local y puerta territorial cerrada

## Resultado y limites

Implementacion local preparada en preview, base 6a751c5e3a1c6147de6517c10676cfdfc9409b67. No se instala ni actualiza el movil; sigue v27. Ninguna fila real se lee, exporta, reclasifica, borra o reenvia en esta implementacion. Se conservan los cambios documentales previos del piloto/diagnostico.

GO de componentes locales y comportamiento fail-closed. NO-GO para activacion/certificacion integral: falta revisar, probar localmente y aprobar el nuevo verificador SQL privado; no se declara autorizado el almacenamiento local solo por consultar geometria. Su ausencia devuelve 503 y el cliente NO guarda nuevas coordenadas. Fase 6 no se cierra y Fase 7 no inicia.

## Cambios nativos

Proyecto local work/android-stage1d, package exclusivamente com.fenice.geofieldgps.preview. Candidata versionCode 28 / 1.11-preview-gps-fix02; sin APK de entrega ni instalacion, sin cambio de firma. Android build debug solamente.

- GpsDeliveryDecision: clasificador unico para todos los HTTP en el dispatcher nuevo. Confirmed solo con 2xx y booleanos ok:true/stored:true coherentes; error/reason contradictorios y duplicate no booleano producen inconclusive. La preautorizacion nunca se convierte en confirmacion, ni con un cuerpo erroneo stored:true.
- Excluded: motivos territoriales cerrados con stored:false, o 422 gps_privacy_restricted. Retired: 410/gps_position_withdrawn, stored:false, retryable:false verificados. Un 410 sin contrato queda inconclusive y fuera del reintento. Blocked: 401/403 o cambio de contexto. Temporary: red/0, 408,429,5xx. Desconocidos/corruptos quedan inconclusive. Estados distintos, no sinonimos de guardado.
- GpsSecureQueue: DB nueva gps_secure_queue_fix02.db (version 1), sin columnas lat/lng ni payload plano. AES-GCM con clave no exportable de Android Keystore cifra el payload completo; AAD liga UUID/org/usuario/version. Identidad, estado, revision/lease, HTTP, motivo allowlist y fechas son metadatos minimos. Fallo de clave, autenticacion criptografica o version no habilita plaintext fallback. Android sin Keystore compatible no acredita captura persistida.
- GpsCapturePermit: permiso de un solo uso para el string EXACTO de payload en memoria, org/actor/UUID/fecha y epoca de sesion. Maximo cinco segundos desde el inicio de consulta, medidos con reloj monotono. No reconstruye un payload historico ni lo obtiene de un recibo.
- GpsSessionFence + RuntimeSessionRenewal: epoca cambia atomicamente con cambio material de credencial/identidad, incluso A->B->A; guardar de nuevo la misma credencial no la rota gratuitamente. Se reutiliza renovacion existente sin credenciales artificiales ni cambio de usuario.
- Reservas/revisiones CAS y transacciones de la DB NUEVA: una sola lease, finalizacion por UUID/scope/revision/lease exactos. Una respuesta tardia tras cambio de sesion queda blocked, no confirmed. Una respuesta duplicada no puede sobrescribir retired/excluded. Un proceso interrumpido queda inconclusive; no se presupone que fallo el servidor ni se reenvia automaticamente.
- GpsFix02Controller: preautoriza solo capturas nuevas en memoria; URLs HTTPS Preview fijas, TLS normal, sin redirects, cuerpos de respuesta acotados. Sin permiso exacto/expirado/corrupto, red no disponible o verificador ausente, no encola coordenadas. Luego solo drena la DB nueva con maximo cuatro filas por pase; conserva backoff para temporales. Reutiliza watchdog/renovacion existentes, no nuevos sondeos permanentes. No se afirma ahorro energetico medido; el preflight agrega una consulta por captura candidata autorizada.
- ForegroundLocationService utiliza la ruta protegida. Despacho/cutover/escritura legacy dejan de ser rutas activas; ensureSqliteReady residual falla cerrado. No se escribe last_sent_position nuevo en preferencias. Se conserva calculo de deduplicacion existente con referencia solo en memoria y ligada a epoca; se utiliza location.time como fecha original del nuevo callback. No se consultan coordenadas historicas para deduplicar.
- TrackingService legacy no registrado mantiene ademas bloqueados en Preview su encolado y flush, evitando reintroducir el camino antiguo. GpsDrainPolicy antiguo se conserva para fixtures historicos; el dispatcher nuevo no lo consume.

## Privacidad, preferencias y backups

Las coordenadas NUEVAS solo llegan a SQLite tras permiso territorial verificable y se almacenan como ciphertext; no van a SharedPreferences ni a diagnosticos. La ultima decision de captura conserva solo scope, estado, codigo, motivo seguro y fecha. Ultima sincronizacion exige acuse valido y finalizacion local exacta; no se deduce de red validada ni servicio activo.

Manifiesto candidato allowBackup=false y reglas explicitas de exclusion de DB, sharedpref, root, files/external tanto en fullBackupContent como en cloud-backup/device-transfer. No se cambian permisos territoriales. Las preferencias actuales, tokens y copias GPS legacy NO se reescriben/cifran/limpian automaticamente: el sandbox/FBE del dispositivo y exclusiones de backup protegen su acceso, pero no se afirma que hayan dejado de contener plaintext. El cifrado nuevo no sanea retrospectivamente el historial. Debuggable sigue siendo propio de esta candidata debug, no un APK comercial certificado.

Sin verificacion previa online no hay GPS offline NUEVO persistido. Esta es una consecuencia explicita de la regla de privacidad, no una promesa de una cache de permisos inexistente. Una cache futura no puede garantizar revocacion instantanea offline y no se introduce aqui. La cola nueva puede conservar cifradas capturas ya autorizadas ante fallos temporales del envio; el servidor siempre vuelve a validar privacidad al recibir.

## Web y autoridad territorial

POST /api/auth?route=gps-capture-authorization, solo Vercel Preview/rama preview y Supabase mujwsfhkocsuuahlrssn. Limites de cuerpo y validacion de UUID/fecha/muestra; identidad viene de la sesion runtime. Reutiliza autenticacion y geocercas/asignaciones existentes. Se comprueba vigencia actual y en la fecha original de captura; fechas de asignacion invalidas no autorizan. Revalida contexto antes de responder. No llama send-position ni genera recibos/eventos/Storage.

IMPORTANTE: la geometria por si sola es insuficiente. gps_privacy_private contiene active/block_all y politica por sujeto, inaccesibles por el catalogo publico. Por eso la ruta exige ademas authorize_tracker_capture_preview, verificador de solo lectura propuesto que reutiliza gps_privacy_private.assert_point y gps_retirement_private.check_sample. Sin el verificador, sin permiso, con resultado corrupto o privado denegado, NO emite permiso. No hay fallback privilegiado ni nuevo grant de tablas. La autenticacion reutilizada usa touch:false en esta ruta: no actualiza last_seen_at ni tokens. Las escrituras/contratos del receptor anterior conservan touch:true por defecto.

La propuesta SQL NO fue ejecutada ni probada en PostgreSQL: se presenta primero por la puerta de aprobacion de 6B. Instalacion NO-GO hasta revision, pruebas locales y posterior autorizacion Preview. La prueba HTTP mock comprueba el contrato/errores, no prueba la funcion SQL ni permisos remotos.

Propuesta: outputs/GEOFIELD_PHASE6B_FIX02_CAPTURE_AUTHORIZATION_PROPOSAL.sql. Funcion nueva SECURITY DEFINER/search_path vacio, EXECUTE solo postgres/service_role; valida runtime/hash/org/actor y llama a las autoridades privadas existentes, sin escritura de posiciones, recibos o eventos. Puede adquirir locks de lectura heredados; no se presenta como funcion lock-free. No altera RPC existentes/tablas/RLS.

Rollback de propuesta: outputs/GEOFIELD_PHASE6B_FIX02_CAPTURE_AUTHORIZATION_ROLLBACK_PROPOSAL.sql. Antes de ejecutar se requiere inventario de consumidores SQL/PLpgSQL e indirectos y definicion/ACL verificadas; si hay incertidumbre, ABORTAR. SQL dinamico no puede detectarse universalmente. DROP RESTRICT, nunca CASCADE; primero retirar consumidor/emitir unavailable. No restaurar el dispatcher vulnerable para recuperar disponibilidad.

Salud nativa v2 muestra confirmados, excluidos, retirados, bloqueados, inconclusos, temporales y historicos retenidos, separados de los enviables. Web acepta v1 antigua y v2 nueva. Respuesta extra, incompleta o ajena se rechaza; ES/EN/FR, avisos de alcance y cero enviables no equivale a todo confirmado. El lector de salud no crea/migra DB ni modifica filas; legado no atribuible sigue fuera de cobertura declarada.

## Tratamiento seguro y definitivo de los 2330 historicos

1. **Conservacion inmediata, sin despacho:** la candidata no abre esos originales para escritura/cutover ni los publica. Tampoco los copia a la cola nueva. Los cuenta solo por metadatos/scope como historical_held. Es una regla para TODO legado, no un caso especial de 2330/una org. En el telefono actual v27 esta proteccion aun NO esta instalada y el contador puede seguir cambiando por su funcionamiento normal.
2. **Sin clasificacion inventada:** no marcar todos excluded/retired/confirmed por un log agregado. No fabricar un recibo ni un motivo historico ausente. Conservar UUID, cuerpos, estado, fechas/intentos, copias originales y diagnosticos existentes hasta resolver su disposicion.
3. **Disposicion propuesta sin reenvios:** preparar, con alcance exacto aprobado, conversion local cifrada verificable del conjunto retenido y sus copias, preservando identidad, contenido y evidencia. No crear un respaldo plaintext externo. Confirmar equivalencia/integridad antes de sustituir cualquier representacion antigua y hacerlo con recuperacion por version hacia delante. Esta conversion historica NO esta implementada ni ejecutada aqui: no es licito afirmar cifrado completo mientras los originales deban quedar intactos.
4. **Si posteriormente se autoriza retirar coordenadas:** decision local explicita por privacidad, no una confirmacion del servidor. Solo conservar tombstone minimo UUID/org/usuario/decision/motivo/fecha, sin coordenadas; convertir a retired remoto exclusivamente con evidencia remota exacta. Ninguna restauracion ni cambio de zona reactiva automaticamente esos UUID. Sin aprobacion de esa disposicion, quedan retenidos fuera de envio, no reintentados a perpetuidad.
5. **Regla de recuperacion:** nunca downgrade a v27 que volveria a drenar el legado. Android candidata v28 evita downgrade ordinario; no puede garantizar lo que haga un administrador con herramientas de downgrade forzado. Recuperacion controlada mediante version posterior conservando el bloqueo, datos y claves; no uninstall, clear, expiraciones ni activacion de retencion/archivo automatico.

## Pruebas y builds

Web: 89 comprobaciones distintas de cuatro archivos afectados acreditadas en pases focalizados. Ultimo pase 51/51 (autorizacion 20, salud v2 6, compatibilidad cliente v1 25); receptor GPS 38/38 acreditado en pase previo para los helpers modificados. Build web final exit 0, 10.74 s. No se ejecuta npm test general ni se repiten las 148 de 6A.

Android final: 58/58 (32 FIX02, 14 salud y 12 renovacion), cero fallos/errores segun JUnit XML. testDebugUnitTest y assembleDebug terminaron conjuntamente con exit 0, BUILD SUCCESSFUL in 46s. No se declaran tests SQL ni piloto fisico. git diff --check: exit 0; rama preview y HEAD 6a751c5e3a1c6147de6517c10676cfdfc9409b67 sin commit ni push.

Cobertura: 200 territorial terminal, 410 verificado retirado y no verificado retenido; 401/403 bloqueado, red/429/5xx temporal, acuse corrupto/contradictorio; AES-GCM roundtrip/AAD y manipulacion; fallo de clave sin fallback; backup desactivado; preservacion exacta de archivos/preferencias sinteticos historicos; UUID/payload; lease/revision/contexto tardio/duplicado, competencia real de dos threads; interrupcion retenida, permisos expirados/ajenos/payload cambiado, ausencia de verificador privado y denegacion PT403/PT410/PT422. Las pruebas criptograficas usan clave sintetica en memoria; no certifican hardware Keystore real del telefono.

Problemas encontrados y corregidos: firmas Kotlin nuevas/lambdas, compatibilidad Closeable de SQLiteOpenHelper con API 28, codificacion UTF-8 de traducciones y lectura sin fuente que debe seguir unknown. Se ajustaron solo dos expectativas de salud al modelo v2 (historicos ya no son enviables), manteniendo aislamiento/preservacion. No se modifican expectativas de Operations FIX-02A ni pruebas ajenas para forzar el pase.

## Proximo paso y exclusiones

Primero revisar y aprobar la propuesta del verificador privado; no activar nuevas capturas con una autorizacion parcial. Tras probar e instalar ese contrato con autorizacion separada, publicar web/endpoint antes de APK y hacer piloto fisico corto con version de firma verificada. No entregar esta build como actualizacion instalable antes de esa puerta. En ausencia de contrato el comportamiento seguro ya esta implementado.

Sin SQL remoto, commit, push, deploy, permisos nuevos, capturas/reenvios forzados, extraccion de coordenadas, Google Play, Produccion/main/DEMO. No se toca el movil en este trabajo local. 3B, retencion y archivo siguen OFF. NO-GO cierre integral Fase 6; no convertir pruebas con mocks en aprobacion de SQL o hardware.
