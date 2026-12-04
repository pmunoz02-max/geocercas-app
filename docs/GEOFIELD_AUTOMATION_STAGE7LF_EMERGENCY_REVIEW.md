# 7L-F — Corte de emergencia y cierre

4 de diciembre de2026, America/Guayaquil. AUTORIZADO, EJECUTADO Y CERRADO en Preview. Sin push ni Production. La preparación original permanece como referencia del alcance aprobado.

## Resultado remoto verificado

2026-12-04 — Piloto real de corte/limpieza sin habilitar autorizado y completado exclusivamente en Test Limite Org de Preview. START00:48:57.168938 America/Guayaquil, pilotf20d1bb0-fbfc-4e49-988c-29cca976bea7. Primer tick96d345b7-bc1b-4b98-8d7e-5fafd514cd4e skipped/policy_disabled a00:49 con política29, corte activo y permiso apagado; principal pausado. CLEAR exacto supervisado confirmó política30 sin corte y permiso todavía apagado. Segundo tick939ea326-32f6-4050-ae37-40dc7297a44d skipped/policy_disabled a00:50 con política30. Cero ciclos aceptados y cero materializaciones. Cierre automático00:50:03, política31 sin corte/delegado/expiración y deshabilitada, control16/admisión14 apagados, jobs2/8 inactivos y cero running. Cinco operaciones auditadas; runs principales6478/6491 succeeded22.375/20.002ms. Hashes de nueve tablas de negocio/fuentes/efectos/artefactos y funciones intactos, sin nuevas admisiones ni visitas. Web owner verificó estado/historial00:51:06/12 y recuperó ambos resultados00:51:22/35. STOP manual no necesario. Evidencia workspace outputs/GEOFIELD_AUTOMATION_STAGE7LF_EMERGENCY_COMPLETED.json. No acredita interrupción de transacción en curso. Sin despacho, informes ni Production; sin activación permanente. Siguiente: consolidar el cierre y los pendientes operativos de7L-F.

## Alcance exacto

Solo Supabase Preview mujwsfhkocsuuahlrssn, Test Limite Org (5500b0ab-fa37-4232-89ae-31d70ccc56a9). Propietario/delegado temporal pruebatugeo@gmail.com, e0075bde-e518-4898-aabe-c34ecc3deb29. Ventana máxima3min, CERO materializaciones y resultado esperado de cero ciclos aceptados. No crear/activar reglas, programaciones, solicitudes, informes ni artefactos; no despachar ni entregar.

Comprobar que el corte rechaza una adquisición nueva y que limpiar el corte NO habilita la política. No acredita cancelar una transacción en curso, interrumpir SQL confirmado ni cancelar programaciones anteriores. El corte se confirma antes de activar el cron principal; no se introduce carrera deliberada con efectos.

Los contadores privados admiten como mínimo max_pilot_cycles=1; se conserva ese límite y max_pilot_materializations=0 como defensa adicional. La garantía probada de cero ciclos deriva del permiso deshabilitado tanto con corte como después de limpiarlo. Un ciclo aceptado inesperado invalida el piloto y dispara cierre. El supervisor espera dos ticks omitidos; no se presenta como contador independiente de intentos de infraestructura si cron/supervisor están indisponibles. El vencimiento funcional y STOP sirven como cierre de recuperación.

## Estado remoto verificado

Lectura del4 de diciembre00:44:33: política26 sin delegado, control/admisión11, programador instalado/válido/inactivo y cero jobs/operaciones de esta prueba. Historia previa85a08c33-5107-437f-bb48-3b2711ad30ba conservada. Evidencia workspace outputs/GEOFIELD_AUTOMATION_STAGE7LF_EMERGENCY_REMOTE_READONLY.json.

Este escenario no necesita esperar la cuota de un ciclo/hora: el ejecutor rechaza por política antes de adquirir y consumir una admisión. No se elevan cuotas ni se reinician registros; permanecen300s/1 ciclo por hora/1 candidata/1 efecto diario UTC. No hay ventana de segundos especial para START.

## Secuencia propuesta

| Paso | Estado verificable |
|---|---|
| START | Configura delegado27, registra enable28 y emergency_stop29 en la MISMA transacción; el estado confirmado es corte=true/periodic_enabled=false. Control/admisión13 y cron principal activados solo para observar rechazo |
| Primer minuto | Tick skipped/policy_disabled con settings_version29, sin ciclo, admisión, visita ni efecto; el supervisor pausa el principal cuando su ejecución terminó |
| CLEAR supervisado | Tras confirmar el primer rechazo y la pausa, clear_emergency30 deja corte=false y periodic_enabled=false; registra control14/15 y activa solo cron para observar otro rechazo |
| Segundo minuto | Tick skipped/policy_disabled con settings_version30, también0/0; limpiar el corte no habilitó ejecución |
| STOP automático/manual | Control16 y admisión14 apagados en el recorrido normal; política31 sin corte, sin delegado/expiración y permiso apagado; ambos jobs inactivos |

START es serializable; toma el lock global existente y valida identidad postgres/sesión postgres, proyecto fijo, hashes de runner/escritor, metadatos del job, política26/controles11 y el piloto anterior con exactamente dos ticks (transient_lock y completed). Revalida owner en ambos catálogos, ninguna regla activa ni ciclo running, ningún otro permiso delegado, jobs Preview inactivos y sin ejecuciones inconclusas. Los UUID7f2e0000 de política deben estar sin usar. Cualquier deriva aborta la transacción.

Renueva control/admisión deshabilitados a12, presupuesto1/0 y vencimiento3min; el guard existente asigna nueva pilot_id. Configura delegado, habilita y corta mediante las RPC auditadas; nadie observa una política habilitada confirmada entre enable28 y corte29. Conserva todas las funciones, roles/grants y el comando exacto del cron principal. Crea solo geofield-preview-emergency-stop-v1 inicialmente inactive y activa ambos jobs en el commit. No hay DDL, secretos ni JWT artificial.

El supervisor despierta cada5s y comparte lock con runner/CLEAR. Con un tick esperado y control13 pausa el principal solamente cuando no queda ejecución inconclusa, evitando cancelar una sentencia que todavía retorna. Ante dos ticks, un resultado inesperado, error de infraestructura o vencimiento, ejecuta el mismo cuerpo STOP revisable. No limpia el corte automáticamente después del primer tick para continuar: esa acción exige CLEAR supervisado.

CLEAR exige un único tick real skipped/policy_disabled0/0, política29 cortada y deshabilitada, principal pausado/válido, supervisor activo, sin running ni reglas activas y suficiente plazo hasta el próximo minuto más15s. Usa una operación fija clear_emergency y confirma explícitamente que periodic_enabled permanece false. Su marcador auditado en control15 permite repetir CLEAR en15/16 sin reactivar ni añadir auditoría. No modifica cuotas ni vuelve a llamar enable.

## Cierre y conflictos

STOP se ancla al pilot_id del evento control12 con motivo exacto. Apaga control/admisión y principal antes de retirar delegado. Si se cierra todavía con política29 cortada, usa la misma operación CLEAR para pasar a30 deshabilitada y después retira delegado31. Si CLEAR ya ocurrió, solo retira delegado. Repetir STOP no añade cambios cuando quedó cerrado. Sin primer tick también permite cierre anticipado limpio.

No sobrescribe una política posterior de otro operador ni otro piloto. Ante revocación/conflicto, las puertas globales y cron quedan apagados aunque falle la retirada de delegado; emite advertencia, conserva diagnóstico y la delegación caduca a3min. Releer y repetir el mismo STOP supervisadamente si corresponde. Ese estado no acredita éxito. No borrar jobs, historial, ticks, operaciones ni programaciones anteriores. No ampliar statement_timeout15s/lock_timeout2s del principal; auxiliar10s.

## Validación completada

42 controles SQL aprobados, cero fallos, PostgreSQL17.6 y pg_cron1.6.4 reales en contenedor network=none. Incluye9 denegaciones de START/CLEAR/STOP, actor/versión/generación incorrectos, corte confirmado, enable bajo corte rechazado, generación vieja rechazada, rechazo antes de adquirir, CLEAR prematuro/conflictivo, cierre anticipado, vencimiento sin tick y revocación de owner. Los dos ticks reales quedaron skipped/policy_disabled. Cero nuevos ciclos, admisiones, visitas, programaciones y ocurrencias. Hashes de todas las fuentes/efectos incluidas y auditorías históricas intactos; cinco operaciones nuevas de política. Cierre y CLEAR repetidos no reactivan.

Contratos JS status/history/cut/detail/policy aprobados con Node24.12.0; versiones29/30 y0/0 verificadas. Son fixtures locales, no evidencia de Preview ni sesión web. El fixture no incluye la tabla de artefactos; debe verificarse en la conciliación remota futura. Solo se sustituyeron UUID sintéticos locales; el plazo se acortó exclusivamente en una prueba revertida de vencimiento. No se envejeció historia ni desactivaron triggers.

La revisión automática rechazó inicialmente la restauración de SUPERUSER en el script de pruebas. Se eliminó esa ampliación; las pruebas se ejecutaron con postgres NOSUPERUSER y se comprobó que seguía así al finalizar. Contenedor detenido, jobs inactivos. Docker Desktop instalado se inició para ejecutar las pruebas. No se requiere cambio de privilegios remoto.

Evidencias workspace outputs/GEOFIELD_AUTOMATION_STAGE7LF_EMERGENCY_TESTS.json, _LOCAL_CUT.json, _LOCAL_FINAL.json y _LOCAL_CONTRACT.json. No cambia producto/dependencias; no requiere build de la web.

## SQL exactos para autorización

Prefijo workspace outputs/GEOFIELD_AUTOMATION_STAGE7LF_EMERGENCY_:

- START_REVIEW.sql — SHA25653ce033f7932a73d3b81caa0d565b3909c0ed32cb703e7b5d16be34553bab961
- CLEAR_REVIEW.sql — SHA2562d6bb7bf0c4160ebb8700013cababa2a79341c013a6cdca29d7575d86b3e5385
- STOP_REVIEW.sql — SHA2563b632eedbb6b1561bcb4b5f65ad3faa99aa01f21a301ef5a1daa8ea4161b9399
- OBSERVE.sql (solo lectura) — SHA256860d207fd28a5e57399dfc7ef8ea145b7ae9bcbd1f0bd2ca0f8f219d1f1f4241

El plan exige autorización de cada SQL exacto antes de activar. La siguiente aprobación debe cubrir START, CLEAR tras comprobar el rechazo y STOP si hace falta, exclusivamente en la organización/proyecto y ventana descritos. Ante respuesta incierta, usar OBSERVE; no repetir START. Capturar baseline remoto de fuentes, ciclos/admisiones, artefactos, funciones/permisos y otras organizaciones. Conciliar ambos ticks29/30, cinco auditorías y cierre, y recuperar ambos resultados con sesión web real antes de declarar el piloto completado.

Fuentes consultadas: [Supabase Cron](https://supabase.com/docs/guides/cron/quickstart), estados e historial; [changelog](https://supabase.com/changelog.md), sin actualizar SDK/CLI. La semántica del corte se verificó en las RPC instaladas y las pruebas locales.
