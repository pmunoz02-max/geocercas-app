# Contrato de disposición de colas GPS legacy

**Estado actual:** ejecutado el lote explícitamente autorizado de 4.316 referencias en Preview móvil, con cero restantes, auditoría mínima y gate de reimportación. Diez confirmados y sesión conservados; GPS pausado. No autoriza otras retiradas o reenvíos. [Cierre físico y límites](changes/2027-01-01-evolution-phase6-authorized-legacy-close.md). Los estados de diseño/local/piloto siguientes se conservan como antecedentes.

Estado: implementado y probado en local (v30); sin instalación física, clasificación real ni disposición ejecutada. Solo GeoField Preview, proyecto mujwsfhkocsuuahlrssn. Este documento no autoriza borrados, envíos, cambios de esquema o acceso a Producción, main o DEMO. GPS permanece bajo la pausa del piloto; 3B, retención y archivo no se activan.


## Estado de implementación local

El diseño de los apartados siguientes se conserva como especificación y antecedentes; los términos «futuro/propuesto» describen su redacción inicial. La implementación local, sus límites efectivos y pruebas están en el [informe v30](changes/2026-12-31-evolution-phase6b-legacy-contract-local.md). 100/100 pruebas afectadas y build Android exit 0. Clasificación/manifiesto exacto, aprobación explícita, cifrado separado, diario recuperable, saneamiento controlado y gate de reimportación implementados. No existe todavía adaptador universal de evidencia remota legacy: sin prueba, mantener no verificable. No se afirma clasificación o saneamiento de los 2.651 reales. El [primer piloto](changes/2026-12-31-evolution-phase6b-legacy-classification-runbook.md) será solo lectura/clasificación, sin aprobación ni aplicación.

## 1. Propósito y autoridad

Resolver las coordenadas heredadas sin convertir marcas locales en recibos ni reabrir los dispatchers antiguos. Se conserva la arquitectura de autorización territorial del servidor, identidad por organización y usuario, recibos explícitos, cola cifrada nueva y revisión manual de v29. El diseño sirve para cualquier organización, actor, versión de origen y tamaño de cola: los 2.651 registros son un lote de aplicación, no una condición programada.

PERSONAS: únicamente capturas cuya autorización territorial al capturarse pueda acreditarse, dentro de geocercas activas, asignadas y vigentes. FLOTAS: exterior solo con modalidad explícita del servidor aplicable a esa captura; no inferir flota de velocidad, nombre, tipo de teléfono o estado actual. Por defecto, modalidad restringida. Consentimiento actual, geocerca actual o invitación nueva no legitiman retrospectivamente una captura antigua.

Reglas invariables:

- Ninguna reimportación, copia a cola enviable o reenvío automático de legacy, ni durante una actualización o restauración.
- No generar un UUID de captura para resolver una identidad ausente. Un UUID nuevo de decisión administrativa es otra cosa y nunca se envía como captura.
- No confirmar por sent=1, HTTP 200 aislado, ok legacy, cantidad de intentos, fecha reciente o coincidencia de coordenadas/nombre.
- No extraer coordenadas del dispositivo, mostrarlas, exportarlas ni incluirlas en diagnósticos o auditoría. Este diseño no inspecciona coordenadas reales.
- Una decisión de eliminación local no es confirmación, exclusión territorial probada ni retiro del servidor. Cada evidencia tiene su alcance.

## 2. Inventario de fuentes y copias

La implementación futura leerá primero metadatos con límites y almacenamiento existente en modo de solo lectura, sin activar onUpgrade o migradores. Archivo ausente no equivale a inventario global vacío. Inventario por fuente, versión, organización y usuario acreditados, incluyendo copias y entradas sin identidad.

| Fuente real | Contenido relevante según código | Tratamiento propuesto |
| --- | --- | --- |
| gps_position_queue.db / positions | lat/lng, payload_json, source_queue_item_json, UUID, fuente y reintentos | Legacy retenido; distinguir todas las representaciones de un mismo original. No basta limpiar lat/lng si quedan JSON completos. |
| position_queue_v2.db / queued_positions | payload original, event_id, estado e intentos | Otra fuente independiente. No asumir equivalencia por posición de fila o contador. |
| tracker_prefs.xml | pending_position_queue, quarantined_position_queue y last_sent_position | Limpiar solo entradas/claves GPS comprendidas en el manifiesto, conservando sesión y el resto de preferencias. Considerar su copia .bak si existe. |
| TrackingServicePrefs.xml y otras preferencias inventariadas | Identidad y compatibilidad; posibles copias según versión | No vaciar archivos ni asumir que todo es GPS. Solo retirar contenido espacial demostrado y autorizado. |
| WAL, rollback journals, temporales, copias de migración y exportaciones propias | Pueden conservar representaciones eliminadas | Inventariar, cerrar lectores y sanear con las interfaces del almacenamiento. No borrar sidecars arbitrariamente. |
| gps_secure_queue_fix02.db | Cola nueva cifrada, diez confirmados acreditados | Protegerla; no mezclar con legacy. No borrar su clave compartida para retirar otra cola. |
| gps_health_v1, gps_manual_review y contratos de retiro | ACK mínimo, pausa y decisiones | Mantener aislamiento. No convertir un ACK de otro UUID en evidencia de toda la cola. |

La caché territorial contiene geometría de geocercas autorizadas, no una prueba histórica de todas las capturas. Su vigencia actual no legitima filas antiguas. No se añade su geometría al registro de auditoría.

Hallazgos de código que condicionan el diseño:

- ForegroundLocationService.ensureSqliteReady devuelve false en FIX02; el flujo vigente usa GpsFix02Controller y no drena los almacenes antiguos.
- GpsQueueCutover/GpsQueueMigrator/GpsLegacySqliteMigrator todavía existen como compatibilidad. Sus copias conservaban los originales y ciertos migradores generaban UUID deterministas para filas importadas. Ninguno debe ejecutarse como efecto de la disposición o de futuras actualizaciones.
- Un UUID de la columna v5 puede ser distinto o posterior al identificador que realmente recibió el servidor. Se verifica procedencia; no se trata como original por existir en una columna.
- El campo lease de GpsSecureQueue es una reserva de despacho/CAS. NO es el permiso territorial. La caché territorial compartida tampoco aporta por sí sola evidencia inmutable por fila.
- La interfaz v29 sincroniza únicamente la cola nueva revisada. NO es un adaptador de envío de históricos, ni se reutiliza para vaciar los 2.651.

## 3. Dos ejes de clasificación, con evidencia independiente

Cada original tiene un conjunto de copias acreditadas; una copia ambigua no se fusiona por parecido. Se evalúan dos ejes separados:

**Legitimidad:** autorizada al capturarse; excluida por evidencia definitiva; no verificable; o identidad contradictoria. Los dos últimos quedan retenidos para decisión, nunca asignados al usuario actualmente conectado.

**Persistencia:** vínculo original y persistencia verificados; UUID visto pero contenido/procedencia no verificables; ausencia consultada en una fecha; retiro remoto verificado; o fuente no disponible/no consultable. La ausencia es temporal y no concede permiso para enviar. Un 401/403/503 no demuestra ausencia ni exclusión territorial.

| Caso | Evidencia mínima | Resultado y disposición propuesta |
| --- | --- | --- |
| Legítimo y ya persistido | Identidad/UUID originales acreditados, recibo o vínculo de petición válido, lectura autorizada independiente y coherencia temporal | No reenviar. Conservar el registro legítimo del servidor; retirar únicamente copias locales aprobadas, dejando referencia mínima. |
| Legítimo verificable y no persistido | Identidad original, autorización válida AL capturarse, integridad/procedencia del original y ausencia acotada | Conservar cifrado y segregado. No marcar ready ni importarlo a la cola nueva. Una recuperación posterior exige decisión explícita, UUID original, revisión del servidor y adaptador separado aún no implementado. |
| UUID conocido en servidor, pero vínculo con el original incompleto | Existe una fila por ese UUID, pero el UUID local pudo ser generado al migrar o falta vínculo/integridad | No confirmar el contenido legacy, no reenviar. Resolver mediante evidencia adicional no espacial; conservar el registro legítimo remoto. |
| Exclusión definitiva acreditada | Rechazo territorial ligado a la fila exacta o evidencia autorizada histórica suficiente | Nunca reintentar. Proponer eliminación de coordenadas locales y todas sus copias, con decisión no espacial. No borrar el servidor por este resultado local. |
| Retiro remoto acreditado | Decisión de retiro exacta y autorizada, para el UUID original y ámbito | Terminal, sin reenvío ni reactivación. La eliminación local posterior registra esa referencia sin inventar un recibo de persistencia. |
| No verificable / identidad ambigua | Falta autoridad, procedencia, identificador o evidencia temporal; hay contradicciones | Sin envío. Una revisión excepcional y acotada puede aportar evidencia. Si sigue sin poder demostrarse conservación autorizada, proponer eliminación local por minimización con aprobación explícita; NO etiquetarlo retrospectivamente como punto exterior probado. |
| Fallo de fuente o autorización de consulta revocada | No se puede consultar con autorización vigente | No confirmar, eliminar o reenviar por el fallo. Retener sin despacho y resolver el acceso o una solicitud legítima de privacidad por un procedimiento separado. |

Una captura legítima sin UUID original puede conservarse, si hay propósito aprobado, como evidencia local cifrada no enviable. No se fabrica un UUID para introducirla en el historial GPS. No se recupera por nombre, proximidad, latitud/longitud o fecha aproximada.

El archivo cifrado de revisión será temporal, aislado y solo para originales cuya conservación esté autorizada; no constituye activación del archivo automático de Fase 4. No copiar todo el legado a otro archivo con el pretexto de recuperabilidad.

## 4. Verificación sin extracción espacial

Primero identificar fuente, ámbito, identificadores originales y procedencia usando metadatos. Si el UUID existe únicamente dentro del JSON, un lector acotado EN EL DISPOSITIVO podrá obtener únicamente ese identificador y los campos de identidad permitidos, descartando todo lo espacial; nunca enviar el JSON completo a la herramienta o al servidor.

La legitimidad se acredita preferentemente con decisiones/autorizaciones originales no espaciales y su procedencia. Si una revisión territorial histórica fuese imprescindible y estuviera autorizada, solo se procesaría dentro del dispositivo, con geometrías históricas autorizadas y completas, límites temporales y resultado enumerado. Sin esa capacidad o evidencia, la clasificación es no verificable. Este diseño no autoriza implementar ni ejecutar esa lectura ahora; no se deduce un resultado con las geocercas actuales.

Consultar existencia por UUID no debe reenviar el payload para hacer que /api/send-position responda duplicate. La API debe devolver solo metadatos del ámbito autorizado y nunca coordenadas. La verificación operativa de v29 ya utilizó PostgREST filtrado como operador autorizado. No equivale a que exista un endpoint universal de conciliación legacy para trackers.

Antes de automatizar esta etapa se necesita un lector de metadatos por lote reutilizando la autorización GPS: org/actor/rol/runtime verificados, páginas y límite, IDs originales, estados por fila y fecha de observación; sin escrituras, Storage, coordenadas, fallback privilegiado o acceso entre actores. Si falta un contrato de lectura, se presenta su propuesta separada; no se llama a una RPC de escritura para suplirlo.

El contrato de retiros de Fase 4 está instalado para su alcance acreditado y conserva protección del piloto anterior. Su read_tracker_withdrawal_preview recibe una muestra completa, y su retiro exige posiciones existentes y manifiesto: NO sirve como lector de solo UUID ni como autorización para registrar 2.651 retiros ficticios. Los MAC privados ya existentes no se copian a auditoría, ni se generan nuevos hashes espaciales en este diseño. Ampliar esa capacidad requeriría diseño y aprobación propios; no se modifica su SQL ni su evidencia.

## 5. Auditoría mínima propuesta

Registro versionado, privado y separado de las coordenadas. Por decisión: decision_id aleatorio, org_id y user_id acreditados cuando existan, source_namespace/generación, source_ref opaco estable, client_position_id SOLO si es original verificable, clasificación de los dos ejes, referencias opacas a evidencia autorizada, motivo enumerado, aprobador acreditado, fecha UTC de la decisión, revisión previa/resultante y estado de disposición. Para identidad no resuelta no se inventan org/actor.

Por lote: identificador y versión de política, conjunto cerrado de referencias, conteos por clase/fuente, estado de ejecución y fecha de cierre. Una fila original puede tener varias copias físicas: ambos conteos se separan y no se igualan artificialmente a 2.651.

Prohibido: coordenadas, payload, JSON original, geohash, rutas, geometrías, velocidad/rumbo, fotos, nombres/correos, tokens, hashes de credenciales y mensajes de error libres. Tampoco hashes o MAC de coordenadas/payload que se pretendan llamar datos anónimos. Un source_ref puede derivarse de identificadores de origen NO espaciales con una clave privada dedicada; no del contenido GPS. Las huellas completas usadas para integridad no se convierten en un nuevo índice espacial de auditoría.

Los UUID y actores siguen siendo datos vinculables: acceso mínimo por ámbito y conservación de auditoría definida antes de ejecutar, sin inventar una duración legal ni activar retención automática. La evidencia transitoria de una revisión no pasa por defecto al diario permanente. No conservar tiempos exactos de captura cuando basta una referencia de recibo; la fecha de decisión sí se conserva.

Estados de disposición: proposed, approved, blocked, retained_authorized, erasure_in_progress, erased_verified, recovery_failed. Estos estados nunca son confirmed ni equivalen a una retirada remota. La aprobación del lote debe vincularse a sus revisiones exactas; cambios de identidad o contenido obligan a revalidar.

## 6. Procedimiento de eliminación segura, solo después de aprobación

1. Pausar captura, dispatcher, migradores, receptores, WorkManager y demás consumidores GPS durante la disposición. Mantener sesión y otros módulos. Validar que ningún proceso pueda volver a copiar los originales.
2. Congelar el manifiesto por ámbito y versión, con referencia de cada original y copia. Clasificar sin datos espaciales en salidas y separar las filas legítimas de otros ámbitos. No borrar un archivo completo si contiene datos legítimos ajenos al lote.
3. Obtener aprobación explícita para las referencias y categorías concretas. Identidad actual o rol administrativo no sustituyen la autoridad del ámbito histórico; datos sin atribución requieren una autorización de custodia local separada, no apropiación por el actor conectado.
4. Si debe conservarse material legítimo, aislarlo cifrado con claves independientes y verificación local de integridad antes de tocar su fuente. No crear respaldo externo plaintext, ni una copia recuperable de las coordenadas que se ha decidido eliminar.
5. Escribir duraderamente el bloqueo de reimportación y la decisión en progreso ANTES de retirar cualquier copia. No declarar retirada completada hasta verificar todas las fuentes.
6. Aplicar operaciones idempotentes por almacenamiento con comparación de revisión/ámbito. Retirar únicamente filas/entradas autorizadas, incluidas sus columnas duplicadas y JSON. SharedPreferences conserva las claves de sesión; no se vacía el archivo ni se altera la identidad.
7. Sanear páginas y sidecars mediante SQLite con lectores coordinados, espacio y energía suficientes: comprobar secure_delete cuando se use, finalizar transacciones y gestionar checkpoint/compactación y cierre según el modo real. No prometer atomicidad conjunta entre dos SQLite y SharedPreferences. No usar rm de WAL/SHM como método de borrado.
8. Comprobar en el dispositivo, sin mostrar contenidos, ausencia de referencias y copias retiradas en almacenes operativos/auxiliares, y conservación del material legítimo. Revisar también .bak, temporales y exportaciones propias inventariadas. No tocar respaldos de otros productos, cuentas o aplicaciones.
9. Finalizar erased_verified solo cuando se ha verificado la cobertura del manifiesto; registrar métricas de cobertura y cualquier copia no controlable como limitación. La auditoría final no conserva las coordenadas retiradas.

SQLite documenta que secure_delete sobrescribe contenido en tablas ordinarias y que tiene limitaciones; VACUUM reconstruye el archivo y elimina restos de contenido borrado dentro de él. WAL forma parte del estado persistente y no debe separarse de la base de forma arbitraria. Estas medidas no certifican por sí mismas saneamiento físico del almacenamiento del teléfono: se informará eliminación lógica verificada de copias controladas, sin prometer borrado forense del soporte. [SQLite secure_delete](https://www.sqlite.org/pragma.html#pragma_secure_delete), [SQLite VACUUM](https://www.sqlite.org/lang_vacuum.html), [SQLite WAL](https://www.sqlite.org/wal.html).

No destruir la clave compartida geofield_gps_fix02_v1: afectaría a capturas legítimas de la cola nueva. Si se adopta borrado criptográfico futuro, necesita claves independientes por unidad eliminable y exclusión de copias de las claves; no se presenta como aplicable al legacy plaintext actual.

## 7. Recuperación y concurrencia

Diario local duradero con fases por almacén y compare-and-set de referencias/revisiones. No existe una sola transacción atómica para SQLite, preferencias y ficheros. Si falla energía, espacio, bloqueo o cambio de actor, mantener pausa y reanudar SOLO los pasos de disposición autorizados pendientes; jamás reconstruir coordenadas retiradas o volver a ready.

Antes del primer borrado puede cancelarse el lote conservando sus originales. Después, la recuperación es hacia delante: completar saneamiento, conservar material legítimo y dejar constancia de un fallo parcial. No restaurar una copia eliminada por privacidad para simular rollback. Una inconsistencia protege de más: blocked, no erased_verified.

Dos revisores no aplican decisiones distintas al mismo original. Una respuesta tardía del servidor no revierte una exclusión/retirada ni crea confirmación. Una purga concurrente no puede invalidar material retenido de otro actor.

## 8. Actualizaciones futuras y prevención de recreación

- Gate de disposición consultado antes de cada entrada de captura, despacho y migración, incluyendo workers/servicios iniciados por MY_PACKAGE_REPLACED o boot y proveedores de inicialización. No confiar solo en una pantalla o en Application.onCreate.
- Reconocer directamente instalaciones de versiones antiguas, aunque salten v28/v29. Un esquema desconocido o una marca de corte incompleta significa hold, no una cola vacía ni importación automática.
- GpsQueueCutover.ensureReady, sus scheduleLegacyCopy y los migradores no podrán copiar fuentes retiradas al cambiar de proceso, restablecer flags o restaurar preferencias. sqlite_v5_cutover_verified no es prueba de eliminación ni debe conceder acceso al dispatcher.
- Un diario de disposición no espacial y un índice de referencias terminales sobreviven a las actualizaciones soportadas. Una fuente reaparecida se bloquea por referencia/generación, no se importa para después eliminarla.
- Una restauración que pierde el diario pero recupera datos se considera fuente legacy no confiable y queda aislada, nunca enviable por defecto. App-data clear o reinstalación no se presentan como mecanismos de eliminación certificada de respaldos.
- Mantener allowBackup=false y reglas explícitas cloud-backup/device-transfer; no basta un booleano para todos los fabricantes. No declarar que eso haya eliminado respaldos anteriores: no se ha probado que existan ni se han consultado. [Android: copias y restauración](https://developer.android.com/identity/data/autobackup).
- No activar un dispatcher antiguo como rollback. Una actualización posterior puede corregir el gate sin restaurar originales retirados; impedir downgrade ordinario con versionCode, sin prometer protección frente a herramientas de root o versiones forzadas.

La protección local cubre las actualizaciones soportadas y las restauraciones que pasan por ese gate. Un historial borrado no puede reconocerse en cualquier cliente antiguo solo por un UUID que nunca existió. El registro remoto actual no cubre automáticamente todas esas fuentes. Si se exige impedir recreación tras pérdida total de estado o clientes no compatibles, se requiere un contrato remoto adicional de disposición/generación y admisión, con referencias NO espaciales y autorización del servidor. No basta una cabecera de versión elegida por el cliente. Se propone como dependencia separada, sin diseñar falsos retiros, nuevos grants o cambios SQL aquí. No afirmar una garantía universal fuera de esa frontera.

## 9. Aplicación exacta a los 2.651 históricos

Última evidencia acreditada, no nueva lectura: pmunoz02/pruebatugeo; 2.651 filas sent=0 retenidas, 1.664 sent legacy separados, diez confirmados en cola nueva, cero pendientes nuevos. Los 2.651 NO son un conteo de puntos exteriores ni de exclusiones; no se clasificaron individualmente. Sus copias en preferencias/v2 pueden incluir más o menos entradas y otros ámbitos.

Procedimiento propuesto:

1. Mantener la pausa e inventario metadata del lote de 2.651 por la identidad original. Proteger explícitamente las diez filas nuevas confirmadas, los registros legítimos del servidor y cualquier otro ámbito.
2. Mapear fuentes/copias, procedencia de UUID y evidencia no espacial. No ejecutar el migrador para obtener ese mapa ni escanear/exportar coordenadas.
3. Preparar conteos separados por ambos ejes y una lista cerrada de disposiciones. No asignar ahora cuántas son legítimas, persistidas, excluidas o no verificables.
4. Para vínculo remoto exacto, usar lectura metadata autorizada y acotada; sin ella, permanecer no verificable. Las 1.664 marcas sent no se incluyen como recibos válidos.
5. Proponer retirada de copias ya persistidas que no necesiten permanecer en el móvil; conservar capturas legítimas pendientes en revisión cifrada no enviable. Proponer eliminación de datos excluidos y de los que sigan sin base verificable de conservación después de la revisión autorizada.
6. Solicitar aprobación del manifiesto exacto ANTES de cifrar/mover originales, retirar coordenadas o cambiar estados. No pedir una aprobación genérica de «borrar los 2.651» sin la partición y cobertura.
7. Implementar y validar el gate, diario y saneamiento con datos sintéticos antes de aplicarlo. Solo entonces ejecutar el lote aprobado; sin reenvíos históricos durante ese procedimiento.
8. Cerrar con cobertura de copias, auditoría mínima, pruebas de no reimportación tras reinicio/actualización y verificación de conservación legítima. Si no se alcanza esa cobertura, la privacidad legacy sigue abierta aunque el piloto de sincronización sea GO.

## 10. Implementación propuesta y pruebas imprescindibles

Un único bloque local de disposición, por etapas dependientes: inventario/clasificador puro; gate de reimportación y diario; plan y aprobación con revisiones; saneamiento por fuente y recuperación. No conectar un adaptador de envío de históricos por defecto. La recuperación de originales legítimos, si se solicita, será otra acción explícita, separada del saneamiento y sujeta al contrato del servidor.

Puntos a modificar en una implementación futura: GpsHealthSnapshot; GpsPositionQueue; GpsQueueCutover; GpsQueueMigrator; GpsLegacySqliteMigrator; entradas de ForegroundLocationService, BootReceiver, NetworkRecoveryReceiver, TrackingService y workers realmente alcanzables; GpsReviewActivity; reglas de backup. Reutilizar GpsSessionFence y CAS de v29, pero no eludir GpsCapturePermit al migrar. Nuevos módulos propuestos: GpsLegacyInventory, GpsLegacyClassifier, GpsLegacyDispositionJournal, GpsLegacyDispositionGate y GpsLegacySanitizer. Ninguno está implementado por este documento.

Pruebas focalizadas nuevas, solo cuando se implemente:

- Matriz de estados/evidencias con sent legacy, UUID generado, ID ausente, actor contradictorio, fuente caída y respuestas remotas fuera de ámbito. Cero falsas confirmaciones.
- Duplicados entre v2/v5/preferencias y copias parciales; esquema desconocido, entrada malformada y límites de recursos. No ejecutar getters/exportadores o migradores que copien payloads.
- Una disposición con otros usuarios legítimos en el mismo archivo conserva esas filas, claves y sesión; no afecta a las diez confirmadas del ejemplo.
- Caídas entre cada escritura/almacén, revisores concurrentes y respuestas tardías: diario recuperable, sin reenvío ni recreación.
- SQLite con WAL/journal y preferencias .bak, cierre/compactación y espacio insuficiente: no afirmar limpieza completa si queda una copia o falla el control.
- Actualización directa desde versiones antiguas, boot, MY_PACKAGE_REPLACED, restore con/sin diario y arranque de workers: ningún source retirado vuelve a ready.
- No coordenadas, hashes espaciales o credenciales en auditoría, salida, logs, exportaciones o respaldos. Verificar solo con datos sintéticos.

No repetir las certificaciones físicas v28/v29 ni las suites acreditadas salvo una regresión material causada por esta futura implementación. No se ejecutan pruebas destructivas sobre el móvil real para diseñar este contrato.

## Resultado físico v30

Instalación e inventario realizados, originales conservados. 2.651 pendientes, 1.664 marcas antiguas y una copia propia: 4.316 referencias no verificables/HOLD; cero evidencia histórica independiente adjunta. Manifiesto exacto generado, sin aprobación ni disposición. Los diez confirmados conservados, GPS pausado. GO instalación/inventario, NO-GO verificación histórica independiente o cierre de privacidad. [Informe real y límites](changes/2026-12-31-evolution-phase6b-v30-physical-classification.md).
