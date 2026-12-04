# 7L-F — Diseño del disparador periódico controlado

## Estado vigente del cierre — 4 de diciembre de2026

Pilotos controlados cerrados y conciliados; operación sostenida no habilitada. Siete ejecuciones principales, seis ticks, tres ciclos aceptados y una materialización de prueba cancelada. Política31/control16/admisión14 apagados, sin delegado ni running; siete jobs de pilotos inactivos. Once comprobaciones finales de solo lectura aprobadas. Ver GEOFIELD_AUTOMATION_STAGE7LF_CLOSEOUT.md para evidencia y pendientes; el diseño y las notas siguientes son históricos. Siguiente entrega propuesta: observabilidad operativa de solo lectura, descrita en GEOFIELD_AUTOMATION_PERIODIC_OPERATIONS_PLAN.md. Retención y cancelación real por statement_timeout en Preview aún no acreditadas; sin activación permanente ni Production.

## Última preparación

2026-12-04 — Piloto real de corte/limpieza sin habilitar autorizado y completado exclusivamente en Test Limite Org de Preview. START00:48:57.168938 America/Guayaquil, pilotf20d1bb0-fbfc-4e49-988c-29cca976bea7. Primer tick96d345b7-bc1b-4b98-8d7e-5fafd514cd4e skipped/policy_disabled a00:49 con política29, corte activo y permiso apagado; principal pausado. CLEAR exacto supervisado confirmó política30 sin corte y permiso todavía apagado. Segundo tick939ea326-32f6-4050-ae37-40dc7297a44d skipped/policy_disabled a00:50 con política30. Cero ciclos aceptados y cero materializaciones. Cierre automático00:50:03, política31 sin corte/delegado/expiración y deshabilitada, control16/admisión14 apagados, jobs2/8 inactivos y cero running. Cinco operaciones auditadas; runs principales6478/6491 succeeded22.375/20.002ms. Hashes de nueve tablas de negocio/fuentes/efectos/artefactos y funciones intactos, sin nuevas admisiones ni visitas. Web owner verificó estado/historial00:51:06/12 y recuperó ambos resultados00:51:22/35. STOP manual no necesario. Evidencia workspace outputs/GEOFIELD_AUTOMATION_STAGE7LF_EMERGENCY_COMPLETED.json. No acredita interrupción de transacción en curso. Sin despacho, informes ni Production; sin activación permanente. Siguiente: consolidar el cierre y los pendientes operativos de7L-F.

2026-12-04 — Preparado piloto de corte de emergencia y cierre7L-F, NO activado en Preview. Corte29 rechaza primer tick; CLEAR30 deja permiso deshabilitado y rechaza el segundo; STOP31 retira delegado. Ventana3min, cero ciclos aceptados/efectos esperados; cuotas intactas.42 controles SQL pg_cron reales y contratos JS aprobados; cuenta local sin superusuario, contenedor detenido. Preview sigue en política26/control11/admisión11 apagados. Pendiente autorización exacta START/CLEAR/STOP; ver GEOFIELD_AUTOMATION_STAGE7LF_EMERGENCY_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7LF_EMERGENCY_*_REVIEW.sql. No prueba interrupción de una transacción en curso; sin push ni Production.

2026-12-04 — Piloto real de fallo y recuperación autorizado/completado exclusivamente en Test Limite Org de Preview. START exacto a00:29:45.061604 America/Guayaquil tras dos rechazos horarios sin efectos y espera de reloj solo lectura previa al archivo intacto. Pilot85a08c33-5107-437f-bb48-3b2711ad30ba: tickf329930f-a5c0-4ee3-9648-d9013f0fe7d0 retry_later/transient_lock a00:30:00, cero ciclo/efectos y fallo contado; bloqueo liberado naturalmente a00:30:08, jobs principal/bloqueo pausados. RECOVER exacto tras verificar estado; tick84d43da0-edb3-4ca7-8388-6a6e76516ea3 completed a00:31:00, ciclodd9988e2-239b-41a1-8e40-a363d8476d8d vacío y contador de fallos restablecido. Un ciclo aceptado total, cero materializaciones. Cierre automático a00:31:01, control/admisión11 apagados, política26 sin delegado/expiración, jobs2/6/7 inactivos y cero running; STOP manual no necesario. Runs principales6460/6475 succeeded (2.045981s/66.294ms); fallo funcional conservado como retry_later. Hashes de seis tablas de fuentes/efectos/artefactos y todas las funciones comparadas intactos. Web owner verificó estado/historial00:32:41/47 y recuperó ambos ticks00:32:57/00:33:18. Evidencia workspace outputs/GEOFIELD_AUTOMATION_STAGE7LF_RECOVERY_COMPLETED.json. Sin despachos, informes ni Production. Siguiente: preparar piloto de corte de emergencia y cierre, aún no autorizado.

2026-12-03 — Preparado fallo transitorio y recuperación supervisada7L-F, SIN activar Preview: bloqueo de política acotado25s, primer tick retry_later/transient_lock, pausa, RECOVER explícito y ciclo vacío; máximo un ciclo aceptado/0 efectos y ventana3min.43 controles SQL pg_cron reales y contratos JS aprobados, contenedor detenido. Política22/control6/admisión6 remotos intactos. Primera ventana posible4 de diciembre00:13:45–49 America/Guayaquil, sujeta a nueva lectura de cuota. Pendiente autorización exacta de START/RECOVER/STOP; ver GEOFIELD_AUTOMATION_STAGE7LF_RECOVERY_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7LF_RECOVERY_*_REVIEW.sql. Sin push ni Production.

2026-12-03 — Piloto real con candidata autorizado/completado exclusivamente en Test Limite Org de Preview. Inicio23:12:56.284564 America/Guayaquil, único tick3692567e-911d-401d-b03f-3f677eec63e4 completed a23:13:00 con accepted_cycles1/materializations1; cicloa3050711-d4a4-4767-bebc-e3b310c67437 y un elemento de regla7df2f5dd-f752-4e5d-b1ce-8776d9a195e5. Ocurrenciab2682e57-d025-4717-88a7-ecc83f150190 y programaciónde896460-2647-4414-9d13-44a49f6032ec creada y cancelada/version2 por cierre automático a23:13:02; regla pausada/version3. Runs6450/6451 succeeded, principal569.626ms. Política22 apagada sin delegado/expiración, control/admisión6 apagados, jobs2/5 inactivos, cero running; STOP manual no necesario. Hashes globales de solicitudes, ejecuciones, artefactos, funciones y reglas/programaciones anteriores intactos. Sesión web propietaria verificó estado, historial y recuperación del tick a23:14:30/35/48. Sin despacho, informes ni Production. Evidencia workspace outputs/GEOFIELD_AUTOMATION_STAGE7LF_CANDIDATE_COMPLETED.json. Siguiente puerta: preparar fallo y recuperación controlados; no activarlos bajo esta autorización.

2026-12-03 — Preparado piloto7L-F con una candidata, SIN activar Preview: regla nueva de una sola fecha, hasta3min de delegación a pruebatugeo@gmail.com, un ciclo y máximo una programación; cierre automático pausa regla, cancela programación y retira delegado.40 controles SQL locales con pg_cron real y contratos JS aprobados; contenedor detenido. Cuota vigente de un ciclo/hora conservada: según lectura22:18, inicio posterior a22:56:00.064628 America/Guayaquil. Política18/control3/admisión3 y cron remoto apagados intactos. Pendiente autorización específica de outputs/GEOFIELD_AUTOMATION_STAGE7LF_CANDIDATE_START_REVIEW.sql y STOP_REVIEW.sql. Ver GEOFIELD_AUTOMATION_STAGE7LF_CANDIDATE_REVIEW.md. Preparación local; sin push ni Production.

## Diseño e historial conservados

Fecha: 2026-12-03, America/Guayaquil. Estado: diseño para revisión e implementación posterior. Exclusivamente Preview mujwsfhkocsuuahlrssn. No se instala cron, no se concede delegación ni se modifica SQL remoto por este documento.

## Decisión y resultado esperado

Usar Supabase Cron (pg_cron) para invocar una función SQL privada, sin HTTP, JWT de usuario, cuenta técnica nueva ni secretos de transporte. El primer ejecutor solo materializa programaciones pendientes mediante el coordinador delegado existente. Despacho, generación de archivos, entrega y retención permanecen separados.

La invocación se autentica por el rol PostgreSQL que ejecuta el job; la autorización funcional continúa siendo la delegación explícita del propietario, con actor, organización, generación, vigencia y presupuestos comprobados por 7L-D-B. La identidad del job no sustituye la identidad delegada ni permite escoger un actor proporcionado por el cliente.

Preferimos una transacción corta por invocación que incluya adquisición, hasta cinco efectos y cierre. Todos esos efectos ya son SQL en la misma base. Evita un trabajador HTTP de varios pasos cuyo resultado pueda quedar incierto entre llamadas. No promete exactly-once delivery: usa transacciones y journals idempotentes existentes.

## Evidencia y compatibilidad revisadas

- 7L-E cerró el piloto autenticado con visitas 5→1→5, cambio de generación, recuperación tras cerrar pestaña y limpieza. Evidencia: outputs/GEOFIELD_AUTOMATION_STAGE7LE_PILOT_COMPLETED.json. Es evidencia del coordinador, todavía no de un cron.
- public.write_operation_automation_delegated_cycle conserva los controles de intervalo, hora móvil, día UTC, actor y generación y el orden actor → política → operación → ciclo → efecto.
- Ciclos: reserva60s, hasta3 reservas y plazo600s. La primera versión periódica terminará dentro de una transacción de como máximo15s; no ampliará esos valores.
- lib/automation-policy.js exige trigger_installed=false. policy.sql produce ese valor y la interfaz ES/EN/FR dice que no hay disparador. Activarlo sin actualizar lectura/contratos/UI produciría información falsa o invalid_source.
- vercel.json no contiene cron. Este diseño no añade cron a Vercel ni conecta las rutas web autenticadas a una identidad artificial.
- No se inspeccionaron extensiones ni jobs vivos en esta entrega de diseño. Su disponibilidad, roles y configuración deben verificarse antes de preparar la instalación.

## Límites iniciales propuestos

| Control | Primera entrega |
|---|---|
| Job | Uno exclusivo del proyecto Preview, nombre geofield-preview-materialize-v1 |
| Frecuencia de despertar | Cada minuto UTC; despertar no equivale a adquirir un ciclo |
| Organizaciones por transacción | Una; piloto limitado a Test Limite Org |
| Alcance inicial | Lista explícita de organizaciones, vacía y deshabilitada por defecto |
| Páginas por adquisición | Una, con rotación 7L-E |
| Candidatas | Máximo vigente de política, nunca más de cinco |
| Tiempo total de sentencia | 15s aplicado al comando de entrada; lock_timeout2s |
| Reserva/ciclo | Sin alterar60s/600s ni máximo3 reservas |
| Reintento por fallo transitorio | Próximo despertar; sin bucle ni compensación de ticks perdidos |
| Piloto activo | Ventana explícita hasta30min; vencimiento independiente del cron |

15s es presupuesto propuesto, no rendimiento medido. Si cinco efectos no caben, se reduce la carga después de medir; no se prolonga la reserva por conveniencia. El límite debe aplicarse a la sentencia de entrada real del cron: no confiar solo en SET statement_timeout dentro de una función.

El reloj PostgreSQL decide UTC, intervalo y vencimientos. La zona de la recurrencia conserva su significado actual. No hay catch-up ilimitado, ni recreación de ocurrencias canceladas, ni garantía de procesar cada fecha antes de vencer su ventana.

## Objetos propuestos, todos cerrados

1. Control global privado: enabled=false, pilot_expires_at, project guard y versión de configuración. No permite configurar funciones, SQL dinámico, destinos o URLs.
2. Registro de organizaciones admitidas: org_id, ventana y estado de bloqueo operativo. Vacío por defecto. Ser propietario con delegación activa no incluye automáticamente a la organización.
3. Posición global para elegir organizaciones admitidas en orden UUID y rotar. Avanza después de un resultado registrado, incluidos skip y fallo aislado. No reinicia la posición de reglas 7L-E.
4. Journal por tick: UUID, slot UTC de minuto único por job, organización, actor/generación observados, operación/ciclo si existen, estado, código de resultado y tiempos del servidor. Sin lease_token, credenciales, contenido del informe ni datos personales en logs.
5. Función privada de entrada sin argumentos de actor, org o comando. Ejecutable solo por el rol propietario del job. Sin RPC nueva accesible por PostgREST.

Tablas con RLS y sin políticas/grants para anon/authenticated/service_role. Helpers con privilegio mínimo, search_path vacío y objetos cualificados. Preferir SECURITY INVOKER con el rol de ejecución existente; justificar y probar cualquier SECURITY DEFINER necesario. No crear un rol/login nuevo en esta preparación. El propietario del cron es un operador de infraestructura privilegiado; no se pretende aislarlo de postgres.

No falsificar request.jwt.claims ni desactivar require_actor para llamar al escritor. Revisar las dependencias efectivas de identidad antes de implementar; si el camino interno requiere adaptación, conservar las comprobaciones de membresía vigentes y probar equivalencia con las RPC actuales.

## Secuencia de cada despertar

1. Tomar un advisory lock transaccional global no bloqueante, exclusivo de este job. Si otro ejecutor sigue activo, salir sin trabajo. La toma de ese lock no invierte el orden de bloqueos existente porque ninguna ruta web lo adquiere.
2. Comprobar proyecto exacto y control global activo/no vencido. No habilitarlo si faltan objetos o configuración esperados. No acceder a Producción.
3. Insertar/adquirir el journal del minuto. Un slot ya confirmado devuelve su resultado y no inicia otro ciclo. Tras rollback sin commit puede intentarse de nuevo; nunca inventar un nuevo slot para eludir deduplicación.
4. Elegir una organización admitida usando el cursor global. Como máximo una. Releer su delegación, actor y generación, corte y fuentes actuales mediante el contrato existente.
5. Si está bloqueada, sin autorización efectiva, dentro del intervalo o sin presupuesto, registrar skip y siguiente elegibilidad cuando pueda calcularse. La lectura preliminar solo evita carga; el escritor vuelve a validar de forma atómica.
6. Si hay un ciclo running previo, no adquirir otro ni apropiarse de él. Registrar needs_attention y bloquear esa organización hasta resolver el ciclo por las rutas existentes. Incluso con reserva caducada no se lo salta. Primera versión no recupera automáticamente ciclos supervisados ni cambia de creador.
7. En un subbloque transaccional: generar UUID de adquisición una vez y llamar al escritor delegado. Leer su plan durable; usar exactamente los UUID/comandos de los elementos, versión y token del ciclo. Materializar hasta el límite incluido en el plan, no seleccionar más candidatas.
8. Completar mediante el escritor delegado; una página vacía también se completa. Guardar resultado del tick, referencias y avance global en la misma transacción. El cursor de reglas avanza solo según 7L-E.
9. Ante excepción determinista, revertir el subbloque entero: ciclo, cursor de reglas, efectos y sus journals se revierten juntos. Registrar fuera de ese subbloque el código normalizado y bloquear la organización hasta revisión. No preservar una adquisición si uno de sus efectos falló.
10. Ante deadlock/timeout de bloqueo u otro transitorio clasificado, revertir el trabajo y registrar retry_later, con máximo tres fallos consecutivos por organización antes de bloquear. Un aborto total de la sentencia no permite guardar ese diagnóstico: queda en cron.job_run_details y requiere monitorización independiente.

La respuesta SQL perdida después de commit no exige repetir comandos desde memoria: se consulta el journal por slot. Si no se sabe si la transacción sigue ejecutándose, el lock y la unicidad del slot impiden otro trabajo concurrente. No identificar ausencia inmediata de recibo con fracaso definitivo.

## Cortes, concurrencia y recuperación

El corte por organización sigue compartiendo bloqueo con cada efecto. Una transacción periódica ya en curso puede confirmar antes de que el corte obtenga el bloqueo; cuando el corte confirma, ninguna ejecución posterior pasa con la generación anterior. Mostrar esta semántica, no prometer interrupción instantánea de SQL ya confirmado.

Corte global: deshabilitar control privado y poner el job inactive; no cancelar automáticamente programaciones ya creadas. Un tick en curso puede terminar antes de que confirme el control global. Para incidente grave, la intervención de infraestructura sobre la sesión requiere un procedimiento separado; no prometer rollback de efectos previamente confirmados.

Un resultado incierto no libera un ciclo running para avanzar. Resolver por recibo/estado actual y cierre seguro, conservar auditoría y después desbloquear explícitamente la organización. El desbloqueo no concede delegación ni vuelve a habilitar el job.

Revocación de delegado, caducidad, organización inactiva o cambio de generación: sin nuevos efectos. Errores de contrato, fuente alterada, resolución desbordada, permisos y UUID con comando diferente: needs_attention. No reclasificarlos como página vacía ni reenviar comandos modificados.

## Lectura e interfaz antes de activar

Mantener recibos históricos con trigger_installed=false tal como se emitieron; no reescribirlos. Introducir una lectura de estado actual versionada separada: instalación del job, activo/inactivo, autorización efectiva, ventana piloto, último tick, próxima elegibilidad estimada y error/bloqueo. Instalado, habilitado y autorizado son estados distintos.

Actualizar validadores, API, UI y ES/EN/FR antes de instalar el job: la lectura actual pasa a un contrato versionado que declara el estado real del disparador. Los recibos históricos conservan su formato; un cliente antiguo incompatible recibe un error de actualización requerida, nunca una lectura actual falsa con trigger_installed=false. Las acciones manuales no deben ignorar un ciclo periódico ni reutilizar sus UUID sin el estado actual. No mostrar completed como informe generado o entrega realizada.

## Observabilidad y retención

Cron ofrece historial de ejecución, no evidencia suficiente de éxito funcional. Conciliar tick, ciclo, visitas y recibos de materialización. Diferenciar idle, skipped, completed, retry_later, needs_attention y fallo de infraestructura.

Alertas operativas mínimas: ausencia de ticks durante tres intervalos con job activo, fallo de entrada/timeout, bloqueo por organización y discrepancia journal/efectos. No añadir correo, webhook ni destinatarios en esta fase. Verificar que la monitorización detecta también fallos donde la transacción no pudo escribir journal.

Un job por minuto produce hasta1440 entradas diarias de infraestructura, además del journal de dominio cuando corresponda. pg_cron no limpia automáticamente su historial. Medir tamaño y preparar después una política de retención autorizada; esta entrega no borra ni programa borrados de auditoría.

## Plan de implementación y puertas

| Entrega | Resultado verificable |
|---|---|
| 7L-F-A | Base privada, control apagado, allowlist vacía, journal/cursor global y reversión protegida; SQL y pruebas locales para revisión |
| 7L-F-B | Ejecutor SQL atómico sin cron instalado: cuotas, concurrencia, fallos, rollback y deduplicación por slot |
| 7L-F-C | Lectura/API/UI compatibles y controles de operación, auditoría y bloqueo |
| 7L-F-D | Instalación inactive y metadatos verificados; identidad/límites aceptados en piloto real, cancelación remota por statement_timeout pendiente |
| Piloto | Autorización específica de activación temporal y delegación; primero página vacía, luego una candidata, fallo y recuperación, corte y limpieza |

2026-12-03 — 7L-F-C preparada localmente: RPC de estado/historial/detalle por organización, API GET autenticada y UI ES/EN/FR de recuperación. Dos helpers de política actualizan el flag real de instalación conservando recibos históricos.40 controles SQL y249 pruebas JS/React aprobados; build Node24 y seis vistas simuladas escritorio/móvil revisados. SQL NO aplicado y web NO publicada; ver GEOFIELD_AUTOMATION_STAGE7LFC_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7LFC_REVIEW.sql. Siguiente puerta: autorización exacta del SQL de lectura antes de publicar y pilotar. Sin cron ni Producción.

Aplicar cada SQL exacto solo después de la autorización correspondiente. Instalación no implica activación. Piloto futuro limitado a Test Limite Org Preview, hasta30min, máximo dos ciclos aceptados y una materialización total, independientemente de cuotas superiores; materialización crea solo una programación pendiente. Estos límites requieren contadores explícitos, no solo expiración. Preservar el job inactivo y controles deshabilitados al finalizar; pausar reglas y cancelar la programación de prueba sin borrar historia.

## Pruebas de aceptación

- Sin control/allowlist, caducidad, proyecto incorrecto y roles no autorizados: cero efectos.
- Duplicado simultáneo de slot, dos slots concurrentes y fallo después de cada escritura: un solo commit o rollback íntegro.
- Repetición después de respuesta perdida consulta el resultado del mismo tick.
- Seis reglas con límite5:5→1→5; tres organizaciones con presupuesto de una por tick: rotación sin inanición, incluidos skips.
- Intervalo300s y hora móvil exactos; cambio de generación, presupuesto diario UTC y corte concurrente.
- Candidata inválida entre válidas: rollback de todo el ciclo, cursor de reglas sin avanzar y atención persistente.
- Ciclo manual running/caducado: no robo, no nueva adquisición ni movimiento del cursor de reglas.
- Timeout total y reinicio de conexión: rollback o commit conciliable por slot; alerta por ausencia de journal.
- Página vacía completa; reglas desaparecidas y ninguna activa; misma ocurrencia cancelada no recreada.
- Histórico y contrato anterior conservados; nueva lectura distingue instalación, activación y autorización.
- Piloto real del cron: evidencia del rol ejecutor, límites efectivos de sentencia, corte y limpieza; no sustituirlo por una llamada manual.
- Regresión de rutas manuales, productividad, GPS y Android cuando corresponda; sin cambio de despacho, informes o Producción.

## Fuentes y siguiente acción

Documentación oficial consultada el3 de diciembre de2026:
- https://supabase.com/docs/guides/cron — ejecución SQL interna e historial.
- https://supabase.com/docs/guides/cron/quickstart — nombres únicos/upsert, activación separada e historial sin limpieza automática.
- https://supabase.com/docs/guides/functions/schedule-functions — alternativa HTTP/Edge, descartada para este alcance SQL.
- https://supabase.com/changelog.md — índice consultado; sin adoptar actualizaciones SDK/CLI por esta entrega.

7L-F-A autorizada/aplicada y verificada el3 de diciembre en Preview, migración20261203172513. Cinco tablas privadas vacías, seis helpers cerrados,75 denegaciones remotas y prueba de auditoría/activación revertidas;130 controles locales conservados. Configuración y hashes anteriores intactos. Sin ejecutor ni cron. Ver GEOFIELD_AUTOMATION_STAGE7LFA_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7LFA_APPLIED.json. Siguiente7L-F-B: ejecutor transaccional sin instalar cron.

7L-F-B preparada el3 de diciembre: ejecutor SQL privado atómico, deduplicación por minuto y lectura de recuperación, límites por piloto y organización, bloqueo de errores y preservación de ciclos previos. Contexto de infraestructura directo postgres separado de JWT, con membresías conservadas.68 pruebas PostgreSQL17.12 sin red aprobadas, incluidas fallas, cancelación, concurrencia y rotación5→1→5. SQL NO aplicado; SHA256b86205ad95cedca9b401eb8ef2dde1e2eb1fe8d76dd78a88e6c80fd514833335. Ver GEOFIELD_AUTOMATION_STAGE7LFB_REVIEW.md. No configura, instala ni activa cron.

2026-12-03 — 7L-F-B exacta autorizada/aplicada exclusivamente Preview, migración20261203175028_automation_stage7lfb_preview.sql, SHA256b86205ad95cedca9b401eb8ef2dde1e2eb1fe8d76dd78a88e6c80fd514833335. Verificación remota de solo lectura aprobada: nueve funciones privadas invoker cerradas;84 intentos reales de API sobre tablas/funciones denegados en transacción revertida. Cinco tablas privadas vacías; política14 deshabilitada sin delegado y cero running. Solicitudes9/programaciones12/ocurrencias5/ejecuciones4 y hashes de datos intactos; huella de funciones ajenas a las cuatro sustituciones0196123989f28b8110a5f91e94387c6b conservada. Sin avisos nuevos de seguridad.68 pruebas locales conservadas. No se ejecutó un ciclo remoto, no se concedió delegación ni se instaló cron. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7LFB_APPLIED.json. Siguiente7L-F-C: lectura e interfaz de operación/recuperación; Producción sin cambios.


2026-12-03 — 7L-F-C SQL aplicada y API/interfaz publicadas en Preview (migración20261203220225, commit918afd6). Controles remotos y datos intactos; piloto web autenticado pendiente por Chrome desconectado. No cron, delegación ni ejecución. Completar lectura con sesión real antes de cerrar C y avanzar a instalación inactiva7L-F-D. Ver GEOFIELD_AUTOMATION_STAGE7LFC_REVIEW.md.

2026-12-03,17:17 America/Guayaquil — 7L-F-C cerrada: Chrome reconectado y piloto autenticado owner en Test Limite Org aprobado. Estado real leído e historial vacío confirmado. Solo lectura, sin cron, delegación ni ejecución. Siguiente7L-F-D: preparación de instalación inicialmente inactiva.

2026-12-03 — 7L-F-D preparada: instalación inactiva atómica con pg_cron1.6.4, lectura endurecida de metadatos, reversión protegida.57 controles SQL y contratos JS aprobados; pruebas reales de scheduler solo locales sin red. SQL NO aplicado, sin job ni activación en Preview. Pendiente autorización del archivo exacto GEOFIELD_AUTOMATION_STAGE7LFD_REVIEW.sql. Ver GEOFIELD_AUTOMATION_STAGE7LFD_REVIEW.md.

2026-12-03 — 7L-F-D exacta autorizada/aplicada exclusivamente Preview, migración20261203223925. Job2 instalado inactivo, metadatos válidos y cero ejecuciones/ticks.9 accesos indebidos denegados; hashes de once tablas y funciones ajenas intactos; sin avisos nuevos de seguridad. Piloto web owner en Test Limite Org aprobado17:42 America/Guayaquil. Sin delegación ni activación. Evidencia GEOFIELD_AUTOMATION_STAGE7LFD_APPLIED.json. Siguiente: piloto de activación temporal con autorización específica; identidad/timeouts reales de Preview todavía no acreditados.

2026-12-03 — Preparado primer piloto de infraestructura7L-F: activación del comando exacto sin control global ni delegación; cierre auxiliar cada5s tras resultado o plazo3min, más parada de recuperación.27 controles pg_cron real locales aprobados y entornos detenidos. Preview NO activado. Pendiente autorización específica de ACTIVATE_REVIEW.sql y STOP_REVIEW.sql; no equivale al piloto de página vacía del coordinador. Ver GEOFIELD_AUTOMATION_STAGE7LF_PILOT_INFRA.md.

2026-12-03 — Piloto real de infraestructura autorizado/completado: cron2 succeeded una vez17:54:00 America/Guayaquil,27.384ms; cierre automático job3 a17:54:02, ambos inactivos. Precondiciones de identidad/contexto/límites aceptadas por runner intacto; sin prueba de cancelación por timeout en Preview ni ejecución del coordinador de negocio. Cero ticks/delegación/admisiones/controles; hashes de13 tablas y funciones conservados, sin avisos nuevos. Piloto web owner confirma estado cerrado e historial vacío. Evidencia GEOFIELD_AUTOMATION_STAGE7LF_PILOT_INFRA_COMPLETED.json. Siguiente puerta: preparar página vacía del coordinador con delegación temporal específicamente autorizada.

2026-12-03 — Preparación previa del piloto de página vacía: 31 controles locales aprobados. La autorización y ejecución posteriores se documentan a continuación.

2026-12-03 — Piloto real de página vacía autorizado y completado exclusivamente en Test Limite Org de Preview mujwsfhkocsuuahlrssn. Ventana 21:55:29–21:58:29 America/Guayaquil; único ciclo aceptado a21:56:00, tick1c18b70d-bab6-49e9-8fff-2b92a036887d y ciclo2e34298b-8b6a-4027-bbd5-4f47cb979302 completed. Cero items, página examinada vacía y cero materializaciones. Cron principal run6443 succeeded en128.288ms; cierre auxiliar run6444 automático, sin parada manual. Jobs2/4 inactivos, control/admisión apagados, política18 sin delegado ni expiración y cero running. Conservados hashes de seis tablas de fuentes/efectos, funciones, recibos históricos, otras organizaciones y metadatos de jobs previos; cero avisos nuevos de seguridad. Sesión web propietaria verificó estado, historial y recuperación individual a21:59:36/41/51, con resultado Completada y cero programaciones. Evidencia workspace outputs/GEOFIELD_AUTOMATION_STAGE7LF_EMPTY_COMPLETED.json. No despachos, informes, cambios de reglas ni Production. Siguiente puerta: preparar piloto con candidata y presupuesto acotado; activación/materialización futuras no autorizadas por este piloto.
