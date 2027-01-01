# Fase 6B: contrato GPS legacy implementado en local

Solo GeoField Preview. Proyecto de referencia: `mujwsfhkocsuuahlrssn`. Implementación Android externa en `work/android-stage1d`; documentación en la rama `preview` de `C:/dev/geofield-evolution-preview`, base `28fedfe3b00ebf16ef5054d59c1560d8a49051c8`. No se ha conectado ni leído el teléfono en este trabajo, ni ejecutado SQL o peticiones remotas. Sin commit, push, deploy o instalación Android. 3B, retención y archivo automático siguen apagados.

## Resultado y alcance

GO para preparar el inventario y manifiesto local en un piloto físico posterior, manteniendo GPS pausado. NO-GO para borrados reales, reenvíos históricos o cierre definitivo de la privacidad legacy: faltan el inventario físico, su cobertura y la aprobación de un manifiesto concreto. La compilación no demuestra clasificación de las 2.651 filas reales ni saneamiento del teléfono.

Se implementan clasificación conservadora, manifiesto exacto por ámbito, aprobación explícita, almacén cifrado separado, diario recuperable y disposición por categoría. No hay importador de históricos ni llamada a ingestión GPS en el motor nuevo.

## Componentes

| Archivo Android | Responsabilidad |
| --- | --- |
| GpsLegacyModel.kt | Identidad, categorías, evidencia independiente, manifiesto y política de disposición. |
| GpsLegacyInventory.kt | Lectura local acotada de fuentes existentes, metadatos autorizados y controles privados de integridad. |
| GpsLegacyNativeContext.kt / GpsLegacyActorVerifier.kt | Leer identidad sin restaurar `.bak`; acreditar actor mediante la consulta nativa de salud ya existente, únicamente al aprobar/aplicar. |
| GpsLegacyCrypto.kt | AES-GCM/Android Keystore, claves separadas por lote y propósito, escritura atómica y verificación de lectura. Sin alternativa en texto plano. |
| GpsLegacyDispositionJournal.kt | Manifiesto versionado e inmutable, aprobación, pasos y recuperación. Fragmentos acotados evitan el límite de CursorWindow con miles de referencias. |
| GpsLegacySanitizer.kt | CAS dentro de transacción SQLite, preferencias selectivas, copias `.bak`, secure_delete, checkpoint y VACUUM. |
| GpsLegacyDisposition.kt | Bloqueo entre procesos, precondiciones, aprobación exacta, conservación antes de retirar y recuperación hacia delante. |
| GpsLegacyDispositionGate.kt | Barrera Preview contra antiguos migradores y reimportación, incluso sin la preferencia de bloqueo. |
| GpsLegacyReviewActivity.kt | Clasificar, revisar referencias, proponer, aprobar y aplicar como acciones separadas; recuperación manual de lotes interrumpidos. |

También se adaptan los migradores antiguos y entradas de servicio, boot, red y watchdog. El controlador GPS y la sincronización manual de v29 se detienen durante una disposición. La revisión no inicia el servicio. Los contratos de privacidad territorial y de recibos del servidor no cambian.

## Clasificación verificable, sin inventar evidencia

- LEGITIMATE_PENDING: autorización al capturar, vínculo original y ausencia observada acreditados.
- LEGITIMATE_UNRESOLVED: legitimidad acreditada, persistencia todavía no resuelta.
- PERSISTED: recibo/vínculo original independiente verificado; no basta una marca local.
- EXCLUDED y WITHDRAWN: evidencia definitiva ligada al original; resultados distintos.
- UNVERIFIABLE: falta evidencia, UUID original o procedencia suficiente.
- IDENTITY_CONFLICT: contradicción entre columnas, payload o copia de procedencia.
- SOURCE_UNAVAILABLE: dependencia no disponible; no se convierte en ausencia o exclusión.

`sent`, UUID generado al migrar y campos `stored/authorized/status` del JSON original no son pruebas. La identidad original y la de metadatos se mantienen separadas. Comparación tipada de UUID sin reescribir originales. No se fusionan copias por nombre, posición, semejanza o fecha.

**Límite deliberado:** el puerto de evidencia independiente existe, pero su adaptador predeterminado no aporta confirmaciones. No se ha creado una API universal de recibos legacy ni se ha consultado el servidor. En la clasificación física, toda fila sin evidencia verificable quedará UNVERIFIABLE; no se etiquetará falsamente como exterior, legítima o persistida. La consulta de salud acredita al actor actual, NO las capturas históricas. Aportar prueba remota por UUID exigiría el contrato autorizado separado descrito en el diseño, sin usar ingestión como consulta.

## Manifiesto y aprobación

El manifiesto enumera cada copia física exacta por almacén/localizador, ámbito, UUID original si existe, UUID de metadatos separado, revisión, estado antiguo, indicador sent, generación de fuente, clasificación, referencia opaca de evidencia y acción. Contiene solo metadatos; no contiene coordenadas, payloads, geometrías ni hashes espaciales. Su huella liga la aprobación al conjunto exacto. Las fuentes y contenido originales se verifican con controles privados cifrados, separados de la auditoría y retirados al finalizar.

HOLD es la acción predeterminada. RETAIN_ENCRYPTED solo se admite para categorías legítimas pendientes/no resueltas. ERASE_LOCAL se permite para persistidas, excluidas o retiradas acreditadas; las no verificables requieren revisión y una decisión explícita de minimización por privacidad. Una identidad contradictoria o fuente no disponible no se elimina mediante esa opción.

La aprobación exige ámbito exacto, actor acreditado recientemente, huella completa, motivo enumerado y reconocimiento de no reenvío; la minimización exige además revisión completada. Aprobar no ejecuta. Aplicar exige otra confirmación manual, pausa GPS, ausencia del servicio activo y comprobación de la identidad durante el proceso. La evidencia de actor caduca a los cinco minutos: no concede autorización indefinida.

## Conservación y saneamiento

Las capturas legítimas se copian íntegramente al almacén privado cifrado no enviable y se releen/verifican antes de retirar la copia aprobada. Se conservan campos desconocidos y BLOB; no se reserializa el payload ni se cambia su representación numérica. Las claves de conservación son distintas de las del control de ejecución y de la cola GPS nueva. No se elimina la clave compartida de la cola nueva.

El inventario comprende todas las filas del ámbito en SQLite v5/v2, incluidas marcas antiguas sent como auxiliares no confirmadas, y las claves GPS conocidas de las dos preferencias y sus `.bak`. Los 2.651 pendientes y las 1.664 marcas antiguas se cuentan por separado; también las copias físicas. Entradas sin identidad, esquemas desconocidos, exceso de límites o copias adicionales sin adaptador bloquean aprobación. No se afirma cobertura de cualquier archivo arbitrario fuera del inventario controlado.

Las preferencias conservan sesión, otras claves y entradas ajenas; los elementos supervivientes mantienen sus lexemas originales. Una `.bak` divergente detiene la propuesta. Si es idéntica, ambas representaciones deben estar incluidas y se usa el protocolo de SharedPreferences; no se elimina una copia divergente manualmente.

SQLite vuelve a comparar la fila completa dentro de la transacción antes de retirarla, con ámbito exacto. Se usa secure_delete, checkpoint TRUNCATE, VACUUM e integrity_check; no se borra WAL a mano. Un WAL/journal pendiente, bloqueo, falta de espacio o error deja el lote sin completar. Es saneamiento lógico del almacenamiento controlado, no garantía de sobreescritura física de flash, copias externas o dispositivos rooteados. No se toca el contenido legítimo de otros ámbitos.

## Interrupciones e idempotencia

El diario persiste intención antes de cambiar una fuente, después marca aplicación y saneamiento. Una interrupción conserva la pausa y permite cargar manualmente el lote exacto, verificar lo ya aplicado y continuar hacia delante. No se restaura texto plano retirado. La fase finalizing recupera una interrupción anterior o posterior a la retirada del control cifrado. Un lote bloqueado impide que otro lo adelante. Cambios de contenido, revisión, generación, identidad o sustitución de fila provocan rechazo; una fila ausente antes de una intención persistida no equivale a saneamiento realizado.

No hay recuperación automática al arrancar, ni reimportación a una cola enviable. Preview rechaza los migradores anteriores incluso si falta la preferencia de bloqueo o existe el antiguo indicador de cutover. Boot/red/watchdog no reabren TrackingService legacy. No se garantiza impedir que una APK antigua instalada fuera del procedimiento o una pérdida total del estado local recree datos; esa garantía remota adicional no existe y no se inventa con una marca local.

## Pruebas y artefactos

Resultados finales, identificación del APK y hashes: `outputs/GEOFIELD_PHASE6B_LEGACY_V30_RESULT.json` del workspace. Pruebas nuevas en `GpsLegacyContractTest.kt`; conservación de pruebas afectadas de salud y sincronización manual. Datos exclusivamente sintéticos, SQLite nativo de Robolectric y cifrado AES-GCM de prueba; Android Keystore físico todavía no validado para este módulo.

Regresiones: matriz de evidencias, identidad, aislamiento por organización/usuario, UUID generados, JSON malformado, revisión y cambio de fuente; aprobación exacta; preservación binaria y numérica; cifrado/AAD/manipulación; respaldo divergente; WAL; interrupciones antes/después de modificación y limpieza del control; sustitución concurrente y cambio de identidad; manifiesto de 2.651 pendientes más 1.664 auxiliares; bloqueo de reimportación y apertura de revisión sin servicio.

Durante el desarrollo se reprodujo y corrigió el uso incorrecto de execSQL para pragmas que devuelven filas, y la comprobación de contenido se reforzó dentro de la transacción. Se preparó almacenamiento fragmentado del manifiesto para no depender de una sola fila mayor que CursorWindow. No se han modificado ni omitido las pruebas anteriores para obtener verde.

APK candidato v30, `1.13-preview-legacy-review`, paquete `com.fenice.geofieldgps.preview`. No instalado. Los puntos de red siguen dirigidos a `https://preview.tugeocercas.com`; la revisión legacy no envía capturas. Firma y hash deben coincidir con el resultado reproducible adjunto antes de actualizar.

## Próximo paso físico, solo clasificación

Seguir el [procedimiento de clasificación](2026-12-31-evolution-phase6b-legacy-classification-runbook.md). Conectar el móvil desbloqueado únicamente cuando se indique que la candidata está verificada. Actualizar sin desinstalar ni borrar datos; mantener pausa y abrir solo la pantalla de revisión. Clasificar no equivale a aprobar: no pulsar minimización, aprobación o aplicación en ese primer paso. Se revisará el conteo real y la cobertura antes de solicitar una decisión sobre disposición.

## Evidencia final reproducible

100/100 pruebas afectadas: 77 legacy, 11 sincronización manual y 12 salud; cero fallos. `testDebugUnitTest` focalizado y `assembleDebug`: exit 0.

APK SHA-256: `afc1860f404c008bb1d9684fcfdf0871072071335d2fd7c7c417bcbd4c0cd71f`. Certificado: `10e76827e4cc3edba8aca683e38a5150e3be86bd35a3292b5bcc1d9d29164adb`. Firma verificada; paquete/versionCode 30 confirmados mediante aapt. Fuente ZIP SHA-256: `b98c984cbb1379b780d35326833e87fe1ff412078f7b28f9e494724ce77fa84e`.

Comando local: `gradlew.bat testDebugUnitTest --tests com.fenice.geofieldgps.GpsLegacyContractTest --tests com.fenice.geofieldgps.GpsReviewedSyncTest --tests com.fenice.geofieldgps.TrackingHealthReadTest assembleDebug --console=plain`, con JAVA_HOME del JBR de Android Studio. No se repiten las 240 certificaciones anteriores ni se ejecutan pruebas sobre las colas reales.
