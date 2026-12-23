# FIX-04B - Verificacion del servidor y cierre integral FIX-04 en Preview web

## Dictamen y alcance

**GO para cerrar FIX-04 en Preview web e iniciar FIX-05.** La prevencion UI de FIX-04A y las restricciones/transacciones actuales del servidor son suficientes. No se cambia codigo funcional, SQL, esquema, permisos, API, transporte, reconciliacion ni IndexedDB real. Se reutilizan las pruebas acreditadas, sin repetir suites o pilotos manuales.

Leidos /docs, informe FIX-04A, cierres FIX-01/FIX-02/FIX-03, contratos 1A/1B y correctivo PT409, evidencias de concurrencia 1B, handler/transport/mensajes actuales. Rama inicial preview/1a236ec40e2f2d369e4e7ca1ddbef9722d982b89. Produccion y main fuera de alcance.

## Inspeccion real de Preview, solo estructura

Se verifico el proyecto exacto mujwsfhkocsuuahlrssn (pruebatugeo, ACTIVE_HEALTHY, PostgreSQL 17.6.1.063). Una consulta SELECT de pg_constraint/pg_proc, sin consultar filas de negocio ni secretos, comprobo:

- operation_units_org_id_code_key: UNIQUE (org_id, code), sin predicado active: cubre activas e inactivas.
- Code: CHECK ^[a-z][a-z0-9_]{0,39}$; id es clave primaria y existe UNIQUE(org_id,id).
- save_operations_core(uuid,uuid,uuid,text,jsonb), SECURITY DEFINER y search_path vacio.
- Cuerpo prosrc MD5 10aa8f21d494c21aa806903651cf6f6d: identico al contrato local operations-stage1b-conflicts/proposed.sql y al instalado en el laboratorio. Es una comparacion de integridad, no una evaluacion criptografica.

La consulta solo leyo metadatos. No se ejecuto apply_migration, DDL, configuracion, escritura RPC ni limpieza remota.

## Proteccion transaccional e idempotencia

El escritor verifica actor/membresia antes del replay y serializa por organizacion con advisory_xact_lock. Busca el recibo por org/actor/operation_id y compara el hash de action/data: coincidencia devuelve prior.response antes de intentar otro INSERT; discrepancia devuelve operation_conflict/PT409. Alta, registro de solicitud y evento forman una transaccion. Un INSERT rechazado no deja recibo ni evento exitoso.

La unicidad SQL es la proteccion final frente a catalogos desactualizados o clientes simultaneos. No depende de la comprobacion UI y no considera iguales dos UUID por compartir code. No hay UUID reutilizado por el cliente ni reactivacion implicita.

## Codigo especifico y mensajes

| Situacion | SQL | HTTP publico actual | Mensaje UI |
|---|---|---|---|
| Otra alta con el mismo org/code | 23505, operation_units_org_id_code_key | 409, request_failed | Conflicto, conservar registro y solicitar revision |
| Mismo org/actor/operation_id, payload distinto | PT409, operation_conflict | 409, operation_conflict | Conflicto |
| Mismo UUID y payload original | Devuelve recibo almacenado | Contrato de exito original | Solo el recibo valido permite confirmacion ordinaria |

**No existe un codigo publico unit_duplicate**, ni se afirma que request_failed sea exclusivo de duplicados. El handler conserva el 409 y sanea nombres de constraints, details/hints y contexto SQL. FIX-03 conserva ese status aun con cuerpo ilegible; FIX-04A aporta las explicaciones de duplicado activo/inactivo cuando el catalogo autorizado lo conoce. El fallback conservador de conflicto ES/EN/FR es suficiente; no se convierte cualquier 23505 en una afirmacion falsa sobre el codigo de unidad ni se necesita modificar SQL para cerrar este alcance.

## Evidencia reutilizada y brecha cubierta

Se reutilizaron 1B (replay concurrente de orden, un evento y conflicto de version), FIX-03 (clasificacion/status/mensajes) y FIX-04A (2011/2011 pruebas, 42 archivos, build exit 0, duplicados activos/inactivos y offline). No se ejecutaron de nuevo esas suites, build, SQL de regresion general ni pruebas manuales.

Faltaba evidencia especifica para dos altas de unidad del mismo codigo. Se cubrio exclusivamente con un laboratorio efimero PostgreSQL local **17.12**, sin red (--network none), sin puertos publicados, contratos existentes inalterados y datos inventados. La version gestionada Preview es 17.6; no se afirma igualdad de versiones, solo igualdad exacta del cuerpo escritor y de la restriccion evaluada.

**15/15 comprobaciones nuevas aprobadas**, resultado en [evidencia estructurada](../verification/FIX04B_RESULTS.json):

1. Fuente del escritor identica a Preview.
2. Dos conexiones, nuevos UUID de entidad/operacion y mismo codigo: exactamente un exito.
3. Perdedor SQLSTATE 23505 de la constraint org/code, sin 40001.
4. Recibo del ganador con operation_id/id correctos y entity unit.
5. Una sola unidad tras la carrera.
6. Un recibo y un evento del ganador.
7. Cero recibos/eventos del perdedor.
8. Recuperacion exacta del recibo original tras simular perdida de respuesta.
9. Payload cambiado con mismo UUID rechazado por operation_conflict/PT409.
10. Dos llamadas simultaneas con el mismo UUID/payload devuelven el mismo recibo.
11. Un solo registro de unidad/solicitud/evento en ese replay.
12. Codigo de fixture inactivo tambien protegido por unicidad.
13. El rechazo no reactiva la unidad inactiva.
14. El duplicado inactivo no genera recibo/evento falso.
15. Replay del recibo anterior conserva su contenido historico sin cambiar el estado inactivo actual.

Ademas, una comprobacion focalizada ejecuto los modulos reales createOperationsHandler/readOperationsResponse/operationsErrorMessage con el error RPC 23505 simulado: HTTP 409/request_failed, clasificacion permanente, mensajes de conflicto ES/EN/FR y cero detalles internos. No se declara una nueva prueba HTTP remota contra PostgREST.

Un primer arranque del laboratorio aborto antes de probar altas por conversion CRLF del pipe Windows al comparar la fuente; se corrigio solo el envio binario UTF-8 del probe temporal. La ejecucion final verifica identidad exacta del cuerpo. Ningun archivo SQL ni fuente de la app se modifico. Ambos contenedores temporales se retiraron; no se usan datos ni credenciales reales.

## Conservacion, limites y publicacion

kg/tm reales permanecen inconclusos segun el corte G.6: no se abrio IndexedDB, no se consultaron sus filas ni se reenviaron, archivaron, eliminaron o confirmaron. El ensayo inactivo usa exclusivamente fixtures locales. Un recibo historico no acredita el estado actual activo de una unidad.

Aceptados los limites ya registrados de catalogo viejo/carreras y conflictos locales que requieren revision; ninguna coincidencia de codigo permite confirmar el UUID historico. No se certifica Android fisico ni Produccion. FIX-05 a FIX-08 siguen pendientes.

Publicacion documental exclusivamente origin/preview completada:

- Commit de cierre: 791311f330b7f88ac282d1e5414cb4356916baae.
- Deployment dpl_4d8mueTJcYhX3nC9koNpYsJZia5r, READY; ref preview y SHA exacto verificados por lectura de Vercel.
- URL: https://geocercas-app-v3-9s4c8e7zz-pietros-projects-338208c7.vercel.app.
- Esta evidencia se publica en un segundo commit documental sin modificaciones funcionales. No hay cambio funcional que requiera otro build.

**GO final para iniciar FIX-05.** FIX-04 cerrado exclusivamente en Preview web; main y Produccion intactos.
