# 7L-B — API SQL de coordinación idempotente y recuperación

2026-12-02. Preparación exclusivamente Preview `mujwsfhkocsuuahlrssn`. SQL no aplicado. La API HTTP y la interfaz corresponden a 7L-C, después de autorizar e instalar este contrato RPC. No se activa un programador periódico.

## Contrato RPC

`write_operation_automation_cycle(org, actor, operation, command)` admite cinco acciones. `acquire` recibe únicamente action y crea un ciclo con una selección del servidor: primera página de hasta cinco reglas, máximo cinco candidatas; un exceso aborta y no trunca silenciosamente. Se conserva la consulta íntegra, incluso si no hay candidatas o existen reglas bloqueadas. Una página con continuación no se presenta como selección global ni activa paginación automática.

`reclaim`, `complete` y `materialize` exigen cycle_id, expected_version textual y lease_token. `stop` exige además reason, limitado a operator_stop/lease_expired. Se rechazan campos extras, tipos incorrectos, UUID inválidos y desbordamientos de versión. Los valores del actor y organización deberán derivarse del contexto autenticado en 7L-C, nunca del cuerpo HTTP.

Acquire, reclaim y complete corresponden al mismo creador vigente. Un gestor actual distinto puede consultar el detalle y detener, incluso si el creador perdió acceso; no ejecuta bajo la identidad del creador. No hay impersonación implícita al recuperar un ciclo. Tres reservas y el plazo absoluto de diez minutos permanecen sujetos al guard instalado en 7L-A.

La selección y sus candidatas se guardan en tablas inmutables antes de producir efectos. Cada candidata conserva el comando canónico 7J-F y un operation_id generado una sola vez. Para materializar se usa ese operation_id como identificador de la llamada; otro UUID no permite seleccionar una candidata arbitraria. Los UUID reservados no pueden consumirse con acquire/reclaim/complete/stop.

Se bloquea la fila del ciclo y se comparan estado, versión, token, creador y reloj dentro de la misma transacción que llama al materializador 7J-F. El materializador conserva sus controles de regla/creador/fuentes, fecha, ventana y cuota; no hay un resolutor alternativo ni cambios automáticos de versión o fecha. Se comprueba otra vez la reserva después del efecto y después de escribir el journal: un error tardío revierte programación, ocurrencia y recibo juntos. El bloqueo de fila impide una recuperación concurrente durante ese efecto. Los bloques PostgreSQL no convierten un límite de tiempo en una garantía de servicio periódico.

Complete exige recibo de coordinación confirmado para cada candidata, no solo una ocurrencia que alguien creó por otra vía. Stop conserva planes, candidatas, recibos y materializaciones ya realizadas; no cancela sus programaciones. Cancelar o despachar sigue siendo una operación separada. Un ciclo vacío puede completarse y conserva evidencia de su consulta.

## Idempotencia y recuperación

Un journal por org/operation guarda actor, comando canónico, SHA-256, versión del evento, efecto enlazado y recibo histórico. Repetir UUID/actor/comando devuelve exactamente el recibo original, incluso después de cerrar o caducar el ciclo, sin renovar reservas ni repetir efectos. Cambiar cuerpo o actor produce conflicto. La autorización actual se verifica antes de recuperar un resultado histórico.

`read_operation_automation_cycle(org, actor, cycle_id, operation_id)` exige exactamente uno de los dos identificadores. El modo operation recupera únicamente recibos del mismo actor; el modo cycle devuelve estado actual, selección y hasta cinco candidatas con sus recibos. Es STABLE y funciona en READ ONLY. Un recibo histórico running no certifica una reserva vigente; consultar el ciclo actual antes de una nueva acción. Un 404 no autoriza inventar otro UUID o cambiar el comando silenciosamente. Tras reclaim se recuperan primero los recibos anteriores; las candidatas pendientes conservan sus UUID/comandos objetivo y se revisa explícitamente el nuevo token para ejecutar.

Tres tablas nuevas con RLS y ningún grant directo a PUBLIC/anon/authenticated/service_role. Las dos RPC SECURITY DEFINER tienen search_path vacío, UTC, límites de bloqueo/consulta y EXECUTE solo para service_role. Los seis helpers son invoker privados. Los guards protegen selección, vínculo de candidatas, correspondencia de recibos y terminales. El SQL no sustituye ningún helper de 7L-A, 7J-F o 7K-A.

## Reversión y verificación

El rollback sin CASCADE rechaza cualquier plan, candidata o recibo persistido; elimina solo objetos 7L-B cuando están vacíos. Conserva ciclos/eventos 7L-A y el ledger/programaciones anteriores. Con historia se requiere otra reversión que la preserve.

Pruebas PostgreSQL 17 locales sin red: comandos cerrados, permisos y revocación, replays, estado histórico/actual, recuperación READ ONLY, planes vacíos y positivos, operación reservada, materialización concurrente, conflictos, fuentes obsoletas, reglas pausadas, rollback tras efecto, caducidad durante journal lento, reclaim acotado y carreras de cierre/adquisición. Las ramas de caducidad acortan reservas mediante fixtures locales identificados; la prueba tardía espera el paso real del reloj y comprueba que llegó al journal sin conservar efectos. No se altera reloj ni datos remotos. Las dependencias de identidad/organización son mínimas y sintéticas; no equivale a sesión HTTP o piloto Android.

La equidad entre páginas, configuración desactivada por defecto, identidad delegada, disparador periódico, despacho, generación de archivos, distribución y retención quedan pendientes de sus entregas. Producción, GPS y facturación no cambian.

Referencia revisada: [funciones y permisos en Supabase](https://supabase.com/docs/guides/database/functions). Archivos exactos, resultado y SHA-256 en outputs/GEOFIELD_AUTOMATION_STAGE7LB_REVIEW.sql y GEOFIELD_AUTOMATION_STAGE7LB_RESULT.json.

Resultado final:133 controles aprobados/cero fallos en PostgreSQL17.12 sin red. SHA256 del SQL exacto: a53d276fbac9edfe207a7df78ec41a8cedaa9684062758032cca7f77d35c58fa. Preview conserva ciclos/eventos0/0, ocurrencias3/programaciones10/solicitudes9/ejecuciones4; hashes de ocurrencias, programaciones, solicitudes y reglas idénticos al cierre7L-A. Tres tablas y dos RPC propuestas aún ausentes. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7LB_SQL_TESTS.json y GEOFIELD_AUTOMATION_STAGE7LB_RESULT.json. Aplicación pendiente de autorización exacta.

## Aplicada y verificada — 2026-12-02

SQL exacto autorizado/aplicado exclusivamente Preview mujwsfhkocsuuahlrssn mediante apply_migration: automation_stage7lb_preview /20261202171533; SHA256 a53d276fbac9edfe207a7df78ec41a8cedaa9684062758032cca7f77d35c58fa. Prueba remota en transacción revertida: regla temporal activa, candidata/UUID persistido, acquire/replay, materialización única/replay, recuperación del recibo, rechazo de cierre pendiente y token incorrecto/recuperación anticipada, stop, complete, distinción histórica/actual y protección del journal.45 accesos directos a tablas y4 ejecuciones RPC denegados a roles sin permiso; helpers privados comprobados. Consulta con rol service_role en READ ONLY verificó lookup ausente, consulta inválida y actor desconocido denegado. No se ensayó reclamación por caducidad ni carreras remotas: conservan evidencia local de133 controles. Tras ROLLBACK: ciclos/eventos/planes/candidatas/operaciones0/0/0/0/0; ocurrencias3/programaciones10/solicitudes9/ejecuciones4 y hashes de datos/funciones anteriores idénticos. Advisor solo INFO RLS sin políticas en las tres tablas cerradas nuevas, intencional por RPC: https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy. No certifica limpieza global. Sin HTTP/UI nuevos, cron, despacho, informes o Producción. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7LB_APPLIED.json y remote-checks.sql. Siguiente7L-C: API HTTP autenticada, interfaz y piloto de coordinación supervisada.
