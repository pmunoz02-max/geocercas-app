# GeoField Operations: documento maestro

## Cierre integral FIX-01 a FIX-08 - Preview web (2026-12-27)

**GO para cerrar el ciclo de correcciones y retomar Evolution.** 7015/7015 pruebas completas (285 archivos), npm test exit 0; npm run build exit 0. Chrome acredita avisos ES/EN/FR sin duplicados, verde con recibo durante 5024 ms, archivo asistido de un UUID nuevo, fechas configuradas y actualizacion real entre versiones sin recarga forzada ni perdida de registros. kg y tm permanecen intactos e inconclusos. Correctivo material acotado a traduccion/deduplicacion de avisos, commit f14fbc63, Vercel Preview READY. [Informe, evidencias y limitaciones](changes/2026-12-27-fix01-fix08-cycle-close.md).

Estado actual: FIX-01, FIX-02, FIX-03, FIX-04, FIX-05, FIX-06, FIX-07 y FIX-08 cerrados en Preview web. Las entradas anteriores conservan su estado historico a la fecha indicada. No se declara Android fisico ni Produccion; no se ejecuta SQL ni se activa operacion permanente. Siguiente entrega: delimitar consumidores y compatibilidad de la Fase 2, modelo canonico de geocercas, antes de cualquier propuesta estructural.


## FIX-08 - Actualizacion coordinada en Preview web (2026-12-27)

Worker por release verificada, sin activacion forzada ni recargas. Coordinacion por ciclo de vida de todos los clientes; aviso ES/EN/FR en web y capturas offline. IndexedDB, fotos, sesiones, colas, recibos y API sin modificaciones. **2268/2268 pruebas afectadas (60 archivos) y build exit 0**; manifiesto del build verificado. [Diagnostico, resultados y limites](changes/2026-12-27-fix08-service-worker-update.md). GO tecnico Preview web; sin SQL ni Produccion, sin certificacion fisica Android/TWA.


## FIX-07 - Fechas de presentacion en Preview web (2026-12-27)

Formato central de Operations, Cuadrillas e historial local, reutilizando reportTime sin modificarlo. Idioma ES/EN/FR, zona configurada en Operations con respaldo de dispositivo/UTC, offsets historicos para DST y raya para fechas invalidas o ambiguas. Solo presentacion: timestamps, calculos, exportaciones, recibos y datos intactos. **92/92 pruebas finales afectadas y build con exit 0**; matriz previa Operations 2123/2123 antes del ultimo ajuste visual del informe, sin sumar ambas. [Informe y publicacion](changes/2026-12-27-fix07-display-time.md). GO tecnico FIX-07 web Preview; sin SQL o Produccion, FIX-08 pendiente.


## FIX-06 - Resolucion local asistida en Preview web (2026-12-27)

Asistente segun los cuatro diagnosticos, por defecto Conservar sin cambios. Archivo local opcional con exportacion completa previa, advertencias de prerrequisitos/relaciones, UUID exacto, motivo y aceptacion explicita. Reutiliza el archivo trazable FIX-02, conserva originales/fotos/historial, bloquea revisiones obsoletas y no reenvia, aplica recibos ni reactiva operaciones. **2108/2108 pruebas en 44 archivos y build con exit 0.** Repeticion final con un trabajador tras timeout preexistente de carga, sin modificar el test ni su limite. [Informe y publicacion](changes/2026-12-27-fix06-assisted-resolution.md). GO tecnico FIX-06 web Preview; sin SQL/nueva arquitectura/IndexedDB real, kg/tm intactos. FIX-07/FIX-08 pendientes; Android fisico y Produccion no validados.


## FIX-05 - Avisos unificados en Preview web (2026-12-22)

Verde solo con recibo validado, visible cinco segundos y descartable; amarillo para guardado local pendiente; rojo especifico persistente hasta cierre o resolucion, tambien durante reintentos; procesamiento accesible. Mensajes ES/EN/FR para las 17 acciones de Operations/Cuadrillas, sin avisos espejo ni confirmacion por HTTP 200/cola vacia. **2057/2057 pruebas en 43 archivos y build con exit 0.** Sin cambios de sincronizacion, validadores, reconciliacion, SQL o IndexedDB real. [Informe y publicacion](changes/2026-12-22-fix05-operation-notices.md). GO tecnico FIX-05 web Preview; FIX-06 a FIX-08 pendientes, Android fisico y Produccion no validados.


## FIX-04B - Cierre integral FIX-04 en Preview web (2026-12-22)

**GO para iniciar FIX-05.** Inspeccion de estructura Preview confirma UNIQUE(org_id,code) para activas/inactivas y escritor identico al contrato local. 15 comprobaciones nuevas de concurrencia/idempotencia/recibo aprobadas en PostgreSQL local aislado; codigo SQL 23505 -> HTTP 409/request_failed seguro, sin inventar unit_duplicate. Mismo UUID/payload recupera el recibo original; payload distinto -> operation_conflict. Evidencia FIX-04A reutilizada, sin repetir suites/build ni pilotos. Sin cambios funcionales o SQL; kg/tm reales intactos e inconclusos. [Informe de cierre y publicacion](changes/2026-12-22-fix04b-server-unit-close.md). FIX-05 a FIX-08 pendientes; Android fisico y Produccion no validados.


## FIX-04A - Prevencion de duplicados de unidades en Preview (2026-12-22)

Catalogo administrativo paginado existente, con codigo y estado activo/inactivo por organizacion; prevencion al editar/enviar, cache por usuario/organizacion y avisos ES/EN/FR. Sin UUID reutilizados, reactivaciones ni cambios SQL; offline e idempotencia conservados. Lectura asesora no bloquea sincronizacion. **2011/2011 pruebas en 42 archivos y build con exit 0.** kg/tm reales no modificados. [Informe y publicacion](changes/2026-12-22-fix04a-unit-duplicates.md). GO tecnico para FIX-04A web Preview; no se cierra el resto de FIX-04 ni se valida Android fisico o Produccion.


## FIX-03 - Errores HTTP seguros en Preview (2026-12-22)

Transporte corregido para conservar status HTTP con respuestas vacias/no JSON/JSON invalido y codigos publicos especificos del servidor. Errores permanentes, temporales y de red distinguidos; politica previa de reintentos conservada. Mensajes seguros ES/EN/FR, sin detalles internos. **1974/1974 pruebas Operations/UI (41 archivos) y build con exit 0.** Sin SQL, cambios de reconciliacion ni IndexedDB real; kg/tm conservan su estado inconcluso documentado. [Informe, alcance y publicacion](changes/2026-12-22-fix03-http-errors.md). FIX-04 a FIX-08 siguen pendientes; Android fisico y Produccion no validados.


## FIX-02H/I/J - Cierre integral FIX-02 en Preview web (2026-12-22)

**GO para iniciar FIX-03.** FIX-02 cerrado en Preview web: revision material sin bloqueos nuevos, npm test **6690/6690 (275 archivos), exit 0**, npm run build **exit 0**. Evidencia funcional G.6 reutilizada sin repetir pruebas manuales. kg/tm permanecen inconclusos e intactos conforme al corte G.6, sin reenvio, confirmacion, archivo o borrado. Riesgos residuales documentados aceptados; sin SQL ni cambios funcionales, sin validar Android o Produccion. [Informe de cierre y publicacion](changes/2026-12-22-fix02hij-preview-close.md) y [contrato tecnico](GEOFIELD_OPERATIONS_HISTORICAL_CONFLICTS.md). FIX-03 a FIX-08 siguen pendientes.


## FIX-02G - Cierre funcional Preview web (2026-12-22)

**GO, validacion real FIX-02G.6.** Interfaz de conflictos y consultas manuales inconclusas verificadas en ES/EN/FR; exportaciones versionadas de kg/tm leidas de forma reversible e identicas al snapshot completo, UUID/revisiones/diagnosticos conservados. Se mantienen dos conflictos inconclusos por falta del JSON original, sin confirmacion, reenvio, archivo o borrado. Alta independiente PRUEBA_FIX02G6_INDEPENDIENTE_01 con un solo POST/HTTP 200, recibo valido, detalle persistido y ningun conflicto nuevo. Se cierra FIX-02G web Preview, no FIX-02 completo, Android ni Produccion. [Informe y evidencias](changes/2026-12-22-fix02g6-preview-functional-close.md).


## Estado vigente y siguiente bloque

Piloto de un informe autorizado, aún sin ejecutar: preparada vía autenticada en el servidor y botón de Productividad, sin exportar credenciales. Ventana máxima preparada de dos minutos, un trabajo, 2 MiB y cierre independiente de desconexiones. No requiere SQL nuevo ni periodicidad. Publicación correctiva pendiente; ver [revisión del piloto desde servidor](GEOFIELD_AUTOMATION_UNATTENDED_SERVER_PILOT_REVIEW.md). La configuración permanece apagada.

2026-12-18 — Automatización desatendida instalada exclusivamente en Preview como 20261218145650 y 17f3ab4 publicado/Vercel success. Cero políticas habilitadas, reservas, consumo o cron activos; solicitudes10/ejecuciones4/artefactos3/programaciones13 conservados. Lectura administrativa SQL y rechazo HTTP anónimo verificados, sin generación ni activación. [Cierre de instalación apagada](GEOFIELD_AUTOMATION_UNATTENDED_APPLIED.md). El lanzador periódico y el observador persistente no están instalados.

Motor de automatización desatendida preparado localmente: despacho y reserva atómicos, trabajador 7D reutilizado, cupos diarios de trabajos/bytes reservados, recuperación con cercas y corte por versión/delegación. SQL aditivo, API administrativa y lanzador de servidor agrupados. Instalación/publicación pendientes; ninguna periodicidad ni organización activada. Ver [revisión de implementación](GEOFIELD_AUTOMATION_UNATTENDED_REVIEW.md). El despliegue periódico independiente y observador persistente siguen siendo preparación operativa pendiente.

Tras la publicación autorizada de 898b59b, consultar [alcance restante](GEOFIELD_MASTER_PLAN_REMAINING.md). Este resumen sustituye los pendientes históricos ya resueltos, sin eliminar la trazabilidad. 7P está publicado y su despliegue es satisfactorio; la comprobación visual autenticada no se completó por interrupción de Chrome. No se declara cerrado ese piloto.

Siguiente bloque funcional: [automatización desatendida](GEOFIELD_AUTOMATION_UNATTENDED_DESIGN.md), conectando programación, despacho y trabajador con límites y recuperación. Diseño preparado, todavía no implementado ni activado. Las pruebas físicas, costos con clientes reales y revisión integral conservan las decisiones de aplazamiento registradas. Comprobaciones dirigidas y entregas agrupadas, según instrucción del usuario.

2026-12-10 — Cierre4E-C autorizado y ejecutado exclusivamente en Test Limite Org de Preview mujwsfhkocsuuahlrssn. Jornada sintética cancelada/version3 mediante RPC existente, operación6a203053-1576-481d-bf02-43ad27d15b38, un evento de cancelación. Dos recibos íntegros: SHA256 de toda la historia idéntico antes/después95c88c634edec36d45d114644cfeb7424c2ad40eb8f2df2bf0e7fdd81f46165a. Ubicación unavailable/coordenadas nulas conservadas. Piloto4E-C web funcional y cierre completados. Primera transmisión Unicode falló en guardia de título sin efectos; lectura exacta JSON-ASCII permitió ejecución intacta. Sin nuevos permisos, APK, borrados, automatización permanente ni Producción. Evidencia privada outputs/GEOFIELD_SHIFTS_STAGE4EC_PILOT_CLOSED.json. Android, reapertura offline garantizada y contraste físico4D continúan pendientes; costos comerciales diferidos.

2026-12-10 — Piloto web tracker4E-C funcional aprobado en Test Limite Org de Preview: entrada online confirmada, salida offline persistida, mismo UUID tras reconexión/recarga y confirmación manual; dos recibos sin duplicados ni ubicación, pendientes0 y conexión restaurada. Corregida selección local de organización en /fichajes, commit9da1995 publicado/Ready,17 pruebas y build aprobados. Cierre del plan de prueba rechazado por revisión automática por falta de autorización explícita: sigue publicado/version2, dos recibos intactos y cero eventos de cancelación. Operación exacta preparada en outputs/GEOFIELD_SHIFTS_STAGE4EC_PILOT_CLOSE_REVIEW.sql. Evidencia privada outputs/GEOFIELD_SHIFTS_STAGE4EC_WEB_PILOT_RESULT.json. Web funcional verificada; cierre piloto pendiente, Android/reapertura offline y contraste físico4D siguen pendientes. Costos comerciales diferidos hasta clientes reales.

2026-12-04 — SQL4E-C exacto autorizado/aplicado exclusivamente Preview mujwsfhkocsuuahlrssn como20261204220851, función solo service_role y lecturas propias verificadas. Commitfa8de9c publicado/Ready. Sesión owner publicó jornada PILOTO4E-C8052d8b3-f5cb-4d89-be1f-157ce561d68c para P M en Test Limite Org. Primer GET HTTP rechazado400 por Content-Type JSON sin cuerpo: corrección cliente preparada como commit de entrega4e857ab,67 pruebas y build aprobados. Sin fichajes ni ubicación enviados; piloto de capturas, publicación correctiva y posterior cancelación del plan pendientes. Evidencia outputs/GEOFIELD_SHIFTS_STAGE4EC_APPLIED.md. Sin Producción, APK ni costos comerciales.

2026-12-04 — 4E-C preparada localmente: interfaz web /fichajes ES/EN/FR, IndexedDB durable por identidad, UUID inmutable antes de envío y recuperación GET antes de POST.53 controles SQL locales y80 pruebas JS iniciales aprobados; build y revisión visual sintética correctos. SQL adicional de lectura propia, publicación y piloto autenticado pendientes; sin APK ni garantía de reapertura offline. Ver GEOFIELD_SHIFTS_STAGE4EC_REVIEW.md. Costos comerciales diferidos hasta clientes reales; piloto físico4D aplazado.

2026-12-04 — SQL4E-B exacto autorizado/aplicado exclusivamente Preview mujwsfhkocsuuahlrssn: shifts_capture_stage4eb_preview, SHA256684c0fda46adffdd6b1b460570387f60c550c21f1217539598690ca3892b363b. Dos RPC solo service_role, helpers privados cerrados y tabla sin acceso directo verificados; lectura SQL de gestor vacía y siete denegaciones reales aprobadas. Capturas0/jornadas2/avances5/formularios8/incidencias4 conservados. Sin capturas remotas ni piloto HTTP, sin push/UI/APK/Producción. Evidencia outputs/GEOFIELD_SHIFTS_STAGE4EB_APPLIED.md. Siguiente4E-C interfaz, cola durable y piloto autenticado; costos comerciales diferidos hasta clientes reales.

2026-12-04 — 4E-B preparada localmente: dos RPC de captura/lectura y API /api/shift-captures autenticadas Auth/runtime, versión de plan esperada, revalidación de permisos, recibo inmutable con replay exacto y conflictos. Sin nueva tabla ni cambios GPS. 45 controles SQL locales (dos carreras reales, rollback/reaplicación conservando historia),89 pruebas JS y build aprobados. SQL NO aplicado, API NO publicada, UI/cola/APK pendientes4E-C. Ver GEOFIELD_SHIFTS_STAGE4EB_REVIEW.md. Costos diferidos hasta clientes reales; clasificación física4D sigue aplazada.

2026-12-04 — SQL4E-A exacto autorizado/aplicado exclusivamente en Preview mujwsfhkocsuuahlrssn: shifts_capture_stage4ea_preview, SHA256769578941001684d84e8fdb7255e9d8e71708fcbc854603d2414b6fd4748a09c. Tabla vacía/RLS/cero políticas, tres triggers y helpers cerrados verificados;15 denegaciones de acceso reales en transacción revertida. Conteos jornadas2/avances5/formularios8/incidencias4 conservados. Sin fichajes insertados, UI/API/APK nueva ni Producción. Evidencia outputs/GEOFIELD_SHIFTS_STAGE4EA_APPLIED.md. Siguiente4E-B: captura autenticada, replay y conflictos. Costos comerciales diferidos hasta clientes reales.

2026-12-04 — 4E-A preparada localmente: base cerrada de fichajes declarados entrada/salida con recepción separada, snapshot del plan publicado, ubicación opcional e historia inmutable. 36 controles SQL y 50 pruebas JS aprobados. SQL NO aplicado y sin nueva UI/API/APK. No confunde declaración con asistencia validada ni GPS con actividad laboral; piloto físico 4D sigue diferido. Ver GEOFIELD_SHIFTS_STAGE4EA_REVIEW.md. Pendiente autorización del archivo exacto; siguiente4E-B captura autenticada e idempotente.

2026-12-04 — Decisión del usuario: diferir medición económica, atribución por cliente y conciliación de facturas hasta contar con clientes reales y uso representativo. Las capturas 8C/8D son consumo de desarrollo/pruebas: no sirven para fijar precios, márgenes o costo por tracker. No continuar ahora con facturas de noviembre ni ampliar pruebas financieras. Disparador de reanudación: clientes reales + período operativo representativo + fuentes conciliables. Retomar pendientes funcionales: 4E-A base de fichajes declarados para jornadas, conservando diferido el piloto físico de clasificación GPS y el soporte de flotas.

2026-12-04 — 8D completada como integración privada local de evidencias: script reproducible sin red genera JSON/HTML con fuente, hash, corte y alcance; ejecución real sobre 66 filas Vercel y captura Supabase. Siete pruebas aprobadas. Detectadas/separadas filas de suscripción con fechas futuras del ciclo abierto. No convertir cargos exportados en factura final o costo por cliente. HTML verificado estáticamente; inspección visual automática bloqueada por política file://. Evidencia únicamente en outputs/GEOFIELD_STAGE8D_EVIDENCE. Sin SQL, push, facturación ni producto desplegado nuevo. Fase 8 sigue parcial por atribución/conciliación económica; ver GEOFIELD_INFRASTRUCTURE_EVIDENCE_STAGE8D.md.

2026-12-04 — 8C primera medición real de fuentes completada con sesiones autenticadas. Supabase Usage filtrado exclusivamente a mujwsfhkocsuuahlrssn y Vercel CSV oficial de 66 filas conservados y validados en outputs privados. Supabase separa proyecto; Vercel separa proyecto de cargos sin asignar pero no entorno Preview/Producción. Sin costo atribuible a Operations aún, sin cambios de planes, créditos, facturación, SQL ni producción. Ver GEOFIELD_COST_MEASUREMENT_STAGE8C.md. Próximo: integración de evidencias con período/fuente/alcance, sin convertir totales compartidos en costos del cliente.

2026-12-04 — 8A/8B cerradas dentro de su alcance Preview: resumen autenticado 7/30/90d y CSV real verificado. Usuario elige Supabase y Vercel para 8C, medición económica real. Primera lectura CLI Vercel conservada únicamente en outputs: resumen de equipo, sin atribución a Preview/Operations. Supabase Usage requiere sesión de navegador; consumo/costo aún desconocidos. Ver GEOFIELD_COST_MEASUREMENT_STAGE8C.md. No agregar entregables ajenos para sustituir esta medición; no cambiar planes ni facturación.

2026-12-04 — 8A aplicada/autorizada y publicada hasta d710dad en Preview. Piloto web owner en Test Limite Org confirmó períodos 7/30/90 días, conteos iguales a SQL y hora local. Evidencia local outputs/GEOFIELD_OPERATIONS_USAGE_STAGE8A_APPLIED.md. 8B preparada: exportación CSV del resumen confirmado, sin SQL nuevo ni consultas adicionales, con UTC/hora local, etiquetas ES/EN/FR y costos desconocidos explícitos. 39 pruebas y build aprobados. Publicación y descarga real pendientes; ver GEOFIELD_OPERATIONS_USAGE_STAGE8B_REVIEW.md. Sin cambios de facturación ni activación permanente.

2026-12-04 — Por indicación del usuario, avanzar al siguiente entregable funcional y aplazar pruebas operativas adicionales. Fase 8A preparada localmente: resumen de uso de Operations por organización, períodos 7/30/90 días, API de lectura y panel ES/EN/FR en Productividad. 19 controles SQL locales, 51 pruebas de API/interfaz y build aprobados; inspección visual con datos sintéticos. Costos sin medir, sin cambios de Paddle, planes ni facturación. SQL exacto, publicación Preview y piloto autenticado pendientes; ver GEOFIELD_OPERATIONS_USAGE_STAGE8A_REVIEW.md. Automatización permanente desactivada; no declara completa la Fase 7 ni la Fase 8. Esta decisión sustituye los siguientes pasos históricos de pruebas adicionales que aparecen abajo.

2026-12-04 — Pilotos controlados 7L-F cerrados y diagnóstico de lectura publicado/verificado con sesión real en ES/EN/FR (GEOFIELD_AUTOMATION_HEALTH_UI.md). Retención: selección y exportación privada autorizada confirmaron lote vacío; archivo y recibo verificados solo en outputs. No hubo borrado, cambio de política ni prueba de envejecimiento/recuperación real. Plan de retención en GEOFIELD_AUTOMATION_RETENTION_PLAN.md. Siguiente pendiente preparado: prueba separada de cancelación por timeout, 14 controles pg_cron locales aprobados y Preview sin activar; ver GEOFIELD_AUTOMATION_TIMEOUT_PROBE_REVIEW.md. No hay monitor continuo, activación sostenida ni respaldo restaurable de base. Política31/control16/admisión14 apagados; Fase7 continúa parcial y Production sin cambios.

2026-12-04 — Piloto real de corte/limpieza sin habilitar autorizado y completado exclusivamente en Test Limite Org de Preview. START00:48:57.168938 America/Guayaquil, pilotf20d1bb0-fbfc-4e49-988c-29cca976bea7. Primer tick96d345b7-bc1b-4b98-8d7e-5fafd514cd4e skipped/policy_disabled a00:49 con política29, corte activo y permiso apagado; principal pausado. CLEAR exacto supervisado confirmó política30 sin corte y permiso todavía apagado. Segundo tick939ea326-32f6-4050-ae37-40dc7297a44d skipped/policy_disabled a00:50 con política30. Cero ciclos aceptados y cero materializaciones. Cierre automático00:50:03, política31 sin corte/delegado/expiración y deshabilitada, control16/admisión14 apagados, jobs2/8 inactivos y cero running. Cinco operaciones auditadas; runs principales6478/6491 succeeded22.375/20.002ms. Hashes de nueve tablas de negocio/fuentes/efectos/artefactos y funciones intactos, sin nuevas admisiones ni visitas. Web owner verificó estado/historial00:51:06/12 y recuperó ambos resultados00:51:22/35. STOP manual no necesario. Evidencia workspace outputs/GEOFIELD_AUTOMATION_STAGE7LF_EMERGENCY_COMPLETED.json. No acredita interrupción de transacción en curso. Sin despacho, informes ni Production; sin activación permanente. Siguiente: consolidar el cierre y los pendientes operativos de7L-F.

2026-12-04 — Piloto7L-F de corte/limpieza sin habilitar preparado localmente:42 controles SQL y contratos aprobados, cero efectos, cierre3min. SQL START/CLEAR/STOP pendientes de autorización exacta; ver GEOFIELD_AUTOMATION_STAGE7LF_EMERGENCY_REVIEW.md. Preview conserva política26/control11/admisión11 y cron inactivo. Sin cambios de producto ni publicación externa.

2026-12-04 — Piloto real de fallo y recuperación autorizado/completado exclusivamente en Test Limite Org de Preview. START exacto a00:29:45.061604 America/Guayaquil tras dos rechazos horarios sin efectos y espera de reloj solo lectura previa al archivo intacto. Pilot85a08c33-5107-437f-bb48-3b2711ad30ba: tickf329930f-a5c0-4ee3-9648-d9013f0fe7d0 retry_later/transient_lock a00:30:00, cero ciclo/efectos y fallo contado; bloqueo liberado naturalmente a00:30:08, jobs principal/bloqueo pausados. RECOVER exacto tras verificar estado; tick84d43da0-edb3-4ca7-8388-6a6e76516ea3 completed a00:31:00, ciclodd9988e2-239b-41a1-8e40-a363d8476d8d vacío y contador de fallos restablecido. Un ciclo aceptado total, cero materializaciones. Cierre automático a00:31:01, control/admisión11 apagados, política26 sin delegado/expiración, jobs2/6/7 inactivos y cero running; STOP manual no necesario. Runs principales6460/6475 succeeded (2.045981s/66.294ms); fallo funcional conservado como retry_later. Hashes de seis tablas de fuentes/efectos/artefactos y todas las funciones comparadas intactos. Web owner verificó estado/historial00:32:41/47 y recuperó ambos ticks00:32:57/00:33:18. Evidencia workspace outputs/GEOFIELD_AUTOMATION_STAGE7LF_RECOVERY_COMPLETED.json. Sin despachos, informes ni Production. Siguiente: preparar piloto de corte de emergencia y cierre, aún no autorizado.

2026-12-03 — Preparado piloto7L-F de fallo transitorio y recuperación:43 controles locales con pg_cron y contratos de lectura aprobados, un ciclo aceptado máximo y cero materializaciones. Inicio, reanudación supervisada y cierre revisables; Preview continúa cerrado en política22/control6/admisión6. Ver GEOFIELD_AUTOMATION_STAGE7LF_RECOVERY_REVIEW.md. Pendiente autorización exacta de los tres SQL; primera ventana posible4 de diciembre00:13:45–49 America/Guayaquil. Preparación local, sin publicación externa ni Production.

2026-12-03 — Piloto real con candidata autorizado/completado exclusivamente en Test Limite Org de Preview. Inicio23:12:56.284564 America/Guayaquil, único tick3692567e-911d-401d-b03f-3f677eec63e4 completed a23:13:00 con accepted_cycles1/materializations1; cicloa3050711-d4a4-4767-bebc-e3b310c67437 y un elemento de regla7df2f5dd-f752-4e5d-b1ce-8776d9a195e5. Ocurrenciab2682e57-d025-4717-88a7-ecc83f150190 y programaciónde896460-2647-4414-9d13-44a49f6032ec creada y cancelada/version2 por cierre automático a23:13:02; regla pausada/version3. Runs6450/6451 succeeded, principal569.626ms. Política22 apagada sin delegado/expiración, control/admisión6 apagados, jobs2/5 inactivos, cero running; STOP manual no necesario. Hashes globales de solicitudes, ejecuciones, artefactos, funciones y reglas/programaciones anteriores intactos. Sesión web propietaria verificó estado, historial y recuperación del tick a23:14:30/35/48. Sin despacho, informes ni Production. Evidencia workspace outputs/GEOFIELD_AUTOMATION_STAGE7LF_CANDIDATE_COMPLETED.json. Siguiente puerta: preparar fallo y recuperación controlados; no activarlos bajo esta autorización.

2026-12-03 — Preparado piloto7L-F con una candidata, SIN activar Preview: regla nueva de una sola fecha, hasta3min de delegación a pruebatugeo@gmail.com, un ciclo y máximo una programación; cierre automático pausa regla, cancela programación y retira delegado.40 controles SQL locales con pg_cron real y contratos JS aprobados; contenedor detenido. Cuota vigente de un ciclo/hora conservada: según lectura22:18, inicio posterior a22:56:00.064628 America/Guayaquil. Política18/control3/admisión3 y cron remoto apagados intactos. Pendiente autorización específica de outputs/GEOFIELD_AUTOMATION_STAGE7LF_CANDIDATE_START_REVIEW.sql y STOP_REVIEW.sql. Ver GEOFIELD_AUTOMATION_STAGE7LF_CANDIDATE_REVIEW.md. Preparación local; sin push ni Production.

2026-12-03 — 7L-F-C preparada: lectura acotada por organización, API autenticada solo GET y panel ES/EN/FR de estado/historial/recuperación, con hora local y sin ejecutar trabajo.40 controles SQL,249 pruebas JS/React, build Node24 y seis vistas locales simuladas aprobados. SQL NO aplicado; publicación y piloto real pendientes de autorizar outputs/GEOFIELD_AUTOMATION_STAGE7LFC_REVIEW.sql, SHA256d4b165258723d3eea5eeb5d2a42be0123583648ce95a88a4b28f30b2f1f2de0d. Preview conserva base vacía y política14. Ver GEOFIELD_AUTOMATION_STAGE7LFC_REVIEW.md. Sin cron ni Producción.

2026-12-03 — 7L-F-B exacta autorizada/aplicada exclusivamente Preview, migración20261203175028_automation_stage7lfb_preview.sql, SHA256b86205ad95cedca9b401eb8ef2dde1e2eb1fe8d76dd78a88e6c80fd514833335. Verificación remota de solo lectura aprobada: nueve funciones privadas invoker cerradas;84 intentos reales de API sobre tablas/funciones denegados en transacción revertida. Cinco tablas privadas vacías; política14 deshabilitada sin delegado y cero running. Solicitudes9/programaciones12/ocurrencias5/ejecuciones4 y hashes de datos intactos; huella de funciones ajenas a las cuatro sustituciones0196123989f28b8110a5f91e94387c6b conservada. Sin avisos nuevos de seguridad.68 pruebas locales conservadas. No se ejecutó un ciclo remoto, no se concedió delegación ni se instaló cron. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7LFB_APPLIED.json. Siguiente7L-F-C: lectura e interfaz de operación/recuperación; Producción sin cambios.

2026-12-03 — 7L-F-B preparada: ejecutor privado transaccional con límites del piloto, recuperación por slot, bloqueo ante ciclo previo/fallos, contexto interno sin JWT artificial y rotación entre reglas/organizaciones.68 controles PostgreSQL17.12 locales aprobados; SQL NO aplicado, SHA256b86205ad95cedca9b401eb8ef2dde1e2eb1fe8d76dd78a88e6c80fd514833335. Preview conserva base A vacía y política14. Siguiente autorización exacta del SQL7L-F-B. Sin cron ni Producción. Ver GEOFIELD_AUTOMATION_STAGE7LFB_REVIEW.md.

2026-12-03 — 7L-F-A exacta autorizada/aplicada exclusivamente en Preview, migración20261203172513_automation_stage7lfa_preview.sql, SHA256b579548bf9e88b4f548abbd7b82923909219613ba8e58b06b6a9bca40abd4f23. Cinco tablas privadas vacías, seis helpers invoker cerrados y cero grants de API verificados;75 intentos remotos reales denegados y prueba de auditoría/activación bloqueada revertidos completamente. Política14 deshabilitada sin delegado y cero running; solicitudes9/programaciones12/ocurrencias5/ejecuciones4, hashes previos de datos y funciones intactos. Cinco INFO RLS sin políticas intencionales para tablas internas cerradas.130 controles locales conservados. Sin ejecutor, cron ni Producción. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7LFA_APPLIED.json. Siguiente7L-F-B: ejecutor transaccional y límites sin instalar cron.

2026-12-03 — Siguiente puerta7L-F-A preparada: cinco tablas privadas vacías y seis helpers invoker para control, admisión, auditoría, ticks y cursor global; activación y ejecución prohibidas hasta el ejecutor.126 pruebas SQL locales y4 de integración PostgreSQL17.12 aprobadas. SQL NO aplicado, SHA256b579548bf9e88b4f548abbd7b82923909219613ba8e58b06b6a9bca40abd4f23. Preview conserva política14 deshabilitada, cero running y datos anteriores. Ver GEOFIELD_AUTOMATION_STAGE7LFA_REVIEW.md. Sin cron ni Producción.

Fecha: 2026-11-27. Entorno autorizado: rama preview, Supabase mujwsfhkocsuuahlrssn.
Estado actualizado 2026-11-30: Operations 1D/1E y formularios 2B–2C-C validados dentro del alcance registrado; 3A/3B/3C y 4A/4B/4C web verificadas. 4D v2 experimental publicada y consulta web validada; prueba física diferida por el usuario. Fase4 parcial: fichajes y jornadas offline/Android pendientes. 5A aplicada y verificada (catálogos universales cerrados de Incidencias); 5B SQL/RPC aplicadas y verificadas; 5C editor y piloto web autenticado validados; base 5D-A aplicada/verificada; 5D-B aplicada y 5D-C selector/piloto web validados; 5E catálogo histórico en filtros, mapa y CSV publicado en Preview y validado localmente; piloto autenticado 5E validado. 5F-A prioridad/responsable aplicada y verificada en Preview; 87 pruebas locales, datos legacy intactos y sin advertencias nuevas; 5F-B API publicada en Preview y verificada con 238 pruebas y rechazos HTTP; 5F-C interfaz y piloto web autenticado validados con 117 pruebas y seis vistas simuladas; prioridad/responsable web operativos. 5F-D-A lectura por lotes aplicada y verificada en Preview con 37 pruebas locales y datos intactos; 5F-D-B API, mapa, filtros y CSV publicados y piloto autenticado de solo lectura validado; 237 pruebas y seis vistas simuladas aprobadas. 5G-A acciones correctivas aplicada/verificada en Preview,106 pruebas locales y36 denegaciones remotas aprobadas; 5G-B RPC/API aplicada/verificada con55 pruebas SQL locales,270 API/regresión y18 comprobaciones RPC remotas; 5G-C interfaz y piloto web autenticado validados:294 pruebas,18 focalizadas finales, seis vistas simuladas y dos acciones conservadas con auditoría. 5H concentración por cuadrícula y CSV publicada/verificada en Preview:83 pruebas, seis vistas simuladas y piloto autenticado de solo lectura con CSV real. Fase5 parcial. Producción sin cambios.

## Objetivo y alcance

Evolucionar GeoField GPS a gestión y productividad universal de operaciones de campo.
Agricultura, seguridad, construcción, mantenimiento, servicios técnicos, logística, flotas de vehículos y activos
son configuraciones del producto, no aplicaciones ni esquemas independientes.
La primera oportunidad es registrar avances del personal sin maquinaria, complementando
Wialon/Hecterra sin exigir que el cliente reemplace esos sistemas.

La instrucción «Avancemos» autoriza preparar la primera entrega. La autorización del SQL
concreto sigue siendo una puerta independiente antes de ejecutar una migración.
No autoriza Producción, main, cambios de planes, checkout ni suscripciones.

## Evidencia y límites

- Repositorio inspeccionado: C:/dev/geocercas-app-starter/geocercas-app.
- Rama confirmada por HEAD y git status: preview.
- Git tiene cambios previos en Landing.jsx, TrackerDashboard.jsx y documentación, además
  de archivos no rastreados. No se incorporan ni revierten como parte de Operations.
- Supabase Preview confirmado mediante get_project: pruebatugeo, ACTIVE_HEALTHY, Postgres 17.
- Metadatos vivos de tablas, columnas, PK/FK, índices, constraints, triggers, funciones,
  grants, default ACL y políticas revisados mediante herramientas y consulta READ ONLY.
- No se hicieron escrituras en Supabase ni se inspeccionó Producción.
- No se certifican deployment actual de Vercel, versión instalada de Android ni rendimiento.
- PDF de referencia: C:/dev/Documentacion/Rivales/Agrotracks_Funcionalidades_y_Reportes_2026-11_con_Sanidad_v2.pdf,
  11 páginas inspeccionadas. Sus afirmaciones comerciales no certifican su arquitectura.

## Correcciones y hallazgos de la auditoría viva

1. personal tiene registros; org_people está vacío. Reutilizar personal.id para participantes.
2. activities y planning_items existen. No crear un segundo catálogo de labores ni otra
   tabla con el mismo propósito de planificación.
3. geofences tiene UNIQUE(org_id,id), reutilizable para referencias compuestas.
4. activities, personal, asignaciones y planning_items necesitan claves únicas compuestas
   si los nuevos vínculos deben impedir referencias y movimientos entre organizaciones.
5. No hay triggers de usuario en tracker_positions en la consulta realizada. El handler
   Vercel no escribe directamente latest/eventos; la existencia de funciones de sincronización
   por sí sola no acredita ejecución automática. No cambiar este pipeline en Fase 1A.
6. El Android Preview local contiene SQLite y confirma solo stored=true. El backend puede
   responder stored=false por geocerca. Es una incompatibilidad contractual que requiere
   prueba específica; no se ha reproducido en teléfono en esta etapa.
7. recorded_at en el servicio local se construye al procesar el callback. No representa
   necesariamente la hora original de Location. No usarlo para prometer precisión temporal fina.
8. Los metadatos vivos de asistencias no incluyen org_id, pese a que un helper local lo usa.
   No reutilizar ese helper como base de la ejecución Operations sin resolver su contrato.
9. activities admite hourly_rate NULL en el esquema, aunque su API exige tarifa positiva.
   El piloto usará actividades existentes; permitir costo desconocido sería un cambio separado.
10. org_members y memberships no son intercambiables: org_members solo admite owner/admin/tracker;
    memberships incluye viewer. Definir autorización de Operations a partir de org_members activo,
    sin convertir perfiles o el cuerpo HTTP en autoridad.

## Seguridad existente: hallazgos fuera del cambio

El Security Advisor no está limpio. Se observaron 33 avisos INFO de RLS sin políticas,
85 avisos de search_path mutable, 3 de extensiones en public, 286 sobre funciones
SECURITY DEFINER ejecutables por anon, 293 por authenticated y 1 de protección de
contraseñas filtradas desactivada. Los conteos corresponden a hallazgos, no a vulnerabilidades
explotadas ni a objetos únicos. Requieren análisis por función y permisos efectivos.

En particular, activities_write_by_membership es una política PERMISSIVE ALL más amplia
que las políticas administrativas. Una política DELETE false no la anula. Se registra para
una revisión separada; no se corrige silenciosamente ni se copian esas políticas a Operations.

Referencias oficiales:
- https://supabase.com/docs/guides/database/database-linter?lint=0011_function_search_path_mutable
- https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable
- https://supabase.com/docs/guides/database/postgres/row-level-security

## Comparación funcional con Agrotracks

| Referencia | Base GeoField | Brecha | Prioridad |
|---|---|---|---|
| Recorridos personales, p2 | TrackerDashboard y RPC de rutas | Atribución a labor, calidad, datos excluidos | P2 |
| Cobertura por equipo/labor/periodo, p3 | Geocercas, mapas, PostGIS | Cuadrillas y cobertura espacial verificable | P2 |
| Novedades sanitarias y mapas, p4 | Incidencias, fotos, GPS, estados | Categorías universales y mapas de concentración | P1-P2 |
| App offline e inicio de labores, p5 | SQLite e IndexedDB por módulo | Ejecución y avances offline | P1 |
| Clasificación de movimientos, p6 | Speed/heading opcionales | Clasificador validado y confianza | P3 |
| Asistencia y horas por labor, p7 | Asignaciones y reportes | Jornadas, excepciones y validación | P2 |
| Polinización e histórico, p8 | Actividades y gráficos | Formularios y cantidades universales | P2 |
| Producción y báscula, p9 | Infraestructura analítica | Datos productivos y adaptador externo | P2-P3 |
| Formularios configurables, p10 | Controles, fotos, colas | Definición/versiones/respuestas | P2 |
| Reportes y distribución, p11 | Reportes fijos y CSV | Plantillas, Excel/PDF, automatización | P2-P3 |

El PDF no permite atribuir garantías de idempotencia, precisión, seguridad, escalabilidad,
aprobación de avances o versionado al competidor. Precios del competidor: aportados por el usuario.

## Arquitectura propuesta

Catálogo activities -> planificación planning_items -> órdenes -> participantes -> sesiones
y avances -> validación -> agregados/reportes. GPS, visitas e incidencias son fuentes vinculadas,
no sustitutos del avance declarado ni de su aprobación.

Fase 1A añade únicamente org_operations_settings, operation_units, work_orders y
work_order_participants. No incluye RPC, interfaz, progresos, sesiones, fotos ni activaciones.
Todas las tablas nuevas tendrán RLS y cero privilegios para PUBLIC/anon/authenticated/service_role.
La ausencia de políticas es intencional en esta etapa cerrada, como en el núcleo inicial de Incidencias.

Fase 1B debe añadir un contrato transaccional revisado, con actor derivado del servidor,
permisos RPC mínimos, comprobación de org_members activo y datos del mismo org_id.
No conceder permisos directos genéricos para evitar errores de acceso.

## Decisiones de diseño

- Reutilizar actividades y personas; asignaciones GPS permanecen independientes.
- Una orden puede referenciar planificación, pero no modifica planning_items automáticamente.
- Ubicación geofence opcional en el esquema para usos multisectoriales. El piloto puede exigirla
  según política de organización y autorización, sin inventar parcelas para trabajos no territoriales.
- Participantes referencian personal; assignment_id es opcional. La pertenencia a la misma
  organización se impone por FK compuesta. La coherencia persona/actividad/geocerca de una
  asignación requiere validación en la futura RPC; Fase 1A no ofrece escritor alguno.
- Unidades por organización con dimensión y precisión; no hay conversiones implícitas.
- Usar decimal para cantidades. Rechazar NaN, cantidades no positivas y rangos excesivos.
- Los futuros avances serán incrementales y auditables; total declarado y total aprobado separados.
- Idempotencia futura: operation_id estable + hash del cuerpo + respuesta persistida atómicamente.
- Inicio/pausa/reanudación/cierre no equivalen a nómina ni asistencia validada.
- Unidades y metas no se editan retroactivamente después de avances sin un flujo de revisión.
- Offline transversal: preservar identidad original, versión de formulario, operaciones y fotos
  hasta confirmación; cuarentena y resolución explícita de conflictos; no sobrescritura silenciosa.
- Mantener ES/EN/FR y patrón visual REPORTES.

## Fases, dependencias y estado

| Etapa | Entrega | Puerta | Estado |
|---|---|---|---|
| 0 | Auditoría documental, estática y de metadatos | Evidencia y discrepancias registradas | Parcial; Vercel/Android vivo pendientes |
| 1A | Fundación cerrada, cuatro tablas y referencias | SQL revisado, prueba aislada, autorización exacta | Aplicada/verificada en Preview; 20261127230339 |
| 1B | RPC/API de unidades y órdenes | Autenticación, roles, concurrencia, denegaciones | Validada: correctivo 20261127234748 y 17 comprobaciones HTTP aprobadas |
| 1C | Ejecución individual, avances y validación | Idempotencia y estados auditables | Aplicada 20261128034255; 34 comprobaciones HTTP aprobadas y fixtures retirados |
| 1D | UI, offline, fotos y Android Preview | Prueba física, i18n y regresión GPS | Pilotos físicos online/offline, fotos, persistencia y sincronización validados dentro del alcance registrado |
| 1E | Cuadrillas e informe piloto | No doble conteo, validación del cliente | Piloto validado en Preview: vínculo, CSV, renombrado y cierre de pertenencia |
| 2 | Formularios versionados | Respuestas offline y condiciones | 2A/2B/2C aplicadas; editor, versiones, respuestas, fotos, offline y piloto Android v24 validados en el alcance registrado |
| 3 | Cobertura geográfica | Calidad GPS, huecos y desconocidos | 3A aplicada; pilotos 3B/3C confirmados; base histórica 3D-A aplicada en Preview; captura 3D-B aplicada en Preview; API/mapa histórico 3D-C publicados y piloto de lectura verificado; filtro de actividad asignada 3E publicado y piloto verificado; resumen CSV 3F publicado y descarga real verificada; base histórica de asignaciones 3G-A aplicada en Preview; captura3G-B aplicada en Preview; lector3G-C publicado y piloto de lectura verificado; puente3H-A y composición3H-B/3H-C verificados en Preview; diagnóstico individual3I-A/B/C verificado; consulta histórica por persona/período3J-A/B/C verificada; pertenencias observadas y composición por cuadrilla3K-A/B/C/D/E publicadas y verificadas; CSV del contexto3K-F publicado y descarga real verificada; muestra GPS positiva posterior a activación aún pendiente |
| 4 | Jornadas y clasificación | Evidencia de campo y confianza | Parcial: 4C web y 4D v2 experimental verificadas; 4E-A/B SQL aplicado, 4E-C UI/cola/piloto web y cierre verificados; 4E-D Android v26 y reapertura offline validadas; contraste físico de clasificación GPS diferido; consulta/CSV administrativo 4F y revisión auditada 4G-C verificadas en Preview |
| 5 | Incidencias universales | Historial compatible y permisos | 5A/5B aplicadas; RPC verificadas y API publicada; 5C editor y piloto web autenticado validados; base 5D-A aplicada/verificada; 5D-B aplicada y 5D-C selector/piloto web validados; Fase5 parcial |
| 6 | Productividad y reportes | Fuente, unidades y exportación íntegra | 6A–6C verificadas en Preview;6D CSV/XLSX y flujo PDF validados, PDF confirmado por el usuario;6E plantillas locales de consulta publicadas y piloto de guardado/carga/borrado verificado;6F comparación por períodos publicada y piloto de solo lectura verificado;6G CSV de comparación publicado y descarga real verificada; 6H Excel e impresión/PDF verificados, PDF confirmado por el usuario; 6I-A base de plantillas compartidas aplicada/verificada en Preview; 6I-B SQL/API aplicados y publicados, lectura SQL y barrera HTTP anónima verificadas; UI 6I-C publicada y piloto administrativo de creación/carga/actualización/retirada completado |
| 7 | Automatización/integraciones | Trabajos idempotentes y conciliación | Parcial. Solicitudes, trabajador manual, artefactos, programaciones y coordinación verificados dentro de los alcances y retiradas del historial. Disparador7L-F instalado y pilotos controlados de infraestructura, página vacía, candidata, recuperación y corte cerrados en Preview. Observabilidad independiente, retención, cancelación remota por statement_timeout, activación sostenida y entregas automáticas pendientes; ver GEOFIELD_AUTOMATION_STAGE7LF_CLOSEOUT.md |
| 8 | Monetización | Costos y adopción medidos | Parcial: 8A actividad y 8B CSV verificados en Preview; 8C consumo real Supabase/Vercel en investigación, atribución y costos pendientes |

Adelantar configuración universal básica de Incidencias cuando el piloto lo requiera.
No iniciar la etapa siguiente antes de validar la anterior. Push/deploy Preview después
de una entrega validada; jamás promover a Producción por esta autorización.

## Criterios de aceptación y pruebas

Fase 1A: compilación PostgreSQL 17; cero organizaciones activadas; cuatro tablas cerradas;
denegaciones de acceso y referencias cruzadas; preservación de identidad histórica;
cantidades/fechas/estados válidos; unicidad de participantes; reversión ensayada.
Las pruebas locales usan dependencias mínimas verificadas y no reproducen todos los triggers
existentes. La prueba local no certifica integración remota ni Android.

Fases 1B-1E: sesión web/runtime; tracker no hereda privilegios de admin; revocación inmediata;
conflicto entre versiones; mismo UUID con cuerpo alterado; carreras de doble inicio y aprobación;
tiempos nocturnos y zona de organización; fotos parciales; reinicio offline y reconexión;
cambio de usuario; CSV íntegro; validación física Android; compatibilidad de clientes antiguos;
comparación GPS antes/después. No usar un build correcto como prueba end-to-end.

## Costos y monetización

Supuesto de dimensionamiento: 8h/día, 22 días/mes. A un minuto, 100 trackers generan
1.056.000 puntos/mes; 1.000 generan 10.560.000. A cinco minutos, dividir por cinco.
No multiplicar almacenamiento por retención sin considerar cuotas, índices y agregados.
Medir fotos, consultas y transferencia; no prometer costos por trabajador sin piloto.

Planes del código: Free 0/2 trackers; Pro 29/10; Enterprise 99/50; Enterprise100 169/100.
El último ya existe en código y documentación, aunque no se verificó comercialmente en vivo.
Operations 59/249/449 son hipótesis. Definir si son precios totales o adicionales.
No modificar planes, Dodo, Paddle, Google Play ni facturación en estas etapas.

## Reversión

Antes de aplicar: revisión del proyecto destino, conteos y objetos, y transacción atómica.
Si lock_timeout falla, abortar; no reintentar con bloqueo indefinido.
Mientras no existan datos Operations ni dependencias nuevas, puede retirarse solo esta
fundación con el script de reversión revisado y sin CASCADE. Con datos, detener y diseñar
una reversión que conserve historia; no borrar avances o evidencias automáticamente.
La migración no borra ni altera filas existentes, pero sus FKs restringen futuros borrados
y cambios de organización de referencias históricas: impacto que requiere autorización.

## Decisiones e historial

2026-11-27: usuario pide avanzar; se revisa Preview vivo y se preservan cambios previos.
Se elige personal sobre org_people vacío. Se prepara Fase 1A cerrada para revisión SQL.
El usuario autoriza expresamente el SQL concreto únicamente en mujwsfhkocsuuahlrssn.
Se aplica como operations_foundation_stage1a_preview, versión 20261127230339.
SHA256 del archivo aprobado: C09F29E074A9C5E0330AA8D49B0F00E21A0E533B6F9A9EF7BDDE953F0CF7127A.
Verificación remota: cuatro tablas con RLS; cero filas y organizaciones activadas;
cero privilegios directos para anon/authenticated/service_role; siete índices operativos;
cuatro constraints únicos nuevos y referencias compuestas presentes. Producción no consultada.
Advisor: RLS sin políticas pasa de 33 a 37 hallazgos INFO (cuatro tablas cerradas intencionalmente);
los otros cinco tipos de aviso conservan sus conteos anteriores. No se corrigieron hallazgos ajenos.
Sin pruebas de escritura remotas, activaciones, nueva API ni interfaz. Estado de pruebas: ver
GEOFIELD_OPERATIONS_STAGE1A_VALIDATION.md, que registra resultados reales sin equipararlos a remoto.

2026-11-27: usuario valida 1A y pide continuar. Se prepara la API /api/operations en la
misma rama preview. Propuesta de dos tablas de idempotencia/auditoría y cuatro funciones
con EXECUTE limitado. Pruebas locales SQL, concurrencia y API aprobadas; sin SQL remoto.
Contrato y límites: GEOFIELD_OPERATIONS_STAGE1B.md. No se declara 1B completada hasta
autorización, instalación y validación de integración en Preview.

2026-11-27: el usuario autoriza expresamente el SQL 1B, SHA256
07415BC6C1C63EE75B867529AE4CC815546D30DB619C875A51550B199C4CDB2C.
Se aplica operations_core_stage1b_preview (20261127232645) solo en Preview.
Dos tablas nuevas con RLS; cuatro funciones con permisos mínimos y search_path vacío;
seis tablas sin acceso directo para roles de aplicación. Lectura RPC y rechazos de identidad
comprobados con ROLLBACK. Cero datos/activaciones; dos avisos INFO esperados nuevos.
No se valida todavía escritura autenticada mediante API ni se inicia 1C.

2026-11-27: prueba HTTP aislada confirma autenticación, permisos, creación y replay sin
duplicados; detecta timeout repetible en conflictos de negocio SQLSTATE 40001. No se aprueba
1B. Fixtures completamente retirados y verificados. Se prepara cambio acotado a PT409 en
save_operations_core, probado con PostgreSQL 17 y PostgREST 14.1 locales. Archivo concreto
pendiente de aprobación; no se modificó SQL remoto ni se inició 1C. Ver
GEOFIELD_OPERATIONS_STAGE1B_HTTP_VALIDATION.md.

2026-11-27: correctivo PT409 autorizado y aplicado como 20261127234748 en Preview.
Cuatro reemplazos verificados, firma y permisos conservados. Repetición HTTP completa:
17 comprobaciones aprobadas, incluidas publicación, auditoría, reintentos y conflictos 409.
Reconciliación y limpieza completas de organización y usuarios sintéticos. 1B validada
para su alcance API; 1C, interfaz y Android siguen pendientes. Producción sin cambios.

2026-11-27: usuario pide ejecución y registro de avances 1C. Se prepara API/RPC de
inicio/pausa/reanudación/cierre, avances incrementales y revisión administrativa separada.
Pruebas: 52 PostgreSQL + 7 HTTP local + 9 adicionales, rollback vacío/reaplicación y
367 pruebas Node aprobadas; build correcto. No se ejecutó SQL 1C remoto. Detalles en
GEOFIELD_OPERATIONS_STAGE1C.md y registro en GEOFIELD_OPERATIONS_PROGRESS.md.

2026-11-27: usuario autoriza el SQL concreto 1C solo en Preview. Archivo aprobado verificado
y aplicado como operations_execution_stage1c_preview, versión 20261128034255. RLS/grants
verificados; 34 comprobaciones HTTP web/runtime y conciliación aprobadas. Fixture completo
retirado, incluido Auth y runtime; cero activaciones. 1C validada para API/persistencia.
1D (interfaz, offline, fotos y Android físico) sigue pendiente. Ver documento y registro 1C.

2026-11-27: preparación 1D autorizada. Interfaz ES/EN/FR, cola offline con UUID/identidad y
conservación de fotos; tiempos declarados sin validación frente a recepción servidor.
Dos tablas y bucket privado propuestos, sin SQL remoto. Android Preview aislado compila
y pasa 74 pruebas; no se altera el proyecto original. Usuario sin dispositivo disponible.
La revisión visual y el transporte Storage real siguen pendientes. No iniciar 1E ni
declarar 1D completada hasta las validaciones y autorización pendientes.

2026-11-27: SQL 1D expresamente autorizado y aplicado solo en mujwsfhkocsuuahlrssn,
versión 20261128043707. Bucket/permisos verificados; 47 comprobaciones HTTP Storage/API
aprobadas y limpieza íntegra de fixtures. Revisión visual autenticada y prueba física
Android/GPS pendientes. La fase 1D no se declara completa ni se inicia 1E.

2026-12-20 — AUD-05: corregido el ciclo entre operaciones administrativas de una orden y
`start`. Las dependencias explícitas (`dependsOn` → `writes`/`creates`) conservan el orden
causal y las versiones; `touches` solo registra efectos secundarios y no crea dependencias
inversas. Crear orden, asignar participante y publicar preceden al inicio cuando producen
sus prerrequisitos; conflictos bloquean solo dependientes, no entidades independientes.
Validación local: **345 pruebas en 20 suites aprobadas** con `npm test -- Operations operations`;
las dos regresiones de ciclo conservan sus expectativas y pasan. Sin cambios SQL ni transporte.
Reglas y alcance: [AUD-05 en Operations 1D](GEOFIELD_OPERATIONS_STAGE1D.md#aud-05-dependencias-causales-2026-12-20).

AUD-10 — Validación de recibos reales por acción antes de retirar operaciones o fotos locales.
Confirmaciones vacías/incompletas conservan UUID, cuerpo y evidencia para reintento
idempotente; `attach_photo` exige metadatos persistidos coherentes. **374 pruebas en 21 suites
aprobadas** con `npm test -- Operations operations`; sin SQL ni transporte modificados.
Detalle: [AUD-10 en Operations 1D](GEOFIELD_OPERATIONS_STAGE1D.md#aud-10-confirmaciones-válidas-antes-de-retirar-datos-locales).

2026-12-20 — AUD-11: el alta atómica compara `expected_version` con cachés confirmadas del
mismo alcance e identidades verificables. Rechaza versiones inferiores sin reescribir la
solicitud; conserva cadenas offline, UUID y evidencia. **383 pruebas en 21 suites aprobadas**
con `npm test -- Operations operations`; sin SQL ni transporte modificados.
Detalle: [AUD-11 en Operations 1D](GEOFIELD_OPERATIONS_STAGE1D.md#aud-11-versiones-confirmadas-al-encolar-2026-12-20).

2026-12-20 — AUD-10A/B: confirmación fotográfica con Web Crypto, SHA-256 y tamaño exactos de
los bytes enviados; identidades y timestamps del recibo SQL validados. La última foto no
elimina un padre sin recibo válido, incluso en llamadas directas o concurrentes. **397
pruebas en 21 suites aprobadas**; sin SQL ni transporte modificados.

2026-12-20 — AUD-11A: versiones de sesión aisladas por alcance, orden y UUID; revisión de
avances sin sustituir sesiones de otros trabajadores y compatibilidad con aliases históricos.
**403 pruebas en 21 suites aprobadas**; sin SQL ni transporte modificados.

2026-12-20 — AUD-11B: versiones de cuadrilla persistidas desde lecturas autorizadas y recibos
válidos, incluso sin caché previa; aislamiento por alcance/UUID y sin retrocesos. **411
pruebas en 21 suites aprobadas**; sin SQL ni transporte modificados.

2026-12-20 — AUD-11C: mapeos participante–orden solo con alcance verificable y asociación
coherente; se ignoran ambiguos o ajenos y se conserva evidencia histórica del mismo scope.
**415 pruebas en 21 suites aprobadas**; sin SQL ni transporte modificados.

2026-12-20 — AUD-11D: validación completa del contexto de dependencias y aislamiento de
`orderId` ajeno; las vinculaciones históricas conservan solo asociaciones verificables.
**418 pruebas en 21 suites aprobadas**; sin SQL ni transporte modificados.

2026-12-20 — AUD-12: revalidación antes de cada foto y detención de despachos posteriores al
archivado; confirmaciones tardías y concurrencia protegidas. **423 pruebas en 21 suites
aprobadas**; sin SQL ni transporte modificados.

2026-12-20 — AUD-13: estado de sincronización agregado y persistido; conflictos permanentes
no quedan ocultos por errores transitorios, con mensajes parciales/completos consistentes
en Panel y Cuadrillas. **426 pruebas en 21 suites aprobadas**; sin SQL ni transporte modificados.

## Estado vigente FIX-01 a FIX-08 — Preview web

**FIX-01 cerrado: GO funcional en Preview web**, commit `66106781`.
Despliegue `dpl_4ncwsakFBEaJFcm8cfJGmfivf1DB` Ready y frontend actualizado verificados;
Supabase `mujwsfhkocsuuahlrssn`, sin acceso a Producción.
Antecedentes locales: **426/426 pruebas Operations** y **5230/5230 pruebas generales**
aprobadas, sin repetirlas durante el piloto web.

Prueba real del `2026-12-21T04:15:08.00056+00:00`: creación única de
**PRUEBA_FIX01_ORDEN_01**, Cosecha, `prueba_1d`, meta 10. Un POST con **HTTP 200**,
recibo válido versión1, exactamente una orden persistida en Supabase y aparición en UI.
Orden `5f40b0c9-494c-4660-adad-a29205655cd6`; operación
`14305503-ed55-4c68-af02-3b1ad05659a4`. Los conflictos `kg` (`9a8a4bd4…`) y
`tm` (`728e299d…`) se conservaron íntegramente; **cero conflictos nuevos**.

| Corrección | Estado |
|---|---|
| FIX-01 | Cerrado: validado funcionalmente en Preview web en el escenario documentado |
| FIX-02 | Cerrado integralmente en Preview web (H/I/J); kg/tm inconclusos conservados |
| FIX-03 | Implementado y comprobado en Preview web: HTTP/codigos preservados y mensajes seguros |
| FIX-04 | Cerrado en Preview web: UI 4A y proteccion servidor/idempotencia 4B; sin SQL nuevo |
| FIX-05 | Implementado y comprobado en Preview web: avisos de recibo/local/error y procesamiento unificados |
| FIX-06 | Implementado y comprobado en Preview web: resolucion local asistida, sin reenvio ni confirmacion automatica |
| FIX-07 | Implementado y comprobado en Preview web: formato temporal visual con idioma/zona/DST, sin cambiar datos o exportaciones |
| FIX-08 | Implementado en Preview web: releases inmutables, actualizacion sin recarga forzada y aviso ES/EN/FR; pruebas locales aprobadas |

Evidencia completa y límites en [Operations 1D](GEOFIELD_OPERATIONS_STAGE1D.md#cierre-funcional-fix-01-en-preview-web--2026-12-21).
**No se declara validación Android ni Producción.** FIX-02 a FIX-08 quedan pendientes;
no se deduce su alcance ni su cierre de los resultados de FIX-01.

2026-12-20 — Antecedente de cierre local **FIX-01**: **19 hallazgos** verificados (AUD-01 a AUD-13
con sufijos AUD-10A/B y AUD-11A/B/C/D). La [matriz de Operations 1D](GEOFIELD_OPERATIONS_STAGE1D.md#cierre-documental-fix-01--2026-12-20)
registra archivo exacto, aislamiento, dependencias, recibos, versiones, concurrencia,
idempotencia y conservación de evidencia. **426 pruebas de Operations en 21 suites** y
**5.230 pruebas generales en 255 suites**, todas aprobadas; TEST-01: **21** de navegación;
TEST-02: **78** del módulo y evidencia CSV sintética **212 filas/52 columnas/BOM UTF-8**.
Build local exitoso (2.803 módulos), `git diff --check` sin errores. Advertencias pendientes:
Browserslist (9 meses), chunks >500 kB, `esbuild`/`oxc` y tiempo de plugins; Vitest emite
diagnósticos simulados y una corrida previa tuvo dos timeouts de UI que pasaron aislados y
en dos suites completas posteriores. **GO local histórico, sustituido por el cierre funcional Preview web registrado arriba**:
no se ejecutaron publicación, piloto remoto autenticado ni prueba física Android/GPS en
este cierre; revisión visual autenticada y Android físico de 1D siguen pendientes. Sin SQL,
transporte ni dependencias modificados.

## Actualización 2026-11-29 — transición a Fase 3

Usuario confirma piloto físico Android v24 de formularios: captura online y offline, persistencia tras cerrar/reabrir sin red, sincronización y foto privada. Las confirmaciones y CSV muestran hora local con zona y conservan timestamps originales; la lista se ordena por recepción descendente. El detalle de evidencias y límites está en el registro de avances, sin declarar que cada requisito futuro de Incidencias/reportes ya esté implementado.

3A prepara una RPC de lectura service-role-only, SECURITY INVOKER, que reutiliza la fuente espacial existente con paginación, corte de recepción y digest de contexto, y un analizador backend de calidad/tramos. SQL no aplicado; no hay API/mapa nuevo habilitado. Ver GEOFIELD_COVERAGE_STAGE3A_REVIEW.md para criterios, pruebas, permisos y reversión.

3B: después de verificar la base autorizada, API de gestor y mapa Leaflet con filtros, muestra completa por ventana, exclusiones y discontinuidades visibles. Mantener GPS, asistencia, avance declarado y avance aprobado como fuentes distintas. 3C: estudiar cuadrícula/huella GPS y contexto espacial histórico; ninguna superficie GPS se convierte en superficie trabajada. Las dimensiones cuadrilla/labor requieren atribución histórica, sin reclasificar registros por la pertenencia actual.

2026-11-29 — SQL exacto 3A autorizado y aplicado solo en Preview: gps_coverage_read_foundation_stage3a_preview / 20261129213546. Función invoker solo service_role; seis rechazos de acceso/contrato comprobados y lectura de 390 puntos únicos en dos páginas contrastada con la fuente. Conteos GPS/geocercas/asignaciones y RPC anterior sin cambios. 3A validada; API/mapa de 3B todavía no habilitados. Ver GEOFIELD_COVERAGE_STAGE3A_APPLIED.json.

2026-11-29 — 3B implementada: API de lectura owner/admin y mapa GPS con filtros de ventana/persona/geocerca/calidad, geometría canónica y muestra completa. 646 pruebas aprobadas, build Preview correcto y seis revisiones visuales sintéticas. Sin SQL/APK/Producción. Publicación y piloto autenticado pendientes al preparar este registro; ver GEOFIELD_COVERAGE_STAGE3B_REVIEW.md. No iniciar 3C.

2026-11-29 — 3B publicada en Preview, commit c42cf00bc66dde82769f3dcc95a6fe615c208f00, Vercel success. Página HTTP 200; API rechaza anónimo 401, runtime 403, token inválido 403 y POST 405. Cinco comprobaciones remotas aprobadas, sin escritura. Piloto owner/admin autenticado pendiente.

2026-11-29 — Usuario confirma piloto 3B y solicita 3C. Implementada cuadrícula fija y huella de celdas ocupadas (50/100/250 m nominales), solo sobre puntos aceptados de 3B. Conteos sin interpolación, sin recorte a geocerca ni cálculo de superficie trabajada. No requiere SQL/APK; sin cambios Producción. Build Preview correcto y seis casos visuales sintéticos aprobados. Regresión completa: 652/653 aprobadas, una espera de carga en formulario offline; repetición aislada de ese archivo y UI cobertura: 16/16 aprobadas. Publicación/piloto 3C pendientes al preparar este registro. Ver GEOFIELD_COVERAGE_STAGE3C_REVIEW.md.

2026-11-29 — Usuario confirma 3C y solicita continuar. Preparada 4A: base cerrada de jornadas planificadas por organización/persona y orden opcional, zona horaria e instantes separados, sin migrar asistencia antigua ni interpretar GPS como trabajo. Hallada incompatibilidad org_id/created_at en helpers de asistencias; archivos preservados. SQL no aplicado, SHA256 6AFD029A84FC7BB16866E12578FCE616E7F4C2584863B3F6B9C9D7D7AE5B0D5F. 42 pruebas SQL locales y 36 de contrato/regresión aprobadas; build correcto. Tabla nueva aún ausente y cuatro fuentes antiguas conservan cero filas. API, UI, fichajes/revisión y clasificación pendientes de 4B–4D. Ver GEOFIELD_SHIFTS_STAGE4A_REVIEW.md.

2026-11-29 — SQL 4A exacto autorizado y aplicado exclusivamente en Supabase Preview mujwsfhkocsuuahlrssn: operations_shifts_foundation_stage4a_preview / 20261130014021. Hash 6AFD029A84FC7BB16866E12578FCE616E7F4C2584863B3F6B9C9D7D7AE5B0D5F. Tabla vacía, RLS activo/cero políticas, cliente y service_role sin privilegios; tres lecturas reales rechazadas con 42501. Trigger invoker privado con search_path vacío, restricciones e índices verificados. Conteos conservados: cuatro fuentes asistencia/eventos en cero y posiciones GPS 26.644. Asesores WARN sin cambios; INFO RLS sin políticas 51→52 por la nueva tabla cerrada intencionalmente. Sin UI/API nueva, APK ni Producción. 4A validada para fundación; siguiente 4B, no iniciada en este cierre. Evidencia GEOFIELD_SHIFTS_STAGE4A_APPLIED.json.

2026-11-29 — 4B preparada: API /api/shifts de jornadas (borrador/edición/publicación/cancelación), snapshots, auditoría atómica, versiones e idempotencia SHA256; publicación sin solapamientos por bloqueo transaccional de persona. SQL adicional NO aplicado, SHA256 B4599EBAD4DED73CC7AD8DDB6A117E318EFD991311669D3B9EF6B3A17A313874. 62 comprobaciones PostgreSQL17 locales con concurrencia, 63 de API/contrato incluidas en 716 de regresión completa; todas aprobadas. Build Preview correcto. Lectura remota: 4A vacía, 26.644 posiciones, RPC/tablas 4B ausentes. Sin UI, APK ni Producción. Hasta aplicar SQL exacto, API devuelve shifts_not_ready para solicitudes autorizadas. Ver GEOFIELD_SHIFTS_STAGE4B_REVIEW.md.

2026-11-29 — SQL 4B exacto autorizado y aplicado solo en Supabase Preview mujwsfhkocsuuahlrssn: operations_shifts_api_stage4b_preview / 20261130020143. SHA256 B4599EBAD4DED73CC7AD8DDB6A117E318EFD991311669D3B9EF6B3A17A313874. RLS y cierre de acceso directo en tres tablas, RPC EXECUTE solo service_role, funciones/search_path verificados. Pasaron 11 comprobaciones RPC en transacción revertida (creación/replay/edición/publicación/snapshot/solapamiento/versión/cancelación/auditoría/denegación) y tres rechazos reales 42501 por rol. Cero planes/eventos/journal tras ROLLBACK; posiciones 26.644 y fuentes asistencia/eventos en cero conservadas. WARN de asesores iguales; INFO RLS sin políticas 52→54 por dos tablas cerradas nuevas. Sin usuarios/sesiones Auth nuevos, UI, APK ni Producción. 4B validada para SQL/RPC; piloto de escritura por sesión web e interfaz corresponde a 4C, no iniciada por este cierre. Ver GEOFIELD_SHIFTS_STAGE4B_APPLIED.json.

2026-11-29 — 4C web preparada: pestaña/ruta Jornadas, borrador/edición/publicación/cancelación e historial con zona explícita. IndexedDB conserva operación incierta y UUID por cuenta/org, reserva atómica entre pestañas, reintento exacto y archivo sin borrar servidor. Horarios nocturnos, DST y mensajes rojos ES/EN/FR. 749 pruebas de regresión aprobadas (incluyen 33 focalizadas), build correcto y seis casos Chrome aislados con frontend/IndexedDB reales y API simulada; recarga tras respuesta perdida no duplica operación. Sin SQL/APK/Producción. Publicación y piloto autenticado pendientes al preparar este registro. Alcance 4C web, no fichajes ni jornadas offline/Android.

2026-11-29 — 4C web publicada y piloto autenticado completado en Chrome con owner existente de Test Limite Org. Implementación b62cd1b; ajuste db85c2f corrige captura inmediata de input de fechas para que campo, UTC visible y persistencia coincidan. 34 pruebas focalizadas y 750/750 finales aprobadas; build final correcto. Seis casos visuales/recuperación simulados ya aprobados. Piloto real: formulario inválido, creación, edición motivada/nocturna, publicación, snapshot, rechazo rojo de solapamiento, motivo obligatorio de cancelación, historial antes/después y persistencia tras recarga. Conciliación remota: 2 jornadas canceladas (versiones4/2), 6 operaciones, 6 eventos; último after_state igual a cada jornada; cero publicadas y cero pendientes/alertas al final en UI. Pruebas conservadas, sin borrado histórico. Posiciones26.644 y asistencias/attendances en cero conservadas. Sin nuevos SQL, usuarios/sesiones Auth, permisos, APK ni Producción. Alcance validado: planificación web con sesión; fichajes, jornadas offline/Android y clasificación no incluidos. Evidencia GEOFIELD_SHIFTS_STAGE4C_WEB_PILOT_RESULT.json.

2026-11-30 — 4D inicial experimental preparada: movimiento GPS neto por series en Cobertura GPS, reglas versionadas y motivos de insuficiencia. Misma fuente completa/snapshot 3A, sin nuevas lecturas ni SQL. No acredita actividad, asistencia ni horas trabajadas; validación física pendiente. Regresión: 773/774 iniciales; único fallo en selector de prueba corregido y repetición UI 14/14 aprobada. Build y seis vistas Chrome aisladas ES/EN/FR desktop/móvil aprobados. Prueba focalizada final y publicación/piloto web en curso. Ver GEOFIELD_MOVEMENT_STAGE4D_REVIEW.md.


Cierre 4D inicial 2026-11-30: 58/58 pruebas focalizadas finales aprobadas, incluyendo snapshot común y UI corregida; regresión amplia previa 773/774, único fallo del selector de prueba resuelto en repetición. Build y seis vistas simuladas aprobados. Commit runtime 371b338ed6094fc47b52e7bd4e1e37970e821b31 publicado en preview; Vercel success. Piloto autenticado de consulta pendiente: conexión de pestaña devolvió Debugger unattached y alternativa nativa detectó actividad manual, por lo que se detuvieron los clics. No se cambiaron datos remotos durante esta comprobación. Validación física sigue pendiente.


2026-11-30 — Ajuste 4D v2 publicado como 8e34641 (Vercel success) y consulta owner verificada en Preview. Misma ventana histórica:387 puntos,383 aceptados,4 excluidos, aviso383 sin estado de simulación conocido y cuadrícula119 conservados. Nuevas112 ventanas:19 sin desplazamiento neto detectable,2 lentas,38 rápidas,43 no clasificables,10 insuficientes; son etiquetas heurísticas no validadas físicamente. Detalle muestra ventana30,01 s y resto9,97 s, fechas locales descendentes; paginación100→112 sin truncar cálculo, botón final desaparece. 96 pruebas relevantes y build aprobados. Solo lectura; sin SQL/APK/Producción. Evidencia GEOFIELD_MOVEMENT_STAGE4D_V2_WEB_PILOT_RESULT.json. Siguiente: contraste físico documentado con reposo y caminata conocidos; no inferir trabajo/asistencia.


2026-11-30 — Usuario difiere prueba física4D y pide continuar plan maestro. Se mantiene Fase4 parcial y se prepara5A: dos catálogos cerrados de categorías/subcategorías universales por organización, adecuados también para flotas. Auditoría viva metadata/RLS/grants/constraints/índices/triggers/RPC, sin contenido personal. Cero cambios a incidencias/RPC/historial existentes; tablas nuevas aún ausentes. 52 comprobaciones SQL locales PostgreSQL17 y 33 pruebas de regresión aprobadas. SQL exacto pendiente de autorización, SHA256 DEA7BCF6CF70E942C9E131F7A576C4199415232C711A93209D81FD6265E6B059. Sin SQL remoto, UI, APK, facturación ni Producción. Detalle GEOFIELD_INCIDENTS_STAGE5A_REVIEW.md.


2026-11-30 — Usuario autoriza SQL5A exacto únicamente en Preview mujwsfhkocsuuahlrssn. Hash DEA7BCF6CF70E942C9E131F7A576C4199415232C711A93209D81FD6265E6B059 comprobado; aplicada incidents_catalog_foundation_stage5a_preview /20261130095932. Dos tablas vacías, RLS activo, cero políticas y privilegios exclusivos postgres. Pasaron24 denegaciones reales SELECT/INSERT/UPDATE/DELETE para anon/authenticated/service_role en ambas tablas, en transacción revertida. Se preservan hashes de las6 funciones y constraints de incidents; conteos1 incidencia,1 evento y26.644 posiciones. Asesores WARN sin cambios; INFO RLS sin políticas54→56, esperado por las2 tablas cerradas. Sin seed, activación, API/escritores nuevos, UI, APK o Producción. 5A aplicada/verificada; siguiente5B API con auditoría/idempotencia antes de habilitar catálogos. Ver GEOFIELD_INCIDENTS_STAGE5A_APPLIED.json.


2026-11-30 — 5B preparada por solicitud del usuario: API /api/incident-catalog con contrato cerrado, actor verificado y revalidación SQL, read tracker activo y administración owner/admin. RPC nuevas propuestas, journal SHA256/replay y auditoría atómica before/after. Versiones/motivos obligatorios; código/padre inmutables; coherencia padre/hijo por bloqueo organizacional. 77 comprobaciones SQL locales incluidas carreras reales y rollback protegido,73 pruebas Node/API/regresión y build aprobados. SQL NO aplicado: SHA256 D415A429D77A73E3C68EEE8BA00152AF963AF138F37D8C8F99DCE90BEC33D64F. Tablas5A vacías,1 incidencia,1 evento antiguo,26.644 posiciones conservadas. Sin editor, APK, nuevas sesiones/usuarios, facturación o Producción. Endpoint devuelve catalog_not_ready hasta aprobación/aplicación. Ver GEOFIELD_INCIDENTS_STAGE5B_REVIEW.md.


2026-11-30 — SQL5B exacto autorizado y aplicado solo en Preview mujwsfhkocsuuahlrssn: incidents_catalog_api_stage5b_preview /20261130102441. SHA256 D415A429D77A73E3C68EEE8BA00152AF963AF138F37D8C8F99DCE90BEC33D64F. Cuatro tablas de catálogo/journal/eventos con RLS y sin acceso directo cliente/service_role; dos RPC EXECUTE solo service_role y helper invoker privado con search_path cerrado. Pasaron42 comprobaciones RPC/permisos reales dentro de transacción revertida: creación, replay idéntico, conflictos de payload/versión, coherencia padre/hijo, paginación y snapshots de auditoría, actor inválido,24 denegaciones de tabla y4 denegaciones RPC cliente. Catálogos/journal/auditoría finales en cero;1 incidencia,1 evento antiguo y26.644 posiciones conservados; hashes de6 funciones antiguas, settings y contenido de incidents iguales antes/después. Asesores WARN idénticos; INFO RLS sin políticas56→58 por las dos tablas cerradas nuevas, sin ampliar grants. Sin nuevas cuentas/sesiones Auth, seed, UI, APK ni Producción. Validado alcance SQL/RPC; API publicada498040c con73 pruebas locales y build, piloto HTTP autenticado/interfaz pendiente de5C. Evidencia GEOFIELD_INCIDENTS_STAGE5B_APPLIED.json.


2026-11-30 — 5C preparada: editor web owner/admin de categorías/subcategorías dentro de Incidencias, nombres ES/EN/FR, estado con motivo, versiones e historial antes/después. Reutiliza RPC5B, sin SQL nuevo ni sustitución del formulario/historial antiguo. Journal durable por cuenta/org para respuesta incierta, retry exacto tras recarga, exportación/archivo conservando; motor común extraído manteniendo DB/API de Jornadas. Pasaron99 pruebas relevantes y7 de repetición UI final, build y6 casos Chrome aislados con HTTP simulado/IndexedDB real; sin errores ni desbordes. Publicación/piloto autenticado pendientes de este registro. Sin APK, Auth nuevo, facturación ni Producción. Ver GEOFIELD_INCIDENTS_STAGE5C_REVIEW.md.


2026-11-30 — 5C publicada en Preview, runtime 4548e146b3fb8fefce8dd26e85a014fd121db8a7 y Vercel confirmado correcto. Piloto con sesión owner web existente de Test Limite Org: crear categoría/subcategoría PILOTO 5C de flotas, editar con motivo, errores rojos de requeridos/motivo y bloqueo del padre con hijo activo, desactivar hijo/padre y verificar persistencia tras recarga. Conciliación SQL de solo lectura: cinco operaciones y cinco eventos; categoría inactiva v3 y subcategoría inactiva v2, últimos after_state iguales a filas actuales. Hashes de incidencia/configuración iguales; una incidencia y un evento antiguo. Posiciones aumentaron de 26.644 a 30.411 durante el trabajo: no se afirma invariancia ni causa; el piloto no escribió GPS. Las filas de prueba se conservan inactivas con auditoría. 99 pruebas relevantes, repetición final UI 7/7 y seis casos visuales simulados aprobados; replay por respuesta perdida validado con HTTP simulado, distinto del piloto autenticado normal. Sin SQL nuevo, APK, usuarios/sesiones Auth nuevos ni Producción. Catálogos aún no vinculados a captura de incidencias nuevas. Evidencia GEOFIELD_INCIDENTS_STAGE5C_WEB_PILOT_RESULT.json.

2026-11-30 — Continuación solicitada tras 5C: preparada 5D-A, base cerrada de selección de catálogo por incidencia y snapshots de servidor. Tabla adicional sin modificar incidents/RPC/filas antiguas; trigger invoker privado, FK compuestas, versión/estado/padre validados, bloqueo compartido con editor 5B e inmutabilidad del historial. 36 comprobaciones PostgreSQL17 locales incluidas carrera real y rollback protegido, más 54 pruebas de regresión aprobadas. SQL NO aplicado: SHA256 17C1A22A92B8DF70B7C097B8AF27444717D2FB26C088727DD60D50B2AB458939. Tabla remota aún ausente; una incidencia/un evento antiguo y hashes incidents/settings preservados en baseline. Sin API/UI de captura nuevas, APK, Auth nuevo o Producción. Preparación para autorización concreta de SQL; siguientes API compatible/idempotente y selector/offline/piloto. Ver GEOFIELD_INCIDENTS_STAGE5DA_REVIEW.md.

2026-11-30 — SQL exacto 5D-A autorizado y aplicado solo en Preview mujwsfhkocsuuahlrssn como incidents_catalog_selection_stage5da_preview /20261130145908. SHA256 17C1A22A92B8DF70B7C097B8AF27444717D2FB26C088727DD60D50B2AB458939 verificado. Tabla vacía, RLS/cero políticas, tres FK compuestas e índices; trigger privado invoker, search_path cerrado y EXECUTE exclusivo postgres. Pasaron15 denegaciones reales de SELECT/INSERT/UPDATE/DELETE y función para anon/authenticated/service_role, en transacción revertida. Hashes de cuatro RPC existentes, contenido incidents y settings idénticos antes/después; una incidencia y un evento antiguo. Avisos WARN de seguridad iguales; INFO RLS sin políticas58→59 esperado por tabla cerrada. Se mantienen36 comprobaciones SQL locales y54 regresiones previas; no se afirma piloto HTTP5D. Sin seed/backfill, API/selector nuevo, APK, Auth nuevo ni Producción. Base5D-A aplicada/verificada; siguiente5D-B API compatible e idempotente antes de habilitar captura. Evidencia GEOFIELD_INCIDENTS_STAGE5DA_APPLIED.json.

2026-11-30 — Solicitada5D-B: API compatible de captura con catálogo preparada. POST create con catalog_selection y GET catalog=1 usan RPC nuevas; camino legacy intacto. Actor verificado, membresías/módulo, reutilización de validación GPS/geocerca/asignación, core+selección+journal atómicos y replay antes de consultar catálogo vigente. Snapshots históricos en lista/detalle/datos de informe; no selector ni CSV/UI nuevos. Paginación nueva recepción/ID descendentes corrige empates sin modificar lector antiguo. 52 controles PostgreSQL17 locales con fixtures sintéticos y carreras,92 pruebas API/cola/transporte y build aprobados. SQL NO aplicado: SHA256 6C38C6C643E540869B0477B8BB9B3145581E4147C2C5F861BC35C8654D9AF4B8. Cero selecciones remotas, una incidencia y hashes incidents/settings conservados; RPC5D-B ausentes en baseline. Publicación API preparada para devolver503 not_ready hasta instalación autorizada; piloto HTTP autenticado pendiente. Sin Auth nuevo, APK, GPS, facturación ni Producción. Ver GEOFIELD_INCIDENTS_STAGE5DB_REVIEW.md.

Cierre de preparación5D-B: runtime9a332184dd0956e766d334f3ed5679321d64d253 desplegado en Preview con Vercel success. HTTP real sin credenciales devuelve401 authentication_required, sin acceso a datos; no equivale a piloto autenticado. Prueba adicional real de concurrencia local entre configure legacy y captura valida orden de bloqueos y rechazo module_disabled después de esperar, sin deadlock. Total final52 controles SQL y92 pruebas Node/API/cola/transporte; build correcto. SQL definitivo NO aplicado, SHA2566C38C6C643E540869B0477B8BB9B3145581E4147C2C5F861BC35C8654D9AF4B8. Instalación pendiente de autorización exacta; no habilitar selector antes de verificar RPC remotas.

2026-11-30 — SQL5D-B exacto autorizado y aplicado exclusivamente en Supabase Preview mujwsfhkocsuuahlrssn: incidents_catalog_capture_stage5db_preview /20261130151634. SHA2566C38C6C643E540869B0477B8BB9B3145581E4147C2C5F861BC35C8654D9AF4B8 confirmado. Dos RPC públicas EXECUTE solo service_role; helper privado invoker, search_path cerrado; tabla5D-A sigue RLS/cero políticas/sin grants directos. Pasaron27 comprobaciones reales RPC/permisos en transacción revertida: creación atómica con selección, replay idéntico, conflicto de payload, renombrado/desactivación sin cambiar respuesta histórica, detalle, rechazo de categoría inactiva sin incidencia parcial, una selección/journal, cuatro denegaciones RPC cliente y quince denegaciones de tabla/helper. Fixtures sintéticos con manager/geocerca existentes, sin crear Auth; no quedaron filas nuevas. Una incidencia/un evento antiguo/cero selecciones finales; hashes incidents/settings y cuatro RPC antiguas intactos. Asesores seguridad idénticos antes/después. Conservadas52 pruebas SQL locales y92 API/cola/transporte previas; no se confunde RPC SQL con piloto HTTP autenticado ni prueba GPS física. API Preview ya publicada; SQL5D-B aplicado/verificado. Siguiente5D-C selector y piloto autenticado, no iniciado en este cierre. Sin APK ni Producción. Evidencia GEOFIELD_INCIDENTS_STAGE5DB_APPLIED.json.

2026-11-30 — Solicitada5D-C: selector web Preview de categorías/subcategorías activas, idiomas/fallback, paginación explícita y snapshots históricos en lista/detalle. Caches por cuenta/org/padre; cola conserva selección/versiones originales, errores definitivos pausados con reintento/exportación/archivo sin borrar datos. Clientes nativos/legacy conservan flujo previo. 131 pruebas relevantes y seis casos visuales aislados aprobados; build correcto. Sin SQL nuevo ni APK. Piloto autenticado pendiente: sesión GeoField localizada, herramienta detuvo clics por actividad manual. No confundir simulación con piloto real. Ver GEOFIELD_INCIDENTS_STAGE5DC_REVIEW.md.

2026-11-30 — 5D-C publicada en Preview, runtime d20d515b30a7767fa78549c4cb6c7c550b745b0f; Vercel success. Piloto con sesión owner existente de Test Limite Org y autorización expresa de ubicación del navegador: categoría/subcategoría PILOTO creadas vía UI, selección de ambas, captura única, pendiente local y confirmación, detalle persistido, cierre con motivo, renombrado auditado y desactivación hijo/padre. Conciliación final de solo lectura: dos incidencias totales (una legacy intacta y una piloto cerrada v2), tres eventos totales, una selección con categoría/hijo originales v1/v1, una observación piloto. Catálogo: diez operaciones/diez eventos totales (incremento5), raíz inactiva v3 y subcategoría inactiva v2. Hash de incidencia legacy ba2b5930c475fb16d17c9a630872a47f y settings4414ebbf42467ec9e970265d52e75261 conservados. No se exportan coordenadas al informe. La lectura final opcional de Chrome no se ejecutó por límite de revisión automática; estado final comprobado en Supabase. 131 pruebas relevantes,12 de repetición final del selector, seis vistas simuladas y build correctos. Sin SQL nuevo, APK, Auth nuevo ni Producción. Validado alcance selector/captura web; CSV/mapa/estadísticas universales y Android siguen fuera de esta entrega. Evidencia GEOFIELD_INCIDENTS_STAGE5DC_WEB_PILOT_RESULT.json.

2026-11-30 - Preparada5I-A base cerrada de formularios por tipo de incidencia: vinculos categoria/subcategoria a versiones existentes publicadas, identidad/hash inmutables, revision, integridad entre organizaciones y padres, unicidad por ambito, RLS sin acceso directo y rollback que conserva historial.54 comprobaciones PostgreSQL17 aisladas sin red aprobadas. Preview inspeccionado solo lectura: tabla ausente,2 incidencias y8 respuestas con hashes intactos. SQL NO aplicado; requiere autorizacion exacta. SHA256 809CBD83539A0C9E0E43370D4209AEE8F41351362750B855BEAE3BE71A2371C0. API/auditoria/idempotencia/captura/interfaz pendientes; sin APK ni Produccion. Ver GEOFIELD_INCIDENTS_STAGE5IA_REVIEW.md.

2026-11-30 - SQL5I-A exacto autorizado y aplicado exclusivamente en Preview mujwsfhkocsuuahlrssn, migracion20261130184353. SHA256 809cbd83539a0c9e0e43370d4209aee8f41351362750b855beae3be71a2371c0. Tabla nueva vacia con RLS/cero politicas, siete indices y trigger invoker privado; cero privilegios directos o acceso al esquema/funcion para anon/authenticated/service_role. Dos incidencias y ocho respuestas conservadas por hash, funciones publicas sin cambios. Asesores: seis grupos antes/despues, cero WARN/ERROR nuevos; INFO esperado RLS sin politicas para tabla cerrada.54 pruebas SQL locales previas aprobadas. API/interfaz/captura pendientes5I-B; sin APK ni Produccion. Evidencia GEOFIELD_INCIDENTS_STAGE5IA_APPLIED.json.

2026-11-30 - Preparada5I-B API de configuracion de formularios de incidencias, runtimee2df61bf8d23b91a10cc13db8a1d777ec459365b publicado exclusivamente en Preview con Vercel success. Gestores web verificados; comandos con revision esperada, motivo, auditoria antes/despues y journal idempotente; tablas cerradas/RPC service-only.55 comprobaciones PostgreSQL17 sin red y372 pruebas API/regresion aprobadas, build2592 correcto. HTTP real GET/POST401 y DELETE405 sin credenciales. SQL exacto NO aplicado, SHA256 5be06b6af0fc574b493803e792c1ac9781aa06220d5d221f79584d7ea5be3701; nuevas tablas/RPC ausentes, vinculos0, dos incidencias y ocho respuestas con hashes intactos. Piloto autenticado/interfaz pendientes5I-C; sin APK ni Produccion. Ver GEOFIELD_INCIDENTS_STAGE5IB_REVIEW.md.

2026-11-30 - SQL5I-B exacto autorizado y aplicado exclusivamente en Preview mujwsfhkocsuuahlrssn, migracion20261130190241. SHA256 5be06b6af0fc574b493803e792c1ac9781aa06220d5d221f79584d7ea5be3701. Dos tablas RLS cerradas y dos RPC service-only verificadas. Prueba RPC real en transaccion revertida: creacion, replay, conflictos de operacion/revision, no-op, lectura/listado, auditoria antes/despues, actor no autorizado e inmutabilidad aprobados; vinculos/eventos/operaciones cero al finalizar. Dos incidencias y ocho respuestas con hashes intactos; funciones publicas anteriores sin cambios. Cero advertencias nuevas de seguridad, solo dos INFO esperados por RLS sin politicas en tablas cerradas.55 pruebas SQL locales y372 API/regresion previas conservadas. API Preview publicada; interfaz/piloto HTTP autenticado pendientes5I-C. Sin APK ni Produccion. Evidencia GEOFIELD_INCIDENTS_STAGE5IB_APPLIED.json.

2026-11-30 - 5I-C interfaz y piloto autenticado completados exclusivamente en Preview, runtime9f351ce872846908e647ead3e5c5ca4f2cda44c5 con Vercel success. Panel gestores web ES/EN/FR: categoria/subcategoria, formulario/version publicada, motivo rojo obligatorio, activacion/desactivacion, historial local y comando durable por cuenta/org con retry/export/archivo.147 pruebas y9 focalizadas finales aprobadas, seis vistas simuladas escritorio/movil sin errores ni desbordamientos, build2596 correcto. Piloto owner existente Test Limite Org: categoria nueva PILOTO5I-C conservada, vinculo c8bd1278-a449-4964-a1c5-c511989517c1 creado/desactivado/reactivado v3 sobre formulario version3; persistencia tras recarga, antes/despues/motivos/actor/hora local y cero pendientes finales. Conciliacion1 vinculo/3 eventos/3 operaciones, auditoria y journal coherentes. Dos incidencias/ocho respuestas y hashes incidents/responses/triage/acciones intactos. Respuesta perdida validada solo en simulacion. Sin SQL nuevo/GPS/fotos/APK/Auth nuevo/Produccion. Captura de respuestas por incidencia pendiente, Fase5 parcial. Ver GEOFIELD_INCIDENTS_STAGE5IC_WEB_PILOT_RESULT.json.

2026-11-30 - Preparada5I-D-A base cerrada de respuestas versionadas por incidencia. Tabla aditiva con RLS/cero privilegios y trigger privado invoker; congela vinculo/revision/clasificacion original/version/hash, separa captura declarada y recepcion del servidor, impide UPDATE/DELETE y duplicar UUID de operacion por org/actor. Resolucion subcategoria exacta antes de categoria raiz; bloqueos compartidos con catalogo/configuracion, sin reclasificacion legacy.68 comprobaciones PostgreSQL17 aislado sin red aprobadas, incluidos cambio de version, inmutabilidad, unicidad concurrente y rollback guardado. Conciliacion Preview solo lectura: tabla ausente,2 incidencias/8 respuestas de orden/1 vinculo/3 eventos/3 operaciones y hashes previos intactos. SQL NO aplicado; SHA256 85832d578757d97993efa545e6eb694a90152d93da2e98ece84d9d80aa382257. Validacion de preguntas/permisos de captura/replay/API/interfaz pendientes5I-D-B y posteriores. Sin APK ni Produccion. Ver GEOFIELD_INCIDENTS_STAGE5IDA_REVIEW.md.

2026-11-30 - SQL5I-D-A exacto autorizado y aplicado exclusivamente en Preview mujwsfhkocsuuahlrssn, migracion20261130201130. SHA256 85832d578757d97993efa545e6eb694a90152d93da2e98ece84d9d80aa382257. Tabla de respuestas vacia con RLS/cero politicas, siete indices, cuatro FKs y trigger privado invoker/search_path vacio verificados.21 privilegios y ejecucion del trigger denegados; seis intentos reales de lectura/insercion anon/authenticated/service_role rechazados sin filas nuevas.2 incidencias/8 respuestas de orden/1 vinculo/3 eventos/3 operaciones y hashes incidents/order_responses/bindings/funciones publicas intactos. Cero advertencias nuevas; un INFO esperado de RLS sin politicas para tabla cerrada.68 comprobaciones locales previas conservadas. Captura aun no habilitada; siguiente5I-D-B API con validacion de preguntas/permisos/idempotencia. Sin APK ni Produccion. Evidencia GEOFIELD_INCIDENTS_STAGE5IDA_APPLIED.json.

2026-11-30 - Preparada5I-D-B API web de captura de formularios por incidencia, runtime4e2ac0ea15dbaf1735e86214df7dc26a3b70a57d publicado exclusivamente en Preview con Vercel success. Gestores o tracker autor de incidencia; contexto/version esperados, validacion compartida de preguntas/condiciones/unidades/fechas, replay antes de catalogo vigente, journal inmutable y transaccion respuesta+journal.53 pruebas PostgreSQL17 locales y281 API/regresion aprobadas, build2596 correcto. HTTP real GET/POST401 y DELETE405 sin credenciales. Respuestas incidencias0, journal/RPC nuevos ausentes, hashes incidents/order_responses/bindings/funciones previas intactos. SQL NO aplicado; SHA256 d7cab23265b2975a7ff375858c9540ba69d31c3bf7be8fed570c5f915d96f2b9. Fotos no respaldadas rechazadas, interfaz/piloto autenticado/offline/Android pendientes. Sin APK ni Produccion. Ver GEOFIELD_INCIDENTS_STAGE5IDB_REVIEW.md.

2026-11-30 - SQL5I-D-B exacto autorizado y aplicado exclusivamente en Preview mujwsfhkocsuuahlrssn, migracion20261130203113. SHA256 d7cab23265b2975a7ff375858c9540ba69d31c3bf7be8fed570c5f915d96f2b9. Journal RLS cerrado y cuatro RPC service-only con configuracion segura verificados; cero privilegios directos o ejecucion privada. Respuesta temporal validada con motor compartido y RPC reales como service_role para tracker autor: preparar/guardar/replay/conflicto/listado gestor/detalle/actor no autorizado/journal coherente/recuperacion tras cierre y desactivacion/inmutabilidad aprobados en transaccion revertida. Respuestas y operaciones0 al finalizar; incidencias2/respuestas de orden8/vinculos1 con hashes previos y funciones anteriores intactos. Cero advertencias nuevas; INFO esperado de RLS sin politicas en journal cerrado.53 pruebas SQL locales y281 API/regresion previas conservadas. API Preview publicada y base disponible; interfaz/piloto HTTP autenticado de captura pendientes5I-D-C. Fotos de formulario sin soporte de Storage aun rechazadas. Sin APK/Auth nuevo/GPS ni Produccion. Ver GEOFIELD_INCIDENTS_STAGE5IDB_APPLIED.json.


2026-11-30 — 5I-D-C implementado: captura web, validación por pregunta, historial original, hora local y journal idempotente. Sin SQL nuevo. Publicación/piloto autenticado en curso; fotos/offline/Android de incidencias aún pendientes.

2026-11-30 — 5I-D-C completado en Preview: Vercel success, piloto owner autenticado con ubicación Chrome autorizada, 3 errores obligatorios, una respuesta version1 con 0/false, histórico readonly persistente tras recarga y hora local. DB: una respuesta/una operación; incidencia piloto versión1, respuestas de órdenes8. 141 pruebas y seis simulaciones visuales aprobadas. Sin SQL nuevo/APK/Producción. Fotos/offline/Android de captura de formularios de incidencias pendientes. Evidencia GEOFIELD_INCIDENTS_STAGE5IDC_PILOT_RESULT.json.

2026-11-30 — Preparada 5I-E-A base cerrada de fotos de formularios de incidencias: tabla RLS sin políticas ni grants directos, manifiesto de respuesta original/autor, identidad inmutable, reserved→ready una vez, bucket privado JPG/PNG 2MiB sin políticas cliente y rollback solo vacío. 74 comprobaciones PostgreSQL17 local sin red aprobadas. Baseline Preview solo lectura: incidencias3/respuestas1/operaciones1/vínculos2/fotos órdenes6; tabla/bucket nuevos ausentes. SHA256 e220b7d5c54143c0e92477b0fd7d821bb43c707d8d2c57605582cb4558bdd6e5. SQL NO aplicado; autorización concreta pendiente. API/UI siguen rechazando fotos; bytes/hash, URLs, offline y Android pendientes. Sin Producción. Ver GEOFIELD_INCIDENTS_STAGE5IEA_REVIEW.md.

2026-11-30 — SQL5I-E-A exacto autorizado y aplicado en Supabase Preview mujwsfhkocsuuahlrssn, migración20261130210442; SHA256e220b7d5c54143c0e92477b0fd7d821bb43c707d8d2c57605582cb4558bdd6e5. Tabla de fotos RLS cerrada y bucket privado JPG/PNG2MiB verificados, cero políticas/grants directos y nueve accesos reales denegados. Tabla/bucket vacíos, hashes de incidencias/respuestas/vínculos/fotos órdenes/funciones públicas intactos; advisors sin novedades. 74 pruebas locales previas. Fotos aún no habilitadas; siguiente5I-E-B reserva/confirmación/API privada. Sin APK/Producción. Ver GEOFIELD_INCIDENTS_STAGE5IEA_APPLIED.json.

2026-11-30 — Preparada 5I-E-B API web privada de fotos: reserve/upload/confirm idempotentes, verificación tamaño/firma/SHA256 tras descarga, upsert=false, lectura autorizada y URL120s, límites/timeout y recuperación de reserva existente tras cierre/desactivación. Nueva tabla journal cerrada y tres RPC service-only en SQL revisable; capacidad photo activada solo al aplicar SQL. 61 comprobaciones PostgreSQL17 local sin red y205 API/regresiones aprobadas; build2600 correcto. SQL NO aplicado, SHA256 d02bb2c3e31e2ac5190d1db5c864872d1f74314817a2ab9dd7e6aae2fcb70f94. UI/piloto Storage real/offline/Android pendientes. Sin Producción. Ver GEOFIELD_INCIDENTS_STAGE5IEB_REVIEW.md.

2026-11-30 — 5I-E-B API publicada únicamente en Preview, runtime2fafef6b67dd185584b59327507ffda0c635ffe2, Vercel success. 205 pruebas API/regresión,61 SQL aisladas y build2600 aprobados. HTTP real GET/POST401 sin sesión, DELETE405. SQL NO aplicado; SHA256d02bb2c3e31e2ac5190d1db5c864872d1f74314817a2ab9dd7e6aae2fcb70f94. Sin subida real/GPS/APK/Producción. Autorización concreta del SQL pendiente; después5I-E-C interfaz/piloto. Evidencia GEOFIELD_INCIDENTS_STAGE5IEB_REVIEW_RESULT.json.

2026-11-30 — SQL5I-E-B exacto autorizado y aplicado exclusivamente en Supabase Preview mujwsfhkocsuuahlrssn, migración20261130212501. SHA256d02bb2c3e31e2ac5190d1db5c864872d1f74314817a2ab9dd7e6aae2fcb70f94. Journal RLS cerrado, tres RPC service-only2s/15s UTC y helpers privados cerrados; photos_supported=true.12 comprobaciones remotas en transacción revertida aprobadas, fotos/operaciones/objetos0 al terminar. Hashes incidencias/respuestas/vínculos/funciones públicas previas intactos; advisor sin novedades.61 SQL locales y205 API/regresión previas. API/base disponibles; siguiente5I-E-C interfaz y piloto autenticado de fotos. Sin subida real/GPS/APK/Producción. Evidencia GEOFIELD_INCIDENTS_STAGE5IEB_APPLIED.json.

2026-11-30 — 5I-E-C interfaz de fotos implementada: captura JPG/PNG2MiB, journal atómico con bytes/IDs estables, retry/export/archivo, aviso de respuesta confirmada con fotos pendientes, histórico y apertura privada bajo acción.208 pruebas y seis vistas simuladas aprobadas. Sin SQL nuevo; publicación y piloto autenticado real en curso. Offline/Android pendientes.

2026-11-30 — 5I-E-C completado en Preview, runtime ba08333 publicado con Vercel success. Piloto autenticado owner en Test Limite Org: formulario piloto_5iec_fotos_20261130 v1, foto requerida, error por ausencia verificado, PNG sintético 987 bytes confirmado y visible mediante URL privada también tras recarga. Conciliación: 2 respuestas/2 operaciones, 1 foto ready/1 operación/1 objeto privado, sin duplicados. Incidencias y respuesta histórica previas y fotos de órdenes conservan sus hashes. Vínculo anterior inactivo revisión2 y nuevo activo revisión1 con historial conservado.208 pruebas,6 vistas simuladas y build2602 aprobados. Sin SQL nuevo, GPS nuevo, APK ni Producción. Offline/Android pendientes; pérdida HTTP probada solo en simulación. Evidencia GEOFIELD_INCIDENTS_STAGE5IEC_PILOT_RESULT.json.

2026-11-30 — 5I-E-D-A base local implementada: preparación autenticada y caché aislada por org/usuario/incidencia con plazo7d; queueOffline conserva contexto, revisión, bytes/SHA256 e IDs estables sin red; reintento existente sin rebase, conflictos403/409 preservados. Corregida limpieza logout: mantiene pendientes/archivos de respuestas y retira preparaciones.229 pruebas aprobadas (226 regresión/base y3 limpieza real), build2603. Sin SQL ni cambios remotos/APK/Producción. No expuesto aún en interfaz; siguiente5I-E-D-B controles y shell de arranque offline, después piloto web y Android por separado. Ver GEOFIELD_INCIDENTS_STAGE5IEDA_REVIEW.md.

2026-11-30 — 5I-E-D-B interfaz web y página descargada /incident-responses-offline.html implementadas en Preview. Preparación autenticada después de verificar caché, identidad org/usuario, guardado local de foto+0/false, contador/exportación y reintento desde sesión web; cierre/cambio de cuenta despeja identidad. Worker v4 y manifiesto transitivo estático, sin cachear API/evidencias/URLs privadas.250 pruebas aprobadas, build2609 limpio y6 escenarios Chrome aislado ES/EN/FR escritorio/móvil,12 capturas revisadas: cierre/reapertura offline, un reinicio de navegador con servidor local apagado y reconexión sin duplicados con API sintética. Sin SQL/GPS/APK/Producción. Piloto web autenticado offline pendiente; no ejecutado. Ver GEOFIELD_INCIDENTS_STAGE5IEDB_REVIEW.md.

2026-11-30 — 5I-E-D-C piloto web autenticado completado en Preview: PNG sintético guardado Offline, mismo pendiente conservado tras cerrar/reabrir, un reintento confirmó respuesta y foto; imagen privada 256x144 abierta después de recarga. Conciliación: 3 respuestas/3 operaciones, 2 fotos/2 operaciones/2 objetos, una sola respuesta piloto; hashes de incidencias y primera respuesta intactos. Sin SQL/GPS/APK/Producción. Android pendiente. Alcance de reapertura detallado en GEOFIELD_INCIDENTS_STAGE5IEDC_REVIEW.md.

2026-11-30 — 5I-E-D-D-A API preparada para Android: runtime verificado por identidad/membresías existentes, pista de usuario, marcador estricto y rechazo de gestor runtime antes de RPC/Storage. 237 pruebas aprobadas. Sin SQL ni datos remotos nuevos. Clientes/UI Android continúan cerrados; puente, APK y piloto físico pendientes. Ver GEOFIELD_INCIDENTS_STAGE5IEDDA_REVIEW.md.

2026-11-30 — 5I-E-D-D-B candidata Android Preview v25 preparada: puente de respuestas/fotos con rutas fijas e identidad nativa, panel tracker y menú de apertura offline, journal/fotos/IDs originales y guardado por cuenta. 283 pruebas web y84 Android aprobadas; build2610 y APK firmada correctos, mismo certificado de v24. Sin SQL ni cambios GPS/Producción. No instalada: actualización conservando datos y piloto físico pendientes. Ver GEOFIELD_INCIDENTS_STAGE5IEDDB_REVIEW.md.

2026-11-30 — Instalada candidata5I-E-D-D-B en TECNO: Preview v24→v25 mediante adb install -r Success. Firma instalada/candidata idéntica, fecha primera instalación conservada. Dos bases quick_check ok; cero IDs GPS previos ausentes. 97 archivos WebView/preferencias conservados sin cambios;16 IndexedDB/Local Storage idénticos. No se abrió automáticamente la app. Piloto funcional de incidencias offline pendiente. Evidencia GEOFIELD_INCIDENTS_STAGE5IEDDB_DEVICE_RESULT.json.

2026-11-30 — Corrección de emparejamiento ante invalid_auth: TrackerInviteStart deja de escanear tokens sb-* de otros proyectos y usa la sesión del cliente Supabase configurado. Un 401 permite una sola renovación y reintento del mismo código; cambio de usuario, error de red y otros rechazos no se reenvían.58 pruebas aprobadas, build2611 correcto. Sin SQL/APK nuevo ni cambios de permisos. Reintento real del usuario pendiente tras publicación Preview.

2026-11-30 — Sesión tracker renovada mediante emparejamiento; comprobación de solo lectura con credencial nativa: GET Incidencias200, enabled=true, una incidencia propia. El historial apareció en Android, pero conservaba un aviso403 anterior. Corregido únicamente el refresco manual: limpia mensaje tras carga y detalle correctos; conserva error si falla.51 pruebas y build2611 aprobados. Sin SQL/APK nuevo ni nuevas incidencias. Piloto funcional offline pendiente.

2026-11-30 — Corregido selector de organización tracker en /incidencias: la selección local de sesión antes limitada a /formularios se admite también en Incidencias, solo para membresías tracker resueltas. Hidratación SDK conserva la selección válida. No persiste organización global ni cambia contexto GPS, permisos o SQL.40 pruebas aprobadas y build2611. Verificación física de selección por usuario pendiente tras despliegue Preview.

2026-11-30 — 5I-E-D-D-C piloto físico TECNO v25: usuario confirma guardado sin red con foto, un pendiente, reintento de la misma operación, foto privada y pendiente retirado. Reapertura fría desde menú nativo sin Wi-Fi/datos confirmada después de sincronizar, con0 pendientes. Conciliación Preview: una respuesta/operación, una foto ready/operación/objeto privado, sin duplicados. Primer intento requirió Wi-Fi y se mezcló Chrome/APK; no declarar aislado reinicio offline con pendiente aún sin enviar. Sin SQL nuevo/Producción. Ver GEOFIELD_INCIDENTS_STAGE5IEDDC_PILOT_REVIEW.md.

2026-11-30 — Fase6A preparada: contrato v1 y motor puro de productividad sobre informes completos/autorizados de órdenes. Cantidades exactas BigInt y salidas decimales, agrupación por orden/persona/cuadrilla histórica/actividad/geocerca y unidad; conciliación contra totales, período por recepción con microsegundos, metas solo por orden completa. Horas validadas/costos sin fuente permanecen null.110 pruebas y build2611 aprobados. Sin SQL/API/UI nueva, APK o Producción. Próximo6B: lectura autorizada y consistente con NUMERIC textual. Pendientes físicos/Fase4 conservados. Ver GEOFIELD_PRODUCTIVITY_STAGE6A_REVIEW.md.

2026-11-30 — Fase6B preparada: API GET /api/productivity de gestores con identidad verificada, una instantánea RPC acotada y cantidades/versiones textuales; cinco agrupaciones y período por recepción.149 pruebas API/regresión,28 controles SQL PostgreSQL17 local sin red, integración sintética SQL→API→motor y build2611 aprobados. SQL NO aplicado, SHA2568accf70bdb86439a4cc7ecc71034c15245d9d8b90c4a3e3cf08626c19a17afbf. Relectura Preview conserva6 órdenes/5 avances y hashes previos; RPC ausente. API preparada para productivity_not_ready hasta instalación autorizada. Reversión local verificada. Sin UI/APK/GPS/Producción. Ver GEOFIELD_PRODUCTIVITY_STAGE6B_REVIEW.md.

2026-11-30 — SQL6B exacto autorizado y aplicado solo en Preview mujwsfhkocsuuahlrssn, migración productivity_stage6b_preview /20261201034813. SHA2568accf70bdb86439a4cc7ecc71034c15245d9d8b90c4a3e3cf08626c19a17afbf verificado. RPC STABLE service-only, search_path vacío,15s/2s y UTC; anon/authenticated sin EXECUTE. Pasaron5 aserciones de lectura y7 denegaciones reales/validación en transacción revertida. Fuente real completa6 órdenes/5 avances procesada en las cinco agrupaciones mediante API en proceso con identidad inyectada; no es piloto HTTP autenticado. Hashes de órdenes/avances y asesores de seguridad idénticos antes/después. Conservadas149 pruebas API y28 SQL locales previas. Sin UI/APK/GPS/Producción. Siguiente6C interfaz y piloto autenticado. Evidencia outputs/GEOFIELD_PRODUCTIVITY_STAGE6B_APPLIED.json.

2026-11-30 — 6C interfaz /productividad preparada para gestores web Preview: selección explícita hasta50 órdenes, cinco agrupaciones por unidad, períodos de recepción y hora local, exactitud decimal, cancelación/aislamiento y errores en rojo.185 pruebas y build2615 aprobados. Sin SQL/APK/Producción. Publicación y piloto autenticado en curso. Ver GEOFIELD_PRODUCTIVITY_STAGE6C_REVIEW.md.

2026-11-30 — 6C completada en Preview: runtime b47de7c67cffc69fd156ef8a120f37f039edad45 con Vercel success. Piloto HTTP/UI autenticado owner existente en Test Limite Org. Orden móvil2 y cuadrillas1 aprobadas; persona suma3 (primer turno), cuadrilla original1 frente a2 sin atribución; actividad Caminar3, geocerca sin atribución3. Intervalo local28/11 00:00→29/11 00:00 devuelve2+1 sin metas/cumplimiento;29/11→30/11 vacío, sin tabla ni datos anteriores. Hora America/Guayaquil visible; ES/EN/FR comprobados. Error rojo sin selección verificado. Entrada temporal mediante teclado nativo tras dificultad de fill automatizado; soporte onInput añadido y probado.186 pruebas y build2615 aprobados.6 órdenes/5 avances, hashes93922c8f1f163bce621043652e507949 y9c75938eb945a82a6537748c476143b9 conservados. Sin SQL nuevo, captura, APK, GPS o Producción. Exportaciones avanzadas corresponden a6D; pendientes físicos/Fase4 intactos.

2026-11-30 — 6D exportaciones preparadas: CSV/Excel exactos y vista imprimir/guardarPDF, misma instantánea confirmada y contexto/versiones completos; sin nuevas consultas/escrituras ni dependencias.210 pruebas, build2617 y validación independiente de archivos ES/EN/FR aprobados. Publicación/piloto reales pendientes. Sin SQL/APK/Producción. Ver GEOFIELD_PRODUCTIVITY_STAGE6D_REVIEW.md.

2026-11-30 — 6D publicada en Preview, runtime fb024ec885e9e35e901578672f5a7e5856bdc67e, Vercel success. Piloto owner existente Test Limite Org: CSV real3511 bytes y Excel real16870 bytes descargados,2 filas/37 columnas CSV y3 hojas XLSX; aprobado2+1, versiones11/7 y generación2026-12-01T04:22:54.533269Z idénticos. Lectura independiente valida CRC, cantidades/versiones textuales y contexto America/Guayaquil. Vista imprimir/guardarPDF abierta; gate del navegador impide observar blob: y no se eludió. Guardado/QA PDF y vista nativa Excel pendientes, sin confundir renderizador que coerciona texto con archivo real.210 pruebas/build2617 aprobados.6 órdenes/5 avances y hashes previos idénticos; sin SQL/APK/GPS/Producción. Exportación CSV/XLSX verificada, flujo imprimible implementado con comprobación final manual pendiente. Evidencia GEOFIELD_PRODUCTIVITY_STAGE6D_PILOT_RESULT.json.

2026-11-30 — Usuario confirma «ok funciona» tras la indicación de Imprimir → Guardar como PDF. Verificación funcional manual PDF confirmada por el usuario; no se atribuye inspección automática al navegador.6D cerrada dentro del alcance CSV/XLSX y vista imprimir/guardarPDF. No implica completar otras funciones futuras de Fase6 ni pendientes físicos/Fase4.

2026-11-30 — 7A preparada: solicitudes inmutables de exportación CSV/XLSX, versiones originales de órdenes y auditoría requested atómica; tres tablas RLS cerradas, helpers invoker privados, sin RPC/cola ejecutable/cron/Storage/envíos.103 comprobaciones PostgreSQL17.11 sin red aprobadas, incluidas concurrencia/referencias/inmutabilidad/denegaciones/reversión; contenedor detenido. SQL NO aplicado, SHA2567c7b8409972ffd59d68e5c587902aaa7b73672ef8ff016cad18bae6f8032f808. Tablas/esquema remotos ausentes;6 órdenes/5 avances y hashes conservados. API/replay7B y worker posterior pendientes de sus puertas. Sin frontend nuevo/APK/GPS/Producción. Ver GEOFIELD_AUTOMATION_STAGE7A_REVIEW.md.

2026-12-01 — SQL7A exacto autorizado y aplicado exclusivamente en Supabase Preview mujwsfhkocsuuahlrssn, migración automation_stage7a_preview /20261201105031. SHA2567c7b8409972ffd59d68e5c587902aaa7b73672ef8ff016cad18bae6f8032f808 verificado. Tres tablas RLS/cero políticas/cero grants cliente o service_role; seis FKs y cuatro helpers invoker privados con search_path vacío/EXECUTE exclusivo postgres.7 aserciones remotas de integridad y69 denegaciones reales aprobadas en transacción revertida: creación solicitud/referencias/evento, hash, versiones, duplicación, tracker, fuente obsoleta, formato no soportado, destino externo, inmutabilidad, accesos de tres roles y helpers. Cero solicitudes/referencias/eventos al terminar;6 órdenes/5 avances y hashes93922c8f1f163bce621043652e507949 /9c75938eb945a82a6537748c476143b9 intactos. WARN de asesores idénticos; INFO RLS sin políticas72→75 esperado por las tres tablas cerradas. Se conservan103 pruebas SQL locales previas; no se afirma piloto HTTP ni cola ejecutable. Sin RPC pública, worker, cron, Storage, envíos, APK, GPS o Producción. Siguiente7B API de solicitudes/replay/conflictos con actor verificado. Evidencia GEOFIELD_AUTOMATION_STAGE7A_APPLIED.json.

2026-12-01 — 7B preparada: API Preview de solicitudes idempotentes, consulta paginada y conflictos; actor web verificado y permisos SQL actuales.79 comprobaciones PostgreSQL local sin red y99 pruebas API/regresión aprobadas; build2617 módulos aprobado. Reversión preserva filas7A. SQL NO aplicado, pendiente autorización exacta; SHA256590d5e5fc8b4ee6351b6c2143f5c30e9f7664755ad5b858e07e70dd38d575eae. Sin ejecución de exportaciones/worker/cron/envíos/APK/GPS/Producción. Ver GEOFIELD_AUTOMATION_STAGE7B_REVIEW.md.

2026-12-01 — SQL7B exacto autorizado y aplicado solo en Preview mujwsfhkocsuuahlrssn: automation_stage7b_preview /20261201111634, SHA256590d5e5fc8b4ee6351b6c2143f5c30e9f7664755ad5b858e07e70dd38d575eae. Verificados alta/replay/conflictos/lectura y49 denegaciones reales dentro de transacción revertida. RPC exclusivas service_role y helpers privados; tablas7A cerradas. Cero solicitudes al terminar;6 órdenes/5 avances y hashes intactos; asesores sin cambios. Código Preview f5cf713 y HTTP401/403/405 ya verificados. Sin piloto HTTP autenticado de escritura ni worker/cron/envíos/Producción. Siguiente7C: contrato de ejecución, claim/lease, fencing e intentos limitados. Evidencia GEOFIELD_AUTOMATION_STAGE7B_APPLIED.json.

2026-12-01 — 7C preparada: control de reservas cerrado (60s, máximo5min por intento), fence/token por ejecutor, máximo3 intentos, backoff30/120s, cancelación y conflictos de fuentes originales. Journal inmutable y recibos idempotentes; permisos actuales del solicitante antes de claim/renew. Lectura API de estado sin token, historial último50 con truncamiento explícito.94 comprobaciones PostgreSQL local sin red (incluidas carreras reales, atomicidad y reversión protegida),143 API/regresión y build2617 módulos aprobados. SQL NO aplicado; SHA256225c659d21021e8216416d9fbb94485097316227e44c72fb8520c1b609539797. Sin trabajador, cron, éxito de exportación, Storage, APK/GPS o Producción. Siguiente autorización exacta SQL7C, después controles remotos; ejecución real/artefactos requieren entrega posterior. Ver GEOFIELD_AUTOMATION_STAGE7C_REVIEW.md.

2026-12-01 — SQL7C exacto autorizado y aplicado exclusivamente en Supabase Preview mujwsfhkocsuuahlrssn: automation_stage7c_preview /20261201113514, SHA256225c659d21021e8216416d9fbb94485097316227e44c72fb8520c1b609539797. Reservas/replay/renovación/fence antiguo/vencimiento simulado/cancelación/máximo3/backoff30-120s verificados en transacción revertida;43 denegaciones reales y lectura service_role. Tablas RLS cerradas y RPC solo service_role; helpers invoker privados. Cero filas de prueba finales;6 órdenes/5 avances y hashes7AB/fuentes intactos. WARN idénticos; INFO RLS sin políticas75→77 esperado. Se conservan94 pruebas SQL locales y143 API previas. Sin trabajador real, éxito/artefacto, cron, APK/GPS o Producción. Siguiente trabajador controlado y artefactos privados verificables. Ver GEOFIELD_AUTOMATION_STAGE7C_APPLIED.json.

2026-12-01 — 7D preparada: trabajador por petición owner/admin para CSV/XLSX, captura inmutable6B, fuente SHA256, subida privada sin sobrescribir, descarga/readback/hash antes de éxito, reserva y fuente revalidadas al confirmar. Success/manifiesto/auditoría atómicos e idempotentes; descarga autenticada vuelve a verificar bytes. Preflight evita consumir intentos antes de instalar SQL7D.80 controles PostgreSQL local sin red,5 recorridos Node+RPC reales con Storage simulado y284 pruebas API/regresión aprobadas; build2618 módulos. SQL NO aplicado, SHA256a41654d9d8fcfce8fe49a325d1b1fe834dcf840798ab0701c2bc32ef2ba267e5. Bucket/tablas7D remotos ausentes;6 órdenes/5 avances intactos. Subida real/piloto autenticado pendientes tras autorización SQL. Sin cron/entregas externas/APK/GPS/Producción. Ver GEOFIELD_AUTOMATION_STAGE7D_REVIEW.md.

2026-12-01 — SQL7D exacto autorizado y aplicado solo en Preview mujwsfhkocsuuahlrssn: automation_stage7d_preview /20261201120652, SHA256a41654d9d8fcfce8fe49a325d1b1fe834dcf840798ab0701c2bc32ef2ba267e5. Bucket privado2MiB, política restrictiva, tablas cerradas y RPC solo service_role verificados. Captura/hash6B real, replay y rechazos de archivo ausente/huella/ruta/actor/reserva cancelada dentro de transacción revertida;42 denegaciones reales. Cero filas/objetos de prueba finales; hashes órdenes/avances intactos. WARN idénticos; INFO RLS77→79 esperado. Se mantienen80 SQL/284 API/5 recorridos locales de preparación. Piloto autenticado con subida real CSV/XLSX aún pendiente; no se afirma cerrar7D completo. Sin cron/envíos/APK/GPS/Producción. Evidencia GEOFIELD_AUTOMATION_STAGE7D_APPLIED.json.

2026-12-01 — Piloto7D real aprobado en sesión Chrome owner existente de Test Limite Org: CSV2041 bytes y XLSX15263 bytes subidos a Storage privado, descargados y SHA256 coincidente en SQL/trabajador/WebCrypto/archivos locales. Repetición conserva mismo artefacto, attempts1 y un evento complete por formato: total2 jobs/2 fuentes/2 artefactos/2 objetos. Jobs e01f924b-94db-4b30-8394-7600305a4e15 y e93c113b-900b-4fac-92d6-649902adf99b. Acceso anónimo API401/Storage público400. CSV37 columnas/una fila; XLSX3 hojas, CRC/XML válidos y cantidades textuales. Hashes órdenes/avances intactos; se conserva historial del piloto. Controles de prueba limitados a Preview + pilot7d=1 + organización de prueba;79 tests UI/API y build2619 aprobados, sin credenciales extraídas.7D cerrada en alcance trabajador manual autenticado/artefactos privados. Sin cron/entregas externas/APK/GPS/Producción. Evidencia GEOFIELD_AUTOMATION_STAGE7D_REAL_PILOT.json.

2026-12-01 — 7E completada en Preview: historial, estado real, hora local y descargas privadas CSV/XLSX con SHA256. Piloto owner sin crear nuevas solicitudes ni intentos;212 pruebas/build2625 aprobados. Sin SQL nuevo ni Producción. Ver GEOFIELD_AUTOMATION_STAGE7E_REVIEW.md.


2026-12-01 — 7F completada en Preview: solicitudes CSV/XLSX desde Productividad consultada, operación persistida en la pestaña antes del POST, replay sin duplicados y validación compartida.222 pruebas/build2628 aprobados. Piloto owner confirma CSV y repetición con mismo job42a0dfd8-455b-45d3-a17b-04dfdb6b8a41; historial3 solicitudes y estado Aún no ejecutada. Sin SQL nuevo ni ejecución automática. Siguiente interfaz general de ejecución manual/control del trabajador. Ver GEOFIELD_AUTOMATION_STAGE7F_REVIEW.md.

2026-12-01 — 7G completada en Preview: inicio manual desde historial y reconciliación de la misma operación; sin SQL nuevo. Piloto autenticado ejecuta solicitud7F, succeeded/1 intento, CSV2041 bytes descargado y SHA256 verificado.243 pruebas y build2630 aprobados. Nuevos intentos tras fallo conocido, cancelación, programación y limpieza siguen pendientes. Ver GEOFIELD_AUTOMATION_STAGE7G_REVIEW.md.


2026-12-01 — 7H publicada en Preview: API cancelación, confirmación de interfaz y nuevos intentos por número/reserva/espera.263 pruebas y build2632 aprobados. Cancelación/replay/rechazo de succeeded comprobados como service_role en transacción revertida, conteos3/3/3/3 conservados. Piloto autenticado pendiente: pestañas controladas en blanco; paquete público arranca en DOM local. Solicitada comprobación de Chrome del usuario. Sin SQL nuevo ni Producción. Ver GEOFIELD_AUTOMATION_STAGE7H_REVIEW.md.


2026-12-01 — Incidente de carga general tras7H confirmado por usuario. RETIRADA7H mediante revert d04d1a8e6fa93d8b0519879219aba0497266440b; runtime vuelve a7G (diff src/server/lib vacío contra f1c11ba). Despliegue success y navegación autenticada Productividad→Inicio comprobadas en Chrome.7H no se considera completada; causa exacta y corrección pendientes antes de republicar. Sin SQL nuevo/borrado ni Producción.


2026-12-01 — 7H restablecida con aislamiento de Productividad (lazy/Suspense/límite de errores), tras candidata aislada.266 pruebas y build2633 aprobados. Preview runtime dce614c364f288f5619ac389e7eb59f44cebf800: Inicio, navegación y recarga directa de Productividad con sesión owner verificados. Piloto cancela XLSX de prueba: cancelled/0 intentos/version1, una acción; total4 solicitudes/3 fuentes/3 artefactos/3 objetos. Sin SQL nuevo ni Producción. Causa exacta anterior no afirmada; recuperación real verificada. Nuevos intentos probados automáticamente, sin inducir fallo real. Ver GEOFIELD_AUTOMATION_STAGE7H_REVIEW.md.


2026-12-01 — 7I-A preparada: fundación cerrada para programaciones únicas de informes, plantillas inmutables7B, fecha UTC y ventana limitada, cupo100 pending por organización, transiciones/auditoría y vínculo a despacho único.64 controles PostgreSQL17 local sin red, carrera de último cupo y reversión vacía/con datos aprobados. SHA25623adb43c78e03053d9034541c43d9452eb6d2c7932920481734eeb44fbb4676f. SQL NO aplicado, pendiente autorización exacta. Preview sigue4 solicitudes/3 artefactos/3 objetos y tablas propuestas ausentes. Sin cambios frontend/API, despliegue, cron ni Producción. Siguiente autorización de fundación; después7I-B RPC/API idempotente y despacho controlado.


2026-12-01 — SQL7I-A exacto autorizado/aplicado exclusivamente Preview mujwsfhkocsuuahlrssn: automation_stage7ia_preview /20261201141315. SHA25623adb43c78e03053d9034541c43d9452eb6d2c7932920481734eeb44fbb4676f. RLS sin políticas/grants, funciones invoker privadas y33 denegaciones de tablas/helpers verificadas. Creación, huella, auditoría, cancelación y rechazos en transacción revertida. Nuevas tablas0/0;4 solicitudes/3 fuentes/3 artefactos/3 objetos y hashes órdenes/avances/funciones existentes intactos.64 pruebas SQL locales conservadas. No cron, programación activa, UI ni Producción. Siguiente7I-B RPC/API de programación idempotente y despacho controlado. Evidencia GEOFIELD_AUTOMATION_STAGE7IA_APPLIED.json.


2026-12-01 — 7I-B preparada: RPC/API de programaciones idempotentes y despacho atómico de una solicitud por llamada.68 controles PostgreSQL17 local sin red, carreras reales, reversión preservando7I-A y208 pruebas API/regresión aprobadas; build2633. Runtime aac79445c47358a46d3484f838afc0f7835d653c publicado Preview, HTTP anónimo401 y Productividad autenticada cargando. SQL adicional NO aplicado; pendiente autorización exacta. No cron, trabajador automático, interfaz de programación ni Producción. Ver GEOFIELD_AUTOMATION_STAGE7IB_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7IB_PREPARED.json.


2026-12-01 — APLICADA con autorización explícita exclusivamente en Preview mujwsfhkocsuuahlrssn: automation_stage7ib_preview /20261201144105. SHA256 3bc4007f6a5fd6bcb1a7fc6ca18c63bd964d7d47548dfc8e1c78ca71c729bbf7. Prueba remota en transacción revertida: creación, replay idéntico, rechazo de despacho anticipado, cancelación, recuperación del recibo histórico, detalle actual y dos recibos de auditoría. RLS activa/cero políticas; anon y authenticated sin acceso RPC; service_role con acceso RPC y sin grants directos a la tabla. Quince operaciones directas SELECT/INSERT/UPDATE/DELETE/TRUNCATE denegadas para los tres roles. Tras rollback: programaciones/eventos/recibos 0/0/0; solicitudes4/artefactos3. Despacho positivo y concurrencia cubiertos localmente; piloto HTTP autenticado y espera real remota pendientes. Sin cron, ejecución automática ni Producción. Siguiente 7I-C: interfaz y piloto autenticado.


2026-12-01 — 7I-C completada exclusivamente Preview: panel ES/EN/FR de programaciones con fechas locales, confirmación de operaciones, auditoría y recuperación idempotente en la pestaña.93 pruebas UI/API/regresión y build2637 aprobados. Corrección read-only autorizada /20261201145827: mismo control de acceso, sin FOR SHARE en lectura STABLE;72 controles PostgreSQL locales. Piloto owner Test Limite Org: una cancelada, una despachada a10:04:49 local dentro de ventana real; replay tras recarga sin duplicados y recuperación de recibo/detalle aprobados.5 solicitudes/3 fuentes/3 artefactos/3 objetos; nueva solicitud sin ejecución;0 programaciones pendientes. Sin cron ni Producción. Ver GEOFIELD_AUTOMATION_STAGE7IC_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7IC_PILOT.json.


2026-12-01 — 7I-D-A preparada: RPC STABLE de selección informativa con reloj de servidor,1–5 pendientes dentro de ventana, orden due_at/id, conteos y banderas de membresía/fuentes vigentes. Sin reservas, mutaciones, despachos ni cron.35 controles PostgreSQL17 local sin red aprobados; rollback con datos y hashes previos conservados. SQL NO aplicado, SHA256803558e8cac669b23ade3a27813b4f3612a04e65235374c385509714c0be9b4c. Preview mantiene2 programaciones terminales/0 pendientes/5 solicitudes/3 fuentes/3 artefactos/3 objetos. API/UI continúan7I-C. Ver GEOFIELD_AUTOMATION_STAGE7IDA_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7IDA_REVIEW.sql.


2026-12-01 — SQL exacto autorizado/aplicado exclusivamente Preview mujwsfhkocsuuahlrssn: automation_stage7ida_preview /20261201151626; SHA256803558e8cac669b23ade3a27813b4f3612a04e65235374c385509714c0be9b4c. Verificadas lectura real BEGIN READ ONLY con rol service_role y8 rechazos (anon/authenticated, tracker, organización ajena/inexistente, límites0/6/null y ausencia de JWT service_role). Prueba de programación futura excluida con next_due_at correcto en transacción revertida. RPC STABLE/SECURITY DEFINER con search_path vacío, UTC y límites15s/2s; EXECUTE solo service_role. Se conservan2 programaciones terminales/0 pendientes/5 solicitudes/3 fuentes/3 artefactos/3 objetos. Hash de programaciones8b20ef108f690d5bf796ed2f39a374ee y recibosf50deae9fe6ace58d800c981fe6f254f iguales antes/después.35 controles locales conservados; la selección con elementos vencidos/listos fue probada localmente, no con fixtures persistentes en Preview. Sin cron, despacho, cambios de UI/API ni Producción. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7IDA_APPLIED.json. Siguiente7I-D-B: API de selección e integración de despacho supervisado con operaciones conservadas y límites por lote.


2026-12-01 — 7I-D-B completada: GET/POST /api/automation-dispatch exclusivamente Preview, bearer gestor y sin runtime tracker; selección estricta1–5 y lote explícito con UUID/versión por elemento. Despachos secuenciales, recibos idempotentes7I-B, resultados parciales y detención ante incertidumbre/permisos. Deadline45s/12s por RPC, abort/desconexión y sin reintentos automáticos.203 pruebas API/regresión,13 escenarios API→PostgreSQL real local sin red y build2637 aprobados. Identidad inyectada/ventanas sintéticas en pruebas locales, no piloto HTTP autenticado. Runtimef504743 Vercel success; GET/POST anónimos401/no-store verificados. Sin SQL nuevo, UI, cron, trabajador ni Producción; Preview conserva2 programaciones terminales/0 pendientes/5 solicitudes/3 fuentes/3 artefactos/3 objetos. Siguiente7I-D-C interfaz y piloto autenticado de lotes. Ver GEOFIELD_AUTOMATION_STAGE7IDB_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7IDB_RESULT.json.

2026-12-01 — 7I-D-C publicada exclusivamente Preview, runtime3b27d967 /Vercel success: panel ES/EN/FR, selección hasta cinco, revisión/confirmación, plan persistente por cuenta/organización, Web Locks y recuperación/reintento con UUID originales.194 pruebas y build2641 aprobados. Piloto owner Test Limite Org con lotes1/3, cierre real de pestaña, replay sin duplicados y GET de recibos. Final6 programaciones terminales/0 pendientes/9 solicitudes/3 fuentes/3 artefactos/3 objetos;4 recibos nuevos/8 eventos/0 ejecuciones nuevas. Cancelación terminal de prueba rechazada por revisión automática: no ejecutada; conflicto parcial autenticado pendiente de autorización específica, cubierto localmente. Sin SQL nuevo, cron, trabajador ni Producción. Ver GEOFIELD_AUTOMATION_STAGE7IDC_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7IDC_PILOT.json.

2026-12-01 — 7I-D-C seguimiento autorizado: una programación creada, seleccionada como v1 y cancelada como v2 antes de enviar el lote; lote resuelto sin solicitud nueva y cierre explícito. Auditoría remota2 eventos/1 recibo de cancelación/0 de despacho;7 programaciones terminales/0 pendientes/9 solicitudes/3 artefactos/3 objetos. Piloto de conflicto de un elemento completado; mezcla de resultados cubierta localmente. Ver outputs/GEOFIELD_AUTOMATION_STAGE7IDC_CONFLICT_PILOT.json.

2026-12-01 — 7J-A preparada: fundación cerrada para reglas diarias/semanales con zona/hora local, fechas limitadas, plantilla inmutable, estados/versiones y auditoría. Todas nacen pausadas; cupo25 no retiradas, carrera real de último cupo y rollback vacío/protegido verificados.91 controles PostgreSQL17 local sin red aprobados. SQL NO aplicado; SHA2561235773dd5582dc8ec61eac6e82d86d127afadbf2aeb7d15ecfdb3177b541e4b. Tablas propuestas remotas ausentes, Preview conserva7 programaciones terminales/0 pendientes/9 solicitudes/3 artefactos. Sin resolutor, ocurrencias, cron, trabajador, entregas, runtime o Producción. Siguiente autorización exacta SQL7J-A. Ver GEOFIELD_AUTOMATION_STAGE7JA_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7JA_REVIEW.sql.

2026-12-01 — SQL exacto autorizado/aplicado exclusivamente Preview mujwsfhkocsuuahlrssn: automation_stage7ja_preview /20261201163044, SHA2561235773dd5582dc8ec61eac6e82d86d127afadbf2aeb7d15ecfdb3177b541e4b. Verificadas creación pausada, activación/pausa/retiro, cuatro instantáneas, rechazo terminal, RLS y helpers cerrados;30 denegaciones directas reales para anon/authenticated/service_role. Transacción de pruebas revertida; reglas/eventos0/0, programaciones7/solicitudes9/artefactos3 y hashes previos idénticos.91 pruebas locales conservadas. Sin cron, resolutor, ocurrencias, trabajador o Producción. Siguiente7J-B: contrato de lectura y resolución determinista. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7JA_APPLIED.json.


2026-12-01 — 7J-B preparada: dos RPC STABLE de lectura/lista/detalle y proyección determinista individual diaria/semanal, READ ONLY, permisos actuales y EXECUTE exclusivo service_role. Horizonte1–7 días/límite10, salto DST omitido y hora repetida primera sola vez; no materializa ni despacha.48 controles PostgreSQL17 local sin red aprobados, incluidas zonas30/45min, Samoa, límites, permisos y rollback. SHA2562b4aff9d0a09f3e0b3426653929760bc8a64ee8cf989cdc16e3b40e5119248b1. SQL NO aplicado; RPC remotas ausentes/reglas0/eventos0/solicitudes9/programaciones7 conservadas. Sin API HTTP/UI, cron, trabajador o Producción. Siguiente autorización exacta SQL7J-B. Ver GEOFIELD_AUTOMATION_STAGE7JB_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7JB_REVIEW.sql.


2026-12-01 — SQL exacto autorizado/aplicado exclusivamente Preview mujwsfhkocsuuahlrssn: automation_stage7jb_preview /20261201164139, SHA2562b4aff9d0a09f3e0b3426653929760bc8a64ee8cf989cdc16e3b40e5119248b1. Detalle/versiones textuales, proyección7 días/límite3, ventana exacta, NY salto/repetición, Lord Howe30min y Samoa verificados en transacción revertida. Denegados anon/authenticated en ambas RPC y tracker; lectura service_role BEGIN READ ONLY aprobada. RPC STABLE/definer/grants exclusivos verificados. Reglas/eventos0/0, programaciones7/solicitudes9/artefactos3 y hashes previos idénticos.48 controles locales conservados. Sin API HTTP/UI, materialización, cron, trabajador o Producción. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7JB_APPLIED.json. Siguiente7J-C: API HTTP de lectura/proyección con actor autenticado y contrato estricto; escrituras de reglas y materialización siguen pendientes.


2026-12-01 — 7J-C completada: GET /api/automation-recurrences en Preview, modos lista/detalle/proyección, actor Auth verificado owner/admin, consulta y respuesta estrictas, deadline25s/abort y sin reintentos.237 pruebas y5 recorridos API→PostgreSQL local sin red con identidad sintética aprobados; build2641. Runtime6221834701e3d0d9e845deb14507d25237507d73 /Vercel success; HTTP anónimo GET401 y POST405/no-store comprobados. Reglas/eventos0/0, solicitudes9/programaciones7/artefactos3 conservados. Sin SQL nuevo, UI, materialización, cron o Producción. Piloto HTTP con sesión real aún no realizado. Siguiente7J-D: interfaz de consulta/proyección y piloto autenticado de lectura; administración de reglas/materialización posteriores. Ver GEOFIELD_AUTOMATION_STAGE7JC_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7JC_RESULT.json.

2026-12-01 — 7J-D publicada Preview, runtimef57db0ec /Vercel success: panel ES/EN/FR de consulta, detalle/auditoría y proyección; cliente GET con validadores compartidos y aislamiento de contexto/abort.128 pruebas y build2645 aprobados. Piloto owner Test Limite Org con sesión real: lista vacía y hora de servidor correctas; ES/EN/FR e inspección visual verificados. Sin reglas remotas, detalle/proyección positivos cubiertos localmente, no en sesión real. Reglas/eventos0/0, programaciones7/solicitudes9/artefactos3 conservados. Sin SQL nuevo, cron, materialización o Producción. Siguiente7J-E-A: escritura idempotente de reglas con permisos/auditoría/conflictos; aplicación de SQL requiere autorización exacta. Ver GEOFIELD_AUTOMATION_STAGE7JD_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7JD_PILOT.json.

2026-12-01 — 7J-E-A preparada: journal cerrado, escritor create/activate/pause/retire y recuperación de recibo histórico por actor. UUID/comando canónico idempotentes, versión esperada, permisos vigentes, snapshots/recibo atómicos y rollback protegido.82 controles PostgreSQL17 local sin red aprobados, incluidas dos carreras reales y fallo de journal sin mutación parcial. SQL NO aplicado, SHA25630087973ae07ead9f6d2d6309b2bdba44a1cc00ade5c09dc1c7211e545b110d2. Writer/journal remotos ausentes; reglas/eventos0/0, solicitudes9/programaciones7 conservadas. Sin HTTP/UI, materialización, cron o Producción. Siguiente autorización exacta SQL7J-E-A. Ver GEOFIELD_AUTOMATION_STAGE7JEA_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7JEA_REVIEW.sql.

2026-12-01 — SQL exacto autorizado/aplicado exclusivamente Preview mujwsfhkocsuuahlrssn: automation_stage7jea_preview /20261201171027, SHA25630087973ae07ead9f6d2d6309b2bdba44a1cc00ade5c09dc1c7211e545b110d2. Creación/replay, conflicto de comando/versión, activar/pausar/retirar, cuatro eventos/recibos e histórico verificados en transacción revertida; tracker y15 accesos directos denegados. RPC exclusivas service_role/helpers privados comprobados. Reglas/eventos/recibos0/0/0; solicitudes9/programaciones7 y hashes anteriores idénticos.82 controles locales conservados. Sin HTTP/UI de escritura, materialización, cron o Producción. Siguiente7J-E-B: integración HTTP autenticada de escritura y recuperación de operaciones. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7JEA_APPLIED.json.


2026-12-01 — 7J-E-B publicada Preview, runtime6345e0b7/Vercel success: POST autenticado de comandos cerrados y GET de recibo histórico por operación. Actor verificado, UUID estable, contratos compartidos y resultado incierto conserva misma operación.179 pruebas,11 recorridos API→RPC local sin red y build2645 aprobados. HTTP anónimo GET/POST401 y PUT405/no-store verificados. Identidades locales sintéticas; piloto HTTP de escritura con sesión real pendiente. Reglas/eventos/recibos0/0/0, solicitudes9/programaciones7 conservados. Sin SQL nuevo, UI de escritura, materialización, cron o Producción. Siguiente7J-E-C: interfaz con operación conservada y piloto autenticado. Ver GEOFIELD_AUTOMATION_STAGE7JEB_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7JEB_RESULT.json.

2026-12-01 — 7J-E-C publicada Preview, runtime067b85b7/Vercel success. Editor ES/EN/FR con revisión independiente, plan conservado antes del POST, UUID estable, recuperación GET y cierre explícito.203 pruebas y build2648 aprobados. Piloto owner real Test Limite Org: creación pausada, cierre/reapertura, replay sin duplicados, recibo recuperado, siete fechas proyectadas y activar/pausar. Regla26a6005f-bb49-4dde-a959-88761ec625ab pausada versión3; tres eventos/recibos. Solicitudes9/programaciones7 conservadas. Sin SQL nuevo, cron, materialización o Producción. Siguiente: base de materialización idempotente y supervisada de ocurrencias. Ver GEOFIELD_AUTOMATION_STAGE7JEC_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7JEC_PILOT.json.

2026-12-01 — 7J-F-A preparada: materialización individual supervisada en programación pending, ledger inmutable por regla/fecha local a través de versiones, UUID/comando idempotentes y recuperación de recibo histórico. Ventana futura1min–7d, versión/horario/fuentes/actor/creador revalidados, cuota100 preservada.82 controles PostgreSQL17 local sin red aprobados, con carreras de UUID, fecha y pausa; fallo de ledger revierte programación/evento/recibo. SQL NO aplicado. Preview conserva regla pausada versión3, eventos/recibos3/3, solicitudes9/programaciones7 y hashes previos. Sin HTTP/UI de materialización, despacho, cron o Producción. Siguiente: autorización SQL exacto7J-F-A; después API autenticada y revisión UI. Ver GEOFIELD_AUTOMATION_STAGE7JFA_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7JFA_REVIEW.sql.

2026-12-01 — 7J-F-A SQL autorizado aplicado en Preview mujwsfhkocsuuahlrssn, migration20261201175152, SHA256618e499bdb81f1d1aa83253b44218baab23622cfa082b6aa60e48dbfdde3f481.15 controles remotos revertidos y82 locales aprobados. Ocurrencias0; regla original pausada v3, eventos/recibos3/3 y solicitudes9/programaciones7 con hashes conservados. RPC solo service_role, ledger inmutable y RLS cerrado. Sin HTTP/UI, cron, despacho o Producción. Siguiente7J-F-B: API HTTP autenticada de materialización y recuperación.

2026-12-01 — 7J-F-B publicada Preview, runtime9c8ad282/Vercel success. POST autenticado /api/automation-occurrences y GET de recibo histórico por operación. Actor derivado de Auth, contrato cerrado/recibo anidado validado, deadline25s y UUID/comando conservados ante resultado incierto.280 pruebas,11 recorridos API→RPC local sin red con identidad sintética y build2648 aprobados. HTTP público GET/POST401, PUT405/no-store comprobados. Ocurrencias0, regla pausada v3 y solicitudes9/programaciones7 con hashes conservados. Sin SQL nuevo, UI, cron, despachos o Producción. Siguiente7J-F-C: interfaz de revisión/materialización con operación conservada y piloto autenticado. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7JFB_RESULT.json.

2026-12-01 — 7J-F-C publicada Preview, runtime09934e12/Vercel success. Interfaz ES/EN/FR de revisión/materialización con operación conservada, restauración tras cierre, retry/GET exactos y recibo histórico separado del estado actual.174 pruebas y build2653 aprobados. Piloto owner real Test Limite Org: una fecha materializada, recuperación sin duplicados, pausa de regla no cancela programación; cancelación independiente verificada. Regla pausada v5, ocurrencia1 y programación nueva cancelada v2; solicitudes9 y siete programaciones originales con hashes conservados. Sin SQL nuevo, cron, despacho o Producción. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7JFC_PILOT.json. Próximo alcance por definir: historial y seguimiento de ocurrencias materializadas.

2026-12-01 — 7J-G-A preparada: lector STABLE de historial/detalle de ocurrencias, paginación keyset de25 con corte de creación y filtro por regla, materialización histórica separada de estados actuales. RPC solo service_role y gestor vigente; recibos por actor no se exponen.48 controles PostgreSQL17 local sin red aprobados, READ ONLY y rollback con historia. SQL no aplicado, SHA2560cce64cd559c4bc8171f86eab4103e7faa8c4899373be6d5a4277e339f375c66. Preview conserva ocurrencia1/programaciones8/solicitudes9 y regla pausada v5. Siguiente autorización SQL exacto7J-G-A, después API HTTP autenticada de historial/detalle7J-G-B. Sin cron, despacho o Producción.

2026-12-01 — 7J-G-A SQL autorizado aplicado Preview, migration20261201183632, SHA2560cce64cd559c4bc8171f86eab4103e7faa8c4899373be6d5a4277e339f375c66. Mismo archivo aplicado por execute_sql ante fallo interno del método de migraciones; historia registrada separadamente.13 controles remotos READ ONLY revertidos y48 locales aprobados. Historial v4 separado de regla pausada v5/programación cancelada v2; permisos exclusivos y sin hallazgos advisor en nuevas funciones. Ocurrencia1/programaciones8/solicitudes9 y hashes conservados. Sin HTTP/UI, cron, despacho o Producción. Siguiente7J-G-B: API HTTP autenticada de historial/detalle.

2026-12-01 — 7J-G-B publicada Preview, runtimebd709dc3/Vercel success. GET /api/automation-occurrences amplía history/detail con filtro por regla, keyset25 y cursor portable validado; recibos privados/POST existentes compatibles.238 pruebas,9 recorridos API→PostgreSQL READ ONLY local sin red y build2653 aprobados. Identidad local sintética, piloto autenticado real pendiente. HTTP GET historial/detalle401, POST401 y PUT405/no-store verificados. Ocurrencias1/programaciones8/solicitudes9 y hashes conservados. Sin SQL nuevo, UI, cron, despacho o Producción. Siguiente7J-G-C: interfaz de historial/detalle y piloto autenticado de lectura. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7JGB_RESULT.json.

2026-12-01 — 7J-G-C completada Preview, runtime25e14528/Vercel success. Interfaz ES/EN/FR de historial y detalle: consulta explícita, filtro por regla, keyset25/cap250, fechas locales y separación de historia/estados actuales.146 pruebas y build2657 aprobados. Piloto owner real Test Limite Org verificó lista, filtro, detalle y actualización: materialización v4, regla pausada v5 y programación cancelada v2. Paginación múltiple/cap probados con fixtures locales; remoto contiene una fila. Ocurrencias1/programaciones8/solicitudes9 y hashes intactos. Sin SQL nuevo, cron, despacho o Producción. Ver GEOFIELD_AUTOMATION_STAGE7JGC_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7JGC_PILOT.json.

2026-12-01 — Continuación tras7J-G-C: preparado diseño7K de selección supervisada de próximas ocurrencias entre reglas, reutilizando resolutor y ledger existentes. Página explícita de hasta cinco reglas, horizonte acotado de servidor, fechas ya materializadas excluidas a través de versiones, estados actuales revalidados y sin orden global prometido entre páginas. SQL/implementación/pruebas pendientes; no aplicado ni desplegado. Próxima entrega concreta7K-A: RPC READ ONLY, rollback y pruebas locales antes de autorización exacta. Ver GEOFIELD_AUTOMATION_STAGE7K_PLAN.md.

2026-12-01 — 7K-A preparada: RPC STABLE READ ONLY de próximas ocurrencias, página de1–5 reglas activas, horizonte24h de servidor y cursor cerrado de30min; ledger excluye fechas materializadas entre versiones/cancelaciones. Reglas bloqueadas explícitas, orden por página y ninguna reserva o escritura.65 controles PostgreSQL17.12 local sin red aprobados; máximo ensayado2,438s para cinco definiciones cubriendo todo el horizonte con DST. Reversión con historia conserva12 tablas y definiciones previas. SQL NO aplicado, SHA256f7173f569a5a3f716c14c4984a34914bc10e6ff3a236c9e385d9b4cc91da4847. Preview mantiene ocurrencias1/programaciones8/solicitudes9 y hashes previos. Siguiente autorización exacta7K-A; después API7K-B e interfaz7K-C. Ver GEOFIELD_AUTOMATION_STAGE7KA_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7KA_REVIEW.sql.

2026-12-01 — 7K-A SQL exacto autorizado aplicado Preview mujwsfhkocsuuahlrssn, migration20261201191409; SHA256f7173f569a5a3f716c14c4984a34914bc10e6ff3a236c9e385d9b4cc91da4847.18 controles remotos READ ONLY revertidos y lectura service_role aprobados; permisos/grants verificados, sin hallazgos advisor de funciones nuevas. Regla pausada v5 devuelve lista vacía; positivos cubiertos por65 controles locales sin red. Ocurrencias1/programaciones8/solicitudes9 y hashes previos conservados. Sin cron, despacho, runtime o Producción. Siguiente7K-B: API HTTP autenticada de selección. Ver outputs/GEOFIELD_AUTOMATION_STAGE7KA_APPLIED.json.

2026-12-01 — 7K-B publicada Preview, runtime304ae291/Vercel success: GET /api/automation-occurrence-candidates autenticado gestor, consulta/cursor/respuesta cerrados, no-store, deadline25s, abort y sin reintentos. Cursor vinculado a cuenta/org/límite, origen y orden por página conservados; no materializa ni despacha.429 pruebas,10 escenarios handler→PostgreSQL local sin red con identidad sintética y build2657 aprobados. Siete controles HTTP públicos verifican401/405/no-store y rutas previas. Piloto con sesión real pendiente7K-C. Ocurrencia1/programaciones8/solicitudes9 y hashes conservados. Sin SQL nuevo, cron o Producción. Ver GEOFIELD_AUTOMATION_STAGE7KB_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7KB_RESULT.json.

2026-12-01 — 7K-C completada Preview, runtimed2a03521/Vercel success. Interfaz ES/EN/FR de próximas ocurrencias, consulta/páginas explícitas, regla bloqueada visible, cap25, horizonte/consulta locales separados por página y sin escrituras.176 pruebas y build2661 aprobados. Piloto owner real Test Limite Org verificó carga y actualización del horizonte con hora local:0 reglas/candidatas porque la única regla permanece pausada v5. Positivos/paginación múltiple/offline cubiertos localmente. Ocurrencias1/programaciones8/solicitudes9 y hashes intactos. Sin SQL nuevo, materialización, despacho, cron o Producción. Ver GEOFIELD_AUTOMATION_STAGE7KC_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7KC_PILOT.json.

2026-12-01 — 7K-D-A implementada: contrato local de lote revisado de1–5 candidatas de una página, UUID/comando estables, persistencia verificada por org/cuenta y Web Locks exclusivo. Coordinador secuencial con checkpoint uncertain antes de POST, recuperación GET, retry explícito mismo UUID y máximo3 POST por operación. Incertidumbre/permisos/conflicto/abort detienen el lote, recibos parciales conservados; archivo explícito conserva todos los datos.296 pruebas locales con API simulada y build2661 aprobados. No integrado aún a UI ni probado como lote HTTP real/cierre físico. Preview conserva ocurrencias1/programaciones8/solicitudes9 y hashes previos. Sin SQL nuevo, cambios de API, escrituras remotas, cron o Producción. Siguiente7K-D-B: interfaz y piloto autenticado supervisado. Ver GEOFIELD_AUTOMATION_STAGE7KDA_REVIEW.md.

2026-12-01 — 7K-D-B interfaz publicada Preview, runtimeb05f6f63/Vercel success;224 pruebas y build2664 aprobados. Revisión/guardar/enviar separados, restauración sin envío, recuperación GET y archivo confirmado. Piloto owner Test Limite Org INCOMPLETO: regla de prueba16:30 creada pausada v1; activación y creación de segunda regla16:35 rechazadas por revisión automática por falta de autorización específica. Sin lotes materializados; persistencia tras cierre y recuperación reales aún pendientes. Consulta autenticada vacía verificada. Ocurrencias1/programaciones8/solicitudes9/ejecuciones4 y hashes previos intactos; regla original pausada v5 conservada. Siguiente autorización explícita de escrituras del piloto; no avanzar de etapa como si estuviera validado. Ver GEOFIELD_AUTOMATION_STAGE7KDB_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7KDB_PILOT.json.

2026-12-02 — 7K-D-B completada: autorización específica recibida y piloto owner real en Test Limite Org. Segunda regla creada para hoy 16:35, ventana60min; ambas reglas activadas v2. Lote de dos candidatas guardado sin envío, cierre físico/reapertura de Chrome y restauración con cero intentos comprobados. Confirmación explícita materializó ambas una vez; recuperación GET conservó recibos sin duplicados y archivo local completo confirmado. Limpieza: ambas reglas pausadas v3 y ambas programaciones canceladas v2. Ocurrencias3/programaciones10/solicitudes9/ejecuciones4; hashes de registros anteriores intactos. Sin despacho, informes, SQL nuevo ni Producción. Se supera el estado incompleto del registro anterior. Ver GEOFIELD_AUTOMATION_STAGE7KDB_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7KDB_PILOT.json.

2026-12-02 — 7L-A preparada: fundación cerrada de ciclos persistentes y auditoría antes de ejecución periódica. Una reserva abierta por organización, slot UTC por minuto, tokens/versiones, reserva60s, máximo3 adquisiciones y plazo10min; recuperación por caducidad y cierre explícito. RLS sin políticas/grants, helpers privados invoker y reversión vacía protegida.83 controles PostgreSQL17.12 sin red aprobados; carreras concurrentes reales y fixtures temporales sintéticos identificados. SHA256ba3ffee36ea90a511935efca4a1da12b05b0443125ffdf8489efac9c2bcccd56. SQL NO aplicado; tablas nuevas ausentes. Preview conserva ocurrencias3/programaciones10/solicitudes9/ejecuciones4 y piloto cerrado. Sin RPC nueva, cron, trabajador, materialización, despacho o Producción. Siguiente autorización exacta7L-A; después7L-B RPC de coordinación idempotente y recuperación. Ver GEOFIELD_AUTOMATION_STAGE7L_PLAN.md, GEOFIELD_AUTOMATION_STAGE7LA_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7LA_REVIEW.sql.

2026-12-02 — SQL exacto7L-A autorizado/aplicado exclusivamente Preview mujwsfhkocsuuahlrssn: automation_stage7la_preview /20261202165704. SHA256ba3ffee36ea90a511935efca4a1da12b05b0443125ffdf8489efac9c2bcccd56. Creación/auditoría, reloj, límites, conflictos de versión/token, cierre, terminales y protección del historial verificados en transacción revertida.30 denegaciones directas reales y helpers privados comprobados; dos INFO RLS sin políticas intencionales. Nuevas tablas0/0 tras rollback; ocurrencias3/programaciones10/solicitudes9/ejecuciones4 y hashes de datos/funciones previos intactos.83 controles locales conservados; expiración y carreras probadas localmente, no en remoto. Sin cron, API/UI nueva, trabajador, materialización, despacho o Producción. Siguiente7L-B: RPC de coordinación idempotente y recuperación. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7LA_APPLIED.json.

2026-12-02 — 7L-B preparada: dos RPC SQL de coordinación/recuperación, planes y candidatas durables, UUID estable por efecto y journal idempotente. Acquire guarda primera página acotada; reclaim preserva plan, exige creador/token/versión y límite de reservas; materialize bloquea ciclo, ejecuta7J-F y vuelve a comprobar reserva después de efecto/journal; complete exige recibos de todas las candidatas; stop no cancela programaciones. Recuperación histórica READ ONLY separada del estado actual, gestor distinto puede detener pero no impersonar al creador.133 controles PostgreSQL17.12 sin red aprobados: concurrencia real, expiración durante journal y rollback de efectos incluidos; fixtures temporales locales identificados. SQL NO aplicado, SHA256a53d276fbac9edfe207a7df78ec41a8cedaa9684062758032cca7f77d35c58fa; RPC/tablas propuestas ausentes en Preview. Ciclos/eventos0/0 y datos/hashes previos intactos. Sin HTTP/UI nueva, cron, despacho, informes ni Producción. Siguiente autorización del SQL exacto7L-B; después7L-C HTTP e interfaz/piloto. Ver GEOFIELD_AUTOMATION_STAGE7LB_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7LB_REVIEW.sql.

2026-12-02 — SQL exacto7L-B autorizado/aplicado exclusivamente Preview mujwsfhkocsuuahlrssn: automation_stage7lb_preview /20261202171533; SHA256a53d276fbac9edfe207a7df78ec41a8cedaa9684062758032cca7f77d35c58fa. Prueba transaccional remota positiva con candidata temporal, acquire/materialize idempotentes, recuperación, cierre, conflictos y45 denegaciones directas/4 RPC aprobadas; revertida completa. Consulta service_role READ ONLY aprobada. Cinco tablas de coordinación vacías y hashes de datos/funciones previos intactos; ocurrencias3/programaciones10/solicitudes9/ejecuciones4. Tres INFO RLS sin políticas intencionales.133 controles locales conservados, expiración/carreras remotas no ensayadas. Sin cron, HTTP/UI nuevos, despacho o Producción. Siguiente7L-C: API HTTP autenticada, interfaz y piloto supervisado. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7LB_APPLIED.json.

2026-12-02 — 7L-C publicada Preview, runtime070ae4e9/Vercel success. GET/POST autenticados de ciclos, contratos cerrados, respuestas privadas/deadline/abort y panel ES/EN/FR con revisión/confirmación individual, persistencia por cuenta/org, Web Locks, recuperación GET, hasta3 envíos por comando y archivos locales conservados.184 pruebas/6 suites,12 recorridos handler→PostgreSQL local sin red, build2669 y5 comprobaciones HTTP públicas aprobados. Piloto owner real Test Limite Org con ciclo vacío: acquire, cierre físico/reapertura, GET de recibos sin reenvío, complete v2 y cierre local archivado. Remote ciclos1/eventos2/planes1/items0/operaciones2; ocurrencias3/programaciones10/solicitudes9/ejecuciones4 y hashes previos intactos. Materialización positiva web/reclaim tras caducidad quedan pendientes antes de habilitar ejecución periódica; cobertura positiva local y SQL remoto revertido7L-B conservada. Sin cron, reglas activadas, nuevos schedules, despacho, informes, SQL nuevo ni Producción. Ver GEOFIELD_AUTOMATION_STAGE7LC_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7LC_PILOT.json.

2026-12-02 — Piloto positivo7L-C autenticado cerrado: regla temporal para03/12/2026 08:30 America/Guayaquil, ciclo8a7f6e87-2575-45e9-af05-2ca04b003658 con una candidata. Cierre físico/reapertura conserva referencia; reclaim real después de caducidad natural pasa a v2/intento2 y mantiene UUID del efecto. Una sola materialización y complete v3 dentro de nueva reserva; GET del recibo final y archivo local verificados. Limpieza: regla pausada v3/programación cancelada v2. Remote ciclos2/eventos5/planes2/items1/operaciones6, ocurrencias4/programaciones11/solicitudes9/ejecuciones4; hashes de datos anteriores intactos. Sin despacho, informes, SQL nuevo, cron ni Producción. Siguiente7L-D: configuración desactivada por defecto, identidad delegada explícita, límites y corte de emergencia; no habilitar ejecución periódica por este cierre. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7LC_POSITIVE_PILOT.json.

2026-12-02 — 7L-D-A preparada: base cerrada de configuración por organización y auditoría, desactivada por defecto; delegado vigente con caducidad hasta30 días, límites SQL acotados y corte enclavado con limpieza/reactivación separadas. Propietario configura, administrador vigente solo puede activar corte.109 controles PostgreSQL17.12 locales sin red aprobados, incluidas dos carreras reales,30 denegaciones y script remoto revertido validado localmente. SHA2569a96a0d30b3426b8adc4589021d52d0359d483e8484751f9c681cbaccaa9e45c. SQL NO aplicado, tablas propuestas ausentes; ciclos2/ocurrencias4/programaciones11/solicitudes9/ejecuciones4 y hashes intactos. No modifica RPC7L-B ni aplica aún presupuestos/corte al runtime. Siguiente autorización exacta7L-D-A; después7L-D-B RPC e integración atómica,7L-D-C interfaz/piloto. Sin cron, delegado operativo, despacho, informes ni Producción. Ver GEOFIELD_AUTOMATION_STAGE7LD_PLAN.md y GEOFIELD_AUTOMATION_STAGE7LDA_REVIEW.md.

2026-12-02 — SQL exacto7L-D-A autorizado/aplicado exclusivamente Preview mujwsfhkocsuuahlrssn: automation_stage7lda_preview /20261203023502; SHA2569a96a0d30b3426b8adc4589021d52d0359d483e8484751f9c681cbaccaa9e45c. Transiciones temporales, corte/limpieza separados, límites, versión, snapshots exactos, helpers privados y30 denegaciones directas verificados; transacción revertida completa y tablas nuevas0/0. Ciclos2/ocurrencias4/programaciones11/solicitudes9/ejecuciones4, hashes de datos y funciones anteriores intactos.109 controles locales conservados; dos INFO RLS sin políticas intencionales. No cambia coordinador7L-C ni activa trabajador, despacho, informes, cron o Producción. Siguiente7L-D-B: API idempotente y aplicación atómica de configuración/límites/corte al trabajo delegado. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7LDA_APPLIED.json.

2026-12-02 — 7L-D-B preparada: API SQL idempotente de configuración/recuperación y coordinación delegada, generación inmutable y bloqueo compartido de política con límites/corte/efecto. Reclaim y replay sin doble consumo; hora móvil, intervalo, candidatas y día UTC entre generaciones; cierre seguro bajo corte. Wrappers manuales preservan formato y efectos manuales, impiden usar UUID delegados por rutas manuales.134 controles locales PostgreSQL17.12 sin red aprobados, con sesiones concurrentes reales y fixtures mínimos identificados. SQL NO aplicado; SHA256330d6e2f9a93aa7152839622e3ed67de5132a491afc34b5a34bbad21305fface. Configuración/eventos0/0, ciclos2/ocurrencias4/programaciones11/solicitudes9/ejecuciones4 y hashes remotos intactos. Sin HTTP/UI nueva, worker, cron, despacho, informes ni Producción. Siguiente autorización exacta7L-D-B; después7L-D-C HTTP/interfaz/piloto. Ver GEOFIELD_AUTOMATION_STAGE7LDB_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7LDB_REVIEW.json.

2026-12-02 — SQL exacto7L-D-B autorizado/aplicado exclusivamente Preview mujwsfhkocsuuahlrssn: automation_stage7ldb_preview /20261203030152; SHA256330d6e2f9a93aa7152839622e3ed67de5132a491afc34b5a34bbad21305fface. Configuración/ciclo delegado vacío temporales con replay/recuperación, cuota, corte, rechazo de bypass manual y cierre seguro verificados y revertidos.30 denegaciones de tablas/8 RPC y lectura service_role READ ONLY aprobados. Cuatro tablas de política/journal/vínculos0/0/0/0; ciclos2/operaciones6/ocurrencias4/programaciones11/solicitudes9/ejecuciones4, hashes de datos y funciones no modificadas intactos.134 pruebas locales conservadas; dos INFO RLS sin políticas intencionales. Siguiente7L-D-C HTTP/interfaz/piloto positivo autenticado. Sin trabajador, cron, despacho, informes ni Producción. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7LDB_APPLIED.json.

2026-12-02 — 7L-D-C publicada Preview (runtimeee4ff4e/Vercel success): HTTP autenticado privado y UI ES/EN/FR de configuración y ciclos delegados; estado durable separado, generación conservada y revisión de autorización guardada al habilitar.197 pruebas,16 recorridos handler-PostgreSQL local y build2674 aprobados; HTTP401/405/no-store verificados. Sesión owner Test Limite Org lee e inicializa configuración desactivada v1; nueva reglae456b080-097a-4c7c-824e-62eeb9f861ea en pausa. Piloto positivo todavía NO cerrado: espera confirmación explícita de delegación acotada antes de guardar/habilitar. Sin efectos, despacho, informes, trabajador, cron ni Producción. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7LDC_PILOT.json.

2026-12-03 — Reanudación 7L-D-C: venció la ventana autorizada sin guardar ni habilitar delegación. Nueva revisión no enviada preparada hasta 08:00 America/Guayaquil; requiere confirmar la nueva duración. Lectura remota 11:55:27 UTC: política v1 deshabilitada, sin delegado/vencimiento, cero ciclos delegados y eventos/operaciones 1/1. Secuencia de piloto, recuperación y limpieza documentada en GEOFIELD_AUTOMATION_STAGE7LDC_REVIEW.md. No hay escrituras remotas en esta reanudación; piloto positivo sigue pendiente.

2026-12-03 — 7L-D-C: piloto web autenticado positivo y limpieza completados en Test Limite Org Preview. Un ciclo delegado completado, una candidata materializada, recuperación GET tras cerrar/reabrir pestaña y corte observado. Configuración final v6 deshabilitada, sin delegado/vencimiento; regla nueva pausada v3 y programación cancelada v2. Solicitudes9/ejecuciones4 y hashes previos intactos. Sin despacho, informes, cron ni Producción. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7LDC_PILOT_COMPLETED.json. Siguiente puerta: equidad entre páginas y recuperación durable antes de proponer un disparador separado.

2026-12-03 — 7L-E preparada, SQL NO aplicado: rotación durable por organización para adquisiciones delegadas, journal inmutable y avance atómico con el recibo. Páginas vacías avanzan; replay/GET/reclaim/efectos/cierre y cambios de generación no reinician ni duplican el recorrido. 76 controles PostgreSQL17.12 sin red, 14 selecciones compatibles con el contrato actual y 198 regresiones aprobadas. Reversión vacía exacta; con historial bloqueada. Preview conserva política v6 deshabilitada y ciclos3/ocurrencias5/programaciones12/solicitudes9/ejecuciones4. Pendiente autorización exacta de outputs/GEOFIELD_AUTOMATION_STAGE7LE_REVIEW.sql, SHA2566cb210fad3b429a2b0284ff0d627127ef7585c37f81edda7a30564a07d949a54. No hay disparador, despacho, informes ni cambios de Producción. Ver GEOFIELD_AUTOMATION_STAGE7LE_REVIEW.md.

2026-12-03 — SQL 7L-E exacto autorizado/aplicado exclusivamente Preview, migration20261203144151; SHA2566cb210fad3b429a2b0284ff0d627127ef7585c37f81edda7a30564a07d949a54. Comprobaciones de lectura y30 denegaciones reales revertidas aprobadas; dos INFO RLS sin políticas intencionales. Posiciones/visitas0/0, política v6 deshabilitada sin delegado, ciclos3/ocurrencias5/programaciones12/solicitudes9/ejecuciones4, hashes de datos y demás funciones intactos. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7LE_APPLIED.json. Siguiente: piloto autenticado de rotación y recuperación con alcance temporal separado; no instalar disparador. Sin despacho, informes ni Producción.

2026-12-03 — Piloto autenticado7L-E parcial y limpiado: primera página de cinco reglas, una visita y recuperación GET tras cerrar pestaña confirmadas; cierre seguro por caducidad. Revisión automática bloqueada por uso y posterior desconexión impidieron segunda página/vuelta. Limpieza verificada: política10 deshabilitada sin delegado, seis reglas pausadas v3, cero running/activas y sin efectos nuevos. Restan dos ciclos con nueva concesión temporal; no marcar piloto completo. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7LE_PILOT_CLEANUP.json.

2026-12-03 — Piloto autenticado 7L-E completado y limpiado. Tras nueva confirmación temporal se reactivaron las mismas seis reglas, política11/12, vencimiento17:22Z. Segunda adquisición d7178fe1-b0c7-4514-8b7b-cc48d0399c42 visitó solo la sexta regla; GET recuperó el recibo tras cerrar/reabrir pestaña. Tercera adquisición57c65c13-7c18-4d2f-853f-36dbbeae2af1 volvió a las primeras cinco, respetando el intervalo300s. Journal revisiones1/2/3, reglas examinadas5→1→5, seis UUID únicos y continuidad entre generaciones8 y12. Candidatas5/0/0: las últimas páginas vacías se deben al horario pasado y también avanzan. Primer ciclo detenido por lease_expired; otros dos completados v2, un intento de reserva cada uno. Ninguna materialización, despacho ni informe.

Limpieza con sesión real confirmada por lectura17:06:29Z: política14 deshabilitada, delegado/vencimientoNULL, límites300/1/1/1; seis reglas piloto pausadas v5, demás reglas sin cambios y cero running. Ciclos6 totales; ocurrencias5/programaciones12/solicitudes9/ejecuciones4 y sus hashes originales intactos. Cursor revision3 conservado para auditoría. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7LE_PILOT_COMPLETED.json. Queda cerrada la puerta de equidad y recuperación. Siguiente: diseñar por separado el disparador periódico con autenticación, límites y parada ante comandos inciertos; aún no está instalado. Producción sin cambios.

2026-12-03 — 7L-F-C SQL aplicada y API/interfaz publicadas en Preview (migración20261203220225, commit918afd6). Controles remotos y datos intactos; piloto web autenticado pendiente por Chrome desconectado. No cron, delegación ni ejecución. Completar lectura con sesión real antes de cerrar C y avanzar a instalación inactiva7L-F-D. Ver GEOFIELD_AUTOMATION_STAGE7LFC_REVIEW.md.

2026-12-03,17:17 America/Guayaquil — 7L-F-C cerrada: Chrome reconectado y piloto autenticado owner en Test Limite Org aprobado. Estado real leído e historial vacío confirmado. Solo lectura, sin cron, delegación ni ejecución. Siguiente7L-F-D: preparación de instalación inicialmente inactiva.

2026-12-03 — 7L-F-D preparada: instalación inactiva atómica con pg_cron1.6.4, lectura endurecida de metadatos, reversión protegida.57 controles SQL y contratos JS aprobados; pruebas reales de scheduler solo locales sin red. SQL NO aplicado, sin job ni activación en Preview. Pendiente autorización del archivo exacto GEOFIELD_AUTOMATION_STAGE7LFD_REVIEW.sql. Ver GEOFIELD_AUTOMATION_STAGE7LFD_REVIEW.md.

2026-12-03 — 7L-F-D exacta autorizada/aplicada exclusivamente Preview, migración20261203223925. Job2 instalado inactivo, metadatos válidos y cero ejecuciones/ticks.9 accesos indebidos denegados; hashes de once tablas y funciones ajenas intactos; sin avisos nuevos de seguridad. Piloto web owner en Test Limite Org aprobado17:42 America/Guayaquil. Sin delegación ni activación. Evidencia GEOFIELD_AUTOMATION_STAGE7LFD_APPLIED.json. Siguiente: piloto de activación temporal con autorización específica; identidad/timeouts reales de Preview todavía no acreditados.

2026-12-03 — Preparado primer piloto de infraestructura7L-F: activación del comando exacto sin control global ni delegación; cierre auxiliar cada5s tras resultado o plazo3min, más parada de recuperación.27 controles pg_cron real locales aprobados y entornos detenidos. Preview NO activado. Pendiente autorización específica de ACTIVATE_REVIEW.sql y STOP_REVIEW.sql; no equivale al piloto de página vacía del coordinador. Ver GEOFIELD_AUTOMATION_STAGE7LF_PILOT_INFRA.md.

2026-12-03 — Piloto real de infraestructura autorizado/completado: cron2 succeeded una vez17:54:00 America/Guayaquil,27.384ms; cierre automático job3 a17:54:02, ambos inactivos. Precondiciones de identidad/contexto/límites aceptadas por runner intacto; sin prueba de cancelación por timeout en Preview ni ejecución del coordinador de negocio. Cero ticks/delegación/admisiones/controles; hashes de13 tablas y funciones conservados, sin avisos nuevos. Piloto web owner confirma estado cerrado e historial vacío. Evidencia GEOFIELD_AUTOMATION_STAGE7LF_PILOT_INFRA_COMPLETED.json. Siguiente puerta: preparar página vacía del coordinador con delegación temporal específicamente autorizada.

2026-12-03 — Preparación previa del piloto de página vacía: 31 controles locales aprobados. La autorización y ejecución posteriores se documentan a continuación.

2026-12-03 — Piloto real de página vacía autorizado y completado exclusivamente en Test Limite Org de Preview mujwsfhkocsuuahlrssn. Ventana 21:55:29–21:58:29 America/Guayaquil; único ciclo aceptado a21:56:00, tick1c18b70d-bab6-49e9-8fff-2b92a036887d y ciclo2e34298b-8b6a-4027-bbd5-4f47cb979302 completed. Cero items, página examinada vacía y cero materializaciones. Cron principal run6443 succeeded en128.288ms; cierre auxiliar run6444 automático, sin parada manual. Jobs2/4 inactivos, control/admisión apagados, política18 sin delegado ni expiración y cero running. Conservados hashes de seis tablas de fuentes/efectos, funciones, recibos históricos, otras organizaciones y metadatos de jobs previos; cero avisos nuevos de seguridad. Sesión web propietaria verificó estado, historial y recuperación individual a21:59:36/41/51, con resultado Completada y cero programaciones. Evidencia workspace outputs/GEOFIELD_AUTOMATION_STAGE7LF_EMPTY_COMPLETED.json. No despachos, informes, cambios de reglas ni Production. Siguiente puerta: preparar piloto con candidata y presupuesto acotado; activación/materialización futuras no autorizadas por este piloto.


2026-12-10 — 4E-D Android: candidata Preview v26 preparada localmente, puente runtime sin token en JS, fichajes entrada/salida con UUID y cola durable, menú/shell offline, aislamiento de identidad. 90 pruebas Android y 105 web distintas aprobadas; APK mismo package/certificado que v25, parche baseline verificado. No publicada ni instalada; piloto físico pendiente, sin SQL nuevo. Ver GEOFIELD_SHIFTS_STAGE4ED_ANDROID_REVIEW.md. Costos con clientes reales y clasificación física GPS continúan diferidos.

2026-12-10 — 4E-D completada en Preview: commit8b9ff07 publicado, Android v26 instalado con reemplazo sin borrar datos. Piloto físico confirmado por usuario: entrada online, salida offline, cierre/reapertura sin red con mismo pendiente y sincronización a cero. Servidor: exactamente dos recibos sin ubicación, conservados intactos tras cancelar jornada de prueba v3. Ver GEOFIELD_SHIFTS_STAGE4ED_ANDROID_PILOT_COMPLETED.md. Costos comerciales y clasificación GPS física continúan diferidos.

2026-12-10 — 4F preparada localmente: consulta administrativa por jornada de recibos confirmados, avisos informativos de declaraciones y CSV ES/EN/FR con UTC/hora local. Conserva versiones del recibo y horas de recepción, no calcula horas trabajadas ni determina ausencias. Reutiliza API/RPC y permisos existentes; sin SQL nuevo ni APK. 67 pruebas focalizadas y build2699 aprobados; visual sintética revisada. Publicación y piloto autenticado con recibos existentes pendientes. Ver GEOFIELD_SHIFTS_STAGE4F_REVIEW.md.

2026-12-10 — 4F completada en Preview: consulta administrativa con sesión owner y descarga real CSV1743bytes/dos filas verificadas frente a los recibos Android existentes. UTC/hora local y versión histórica correctas; sin fichajes nuevos ni mutaciones. Ver GEOFIELD_SHIFTS_STAGE4F_PILOT_COMPLETED.md. Siguiente pendiente funcional de jornadas: revisión explícita y auditada de declaraciones/excepciones, sin equiparar GPS o fichajes con horas trabajadas. Rediseño integral de Inicio/módulos y PDFs aplazado hasta cerrar plan maestro.

2026-12-10 — 4G-A preparada: base cerrada de revisiones administrativas append-only, motivos y fuente congelada, cadena secuencial con hashes e historial inmutable.45 controles PostgreSQL locales sin red aprobados incluidas dos revisiones concurrentes y reversión protegida. Tabla nueva ausente remotamente;4 jornadas/4 fichajes conservados. SQL NO aplicado, pendiente autorización exacta GEOFIELD_SHIFTS_STAGE4GA_REVIEW.sql SHA256b26166bf4ffed1e259b1d5dac38e1f38b99c8c4fb9657cdaedce15d90ad83d6e. API idempotente/conflictos4G-B e interfaz/piloto4G-C pendientes. Sin asistencia automática, GPS, APK, Producción o cambios económicos.

2026-12-10 — 4G-A exacta autorizada y aplicada solo en Preview mujwsfhkocsuuahlrssn, migración20261211031053. Tabla vacía/RLS/cero políticas,3 triggers y2 helpers invoker privados verificados.21 denegaciones remotas y snapshot/cadena/inmutabilidad/tracker verificados en transacción revertida.0 revisiones persistidas;4 jornadas/4 fichajes y hashes intactos. Siguiente4G-B RPC/API idempotente y conflictos de revisión/fuente. Sin nueva interfaz ni APK/Producción. Ver GEOFIELD_SHIFTS_STAGE4GA_APPLIED.md.

2026-12-10 — 4G-B preparada: GET/POST administrativo Preview, dos RPC service_role y helper invoker privado, UUID/replay/recuperación con permisos vigentes, conflictos revisión/fuente y cadena inmutable.44 controles SQL locales incluidas dos carreras,3 respuestas PostgreSQL→validador real y136 pruebas API/regresión aprobados; build2699. SQL NO aplicado ni API publicada; SHA2568eaf7f3970244d3e7ac17cfc7134818c67a0ab95103d5845163288669fdc8eed.0 revisiones/4 jornadas/4 fichajes remotos intactos. Interfaz/piloto4G-C pendiente. Ver GEOFIELD_SHIFTS_STAGE4GB_REVIEW.md.

2026-12-10 — 4G-B exacta autorizada/aplicada exclusivamente Preview, migración20261211032503; commitbb966a5 publicado y Ready.22 denegaciones reales y RPC service_role/replay/recuperación/conflictos revisados en transacción revertida,0 revisiones finales.4 jornadas/4 fichajes y hashes intactos, asesores sin cambios. HTTP anónimo401/runtime403/método405 y no-store correctos. Siguiente4G-C interfaz y piloto con sesión administrativa real, sin certificar asistencia ni horas trabajadas. Ver GEOFIELD_SHIFTS_STAGE4GB_APPLIED.md.

2026-12-10 — 4G-C preparada localmente: UI administrativa ES/EN/FR con motivo/confirmación, fuente/historial, IndexedDB durable por identidad, recuperación UUID y conservación de comandos/recibos al cerrar sesión.90 pruebas/build2704 aprobados; confirmación revisada con fixture sintético. Sin SQL nuevo, API4GB ya disponible. Publicación y piloto concreto de dos revisiones de prueba sobre jornada Android cancelada pendientes. Ver GEOFIELD_SHIFTS_STAGE4GC_REVIEW.md.

2026-12-10 — 4G-C autorizada/publicada como86d3414 y piloto owner real completado en Test Limite Org Preview. Motivo obligatorio/confirmación, revisión1 Solicitar aclaración, recarga sin duplicado y revisión2 Reabrir comprobados;2 revisiones auditables y0 pendientes. Ambas snapshots con2 recibos y mismahuella; jornada cancelada y hashes de4 jornadas/4 fichajes intactos. Sin SQL nuevo/ubicación/APK/Producción. Ver GEOFIELD_SHIFTS_STAGE4GC_PILOT_COMPLETED.md.

2026-12-10 — 3D-A preparada: base cerrada de versiones inmutables de geocercas, sin backfill, hooks vivos ni cambios al mapa.50 comprobaciones PostgreSQL/PostGIS locales aprobadas, incluida concurrencia y denegación de roles. SQL no aplicado; autorización exacta pendiente. La historia anterior a la primera observación sigue desconocida. Ver GEOFIELD_COVERAGE_STAGE3DA_REVIEW.md.

2026-12-10 — SQL 3D-A exacto autorizado y aplicado exclusivamente Preview, migración20261211040137. Tabla vacía/RLS/cero políticas, tres triggers y helpers privados verificados;18 denegaciones efectivas,15 geocercas con huella intacta y30.411 posiciones conservadas. WARN sin cambios;INFO tabla cerrada106→107. Sin backfill/API/mapa histórico nuevo ni Producción. Siguiente integración de escritura histórica. Ver GEOFIELD_COVERAGE_STAGE3DA_APPLIED.md.

2026-12-10 — 3D-B preparada: baseline observado y hooks transaccionales de geofences cubren CRUD directo y puente geocercas. Corrección puntual de referencias PostGIS en tres funciones antiguas, cuerpos protegidos contra deriva; actor JWT o desconocido para servidor, parada conserva historia/frontera.57 comprobaciones PostgreSQL/PostGIS locales aprobadas. SQL no aplicado ni publicado; requiere autorización exacta. Preflight15 geocercas compatibles/0 versiones. Ver GEOFIELD_COVERAGE_STAGE3DB_REVIEW.md.

2026-12-10 — SQL 3D-B exacto autorizado y aplicado solo Preview, migración20261211041716.15 observaciones iniciales coinciden con las15 geocercas intactas; captura activa y helpers PostGIS cualificados. Piloto de escritura service_role/conversión/versionado revertido,12 accesos directos denegados; historial final15 y30.411 posiciones conservados. Sin publicación web/Producción ni parada. Lectura/mapa histórico siguiente. Ver GEOFIELD_COVERAGE_STAGE3DB_APPLIED.md.

2026-12-11 — 3D-C preparada: RPC cerrada de lectura, GET Coverage autenticado y mapa histórico separado ES/EN/FR. Catálogo conserva bajas; antes de primera observación o tras parada devuelve desconocido sin geometría sustitutiva.79 pruebas HTTP/UI/SDK/regresión,35 comprobaciones PostgreSQL/PostGIS y build2707 aprobados; revisión visual simulada conocida/desconocida/baja. SQL SHA25691ebbda351ce3222d2e8320f2e98ce8a2b035735486cc14183414922330a456c no aplicado; publicación/piloto administrativo pendientes. No recalcula GPS con asignaciones históricas ni estima trabajo. Ver GEOFIELD_COVERAGE_STAGE3DC_REVIEW.md.

2026-12-11 — SQL 3D-C exacto autorizado/aplicado Preview, migración20261211142309; commitc650760 publicado, despliegue READY. Piloto owner real en Test Limite Org: catálogoA/B, versión1 deB visible y consulta anterior desconocida sin reemplazo; vista conocida restaurada.15 versiones/15 geocercas y sus hashes intactos,30.411 posiciones conservadas, asesores sin cambios. Sin escrituras de prueba/ubicación/Producción. La geometría histórica no recalcula GPS ni asignaciones históricas. Ver GEOFIELD_COVERAGE_STAGE3DC_PILOT_COMPLETED.md.

2026-12-11 — 3E preparada: selector de actividad asignada actual en Cobertura, fuente GPS completa antes de filtrar, relectura de metadatos por organización y conflicto ante cambios. Calidad/movimiento/cuadrícula recalculados solo para selección; recepciones desconocidas base no se atribuyen a actividad.102 pruebas distintas y build2708 aprobados; visual simulada Conducir2/Caminar1/Todas3. Sin SQL nuevo ni permisos/APK/escrituras remotas. Publicación/piloto autenticado pendientes. No acredita labor ejecutada ni actividad/cuadrilla histórica. Ver GEOFIELD_COVERAGE_STAGE3E_REVIEW.md.

2026-12-11 — 3E autorizada/publicada como fbf1cf5, READY. Piloto owner Test Limite Org completado con datos existentes: Todas83/78 aceptados, Caminar83/78, Corte0 y83 de otras actividades; cuadrícula14/14/0. Huellas de actividades/asignaciones/geocercas/historial y30.411 posiciones intactas. Sin SQL/ubicación/APK/Producción. Alcance actual, sin acreditar labor ni atribución histórica. Ver GEOFIELD_COVERAGE_STAGE3E_PILOT_COMPLETED.md.

2026-12-11 — 3F preparada: resumen CSV del análisis completo de Cobertura, filtros y corte UTC/local, calidad/exclusiones, actividad actual y cuadrícula. Sin nueva consulta ni coordenadas/trayectorias.31 pruebas y build2709 aprobados. Sin SQL ni escrituras remotas; publicación y piloto de descarga pendientes. Ver GEOFIELD_COVERAGE_STAGE3F_REVIEW.md.

2026-12-11 — 3F autorizada/publicada como48b29ba, READY. Piloto owner Test Limite Org: descarga real Todas y Caminar,83 recibidos/78 aceptados/5 excluidos/14 celdas. CSV analizados35/43 filas, UTF-8 BOM, UTC/local y alcance actual verificados; originales privados en outputs. Sin SQL, ubicación nueva ni escrituras de origen/Producción. Ver GEOFIELD_COVERAGE_STAGE3F_PILOT_COMPLETED.md.

2026-12-11 — 3G-A preparada: base cerrada de versiones observadas de asignaciones, referencias legacy/directas separadas, cadena/hora/hash de servidor y rechazo de cambios/borrados.66 comprobaciones PostgreSQL17.6 locales sin red, incluidas dos carreras y21 denegaciones. Sin baseline, hooks vivos, lector, UI ni SQL remoto.47 asignaciones/15 versiones de geocerca/30.411 posiciones intactas. SQL SHA256735b82c65c8caac07685fef8a9e9a8879af7a0810f1a2fe943f82578eed05bbe; autorización exacta pendiente. Ver GEOFIELD_COVERAGE_STAGE3GA_REVIEW.md.

2026-12-11 — SQL3G-A exacto autorizado/aplicado exclusivamente Preview, migración20261211150915. Tabla vacía/RLS/cero políticas,3 triggers y2 invoker cerrados verificados;21 denegaciones reales y prueba sintética de cadena/inmutabilidad completamente revertida.47 asignaciones/15 versiones de geocerca/30.411 posiciones y huellas intactas. INFO tabla cerrada108→109;WARN sin cambios. Sin hooks vivos/baseline/mapa/publicación/Producción. Siguiente3G-B integración de captura. Ver GEOFIELD_COVERAGE_STAGE3GA_APPLIED.md.

2026-12-11 — 3G-B preparada: baseline observado y captura transaccional de asignaciones/actividad/vínculo personal-user, cascadas y marcas de baja, guardia común READ COMMITTED y parada sin perder versiones.62 comprobaciones PostgreSQL17.6 locales, fuentes sintéticas intactas, dos carreras y espera acotada.47 asignaciones remotas compatibles/0 versiones. Sin SQL remoto, lector ni publicación. SHA256f5d9f17e551976990f2bd47429750ca302edbfb4358c0d3c73a69cf429859936; autorización exacta pendiente. Ver GEOFIELD_COVERAGE_STAGE3GB_REVIEW.md.

2026-12-11 — SQL3G-B exacto autorizado/aplicado exclusivamente Preview, migración20261211152413. Captura activa10:24:13 America/Guayaquil,47 observaciones iniciales coinciden con47 fuentes;6 triggers y helpers cerrados verificados. Piloto sintético5 versiones/cadena/dependencias/baja e18 denegaciones completamente revertido; final47. Fuentes y triggers heredados con huellas intactas,30.411 posiciones conservadas. INFO activation cerrada109→110,WARN sin cambios. Sin lector/mapa/publicación/Producción. Siguiente3G-C lectura histórica. Ver GEOFIELD_COVERAGE_STAGE3GB_APPLIED.md.

2026-12-11 — 3G-C preparada: RPC de lectura cerrada/servicio, API administrativa y panel ES/EN/FR de versiones observadas de asignación. Desconocidos sin sustitución actual, bajas y18 campos guardados; no recalcula GPS.87 pruebas distintas y build2712;35 controles SQL PostgreSQL17.5 WASM (Docker/WSL no arrancó), visual sintética revisada. Sin SQL remoto/publicación. SHA256c25ac768f83769ab4039bf4784c63f2aaca2c2c70be8c3a869d063d1c4b3cb3d; archivo/commit/piloto real pendientes de autorización. Ver GEOFIELD_COVERAGE_STAGE3GC_REVIEW.md.

2026-12-11 — SQL3G-C exacto autorizado/aplicado Preview, migración20261211210542; commit6116e5b publicado/READY. RPC conocida/desconocida y3 denegaciones reales verificadas. Piloto owner Test Limite Org:4 asignaciones, Caminar versión1 conocida, fecha anterior desconocida sin datos sustitutos, vista conocida restaurada.47 versiones/30.411 posiciones y huellas de fuentes/historial/activación intactas; asesores sin cambios. Sin escrituras de prueba/ubicación/APK/Producción. No recalcula GPS histórico. Ver GEOFIELD_COVERAGE_STAGE3GC_PILOT_COMPLETED.md.

2026-12-11 — 3H-A preparada: captura cerrada de source_geocerca_id y created_at usado para prioridad de ruta, baseline no retroactivo, versiones/bajas y parada conservadora independiente.65 controles PostgreSQL17.5 WASM, sin prueba de carrera nativa/PostGIS real (Docker/WSL no arrancó). Preflight15 geofences/9 vínculos compatibles,15 geometrías/47 asignaciones históricas/30.411 posiciones intactas. Sin lector, mapa ni SQL remoto. SHA2563a4e82090744cf2f84ba9c17ac5ca204b25b9195966134c2455c28c393d1690a; autorización exacta pendiente. Ver GEOFIELD_COVERAGE_STAGE3HA_REVIEW.md.

2026-12-11 — SQL3H-A exacto autorizado/aplicado Preview, migración20261211212046. Captura activa16:20:46 America/Guayaquil,15 observaciones iniciales coinciden con15 fuentes (9 vínculos/6 nulos). Dos versiones temporales de prioridad/restitución, referencia cruzada y21 denegaciones verificadas en transacción revertida; final15. Huellas de fuentes/historial/triggers anteriores intactas y30.411 posiciones conservadas. INFO tablas cerradas110→112,WARN sin cambios. Sin relink positivo remoto (Test Limite Org sin geocercas de origen), carrera nativa, lector, mapa o Producción. Siguiente3H-B lectura/composición. Ver GEOFIELD_COVERAGE_STAGE3HA_APPLIED.md.

2026-12-11 — 3H-B preparada: RPC cerrada del puente y composición de asignación/referencias/geometrías en una sola instantánea; API web administrativa con identidad revalidada y sin sustitución actual. 168 pruebas/regresión, 33 controles PostgreSQL17.5 WASM y build2712 aprobados; PostGIS nativo pendiente. Sin SQL remoto/publicación/interfaz nueva. SHA256 edd60f32653ff5ff249421bc965e5f325d95c48d46bb7f7f701a309d1143947a. Autorización exacta pendiente; interfaz compuesta3H-C posterior. Ver GEOFIELD_COVERAGE_STAGE3HB_REVIEW.md.

2026-12-11 — SQL3H-B exacto aplicado Preview, migración20261211213929; aced7bb publicado/READY. Composición nativa conocida/desconocida y permisos verificados con datos existentes;47/15/15 versiones conservadas. API sin sesión401. Piloto HTTP con sesión real pendiente: Chrome no conectado a CUA; no se declara completo. Ver GEOFIELD_COVERAGE_STAGE3HB_APPLIED.md.

2026-12-11 — 3H-B cerrada: piloto HTTP con sesión owner real en Test Limite Org, usando ventana nativa Chrome/cliente publicado existente. Cinco GET: composición complete con B, asignación y puente anteriores unknown, origen nulo known, UUID inexistente404; todos no-store.47/15/15 versiones conservadas, sin ubicación ni escrituras de negocio. Siguiente3H-C interfaz compuesta y mapa. Ver GEOFIELD_COVERAGE_STAGE3HB_PILOT_COMPLETED.md.

2026-12-11 — 3H-C preparada: interfaz ES/EN/FR de composición histórica, candidatas/versiones y mapa solo para fuentes completas; estados parciales/desconocidos explícitos, cancelación y aislamiento de identidad.143 pruebas/8 archivos y build2716 aprobados; visual sintética revisada. Sin SQL nuevo/publicación/APK/Producción. Pendientes autorización de commit y piloto real de lectura en Test Limite Org. Ver GEOFIELD_COVERAGE_STAGE3HC_REVIEW.md.

2026-12-11 — 3H-C completada Preview:9914d2d publicado/READY, piloto owner Test Limite Org mediante interfaz Chrome. Caminar16:30 muestra geometría histórica B; fecha anterior desconocida sin mapa; fecha/selección/cierre limpian resultados; conocido restaurado.47/15/15 versiones conservadas; sin SQL nuevo/escrituras/ubicación/APK/Producción. Ver GEOFIELD_COVERAGE_STAGE3HC_PILOT_COMPLETED.md.

2026-12-11 — Siguiente pendiente funcional:3I-A preparada para diagnóstico histórico de una observación GPS. Lector cerrado de servicio, fechas declaradas explícitas, versiones guardadas/huella, calidad y estados resolved/ambiguous/unmatched/unknown/excluded; sin ruta actual ni ganadora arbitraria.47 controles PostgreSQL17.5 WASM,161 pruebas JS y5 primitivas espaciales PostGIS de solo lectura aprobados. Función nueva ausente remota; sin SQL aplicado/API/interfaz/publicación. SHA256 ba6d9baeb42de6fea8e4b14a2e44e563009d8bafdf4c3e287f28a61c45daab96. Siguiente3I-B API tras autorización exacta. Ver GEOFIELD_COVERAGE_STAGE3IA_REVIEW.md.

2026-12-11 — SQL3I-A exacto autorizado/aplicado Preview, migración20261211220955. Permisos/claim y exclusión por precisión nativos verificados;3 respuestas reales unknown pasan validador. Test Limite Org sin GPS posterior a la base histórica: no caso positivo nativo ni backfill. Huellas de fuentes/historial/ruta intactas, asesores iguales sin timestamps de recogida. Sin publicación/API/UI/APK/Producción. Siguiente3I-B HTTP autenticado. Ver GEOFIELD_COVERAGE_STAGE3IA_APPLIED.md.

2026-12-11 — Continuación solicitada:3I-B preparada, GET position_attribution en Coverage con actor/organización vigentes, validación estricta, relectura por UUID/huella opcional,409 si cambia fila y bloqueo runtime.207 pruebas distintas/6 archivos y sintaxis Node aprobados; sin SQL nuevo/interfaz/publicación. API/piloto real pendientes de autorización de commit. Test Limite Org sin muestra positiva posterior a captura; no se afirma resolved nativo. Siguiente3I-C inspección visual. Ver GEOFIELD_COVERAGE_STAGE3IB_REVIEW.md.

2026-12-11 — 3I-B publicada como c978606/READY y piloto HTTP owner Test Limite Org completado:200 unknown, reconsulta con misma huella200, huella distinta409, precisión1m excluded200, UUID ausente404 y anónimo401; todos no-store.47/15/15 versiones conservadas, sin SQL nuevo/escrituras/ubicación/APK/Producción. Resolved nativo positivo sigue pendiente por ausencia de GPS posterior a historia. Siguiente3I-C interfaz de inspección. Ver GEOFIELD_COVERAGE_STAGE3IB_PILOT_COMPLETED.md.

2026-12-11 — 3I-C preparada: inspección ES/EN/FR desde clic de punto o lista paginada de aceptados, diagnóstico histórico independiente, fuentes/horas locales/estados, huella en reconsulta y conflicto sin sustitución, cancelación/aislamiento.132 pruebas/9 archivos y build2719 aprobados; visual sintética revisada. Sin SQL nuevo/publicación/APK/Producción. Pendientes autorización del commit y piloto de lectura Test Limite Org; resolved real posterior a historia aún sin muestra. Ver GEOFIELD_COVERAGE_STAGE3IC_REVIEW.md.

2026-12-11 — 3I-C completada Preview: f7c0825 publicado/READY; piloto administrativo Test Limite Org por lista y clic real de mapa, unknown explícito, reconsulta con misma huella, exclusión a1m y limpieza/restauración de filtros.47/15/15 versiones conservadas. Sin escrituras de negocio ni ubicación nueva. Resolved nativo posterior a historia sigue sin muestra. Ver GEOFIELD_COVERAGE_STAGE3IC_PILOT_COMPLETED.md.

2026-12-11 — Siguiente pendiente funcional:3J-A preparada, lectura histórica por persona/intervalo24h, páginas1–10 en orden descendente, corte de recepción y cinco estados sin descarte silencioso.55 controles PostgreSQL17.5 WASM y80 pruebas JS de regresión aprobados; EXPLAIN selección usa índice existente, no mide lector completo nativo. Sin SQL remoto/publicación/API nueva. SHA256 cbf65b7acc03dff17ea792dc71ee590044838bd455536939b011095969ae8c4e. Requiere autorización exacta; luego3J-B HTTP y3J-C interfaz. No snapshot entre páginas, cuadrilla actual ni trabajo certificado. Ver GEOFIELD_COVERAGE_STAGE3JA_REVIEW.md.

2026-12-11 — SQL3J-A exacto autorizado/aplicado exclusivamente Preview, migración20261212033506. Dos páginas reales sin duplicados/corte conservado, precisión1m excluded, página vacía y seis denegaciones verificadas; seis diagnósticos pasan contrato real.47/15/15 versiones y huellas intactas, asesores sin cambios. Sin push, escrituras de negocio, ubicación o APK. Siguiente3J-B HTTP autenticado; interfaz3J-C pendiente. Ver GEOFIELD_COVERAGE_STAGE3JA_APPLIED.md.

2026-12-11 — 3J-B preparada: GET attribution_page autenticado, contrato cerrado, cursor HMAC ligado a cuenta/org/persona/ventana/calidad/límite y caducidad15min sin extensión. Una RPC por página, microsegundos/corte conservados, revalidación de permisos, plazo25s/cancelación y bloqueo por identidad.338 pruebas/9 archivos,11 escenarios HTTP→SQL local y4 páginas nativas guardadas validadas; build2719 aprobado. Sin SQL nuevo, push, ubicación o APK. Publicación exacta y piloto autenticado pendientes; interfaz3J-C posterior. Ver GEOFIELD_COVERAGE_STAGE3JB_REVIEW.md.

2026-12-11 — 3J-B publicada bebf9b9/READY y piloto HTTP owner Test Limite Org completado: primera/segunda página200 sin duplicados/corte conservado, precisión1m excluded200, filtro cambiado y firma alterada400, anónimo401, persona ausente200/vacía; todos no-store.47/15/15 y huellas históricas intactas. Sin SQL nuevo/escrituras/ubicación/APK/Producción. Siguiente3J-C interfaz y piloto; resolved real posterior a historia sin muestra. Ver GEOFIELD_COVERAGE_STAGE3JB_PILOT_COMPLETED.md.

2026-12-11 — 3J-C preparada: panel ES/EN/FR por persona/período, paginación explícita hacia adelante, resumen exclusivo de página, estados/fuentes/horas locales y validación HTTP. Cursor/reintento en memoria, cancelación/aislamiento, duplicados entre páginas detectados y sin reinicio silencioso.222 pruebas/11 archivos (52 nuevas), build2723 y visual sintética local aprobados. Sin SQL nuevo/push/ubicación/APK. Autorización exacta de commit y piloto real Test Limite Org pendientes. Ver GEOFIELD_COVERAGE_STAGE3JC_REVIEW.md.

2026-12-11 — 3J-C publicada2a20aff/READY y piloto UI owner Test Limite Org completado: páginas1/2 con cuatro UUID distintos y corte mostrado conservado; fuentes/horas locales, independencia del mapa, error rojo y exclusión1m verificados. Cierre/reapertura limpia; primera página50m restaurada.47/15/15 y huellas intactas, sin SQL/escrituras/ubicación/APK/Producción. Resolved nativo posterior a historia sin muestra; agrupación histórica por equipo pendiente. Ver GEOFIELD_COVERAGE_STAGE3JC_PILOT_COMPLETED.md.

2026-12-11 — Siguiente pendiente funcional por equipo:3K-A preparada, fundación cerrada de versiones observadas de pertenencias/cuadrilla/identidad de usuario. Sin hooks/baseline/activación/lector; no retroactividad ni cambio de atribución fijada en órdenes.77 controles PostgreSQL17.5 WASM aprobados; Docker no arranca, concurrencia nativa pendiente antes de capturar. Preflight2 cuadrillas/2 pertenencias/1 vínculo compatibles,47/15/15 conservados. SQL SHA256 7b7dba4d3394356eb03dbf16a85a3267294bbde42cb69a4d64062824dfe7d2b1. Sin SQL remoto/push/API/UI/APK. Autorización exacta pendiente; siguiente3K-B captura transaccional y parada. Ver GEOFIELD_COVERAGE_STAGE3KA_REVIEW.md.

2026-12-11 — SQL3K-A exacto autorizado/aplicado únicamente Preview, migración20261212045139. Tabla vacía/RLS/cero políticas/tres triggers y funciones privadas invoker verificados;21 accesos directos denegados en transacción revertida.2 cuadrillas/2 pertenencias/1 vínculo y47/15/15 versiones, huellas y triggers de fuentes idénticos;32.418 GPS conservados. Solo INFO esperado RLS sin políticas112→113. Sin baseline/hooks/captura/publicación/API/UI/APK/Producción. Concurrencia nativa pendiente antes de activar3K-B. Ver GEOFIELD_COVERAGE_STAGE3KA_APPLIED.md.

2026-12-12 — 3K-B preparada: baseline observado y captura transaccional de pertenencias/nombre-estado de cuadrilla/personal.user_id, seis triggers, orden de bloqueo compatible3G-B, fanout acotado y parada conservadora independiente.69 controles PostgreSQL17.12 nativo aprobados, incluidas seis situaciones concurrentes, fanout2.001/reversión y preservación de comportamiento en referencias ausentes. Instancia portátil local detenida/bases sintéticas eliminadas. Preview0 versiones/activación ausente,2/2/1 fuentes y47/15/15 intactos. SQL SHA256 10650283fe430f22b9e6b1d8e97ee328edf84c86c16ae4e2bf94b59b4a81018a NO aplicado; su autorización instalará y activará captura. Parada SHA256 6ba917a42698f9ef21edfb70bf6d97e1e763c36b086920f8b116efb91f12f3e5 preparada/no ejecutada. Sin push/API/UI/APK/Producción. Ver GEOFIELD_COVERAGE_STAGE3KB_REVIEW.md.

2026-12-12 — SQL3K-B exacto autorizado/aplicado exclusivamente Preview, migración20261212051709. Captura activa00:17:09 America/Guayaquil, baseline2 coincide con2 fuentes, seis triggers.15 accesos directos a activación/30 permisos de helpers/3 USAGE denegados; RLS/cero políticas.2/2/1 fuentes,47/15/15 versiones, huellas y triggers anteriores intactos. Solo INFO esperado113→114.69 controles nativos previos conservados; sin mutaciones de prueba remotas, parada, push/API/UI/APK/Producción. Siguiente3K-C lectura y composición por cuadrilla. Ver GEOFIELD_COVERAGE_STAGE3KB_APPLIED.md.


2026-12-12 — 3K-C preparada: tres lectores cerrados de pertenencia observada, composición independiente GPS/cuadrilla, desconocidos/ambigüedad/contradicción sin ganador arbitrario.25 controles nativos (stub GPS) y16 de cadena real WASM (fixture espacial rectangular), fuentes sintéticas; no prueba nativa PostGIS completa. SQL SHA256 3d8516632ee968f05e496d31df37643a8a145cc987c9accbac7dd9b1ac1d3207. No aplicado/push/API/UI/APK/Producción. Pendiente autorización exacta y verificación Preview; después API autenticada. Ver GEOFIELD_COVERAGE_STAGE3KC_REVIEW.md.


2026-12-12 — SQL3K-C exacto autorizado/aplicado Preview, migración20261212053235. Tres lectores de servicio verificados; catálogo2 y detalles known, pertenencia actual resolved, composición GPS anterior unknown explícito. Tres rechazos42501, ACL/configuración verificadas. Dos versiones/huellas de cuadrillas y pertenencias/32.418 GPS/captura activa conservados; asesores iguales. Sin escrituras de negocio/push/API/UI/APK/Producción. Siguiente3K-D API HTTP autenticada. Ver GEOFIELD_COVERAGE_STAGE3KC_APPLIED.md.


2026-12-12 — 3K-D preparada: cuatro modos GET coverage para catálogo/detalle de pertenencias, contexto de usuario y composición GPS/cuadrilla. Contratos estrictos, microsegundos/bigint, reautorización mismo actor, límites/cancelación/deadline y huella opcional409.352 pruebas/8 archivos (99 nuevas) y5 contratos reales guardados aprobados. Sin SQL nuevo/push/UI/APK/Producción. Pendiente publicación autorizada y piloto HTTP administrativo solo lectura Test Limite Org. Ver GEOFIELD_COVERAGE_STAGE3KD_REVIEW.md.


2026-12-12 — 3K-D completada Preview:45be5dc publicado/READY, status Vercel success; piloto HTTP owner Test Limite Org nueve casos:catálogo/detalle/contexto usuario/composición/exclusión200, conflicto409, solicitud400,ausencia404,anónimo401; todos no-store. Dos versiones/huellas/32.418 GPS/captura activa intactos, sin ubicación o escrituras. Sin SQL/APK/Producción. Siguiente3K-E interfaz histórica por cuadrilla. Ver GEOFIELD_COVERAGE_STAGE3KD_PILOT_COMPLETED.md.


2026-12-12 — 3K-E preparada: panel ES/EN/FR independiente en cobertura, persona/fecha, catálogo/detalle de pertenencias y contexto GPS existente; fechas locales, versiones/fuentes, candidatas agrupadas y desconocidos explícitos, reconsulta con huella y cancelación/aislamiento.172 pruebas/8 archivos (25 nuevas), build2727 y visual sintética escritorio/390px aprobados. Sin SQL/push/ubicación/APK/Producción. Pendiente autorización de commit y piloto real solo lectura Test Limite Org. Ver GEOFIELD_COVERAGE_STAGE3KE_REVIEW.md.


2026-12-12 — 3K-E completada Preview:5b0d6ab publicado/READY, piloto UI Chrome owner Test Limite Org. Persona actual resolved, fecha anterior unknown, catálogo2/detalle knownv1, composición GPS anterior unknown, reconsulta/precisión1m excluded, error rojo y limpieza por filtros/cierre. Dos versiones/huellas/32.418 GPS/captura activa intactos, sin ubicación nueva/SQL/APK/Producción. Positivo GPS posterior a historia aún pendiente por falta de muestra; continuar plan maestro. Ver GEOFIELD_COVERAGE_STAGE3KE_PILOT_COMPLETED.md.


2026-12-12 — Continuación funcional3K-F preparada: CSV local del contexto histórico mostrado, tres consultas, versiones/huellas/UTC+local/desconocidos conservados sin coordenadas ni nueva API. ES/EN/FR, BOM/comillas/CRLF y neutralización de fórmulas/bigint largo.128 pruebas/6 archivos (26 nuevas), build2728 aprobados. Sin SQL/push/APK/Producción. Pendiente autorización de commit y descarga real en Test Limite Org. Costos comerciales/piloto físico siguen diferidos. Ver GEOFIELD_COVERAGE_STAGE3KF_REVIEW.md.


2026-12-12 — 3K-F completada Preview:700106f publicado/READY; piloto UI owner Test Limite Org descargó CSV real2622bytes/47filas,11 controles de contenido aprobados, estado/versiones/huellas/local/NULL conservados sin coordenadas. SHA2565a99f6ce7833b73323570a3ed7947569800eb4090f70d44e3cf9270e321b8dbf. Dos versiones/huellas/32.418 GPS/captura activa intactos. Sin ubicación nueva/SQL/APK/Producción. Ver GEOFIELD_COVERAGE_STAGE3KF_PILOT_COMPLETED.md.


2026-12-12 — Retomado pendiente funcional de Fase6:6E plantillas de consulta locales preparadas. Selección/agrupación/período fijo, IndexedDB por cuenta/org, límite20 transaccional, carga completa contra catálogo y nueva consulta explícita. Sin resultados/tokens/red automática; conservación logout advertida.69 pruebas/6 archivos (29 nuevas), build2732 y visual sintética aprobados. Sin SQL/API nueva/push/APK/Producción. Pendiente autorización de commit y piloto local de plantilla en Test Limite Org. Costos/pilotos físicos diferidos. Ver GEOFIELD_PRODUCTIVITY_STAGE6E_REVIEW.md.


2026-12-12 — 6E completada Preview:54d9b01 publicado/READY; piloto UI Chrome owner Test Limite Org guardó plantilla local de orden1E/agrupacióncrew, conservó tras recarga y recuperó filtros completos sin informe automático. Eliminación específica autorizada confirmada y ausencia tras nueva recarga; sin plantilla piloto remanente. Sin SQL/ubicación/escrituras de negocio/APK/Producción.69 pruebas locales previas; límites de alcance y siguientes comparaciones/plantillas compartidas registrados. Ver GEOFIELD_PRODUCTIVITY_STAGE6E_PILOT_COMPLETED.md.


2026-12-12 — 6F preparada: comparación por períodos A/B no solapados con un solo RPC de fuente6B y reautorización de actor. Decimales exactos/diferencias firmadas por unidad y agrupación, porcentaje de aprobado nulo con basecero, versiones comunes. UI ES/EN/FR, fechas locales, cancelación/identidad, métricas intercambiables sin red; revisión actual, no histórica al cierre.140 pruebas/6 archivos (51 nuevas), build2735 y fixture visual sintético aprobados. Sin SQL/push/APK/Producción. Pendiente autorización de commit y piloto solo lectura Test Limite Org, sin ubicación. Ver GEOFIELD_PRODUCTIVITY_STAGE6F_REVIEW.md.


2026-12-12 — 6F completada Preview:8fa9d39 publicado/READY; piloto UI owner Test Limite Org verificóA0/B2y1 sin porcentaje sobrecero; inverso2y1→0 con−100%; agrupacióncuadrilla histórica1/sinatribución2, cambio de métrica, limpieza de filtros, error rojo por solapamiento y restauración.6órdenes/5avances y huellas idénticos; sin ubicación/SQL/escrituras/APK/Producción. Ver GEOFIELD_PRODUCTIVITY_STAGE6F_PILOT_COMPLETED.md.


2026-12-12 — 6G preparada: CSV íntegro de comparación visible con cinco métricas A/B/delta, unidades/dimensiones, presencia, basecero nula, fuentes comunes yUTC/local; tiposcontext/source_order/quantity sin repetir versiones. Sin nueva consulta, protección de fórmulas y precisión.85 pruebas/5 archivos (25 nuevas), build2736 aprobados. Sin SQL/API nueva/push/APK/Producción. Pendiente autorización de commit y descarga real Test Limite Org sin ubicación. Ver GEOFIELD_PRODUCTIVITY_STAGE6G_REVIEW.md.


2026-12-12 — 6G completada Preview:58a734e publicado/READY; pilotoUI owner Test Limite Org descargó comparación realCSV5330bytes/38registros/18columnas, diez cantidades y dos fuentes.13 controles aprobados, deltas−2/−1 y−100%, períodosUTC/local/unidades/versiones conservados.6órdenes/5avances y huellas intactos; sin ubicación/SQL/escrituras/APK/Producción. Ver GEOFIELD_PRODUCTIVITY_STAGE6G_PILOT_COMPLETED.md.

2026-12-12 — 6H preparada: Excel de comparación con tres hojas de texto exacto y vista imprimible/PDF ES/EN/FR, sin nueva consulta. 75 pruebas/6 archivos, build Preview y lectura independiente XLSX aprobados; tres páginas PDF sintéticas revisadas. Pendiente autorización de publicación y piloto de descarga/apertura en Test Limite Org sin ubicación. Ver GEOFIELD_PRODUCTIVITY_STAGE6H_REVIEW.md.

2026-12-12 — 6H publicada dc5077c: descarga real XLSX 25591 bytes verificada independientemente (3 hojas,10 cantidades,2 fuentes,texto exacto). Vista imprimible real abierta y contenido verificado. Guardado PDF real pendiente manual por bloqueo de política del navegador en URL blob; sin ubicación ni escrituras de negocio. Ver GEOFIELD_PRODUCTIVITY_STAGE6H_PILOT.md.

2026-12-12 — 6H cerrada: usuario confirmó guardado y revisión PDF. 6I-A preparada: contrato y base cerrada/versionada de plantillas compartidas de productividad, sin resultados ni programación. 76 controles PostgreSQL WASM aprobados; concurrencia nativa pendiente antes de activar API. Sin SQL remoto/publicación/UI nueva. Ver GEOFIELD_PRODUCTIVITY_STAGE6IA_REVIEW.md.

2026-12-12 — 6I-A SQL exacto aplicado en Preview como 20261213000631: base vacía, RLS/sin políticas, privilegios y helpers cerrados verificados; 6 órdenes/5 avances y huellas intactos. Sin publicación/API/UI nueva. Siguiente 6I-B autenticación, idempotencia y conflictos con concurrencia nativa antes de habilitar escrituras. Ver GEOFIELD_PRODUCTIVITY_STAGE6IA_APPLIED.md.

2026-12-12 — 6I-B preparada: RPC y HTTP de plantillas compartidas, replay exacto/recuperación por operación, versiones esperadas, referencias completas y estados no utilizables. 177 pruebas JS/5 archivos y build Preview aprobados; 36 controles PostgreSQL nativo con carreras de versión/UUID/nombre/cupo/revocación e historial paginado aprobados; seis respuestas SQL verificadas con contrato JS. Sin SQL remoto/publicación/UI nueva. Pendiente autorización de SQL exacto y commit de entrega. Ver GEOFIELD_PRODUCTIVITY_STAGE6IB_REVIEW.md.

2026-12-12 — 6I-B aplicada en Preview como 20261213003152 y c0e1e53 publicado/Vercel success. RPC solo service_role; helpers/tabla cerrados, catálogo vacío y cinco denegaciones reales verificados. GET HTTP anónimo401/no-store; sin piloto HTTP administrativo positivo todavía. Fuentes6 órdenes/5 avances y huellas intactos. Siguiente6I-C interfaz y piloto con sesión real, sin ubicación. Ver GEOFIELD_PRODUCTIVITY_STAGE6IB_APPLIED.md.

2026-12-12 — 6I-C preparada: UI ES/EN/FR para plantillas compartidas, revisión create/update/retire, carga completa/fresca sin informe automático, cola local durable, recuperación GET antes de reintento y archivo conservado/consultable. 138 pruebas/8 archivos, build y visual Chrome sintética aprobados. Sin SQL nuevo/publicación/ubicación. Pendiente autorización del commit y piloto administrativo en Test Limite Org con una plantilla de prueba, conservando su historia. Ver GEOFIELD_PRODUCTIVITY_STAGE6IC_REVIEW.md.

2026-12-12 — 6I-C completada Preview:75932c7 publicado/Vercel success; sesión administrativa real Test Limite Org creó PILOTO6I-C, recuperó tras recarga/cargó filtros sin informe automático, actualizó y leyó v2 desde otra pestaña, retiró en v3 conservando tres versiones. Cadena/definición/actor/motivos verificados; cero pendientes de la UI, fuentes6 órdenes/5 avances y huellas intactos. Sin ubicación/SQL nuevo/Android/Producción. Ver GEOFIELD_PRODUCTIVITY_STAGE6IC_PILOT_COMPLETED.md.

2026-12-13 — 7M-A preparada: base cerrada de procedencia plantilla/solicitud y contrato de resumen CSV/XLSX. Sin API activa, cron ni publicación. Pendiente autorización SQL Preview; después 7M-B escritor atómico y recuperación con concurrencia nativa, y 7M-C interfaz/piloto manual. Ver GEOFIELD_AUTOMATION_STAGE7MA_REVIEW.md.

2026-12-13 — 7M-A aplicada en Preview como 20261213152000: base vacía y cerrada, RLS y helpers verificados; huellas de 9 trabajos/6 órdenes/3 revisiones intactas. Sin publicación ni ejecución. Siguiente 7M-B API atómica e idempotente. Ver GEOFIELD_AUTOMATION_STAGE7MA_APPLIED.md.

2026-12-13 — 7M-B preparada: dos RPC de servicio para solicitud+procedencia atómicas, replay exacto y recuperación propia con autorización vigente; contrato JS cruzado. 65 controles PostgreSQL nativo con concurrencia, 165 pruebas JS/4 archivos, seis validaciones SQL/JS y build aprobados. Sin SQL remoto ni publicación. Pendiente autorización exacta del SQL; siguiente 7M-C HTTP/interfaz y piloto manual. Ver GEOFIELD_AUTOMATION_STAGE7MB_REVIEW.md.

2026-12-13 — 7M-B aplicada Preview como 20261213153321: ambas RPC solo service_role, helper privado, tabla cerrada/vacía y huellas de trabajos/órdenes/plantillas/funciones previas intactas. Sin publicación ni solicitudes nuevas. Siguiente 7M-C HTTP/interfaz y piloto autenticado. Ver GEOFIELD_AUTOMATION_STAGE7MB_APPLIED.md.

2026-12-13 — 7M-C preparada: GET/POST autenticados y UI de revisión/solicitud desde plantilla, diario durable y recuperación propia original, ES/EN/FR. 127 pruebas/6 archivos y build aprobados; visual Chrome sintética verificada. Sin SQL nuevo ni publicación. Pendiente publicar commit de entrega y piloto en Test Limite Org: plantilla PILOTO7M-C, una solicitud, recarga/recuperación y retiro preservando historia; sin ejecutar informes ni ubicación. Ver GEOFIELD_AUTOMATION_STAGE7MC_REVIEW.md.

2026-12-13 — 7M-C completada en Preview: a54e32d publicado/Vercel success; piloto administrativo creó PILOTO7M-C, registró una solicitud con origen v1, recuperó tras recarga y tras retirar v2, conservando historia y sin duplicación. Fuentes y trabajos previos intactos; cero ejecuciones/artefactos/fuentes materializadas. Sin ubicación ni SQL nuevo. Ver GEOFIELD_AUTOMATION_STAGE7MC_PILOT_COMPLETED.md.

2026-12-13 — 7M-D preparada: RPC/GET de lectura y sección ES/EN/FR en historial central para consultar la plantilla/revisión original por cualquier gestor vigente. Legados sin vínculo explícitos, recuperación de operaciones ajenas sin cambios. 159 pruebas JS/React en cinco archivos, 29 controles PostgreSQL nativos, tres respuestas SQL/JS y build aprobados; visual Chrome sintética revisada. Sin SQL remoto ni publicación. Pendiente autorización exacta de SQL y commit para piloto solo lectura con registros existentes de Test Limite Org. Ver GEOFIELD_AUTOMATION_STAGE7MD_REVIEW.md.

2026-12-13 — 7M-D completada Preview: SQL20261213161021 y 2f0341a publicados/verificados; piloto administrativo de lectura central muestra origen v1 de PILOTO7M-C pese a retirada actual y ausencia explícita en legado. Diez solicitudes/un origen y huellas de plantillas/órdenes/avances intactos; sin generación ni ubicación. Otro gestor/revocación cubiertos por PostgreSQL local, no segunda cuenta web. Ver GEOFIELD_AUTOMATION_STAGE7MD_PILOT_COMPLETED.md.

2026-12-13 — 7N-A preparada: fundación cerrada de distribución interna de informes privados y acuse declarado separado; solo artefactos terminados y administradores de la misma organización, sin concesión de acceso. 48 controles PostgreSQL nativos (fuentes mínimas sintéticas, no ciclo real de archivo) y 129 pruebas JS/3 archivos aprobados. Sin SQL remoto, RPC/UI, publicación ni envíos. Pendiente autorización exacta; siguiente7N-B API atómica/idempotente y recuperación, después bandeja/piloto acotado. Costos comerciales, pruebas físicas y activación permanente continúan diferidos. Ver GEOFIELD_AUTOMATION_STAGE7NA_REVIEW.md.

2026-12-13 — 7N-A aplicada exclusivamente Preview como 20261213163247. Tablas vacías/cerradas, RLS, seis triggers y seis FK verificados; helpers invoker privados. Diez solicitudes/tres artefactos y huellas de ejecuciones intactos. Sin envíos, acuses, publicación ni API activa. Siguiente7N-B API transaccional e idempotente. Ver GEOFIELD_AUTOMATION_STAGE7NA_APPLIED.md.

2026-12-13 — 7N-B preparada: tres RPC de servicio para asignación interna, acuse declarado y recuperación propia, con replay inmutable, digest revisado y conflictos entre tipos/UUIDs. 64 controles PostgreSQL nativos (fuentes sintéticas), 121 pruebas JS/3 archivos y seis verificaciones SQL/JS aprobados. Sin SQL remoto, HTTP/UI, publicación o envíos reales. Pendiente autorización exacta; siguiente7N-C lectura/bandeja/API HTTP y piloto acotado. Ver GEOFIELD_AUTOMATION_STAGE7NB_REVIEW.md.

2026-12-13 — 7N-B aplicada exclusivamente Preview como 20261213203308: tres RPC solo service_role, helpers/tablas cerrados y recuperación negativa/denegación anon verificadas. Asignaciones/acuses0, diez solicitudes/tres artefactos y huellas de ejecuciones intactos. Sin publicación ni envíos. Siguiente7N-C bandeja/API HTTP/UI/cola y piloto acotado. Ver GEOFIELD_AUTOMATION_STAGE7NB_APPLIED.md.


## 2026-12-13 — 7N-C prepared locally

Internal report inbox, authenticated HTTP and reviewed assignment/declared-acknowledgement UI implemented. Current participant-only reads, 25-row pages, eligible manager recipients, durable command recovery and logout preservation. See GEOFIELD_AUTOMATION_STAGE7NC_REVIEW.md. New read SQL, Preview publication and authenticated self-assignment pilot remain pending authorization. No new reports, external sending or location. An acknowledgement does not prove reading/download.


## 2026-12-13 — 7N-C applied and positive pilot completed

Preview migration 20261213205621 and published afd56b3 verified. Self-assignment of an existing CSV and declared acknowledgement confirmed through authenticated Chrome. Inbox/sent detail, reload and recovery of both original receipts passed. Exactly one assignment/ack preserved; jobs, executions and artifacts unchanged. See GEOFIELD_AUTOMATION_STAGE7NC_APPLIED.md. No external sending or new reports.


## 2026-12-13 — 7N-D prepared: direct verified inbox download

Next functional gap after 7N-C: existing assigned files can be downloaded from inbox detail with fresh participant checks before/after bytes, exact manifest matching and existing physical SHA-256 verification. Explicit user action; no implicit acknowledgement or report execution. 116 tests and simulated Chrome narrow review pass. No SQL needed. Preview publication and real read/download-only pilot with the existing self-assignment pending. See GEOFIELD_AUTOMATION_STAGE7ND_REVIEW.md.


## 2026-12-13 — 7N-D completed in Preview

e38f707 published/Vercel success. Authenticated Test Limite Org owner downloaded the already-assigned CSV from inbox; physical 2041-byte file and exact SHA-256 independently verified. Assignment, declared acknowledgement, job, execution and artifact counts/fingerprints unchanged. No new business records, report generation or location. See GEOFIELD_AUTOMATION_STAGE7ND_PILOT_COMPLETED.md.


## 2026-12-13 — 7O-A prepared: review external CSV before import

After verified internal report distribution 7N-C/D, advance the master-plan integration gap with a bounded local CSV preflight in Productivity. Static template, UTF-8/quotes/delimiters, exact decimal quantities, offset-bearing declared dates, duplicate IDs and red errors per record; 256 KiB/500 records, no truncation. No API, database writes or uploads. Format validity explicitly does not verify order/unit references. 49 tests, build and synthetic local Chrome review passed. Publication and local-file authenticated Preview pilot pending. Actual idempotent audited import and provider-specific adapters remain pending. See GEOFIELD_INTEGRATIONS_STAGE7OA_REVIEW.md. Deferred physical/cost/permanent-activation/global-UX tasks unchanged.


## 2026-12-13 — 7O-A completed in Preview

067acf6 published/Vercel success. Authenticated Test Limite Org pilot verified exact physical header template, three synthetic records (1 format-valid/2 invalid), decimal strings, timestamp normalization, duplicate/quantity/date errors and clearing. Orders6/units1/progress5 and fingerprints unchanged. No upload/API/import by this component. Scope is local format preflight; references, compatibility, idempotent writes and provider adapters remain pending. See GEOFIELD_INTEGRATIONS_STAGE7OA_PILOT_COMPLETED.md.


## 2026-12-13 — 7O-B prepared: current order/unit/access validation

Service-only reader, authenticated HTTP and explicit CSV UI action prepared. Current owner/admin + enabled module; same-org order/unit joins, open-order state, active/matching unit and exact decimal precision; complete ordered batch <=500, no business writes. Notes/dates/external IDs/raw file remain local. Current result is not an import authorization/reservation. 24 native SQL / 83 JS checks and local simulated visual review pass. Exact SQL, commit publication and read-only Preview pilot pending. Actual idempotent import remains pending. See GEOFIELD_INTEGRATIONS_STAGE7OB_REVIEW.md.


## 2026-12-13 — 7O-B applied and authenticated pilot completed

Preview migration 20261213213909, commit 77e210e published/Vercel success. Current owner/Test Limite Org validated 3 format-valid rows: 1 reference-valid, 1 unit-precision error, 1 closed-order error; query timestamp shown and Clear discarded result. Service-only reader verified. Orders6/units1/progress5 and fingerprints unchanged. No business writes/import/location. See GEOFIELD_INTEGRATIONS_STAGE7OB_APPLIED.md. Actual idempotent audited import remains pending.


## 2026-12-13 — 7O-C prepared: audited external CSV import

Atomic external declarations, stable source namespace, transactional revalidation, idempotent receipt/recovery, durable local commands and batch history prepared. No automatic operational progress/productivity attribution. 62 native SQL and 162 JS/HTTP/UI checks passed; simulated local browser review passed. Exact SQL/publication and one-row authenticated Preview pilot pending. See GEOFIELD_INTEGRATIONS_STAGE7OC_REVIEW.md.


## 2026-12-13 — 7O-C completed in Preview

Authorized migration 20261214014702 applied; 5916df7 published/Vercel success. Test Limite Org one-row external declaration saved and original receipt recovered after reload, with batch history/detail verified. Exactly one batch/one declaration, immutable audit retained; orders6/units1/progress5 and fingerprints unchanged. No location or operational progress. See GEOFIELD_INTEGRATIONS_STAGE7OC_APPLIED.md. Parent preflight wording follow-up recorded.


## 2026-12-13 — 7O-D prepared: confirmed import receipt CSV

Complete one-batch CSV with exact declared quantities, UTC/local dates, source and request hashes, immutable IDs/actor/source versions; fresh authenticated detail read before download. No SQL/write or automatic operational progress. Parent preflight wording clarified ES/EN/FR. 43 targeted tests and Preview build passed. Publication and read-only real download of existing Test Limite Org batch pending authorization. See GEOFIELD_INTEGRATIONS_STAGE7OD_REVIEW.md.


## 2026-12-13 — 7O-D completed in Preview

bb12aaf published/Vercel success. Current owner/Test Limite Org recovered existing one-row import receipt and downloaded physical 1112-byte UTF-8 CSV, 23 columns. Source/request hashes, exact quantity, IDs and UTC/local times verified. Database remains one batch/one declaration and unchanged source counts. No SQL/write/location. See GEOFIELD_INTEGRATIONS_STAGE7OD_APPLIED.md.


## 2026-12-13 — 7O-E prepared: source/batch reconciliation

GET-only fresh-access reconciliation of reviewed local CSV versus existing immutable import receipt. Separate declared source hash and exact normalized row/order comparison; complete missing/extra/changed counts and field values, no conversion or operational quantities. ES/EN/FR, stale result invalidation. 58 targeted tests and Preview build passed. No SQL/write/publication. Existing one-row Test Limite Org positive and note-difference pilot proposed. See GEOFIELD_INTEGRATIONS_STAGE7OE_REVIEW.md.


## 2026-12-13 — 7O-E completed in Preview

65b74e2 published/Vercel success. Existing Test Limite Org batch reconciled with original file: hash/data match, one matching row. Note-only local copy: one changed row, exact note values and different hash shown; stale result cleared on file switch. Import/source fingerprints identical before/after, one batch/one declaration retained. No SQL/write/location. See GEOFIELD_INTEGRATIONS_STAGE7OE_APPLIED.md.


## 2026-12-13 — 2D prepared: consolidated multiversion forms CSV

Next original functional gap: Phase2 paginated response export beyond a single response. Explicit administrative web export per order, existing authenticated GETs, original definitions/versions and0/false/hidden/missing states, UTC/local dates; full collection checked before/after, bounded200responses/8MB/120s, no partial download. No SQL/write/Android changes. 59 tests and Preview build passed. Publication and download of eight existing Test Limite Org responses pending authorization. See GEOFIELD_FORMS_STAGE2D_REVIEW.md.


## 2026-12-13 — 2D completed in Preview

357cc74 published/Vercel success. Existing Test Limite Org order exported:8responses/3versions,42question rows/23columns,31044-byte physical CSV. All42field values/labels/version identities/hashes/times matched existing database;0/false and newest-first local/UTC times verified. Response count/fingerprint unchanged. No SQL/write/new location/Android changes. See GEOFIELD_FORMS_STAGE2D_APPLIED.md.


## 2026-12-13 — 2E prepared: form response version/reception query

Administrative query and CSV filters by exact original version and inclusive/exclusive local reception interval; strict UTC conversion, DST gaps/overlaps rejected. Scans<=1000summary references, reads<=200selected answers, double-enumeration integrity, no partial results. Separate query and fresh download with changed-selection conflict; CSVv2 includes filter context. 72 tests and Preview build passed. No SQL/write/Android changes. Publication and read-only existing-data pilot pending. See GEOFIELD_FORMS_STAGE2E_REVIEW.md.


## 2026-12-13 — 2E completed in Preview

d63c59e published/Vercel success. Test Limite Org version2 and reception09:00–09:03 local query1/8; physical CSV3question rows/27columns verified with original answers and UTC filters14:00–14:03. Empty interval0/8 and stale clearing verified; defaults restored8/8. Response count/fingerprint unchanged. No SQL/write/new location. See GEOFIELD_FORMS_STAGE2E_APPLIED.md.


## 2026-12-13 — 5J prepared: corrective action follow-up indicators

Original5H follow-up indicator gap: explicit complete per-incident action summary and CSV. Current states, open overdue/no-deadline, completed on-time/late/no-deadline, completion excluding cancellations; explicit client-clock reference, no incident-resolution/SLA/worktime claim. Double complete enumeration<=1000, cancellation and source-change rejection; no new SQL/permissions/writes/Android. 127 tests and Preview build passed. Existing two-action Test Limite Org pilot/publication pending authorization. See GEOFIELD_INCIDENTS_STAGE5J_REVIEW.md.


## 2026-12-14 — 5J completed in Preview

0905af6 published/Vercel success. Existing Test Limite Org incident f1721842…: two actions, one completed on time/one cancelled, completion100% over denominator1; summary and physical14metric-row/11column CSV verified. Local/client reference explicit, no incident closure/SLA claim. Action count/fingerprint unchanged. No SQL/write/GPS. See GEOFIELD_INCIDENTS_STAGE5J_APPLIED.md.


## 2026-12-14 — 5K-A prepared: organization action report reader

Additive service-only manager RPC consolidates actions across incidents with state/responsible/unassigned/due filters, server reference, complete global summary and100-item keyset pages from one CTE snapshot.10kqualifying cap rejects10001.40nativePG controls passed; rollback preserves all data. No remote SQL/write/HTTP/UI/publication. Exact Preview SQL approval pending, then5K-B/C. See GEOFIELD_INCIDENTS_STAGE5KA_REVIEW.md.


## 2026-12-14 — 5K-A applied in Preview

Exact authorized SQL applied as20261214141837; service-only grants/config verified. Current owner/Test Limite Org SQL read2actions with correct completed/cancelled/deadline/assignment summaries and filters; server reference verified. Global incidents4/actions2/events6/operations6 and fingerprints unchanged. No API/UI/publication or business writes/location. Next5K-B HTTP contract. See GEOFIELD_INCIDENTS_STAGE5KA_APPLIED.md.


## 2026-12-14 — 5K-B completed in Preview

8c25518 published; authenticated Test Limite Org pilot passed11 HTTP checks with existing two actions, state/unassigned/deadline/incident filters and access/input rejections. Source fingerprints unchanged. No new SQL or writes. See GEOFIELD_INCIDENTS_STAGE5KB_PILOT.md.

## 2026-12-14 — 5K-C prepared locally

Web manager consolidated query in Incidencias: filters, complete double enumeration with projected-row comparison, global summary, local server references and25-row display pages ordered by latest update. Fails closed on changes, invalid/incomplete pages, revoked access, cancellation or timeouts. ES/EN/FR. Uses5K-B; no SQL or new CSV.102targeted tests and both Preview builds passed. Publication and read-only authenticated pilot pending delivery-commit approval. See GEOFIELD_INCIDENTS_STAGE5KC_REVIEW.md.


## 2026-12-14 — 5K-C published and authenticated functional pilot passed

25104c5 deployed to Preview. Existing Test Limite Org owner session verified complete2action summary, completed/cancelled/unassigned/deadline/incident/responsible filters, local server times, latest-update order, empty state, clearing filters and opening existing incident without discarding report. Source fingerprints unchanged. Minor person-placeholder label correction prepared locally (Sin responsable instead of No calculable), publication pending exact corrective-commit authorization. See GEOFIELD_INCIDENTS_STAGE5KC_PILOT.md.


## 2026-12-14 — 5K-C closed

Authorized correction d27ff05 published/Vercel success. Authenticated UI verified Sin responsable in unassigned action row and No calculable only for cancelled-only percentage with denominator0. Full2row query restored. Functional pilot and label follow-up complete; no SQL or business writes. See GEOFIELD_INCIDENTS_STAGE5KC_PILOT.md.


## 2026-12-14 — 5K-D consolidated query CSV prepared

Exports the entire compared filtered collection, not just display page, preserving summary/filter/identity/server UTC+local references and action versions. Revalidates scope/rows/counts before creating file, handles zero matches without fictitious actions and protects spreadsheet formula markers. No SQL/API/network read added.78directed tests passed; builds and synthetic-file independent checks recorded in5K-D review. Delivery publication and actual authenticated download pending exact-commit approval. See GEOFIELD_INCIDENTS_STAGE5KD_REVIEW.md.


## 2026-12-18 — 5K-D complete, checks streamlined

Authorized f1d1fc6 published/Vercel success. One real Test Limite Org download verified:2926bytes/2actions/52columns, scope/filter/summary/version/local+UTC fields correct. No repeated broad test or second download. User requests necessary checks only, grouped corrections and functional master-plan progress. Browser-native flow used after reconnecting/opening Preview; no business writes or new location. See GEOFIELD_INCIDENTS_STAGE5KD_APPLIED.md.


## 2026-12-18 — 7P consolidated external declarations prepared

Retakes the Phase7 external-data reporting gap after receipt import/reconciliation: read-only Productividad query by source/order/server receipt period, exact quantities grouped without mixing units or historical order versions, local capture/receipt times and full selected-row CSV. Reuses existing authenticated7O GET readers; no SQL/API/writers added.11new grouped tests plus8existing client regressions passed; one delivery build/file equivalence required, avoiding broad repeated checks. Delivery publication pending approval. Phase7 remains partial and deferred costs/physical pilots remain deferred. See GEOFIELD_INTEGRATIONS_STAGE7P_REVIEW.md.


## FIX-02G.4C.1 — corrección local acotada

ADV-01 y ADV-02 corregidos en la propuesta SQL de reconciliación: objetivos no visibles indistinguibles de ausentes dentro del contexto autorizado e identidades comparadas mediante UUID, conservando payload y hashes C/W/E/D/P. Suites originales intactas: 127/127 y adversarial 59/70; 39/39 regresiones nuevas. Los once fallos restantes pertenecen a ADV-03…ADV-09, pendientes. **NO-GO para aplicar el conjunto en Preview**. Sin SQL remoto, API/UI/IndexedDB real, commit, push ni deploy; Producción intocable. [Informe y evidencias](changes/2026-12-21-fix02g4c1-preview.md).


## FIX-02G.4C.2 — evidencia temporal e intención de bajas

ADV-03 y ADV-04 corregidos localmente, conservando ADV-01/02: capturas confirmadas usan fechas históricas persistidas vinculadas por hashes, sin reinterpretarlas con reloj/zona actuales; evidencia temporal ausente se marca unknown. Altas, bajas, vinculaciones y desvinculaciones tienen prerrequisitos diferenciados, sin suponer satisfechas referencias o pertenencias ausentes. Ejecutadas las 236 comprobaciones anteriores: 230 aprobadas y seis fallos conservados de ADV-05…ADV-09; nuevas regresiones 56/56. **NO-GO para aplicar el conjunto en Preview**. Sin SQL remoto, API/UI/IndexedDB real, commit, push o deploy. [Informe y evidencias](changes/2026-12-21-fix02g4c2-preview.md).


## FIX-02G.4C.3 — recibos completos y eventos contradictorios

ADV-05 y ADV-07 corregidos localmente: validación estricta de recibos de las 17 acciones, coherencia de identidades/versiones/relaciones y detección de contradicciones materiales en todos los eventos de la operación autorizada. Evidencia inválida o contradicción material impide confirmed; ausencia de evento se advierte por separado. Se conservan ADV-01 a ADV-04 y las pruebas existentes. Ejecutadas 292 comprobaciones anteriores: 289 aprobadas y tres fallos pendientes de ADV-06/08/09. Nuevas regresiones 201/201, incluidas C/W/E/D/P y corrupción privilegiada sintética. **NO-GO para aplicar el conjunto en Preview**. Sin SQL remoto, API/UI/IndexedDB real, commit, push o deploy; Producción intocable. [Informe y evidencias](changes/2026-12-21-fix02g4c3-preview.md).


## FIX-02G.4C.4 — evidencia fotográfica y objetos huérfanos

ADV-06 corregido localmente: distingue recibo histórico, metadatos sin recibo válido, objeto huérfano, ausencia y catálogo no verificable; consulta solo rutas canónicas dentro del contexto autorizado. Objeto presente no confirma una operación ni verifica sus bytes. Se preservan ADV-01 a ADV-05 y ADV-07 y las pruebas existentes. Ejecutadas 493 comprobaciones anteriores: 491 aprobadas y dos fallos pendientes de ADV-08/09; nuevas regresiones 44/44. **NO-GO para aplicar el conjunto en Preview**. Sin SQL remoto, API/UI/IndexedDB real, URLs firmadas, transferencias de fotografías, commit, push o deploy; Producción intocable. [Informe y evidencias](changes/2026-12-21-fix02g4c4-preview.md).


## FIX-02G.4C.5 — rollback reforzado; confidencialidad pendiente en frontera

ADV-09 implementado localmente: catálogo y fuentes SQL/PLpgSQL detectan consumidores directos/indirectos; se aborta ante SQL dinámico opaco, otros clientes, sentencias preparadas, estado parcial o cuerpo no reconocido. Reversión atómica con cuatro DROP RESTRICT y reinstalación del mismo artefacto verificada; límites de SQL dinámico/conexiones futuras documentados. ADV-08 normaliza diagnósticos dentro de la RPC y preserva autorización/fallos inesperados, pero no puede suprimir el contexto del protocolo ni interceptar conversiones UUID previas al cuerpo. Ejecutadas 537/537 comprobaciones existentes y 61 nuevas: 59 aprobadas, dos fallidas bloqueantes. **NO-GO para cierre integral o aplicación en Preview** hasta resolver la frontera autorizada, sin API/UI en esta entrega. Sin SQL remoto, IndexedDB real, commit, push o deploy; Producción intocable. [Informe y evidencias](changes/2026-12-21-fix02g4c5-preview.md).


## FIX-02G.4C.5C.1 — Frontera del router exterior

Implementación local acotada: await de handlers, captura sync/async y del cargador, error público estable sin detail dinámico y sin segunda respuesta tras envío/cierre. Conserva contratos HTTP de Operations/Formularios; autenticación, validadores, transporte y RPC intactos. 148/148 pruebas en seis suites. Las 598 comprobaciones SQL no se modificaron ni reejecutaron; último resultado 596 aprobadas y dos fallidas. GO local para esta entrega; NO-GO para cierre integral de ADV-08 o publicación. Sin SQL remoto, IndexedDB real, commit, push o deploy; Producción intocable. [Informe](changes/2026-12-21-fix02g4c5c1-preview.md).


## FIX-02G.4C.5C.2 — Identidad para futura reconciliación

Resolvedor independiente local: actor/runtime verificados por Auth o sesión persistida, organización activa, membresías y rol canónico vigentes; sin confiar en cuerpo o cabeceras de identidad. Distingue 401, 403, 503 y 500 seguro. Roles múltiples sin elevación; revocación consultada en cada llamada. Consumidores existentes y UUID compartido intactos. 54 pruebas nuevas más 148 HTTP anteriores: 202/202 aprobadas. 598 SQL intactas/no reejecutadas (último resultado 596/598). GO local acotado; cierre integral ADV-08 pendiente. Sin endpoint, esquemas, transporte, SQL remoto, IndexedDB real, commit, push o deploy. [Informe](changes/2026-12-21-fix02g4c5c2-preview.md).


## FIX-02G.4C.5C.3 — Validación histórica independiente

Módulo local para las 17 acciones C/W/E/D/P: campos, UUID compatibles PostgreSQL, versiones, cantidades, enums y límites; distingue altas/bajas/desvinculaciones. Sin mutación, defaults, normalización o ventanas temporales actuales. Fechas, contexto y precisión de unidad quedan explícitamente deferred cuando requieren evidencia SQL. Adaptador interno preparado para futuros escalares numéricos sin pérdida; transporte no implementado. 181 pruebas nuevas más las 202 anteriores: 383/383 aprobadas. 598 SQL intactas/no reejecutadas (último resultado 596/598). GO local estructural; cierre integral ADV-08 pendiente. Sin endpoint, SQL remoto, IndexedDB real, commit, push o deploy. [Informe](changes/2026-12-21-fix02g4c5c3-preview.md).


## FIX-02G.4C.5C.3A — Auditoría adversarial independiente

NO-GO para integrar el validador sin correcciones. PostgreSQL 17.11 local aislado: 65 casos de oráculo y 15 tamaños medidos. 383/383 regresiones anteriores pasan; nuevas 172: 160 pasan y 12 fallan. Cinco hallazgos: tamaño jsonb con exponentes, rango numeric de cero, presupuesto de recorrido, descriptores no enumerables y arrays dispersos; tres medios y dos bajos, sin explotación remota demostrada para los casos de objetos JS. UUID y regex contrastados sin discrepancia en los casos ensayados. Implementación inalterada por SHA256; 598 SQL previas intactas/no reejecutadas. Sin SQL remoto, transporte, endpoint, commit, push o deploy. [Informe y evidencias](changes/2026-12-21-fix02g4c5c3a-preview-audit.md).


## FIX-02G.4C.5C.3B.1 — AUD-01/AUD-02 corregidos localmente

Tamaño numérico jsonb según coeficiente/posición/escala de PostgreSQL y ceros con exponentes válidos; sin convertir valores históricos a Number ni expandir potencias arbitrarias. Payloads/hashes intactos. PostgreSQL 17.11 local: 41 casos base y 30 tamaños. Ejecutadas 555 previas (551 pasan, cuatro fallan de AUD-03/04/05) y 157 nuevas (157 pasan): total 712, 708 aprobadas/cuatro pendientes. Pruebas previas intactas por SHA256; 598 SQL intactas/no reejecutadas. GO local acotado; NO-GO de integración mientras sigan los hallazgos 3, 4 y 5. Sin SQL remoto, transporte nuevo, endpoint, commit, push o deploy. [Informe](changes/2026-12-21-fix02g4c5c3b1-preview.md).


## FIX-02G.4C.5C.3B.2 — Seguridad estructural VAL-03/04/05

Corregidos recursos, descriptores y arrays: presupuestos fijos, recorrido memoizado, corte temprano, rechazo de accesores/proxies sin trampas e índices densos sin propiedades adicionales. Sin mutación del payload; aritmética 3B.1 preservada. Documentados límites de reflexión nativa, memoria ya asignada y adaptador numérico interno de confianza. 712 previas intactas más 62 nuevas: 774/774 aprobadas. 598 SQL intactas/no reejecutadas (último resultado 596/598). GO local acotado; no declara cierre integral de ADV-08 ni endpoint/transporte. Sin SQL remoto, IndexedDB real, commit, push o deploy. [Informe](changes/2026-12-21-fix02g4c5c3b2-preview.md).


## FIX-02G.4C.5C.3C — Auditoría final combinada: NO-GO para 5C.4

774 previas intactas aprobadas; nuevas 157: 156 pasan y una falla. PostgreSQL 17.11 local aceptó 33 solicitudes de las 17 acciones/C-W-E-D-P, con hashes originales comprobados; 27 casos base y 30 tamaños adicionales. Se preservan tamaños, ceros, getters/Proxy y arrays en los casos probados, pero C3C-01 reproduce coste cuadrático en el trim auxiliar de ceros finales de un coeficiente de 100002 dígitos: supera dos segundos bajo el presupuesto lógico. VAL-03 no queda cerrado integralmente; bloquear avance a 5C.4 hasta corregir y repetir. Implementación y once pruebas previas intactas por SHA256; 598 SQL intactas/no reejecutadas. Sin SQL remoto, transporte nuevo, endpoint, commit, push o deploy. [Informe](changes/2026-12-21-fix02g4c5c3c-preview-audit.md).


## C3C-01 — Corrección lineal: GO local para continuar 5C.4

Sustituido exclusivamente el recorte regex de ceros finales por un índice inverso lineal, acotado por el límite de lexema ya existente. Sin cambios de payload, precisión, escala o hashes. 931 previas intactas más 30 nuevas: 961/961 aprobadas; el caso original se rechaza por tamaño en ~2.32 ms y ya no agota dos segundos. El bloqueo C3C-01 de la auditoría 3C queda resuelto. 598 SQL intactas/no reejecutadas (último resultado 596/598). GO para continuar el trabajo local de 5C.4, sin declarar cierre integral ADV-08 ni autorizar publicación. Sin SQL remoto, transporte nuevo, endpoint, commit, push o deploy. [Informe](changes/2026-12-21-c3c01-preview-fix.md).


## FIX-02G.4C.5C.4 — Parser y transporte JSON sin pérdida

Componentes independientes: bytes UTF-8 originales, números de marca privada sin Number, duplicados rechazados, límites previos a materializar y p_data raw sin serializador SDK. Transporte preparado solo para read_operations_reconciliation de Preview, identidad derivada de 5C.2, sin ruta ni invocación remota; respuestas lossless y errores seguros. PostgreSQL 17.11 local confirmó nueve round-trips C/W/E/D/P, diferencias de escala y bigint. 961 anteriores intactas + 134 nuevas: 1095/1095 aprobadas. 598 SQL intactas/no reejecutadas. GO local de componentes; pendientes integración raw HTTP/endpoint y cierre integral ADV-08. Sin SQL remoto, IndexedDB real, commit, push o deploy. [Informe](changes/2026-12-21-fix02g4c5c4-preview.md).


## FIX-02G.4C.5C.5 — Endpoint local: GO para 5C.6

Integrado POST /api/operations-reconciliation mediante función raw independiente: solo Preview mujwsfhkocsuuahlrssn, límites HTTP, identidad 5C.2, validación de 17 acciones y transporte lossless 5C.4. Solo read_operations_reconciliation; recibos/ámbito/actor/versiones y evidencias validados, errores seguros y can_dispatch:false. Sin RPC de escritura ni helpers Storage. 1095 anteriores intactas + 242 nuevas: **1337/1337 aprobadas** en quince suites. 598 SQL preservadas/no ejecutadas (último resultado 596 aprobadas/dos fallidas). **GO local para 5C.6; no declara cierre integral ADV-08 ni autoriza publicación.** HTTP real PostgREST/PostgreSQL reservado a 5C.6. Sin SQL remoto, UI, IndexedDB real, commit, push o deploy. Producción intocable. [Informe](changes/2026-12-21-fix02g4c5c5-preview.md).


## FIX-02G.4C.5C.6 — HTTP real: cierre público local de ADV-08

**GO para la frontera HTTP pública local; no para el protocolo SQL privilegiado ni para publicar.** PostgreSQL 17.11 + PostgREST v14.1 aislados: 349/349 comprobaciones HTTP reales, 17 acciones y C/W/E/D/P; bigint y decimales sin pérdida, UUID/fechas inválidos, 401/403/500/503, revocación, aislamiento, respuestas inválidas, errores asíncronos y límites. 1337/1337 pruebas existentes intactas. **598 SQL ejecutadas: 596 aprobadas y los mismos dos fallos privilegiados**, que no atraviesan la API; no se declara 598/598. Cero escrituras del endpoint y Storage API/helpers, sin conexiones remotas. Auth es una fixture JWT HTTP local; consultas de identidad y RPC son PostgREST/SQL reales. 41 fuentes anteriores idénticas; contenedores/redes eliminados. Sin cambios funcionales, SQL remoto, UI, IndexedDB, commit, push o deploy. [Informe y evidencias](changes/2026-12-22-fix02g4c5c6-preview.md).


## FIX-02G.4C.6 — Auditoría final acotada: GO SQL Preview

GO técnico para instalar únicamente el lector SQL en Preview mujwsfhkocsuuahlrssn, con procedimiento exacto de instalación/validación/rollback lógico y físico. Seguridad, aislamiento, recibos, ausencia de escrituras y compatibilidad conformes; 41 artefactos anteriores intactos. ADV-08 aceptado cerrado en frontera pública local; SQL conserva 596/598 sin reabrir los dos límites privilegiados. **npm test: 6569 aserciones aprobadas, pero exit 1 por auth-router.test.js vacío (271 suites pasan/una vacía falla); CI global no verde.** Se registra como higiene no bloqueante para esta instalación SQL aditiva, no como permiso para publicar; no se borra ni excluye. npm run build correcto, exit 0. Sin nuevas pruebas, cambios funcionales, SQL remoto, commit, push o deploy. [Informe](changes/2026-12-22-fix02g4c6-preview-audit.md) y [procedimiento](GEOFIELD_OPERATIONS_RECONCILIATION_PREVIEW_INSTALL_ROLLBACK.md).


## FIX-02G.4D — Instalación aplicada exclusivamente en Supabase Preview

**GO para 4E.** Proyecto verificado mujwsfhkocsuuahlrssn/pruebatugeo, ACTIVE_HEALTHY. Migración auditada aplicada como **20261222125900 / operations_reconciliation_fix02g4d_preview**, sin editar el archivo. Cuatro cuerpos/firmas/ACL/propiedades exactos; lector solo postgres/service_role, helpers privados, anon/authenticated denegados. Siete comprobaciones RPC en READ ONLY correctas; 13 hashes/conteos de tablas (249 filas), RLS/ACL y seis rutinas anteriores idénticos. Recarga de catálogo enviada. Motor remoto real 17.6; laboratorio anterior 17.11, diferencia documentada. Sin fallo material ni rollback. Sin DML de negocio, fixtures, Storage API, IndexedDB, corrección del test vacío, commit, push o deploy. API HTTP aún no publicada. [Cierre real 4D](changes/2026-12-22-fix02g4d-preview-applied.md).


## FIX-02G.4E — Preparación de publicación Preview

Eliminado solo auth-router.test.js no versionado/vacío tras verificar historial; las 38 pruebas reales del router permanecen. npm test **exit 0, 6569/6569, 271 suites**; npm run build **exit 0**. Diff revisado, sin credenciales detectadas; evidencia remota con identidades permanece local y se publica un resumen. Commits por componente y deployment origin/preview en preparación; validación autenticada pendiente de enlace de Chrome. Sin SQL adicional, IndexedDB, push a main o promoción. [Resultado 4E](changes/2026-12-22-fix02g4e-preview-release.md).


### FIX-02G.4E — resultado real de publicación
6569/6569 pruebas, 271 suites y build: exit 0. Publicados 88ba13c9, 5e86bc64, 91b31804 y 603663de solo en preview. Vercel Ready y SHA verificado. Sesión administrativa real: el endpoint rechaza el JSON válido con HTTP 400 invalid_json_input; NO-GO para cierre 4E, pendientes aislamiento/recibos tras corregir transporte desplegado. Sin SQL adicional, Storage, escrituras de operaciones o cambios en IndexedDB. Véase docs/changes/2026-12-22-fix02g4e-preview-release.md.


## FIX-02G.4E.1 — corrección del cuerpo raw standalone

Causa reproducida: el guard req.body disparaba el getter JSON.parse de Vercel antes de leer el stream original. Corrección aislada mediante descriptor sin ejecutar accessor, sin reconstruir objetos parseados. 1241/1241 pruebas afectadas (14 nuevas), build exit 0. Publicación y POST real pendientes; no se anticipa GO. Sin SQL adicional, otros transportes ni IndexedDB. [Informe 4E.1](changes/2026-12-22-fix02g4e1-preview-raw-body.md).


### FIX-02G.4E.1 — GO del transporte verificado en Preview

7e98e50d publicado exclusivamente en preview; Vercel Ready y SHA exacto, deployment dpl_8PijxvmTm2RzwYePW8ZjkLmsV5su. POST con sesión real: HTTP 200/not_found_as_of/can_dispatch:false, sin recibo inventado. Sin token/inválido 401, organización ajena 403, UUID/claves duplicadas 400. Cantidad raw de seis decimales aceptada y siete rechazada sin redondeo. 1241/1241 pruebas afectadas y build exit 0. GO acotado para 4E.1; no declara validado un recibo histórico remoto ni cierre integral 4E. Sin SQL, Storage, escrituras, IndexedDB o Producción. [Evidencias](changes/2026-12-22-fix02g4e1-preview-raw-body.md).


## FIX-02G.5A - Cliente de lectura separado de la cola

Cliente explicito .reconcileHistorical(key, historicalJson), solo Preview y sesion web autenticada. Requiere payload raw original cotejado con registro persistido; legacy ambiguo o escala no verificable queda inconcluso sin enviar. Reutiliza parser/validador auditados sin serializar a Number; separa confirmed/absent/discrepant/inconclusive, todos readOnly y canDispatch:false. Relee solo mediante transacciones readonly y descarta resultados obsoletos; no confirma, reenvia, archiva, elimina ni altera fotos/estados. Sin UI/Android, SQL o Produccion. Pruebas/publicacion en curso. [Informe](changes/2026-12-22-fix02g5a-preview-client.md).


### FIX-02G.5A - verificaciones locales aprobadas

1817/1817 pruebas Operations/router en 36 suites, exit 0; suite cliente definitiva 71/71 tras integrar isCurrent (conjuntos solapados, no sumar). Build exit 0; cliente presente en bundle sin dependencias Node externalizadas o credenciales de servicio. GO local acotado; push solo preview y Ready pendientes de registrar. No se ejecuta reconciliacion automatica ni se modifica IndexedDB. [Resultado](changes/2026-12-22-fix02g5a-preview-client.md).


### FIX-02G.5A - GO publicado en Preview

258792d9 publicado solo en preview. Vercel READY, deployment dpl_7r13WkesxkhSg2w766oZxajiDKey y SHA exacto verificados. Cliente explicito de lectura y cuatro estados separado de la cola; original JSON obligatorio, sin inferencias ni cambios en IndexedDB. 1817 Operations/router y 71 cliente definitivo aprobados (solapados), build final exit 0. Sin piloto remoto de cliente, UI, Android, SQL o Produccion. [Informe final](changes/2026-12-22-fix02g5a-preview-client.md).


## FIX-02G.5B - Piloto Chrome: kg/tm inconclusos y conservados

Sesion administrativa real y proyecto Preview verificados. Ambos UUID historicos localizados; body es objeto y no hay JSON original verificable en los registros. Cliente 5A desplegado invocado dos veces: inconclusive/historical_payload_required, canDispatch:false, cero llamadas HTTP de reconciliacion. GET de catalogo 200: kg/tm/prueba_1d activos; los IDs actuales de kg/tm difieren de los IDs historicos, sin inferir confirmacion por codigo. Fingerprints completos identicos antes/despues; dos conflictos, mismas revisiones/errores, sin response anadido. GO para avanzar a 5C manteniendo ambos inconclusos; NO-GO para darlos por confirmados o resolverlos automaticamente. Sin codigo, SQL, reenvios, archivo, borrado, commit/push/deploy o Produccion. [Informe 5B](changes/2026-12-22-fix02g5b-preview-pilot.md).


## FIX-02G.5C - Interfaz manual de diagnosticos

Componente reutilizable en conflictos/denegados web: consulta explicita a 5A, cuatro diagnosticos ES/EN/FR, archivo original opcional en memoria, sin reconstruir payloads. Evita consultas simultaneas por scope/operacion y descarta resultados al cambiar revision/identidad. Exportar y Archivar intactos; diagnostico separado del estado local, sin acknowledgment, flush, reenvio o escritura. 139/139 pruebas focalizadas (36 nuevas), seis suites y build exit 0. GO local; publicacion solo preview/Ready pendientes de verificar. Sin SQL, IndexedDB real, Android o Produccion. [Informe 5C](changes/2026-12-22-fix02g5c-preview-conflicts-ui.md).


### FIX-02G.5C - GO publicado en Preview

Interfaz cf18f103 publicada solo en preview; Vercel READY, deployment dpl_3c1fWAgvDx68jjuYyKcRZqgrdibd y SHA exacto verificados. 139/139 pruebas focalizadas, seis suites, build exit 0. Consulta manual ES/EN/FR sin escrituras; Exportar/Archivar intactos. No se repite el piloto 5B ni se declaran resueltos kg/tm, que siguen inconclusos sin original verificable. Sin SQL, main o Produccion. [Cierre 5C](changes/2026-12-22-fix02g5c-preview-conflicts-ui.md).
