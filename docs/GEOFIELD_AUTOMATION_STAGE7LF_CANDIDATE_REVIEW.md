# 7L-F — Preparación del piloto con una candidata

2026-12-03, America/Guayaquil. AUTORIZADO, EJECUTADO Y CERRADO en Preview. Sin publicación externa. La preparación original se conserva debajo.

## Resultado remoto verificado

2026-12-03 — Piloto real con candidata autorizado/completado exclusivamente en Test Limite Org de Preview. Inicio23:12:56.284564 America/Guayaquil, único tick3692567e-911d-401d-b03f-3f677eec63e4 completed a23:13:00 con accepted_cycles1/materializations1; cicloa3050711-d4a4-4767-bebc-e3b310c67437 y un elemento de regla7df2f5dd-f752-4e5d-b1ce-8776d9a195e5. Ocurrenciab2682e57-d025-4717-88a7-ecc83f150190 y programaciónde896460-2647-4414-9d13-44a49f6032ec creada y cancelada/version2 por cierre automático a23:13:02; regla pausada/version3. Runs6450/6451 succeeded, principal569.626ms. Política22 apagada sin delegado/expiración, control/admisión6 apagados, jobs2/5 inactivos, cero running; STOP manual no necesario. Hashes globales de solicitudes, ejecuciones, artefactos, funciones y reglas/programaciones anteriores intactos. Sesión web propietaria verificó estado, historial y recuperación del tick a23:14:30/35/48. Sin despacho, informes ni Production. Evidencia workspace outputs/GEOFIELD_AUTOMATION_STAGE7LF_CANDIDATE_COMPLETED.json. Siguiente puerta: preparar fallo y recuperación controlados; no activarlos bajo esta autorización.

## Alcance exacto propuesto

Exclusivamente Supabase Preview mujwsfhkocsuuahlrssn, Test Limite Org (5500b0ab-fa37-4232-89ae-31d70ccc56a9). Propietario/delegado temporal: pruebatugeo@gmail.com, e0075bde-e518-4898-aabe-c34ecc3deb29. Hasta tres minutos calculados por PostgreSQL al iniciar. Un ciclo aceptado y como máximo una materialización global y de organización. No despachar, generar archivos, entregar informes ni modificar Production.

Usar la plantilla CSV existente 42a0dfd8-455b-45d3-a17b-04dfdb6b8a41, hash de solicitud a24d2771a86a88e2ab06dd62673afe203cf3c58bd071a1943d8d45c787e6878b. No se crea una solicitud de informe nueva. El inicio crea una regla diaria restringida a una única fecha local, con hora diez minutos después del inicio (redondeada al minuto) y ventana de60min. Zona America/Guayaquil; si cruza medianoche, empieza y termina en la fecha local resultante. La regla se activa únicamente para este piloto. El cierre la pausa y cancela su única programación de prueba, conservando ocurrencia, recibos y auditoría.

## Estado comprobado y límites conservados

Lectura remota a22:18:16 del3 de diciembre: programador instalado, válido e inactivo; política18 apagada/sin delegado; control y admisión3 apagados; cero reglas activas, cero reglas/cron auxiliar del nuevo piloto. Se conserva el piloto vacío anterior 1dba4391-3d5a-43d4-8c76-e28004d743bf y su tick. Evidencia workspace outputs/GEOFIELD_AUTOMATION_STAGE7LF_CANDIDATE_REMOTE_READONLY.json.

No se amplían cuotas:300s entre ciclos, un ciclo por hora, una candidata por ciclo y una materialización delegada por día UTC. El ciclo vacío anterior cuenta para la hora móvil; según la lectura actual, el primer inicio admisible es después del3 de diciembre22:56:00.064628 America/Guayaquil (2026-12-04T03:56:00.064628Z). El SQL vuelve a comprobarlo al ejecutarse; otra actividad puede desplazar ese límite. Rechaza cualquier efecto delegado ya registrado en el día UTC. No se envejecen registros ni se reinician contadores remotos para eludir cuotas.

## Inicio y recuperación

Transacción serializable, entrada postgres y proyecto por contexto fijo. Conserva el comando exacto del job principal, funciones y permisos. Revalida owner vigente en ambos catálogos, versión18, control/admisión3, piloto anterior y tick completed vacío, ausencia de ciclos running/otros permisos delegados, jobs auxiliares anteriores inactivos, ninguna ejecución cron inconclusa, ninguna regla activa y fuentes vigentes. Los UUID fijos 7f1c0000 identifican exclusivamente las operaciones de este piloto y deben estar sin usar.

Crea/activa la regla con las RPC existentes y confirma exactamente una candidata. Renueva control y admisión deshabilitados (versión4, presupuestos1/1); el guard existente asigna otro pilot_id sin reescribir historia. Configura delegado (política19), habilita política20 y control/admisión5. Crea geofield-preview-candidate-stop-v1 inicialmente inactive y activa ambos jobs en el mismo commit. No hay DDL, funciones nuevas, grants, JWT artificial ni cambios de extensiones.

Una respuesta perdida se concilia mediante OBSERVE y el tick; no se repite START. Su reejecución aborta por versiones/job/operaciones ya existentes. El siguiente minuto del cron toma una página del coordinador existente; la aceptación exige que su único elemento y la página correspondan a la regla del piloto. Durante esa ventana no se deben activar otras reglas ni operar manualmente la coordinación en esta organización: el runner conserva selección por organización, no una allowlist por regla. El presupuesto1 limita efectos pero no sustituye esa condición operativa; una interferencia no se acredita como éxito y requiere revisar el recibo.

## Cierre acotado

El auxiliar comprueba cada5s: primer intento principal finalizado después del inicio, con éxito o error, o vencimiento a3min. Su cuerpo es el mismo STOP revisable. Se ancla al pilot_id del evento control4 con motivo exacto; no modifica un piloto posterior. Toma el advisory lock compartido con el runner, apaga control/admisión y cron principal antes de intentar limpieza funcional.

Pausa solo la regla creada por la operación fija y en active/version2. Cancela solo la programación enlazada a su ocurrencia, pendiente/version1 y del actor/plantilla esperados; no cancela programaciones anteriores ni revierte despachos ajenos. Cierre esperado: regla paused/version3, programación cancelled/version2, política21 deshabilitada y22 sin delegado/expiración; ambos jobs inactivos, control/admisión6 apagados, cero running. Repetir STOP no añade auditorías cuando ya quedó cerrado.

Los cambios posteriores de versión/actor y la revocación de membresía no se fuerzan ni sobrescriben. Ante conflicto, el cierre global y del cron se conserva aunque falle pausa/cancelación o retirada de delegado; se emite advertencia y se revisan OBSERVE y los estados. La delegación y los controles caducan a3min por reloj del servidor. Ese caso no se declara piloto aprobado. El cierre físico del auxiliar depende de disponibilidad de pg_cron; STOP permite recuperación supervisada.

## Validación local completada

40 controles SQL, cero fallos, PostgreSQL17.6 y pg_cron1.6.4 reales en contenedor network=none, postgres sin superusuario durante pruebas. Incluye denegación a anon/authenticated/service_role, cuotas, versiones, actor/piloto/fuentes incorrectos, selección única, una materialización, ausencia de tick, revocación durante ventana, cierre y repetición. Ciclo real local completado con un elemento y una ocurrencia; programación cancelada, regla pausada, política22 sin delegado y ambos jobs inactivos. Conservados reglas/programaciones/tick anteriores, auditorías y solicitudes/ejecuciones de informes. El fixture local no incluye la tabla de artefactos; no se presenta como una prueba local de esa tabla. La conciliación remota futura debe verificar también artefactos y otras organizaciones.

Contratos JS compartidos status/history/detail/policy aprobados con Node24.12.0, tick completed/materializations1 y scheduler_active=false. Esto no es evidencia de sesión web ni ejecución en Preview. Se sustituyeron solo UUID/plantilla/hash sintéticos locales y se envejeció la admisión local anterior para probar cuota sin esperar una hora; esas operaciones no existen en los archivos revisables remotos. Contenedor detenido al finalizar.

Evidencia workspace outputs/GEOFIELD_AUTOMATION_STAGE7LF_CANDIDATE_TESTS.json, _LOCAL_FINAL.json y _LOCAL_CONTRACT.json. Sin cambios de producto, no requiere nuevo build de la aplicación.

## Archivos para autorización específica

- START_REVIEW.sql: d817be8e7ae1bdcbe4b23573e5f469a267a1dc4dfa25b232aae43608145e7837
- STOP_REVIEW.sql: a0d9ce94526a5638a8b6528d6af95e53bf59b75f4374afda255d98c6ee910bb7
- OBSERVE.sql (solo lectura):7de80d425443572f27b017903560ab0dd972c54c97f45e52c352f6cfac45730c

Prefijo workspace outputs/GEOFIELD_AUTOMATION_STAGE7LF_CANDIDATE_. Generados desde supabase/preview-releases/automation-stage7lf-candidate/. La preparación no autoriza activar ni materializar; el plan exige autorización del SQL exacto. El piloto futuro debe comparar baseline de fuentes, otras reglas/organizaciones, funciones/permisos y artefactos; conciliar tick→ciclo→elemento→ocurrencia→programación cancelada; después verificar historial y recuperación con sesión web real. Un ciclo vacío, omitido o con error no acredita este piloto.

Fuentes revisadas: [Supabase Cron quickstart](https://supabase.com/docs/guides/cron/quickstart), activación/inactivación e historial; [changelog](https://supabase.com/changelog.md), sin adoptar cambios SDK/CLI. Se usan los mismos objetos y contratos instalados.
