# 7L-F — Fallo transitorio y recuperación supervisada

Preparado el3 y autorizado, ejecutado y cerrado el4 de diciembre de2026, America/Guayaquil. Sin push ni Production. La preparación original se conserva como referencia.

## Resultado remoto verificado

2026-12-04 — Piloto real de fallo y recuperación autorizado/completado exclusivamente en Test Limite Org de Preview. START exacto a00:29:45.061604 America/Guayaquil tras dos rechazos horarios sin efectos y espera de reloj solo lectura previa al archivo intacto. Pilot85a08c33-5107-437f-bb48-3b2711ad30ba: tickf329930f-a5c0-4ee3-9648-d9013f0fe7d0 retry_later/transient_lock a00:30:00, cero ciclo/efectos y fallo contado; bloqueo liberado naturalmente a00:30:08, jobs principal/bloqueo pausados. RECOVER exacto tras verificar estado; tick84d43da0-edb3-4ca7-8388-6a6e76516ea3 completed a00:31:00, ciclodd9988e2-239b-41a1-8e40-a363d8476d8d vacío y contador de fallos restablecido. Un ciclo aceptado total, cero materializaciones. Cierre automático a00:31:01, control/admisión11 apagados, política26 sin delegado/expiración, jobs2/6/7 inactivos y cero running; STOP manual no necesario. Runs principales6460/6475 succeeded (2.045981s/66.294ms); fallo funcional conservado como retry_later. Hashes de seis tablas de fuentes/efectos/artefactos y todas las funciones comparadas intactos. Web owner verificó estado/historial00:32:41/47 y recuperó ambos ticks00:32:57/00:33:18. Evidencia workspace outputs/GEOFIELD_AUTOMATION_STAGE7LF_RECOVERY_COMPLETED.json. Sin despachos, informes ni Production. Siguiente: preparar piloto de corte de emergencia y cierre, aún no autorizado.

## Alcance propuesto

Solo Preview mujwsfhkocsuuahlrssn, Test Limite Org (5500b0ab-fa37-4232-89ae-31d70ccc56a9), propietario/delegado temporal pruebatugeo@gmail.com (e0075bde-e518-4898-aabe-c34ecc3deb29). Ventana máxima de tres minutos, un ciclo aceptado y CERO materializaciones globales y de organización. No crear ni activar reglas, programaciones, solicitudes de informe o archivos; no despachar ni entregar.

Escenario esperado: un tick retry_later/transient_lock sin ciclo durable ni efectos, pausa de revisión y un segundo tick completed con ciclo vacío tras la reanudación explícita. El tick fallido se conserva; no se edita ni se convierte en completed. La recuperación adquiere un ciclo nuevo en otro minuto. Los presupuestos máximos siguen siendo un ciclo aceptado y cero efectos; el observador limita la secuencia normal a dos ticks, pero no se presenta como un contador independiente de intentos de infraestructura si el supervisor está indisponible. Vencimiento funcional y cierre manual cubren ese caso.

## Estado remoto leído, sin cambios

Lectura del3 de diciembre23:47:13: programador válido/inactivo, política22 sin delegado, control/admisión6, cero jobs/operaciones de este escenario. Evidencia workspace outputs/GEOFIELD_AUTOMATION_STAGE7LF_RECOVERY_REMOTE_READONLY.json. El piloto anterior18b39129-a1f0-41bc-8390-5129c46f1649 permanece como historia.

Se conservan300s entre ciclos, un ciclo/hora, una candidata/ciclo y una materialización delegada/día UTC. La prueba no usa esa cuota diaria de efectos. El último ciclo aceptado obliga a esperar hasta el4 de diciembre00:13:00.066565 America/Guayaquil; como START exige segundos45..49, la primera ventana posible es00:13:45–00:13:49 del4 de diciembre, si no hay otra actividad. Se verifica de nuevo al ejecutar. No se envejece ni borra historia remota para eludir límites.

## Secuencia revisable

| Paso | Condición y resultado |
|---|---|
| START | Ventana de segundos45..49 del reloj PostgreSQL; preflight exacto, nueva generación y delegación de3min; principal y dos auxiliares activos |
| Primer minuto | Auxiliar acotado sostiene solo el advisory lock de política de la organización; el runner conserva lock_timeout2s y registra retry_later/transient_lock con0/0 |
| Revisión | Supervisor pausa el principal; deja terminar naturalmente el bloqueo y después desactiva su job. No se reanuda automáticamente |
| RECOVER | Revalida único tick transitorio, lock job terminado/inactivo, política24, admisión9 sin bloqueo y con un fallo, y suficiente ventana; reactiva solo el principal |
| Segundo minuto | Ciclo vacío completed, un ciclo aceptado/0 efectos; el runner restablece consecutive_failures=0 |
| STOP automático/manual | Deshabilita control/admisión y los tres jobs; política25 deshabilitada y26 sin delegado/expiración; historia conservada |

START usa transacción serializable y el lock global existente. Exige postgres/sesión postgres, proyecto fijo, hashes del runner/escritor de política, scheduler instalado/válido/inactivo, política22 y controles6, membresía owner vigente en ambos catálogos, cierre anterior con una materialización, ninguna regla activa, ningún ciclo running, ningún otro permiso delegado ni cron Preview activo/inconcluso. UUID7f1f0000 de política sin usar. Una deriva aborta toda la transacción. No sustituye funciones, no agrega DDL, roles/grants ni JWT artificial.

Renueva control/admisión deshabilitados a7 (nueva pilot_id y presupuesto1/0), configura delegado a23 y habilita política24/control8/admisión8. Crea geofield-preview-recovery-lock-v1 y geofield-preview-recovery-stop-v1 inicialmente inactive y activa los tres jobs en el commit. Conserva el comando exacto del cron principal.

El auxiliar de fallo despierta cada5s y solo adquiere el lock si sigue vigente esa generación8 y aún no llegó el minuto de fallo. Su transacción tiene statement_timeout25s y lock_timeout2s; usa pg_try_advisory_xact_lock para no esperar detrás de otro operador. Duerme hasta ocho segundos después del minuto elegido. El timeout y el fin de transacción liberan el lock. No bloquea filas de negocio ni cambia fuentes. Una carga que impida adquirir el bloqueo a tiempo puede hacer que no se produzca el fallo esperado; se cierra y NO se acredita el piloto.

El supervisor de5s comparte el lock global con el runner y RECOVER. Pausa tras el primer retry_later y desactiva el auxiliar de fallo solo después de que su ejecución termine, porque desactivarlo en curso puede cancelarlo. Se detiene ante un resultado distinto del transitorio esperado, dos ticks, fallo de infraestructura o vencimiento. Un cron succeeded con tick retry_later sigue siendo un fallo funcional: se concilian ambos registros.

RECOVER conserva el contador de fallo para comprobar su restablecimiento por el ejecutor. Requiere principal inactivo y metadatos válidos, auxiliar de fallo inactivo/sin ejecución inconclusa, supervisor activo, delegación vigente y plazo posterior al próximo minuto más15s. Registra control9 apagado y10 reanudado, con motivos auditados; esos eventos sirven como marcador durable. Repetir RECOVER en10/11 con el marcador devuelve sin reactivar ni añadir auditoría. No modifica la admisión ni reinicia cuotas. Sin primer tick real, con conflicto, bloqueo, otra regla activa o ventana insuficiente, rechaza.

## Cierre y límites de recuperación

STOP se ancla al pilot_id del evento control7 con motivo exacto. Apaga las puertas antes de retirar delegado, conserva límites y auditorías y no sobrescribe un piloto posterior. Cierre normal tras recuperar: control11, admisión11 sin fallo/bloqueo y política26 sin delegado/expiración. Cierre anticipado conserva el contador diagnóstico en lugar de fingir recuperación. La revocación de owner puede impedir retirar delegado; no impide confirmar el cierre global/cron y se emite advertencia. La delegación igualmente vence a3min; hay que releer estados y repetir STOP supervisadamente si corresponde. Ese estado no acredita éxito.

No se promete interrupción instantánea de SQL ya confirmado. STOP puede desactivar el job de bloqueo aún en ejecución como medida de cierre; si la retirada de política choca con ese lock, las puertas permanecen apagadas y se reintenta el mismo cierre después de su liberación. No se borran ticks, eventos, recibos, jobs ni registros de ejecución remotos.

## Validación local

43 controles SQL aprobados, cero fallos; PostgreSQL17.6/pg_cron1.6.4 reales, contenedor network=none y postgres sin superusuario durante pruebas. Incluyen9 denegaciones de START/RECOVER/STOP, cuota horaria, versiones/actor/generación incorrectos, ventana de inicio, recuperación prematura, corte anticipado y revocación. Ejecución real: bloqueo transitorio, rollback sin admisión/ciclo/visita, pausa, liberación natural, reanudación repetida sin auditoría extra, ciclo vacío y cierre de tres jobs. Conservados fuentes, programaciones, ocurrencias, solicitudes y ejecuciones de informes, ticks y auditorías anteriores. Un único nuevo ciclo/admisión/visita; cero efectos. La tabla de artefactos no forma parte del fixture local; se debe incluir en conciliación remota futura.

Contratos JS status/history/failure/detail/policy aprobados con Node24.12.0. Comprueban recuperación tanto del tick retry_later como del completed y estado final inactivo. Son fixtures locales, no sesión web ni evidencia de Preview. Contenedor detenido al finalizar.

Solo en pruebas locales se sustituyeron UUID y se envejecieron admisiones anteriores; se reconstruyó el fixture anterior tras corregir la desactivación prematura del bloqueo. reset-local-fixture.py está acotado al contenedor sin red y nunca se despliega ni integra en SQL revisable. Las pruebas revertidas omiten solo la guarda horaria para poder cubrir precondiciones; la secuencia real usa la guarda exacta. Ningún archivo revisable remoto edita historia o desactiva triggers.

Evidencias workspace outputs/GEOFIELD_AUTOMATION_STAGE7LF_RECOVERY_TESTS.json, _LOCAL_FAILURE.json, _LOCAL_FINAL.json y _LOCAL_CONTRACT.json. No hay cambios de producto ni dependencias; no se requiere otro build de la aplicación.

## Archivos pendientes de autorización

Prefijo workspace outputs/GEOFIELD_AUTOMATION_STAGE7LF_RECOVERY_:

- START_REVIEW.sql — SHA2561acbf21cc8e9684bc130fa23c95a2dd35e2ed8c4e2a06f3953b8813707dd1953
- RECOVER_REVIEW.sql — SHA2562e56834e0869e543ff5242cf324fe20daf73ba7321be9f4eb8136fb96bd4d9e0
- STOP_REVIEW.sql — SHA25679699ccd568641bfb4966db5d0b4a4a93b2137fda3644822692027869cbae55d
- OBSERVE.sql (solo lectura) — SHA256125005a7531d485ca4faeea3eaeca068f04e16bde5858ff5c4ef2ff41473a3f3

El plan exige autorizar cada SQL exacto antes de ejecutarlo. La autorización futura debe cubrir START, RECOVER tras comprobar el fallo y STOP si hace falta; hasta3min para el delegado nombrado, cero materializaciones. Antes de activar, capturar baseline de todas las fuentes/efectos, artefactos, funciones/permisos y otras organizaciones. Conciliar los dos ticks, ausencia de efectos y cierre; después leer historial y recuperar ambos resultados con sesión web real. No usar START para resolver una respuesta incierta.

Referencias revisadas: [Supabase Cron](https://supabase.com/docs/guides/cron/quickstart), activación e historial; [changelog](https://supabase.com/changelog.md), sin adoptar versiones nuevas. Los resultados de comportamiento específico de cancelación y bloqueo proceden de las pruebas locales anteriores.
