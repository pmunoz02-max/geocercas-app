# Piloto del coordinador — Página vacía y delegación temporal

2026-12-03, America/Guayaquil. Piloto autorizado, ejecutado y cerrado exclusivamente en Preview mujwsfhkocsuuahlrssn. La preparación y sus controles se conservan debajo como referencia del alcance exacto aprobado.

## Resultado remoto y cierre

2026-12-03 — Piloto real de página vacía autorizado y completado exclusivamente en Test Limite Org de Preview mujwsfhkocsuuahlrssn. Ventana 21:55:29–21:58:29 America/Guayaquil; único ciclo aceptado a21:56:00, tick1c18b70d-bab6-49e9-8fff-2b92a036887d y ciclo2e34298b-8b6a-4027-bbd5-4f47cb979302 completed. Cero items, página examinada vacía y cero materializaciones. Cron principal run6443 succeeded en128.288ms; cierre auxiliar run6444 automático, sin parada manual. Jobs2/4 inactivos, control/admisión apagados, política18 sin delegado ni expiración y cero running. Conservados hashes de seis tablas de fuentes/efectos, funciones, recibos históricos, otras organizaciones y metadatos de jobs previos; cero avisos nuevos de seguridad. Sesión web propietaria verificó estado, historial y recuperación individual a21:59:36/41/51, con resultado Completada y cero programaciones. Evidencia workspace outputs/GEOFIELD_AUTOMATION_STAGE7LF_EMPTY_COMPLETED.json. No despachos, informes, cambios de reglas ni Production. Siguiente puerta: preparar piloto con candidata y presupuesto acotado; activación/materialización futuras no autorizadas por este piloto.

El cierre conservó las auditorías: política14 inicial, configuración15, habilitación16, deshabilitación17 y retirada del delegado18. No se restauran versiones ni se borra historia. La recuperación web posterior al vencimiento leyó el mismo tick sin repetir el inicio ni ejecutar trabajo.

## Alcance propuesto

| Control | Valor revisable |
|---|---|
| Organización | Test Limite Org,5500b0ab-fa37-4232-89ae-31d70ccc56a9 |
| Propietario y delegado | pruebatugeo@gmail.com,e0075bde-e518-4898-aabe-c34ecc3deb29 |
| Vigencia | Tres minutos calculados por PostgreSQL al iniciar |
| Presupuesto global y de organización | Un ciclo aceptado, cero materializaciones |
| Política existente | Versión14, apagada, sin delegado; límites300s/1 por hora/1 candidata/1 efecto diario conservados |
| Reglas | Todas pausadas; no crear, activar ni modificar reglas |
| Programador | Comando exacto de7L-F-D, por minuto |
| Cierre auxiliar | Nuevo job geofield-preview-empty-page-stop-v1, cada5s |

La política general exige un mínimo de un efecto diario, pero los dos límites privados del piloto son cero y se verifican antes de materializar cualquier elemento. Si aparece una candidata concurrentemente, el runner revierte su adquisición/plan y registra pilot_effect_budget; no materializa. Ese resultado no acredita página vacía y obliga a revisión. El presupuesto de un ciclo impide un segundo ciclo aceptado aun si se demora el cierre. Las rutas manuales siguen teniendo sus permisos y presupuestos existentes; esta autorización no permite usarlas durante el piloto.

## Inicio concreto

start.sql comprueba usuario/sesión postgres, proyecto por contexto fijo, huellas del ejecutor y del escritor de política, instalación válida/inactiva, controles y admisiones vacíos, ausencia de ticks/running y de reglas activas, política14 y límites exactos. Revalida la membresía owner vigente en ambos catálogos. Una deriva de estado aborta toda la transacción serializable.

Usa el contexto interno de confianza ya instalado por7L-F-B y las RPC auditadas existentes; no falsifica JWT ni crea cuentas, funciones, roles o grants. Configura temporalmente al propietario como delegado (versión15), habilita política (16), inicializa control/admisión deshabilitados con presupuestos1/0 y los habilita. Crea el cierre auxiliar inicialmente inactivo y activa ambos jobs en el mismo commit. No modifica el comando del cron principal ni los otros jobs.

Los cuatro UUID de operaciones de política son fijos para poder conciliar una respuesta perdida. No se debe repetir el inicio para recuperarla: la existencia de controles/ticks/job auxiliar lo rechaza. observe.sql consulta el estado y el recibo durable sin exponer lease_token.

## Cierre y recuperación

El auxiliar ejecuta el mismo cuerpo de stop.sql después del primer intento finalizado del cron principal, con éxito o error, o al vencer el plazo. El cierre adquiere el lock global del runner, deshabilita control y admisión y pone el cron principal inactivo. Luego deshabilita la política16 (17) y retira delegado/expiración conservando límites (18), mediante las RPC y UUID auditados. El auxiliar termina inactivo. Los registros y auditorías permanecen; no se borran controles, eventos, ticks ni jobs.

El cierre se vincula al pilot_id del evento inicial inmutable. No modifica un piloto posterior con otro identificador. La retirada de política exige las versiones/actor/motivos esperados; no sobrescribe una configuración posterior de otro operador. Si se revoca al propietario o cambia la política, el bloqueo global/admisión/cron se confirma independientemente y la retirada de política queda señalada para revisión, con expiración funcional a los tres minutos. No se omite la autorización owner para forzar una limpieza. Ese caso no se marca como piloto aprobado.

El plazo y el auxiliar dependen de la disponibilidad del scheduler; los controles y la delegación caducan por reloj PostgreSQL aunque el cierre físico del job se retrase. La supervisión debe comprobar estado cerrado y usar stop.sql si hace falta. Un ciclo running no se borra ni se toma por la fuerza: se conserva para recuperación por las rutas existentes.

## Evidencia esperada

Un tick completed con accepted_cycles1/materializations0, un ciclo completed sin items y una página con examined_rule_ids vacía. Posición de página y journals/auditorías nuevos son efectos esperados del coordinador. Reglas, solicitudes, programaciones, ocurrencias, ejecuciones de informes y artefactos deben conservar sus hashes. También todos los datos de otras organizaciones y las funciones/permisos existentes.

Al terminar: ambos jobs inactivos, control/admisión apagados, política18 sin delegado ni expiración, cero running. Las versiones/auditorías se conservan como historia; no se intenta restaurar la versión14. Lectura autenticada del estado, historial y recuperación del tick con la misma sesión propietaria de Test Limite Org.

Esta puerta no incluye candidata, fallo de materialización ni generación de informes; se preparan después de comprobar el ciclo vacío. Los cambios de configuración propuestos requieren autorización exacta de start.sql y stop.sql.

## Pruebas y fuentes

Arnés con PostgreSQL17.6/pg_cron1.6.4 reales, postgres limitado y red none. UUID de organización/actor sustituidos solo en pruebas sintéticas locales. Incluye autorización, versión/membresía, regla activa previa, candidata concurrente con presupuesto cero, cierre tras revocación, ciclo vacío real por minuto, retirada de delegado y recuperación repetida. Las cancelaciones y variantes inyectadas locales no son evidencia remota.

[Supabase Cron](https://supabase.com/docs/guides/cron/quickstart): activación, frecuencias y conservación de historial. [Changelog](https://supabase.com/changelog.md) revisado sin actualizar dependencias. Se conserva la implementación de autorización, auditoría e idempotencia ya aplicada; no hay migración de esquema en este piloto operativo.

## Resultado local final

31 controles SQL aprobados, cero fallos; contratos status/history/detail/policy aprobados con Node24.12.0. El scheduler real local completó un ciclo con cero items y una página examined_rule_ids vacía; cierre automático a política18 sin delegado y ambos jobs inactivos. Historia anterior de infraestructura simulada únicamente como fixture local, ignorada correctamente por el nuevo cierre. Preservados efectos/fuentes y recibos históricos.

Tras reconstruir el catálogo de la extensión se reinicia el contenedor local antes de probar el scheduler para evitar estado previo del launcher. La preparación no recrea extensiones en Preview. Los contenedores se detienen al terminar. Evidencia en outputs/GEOFIELD_AUTOMATION_STAGE7LF_EMPTY_TESTS.json, _LOCAL_FINAL.json y _LOCAL_CONTRACT.json del workspace.

GEOFIELD_AUTOMATION_STAGE7LF_EMPTY_START_REVIEW.sql — SHA256 b3f14a41d38421027fbe16257f9094ede3bcf44b9d3224d8abd3c30a8941a3e2

GEOFIELD_AUTOMATION_STAGE7LF_EMPTY_STOP_REVIEW.sql — SHA256 d72af2c487053d5a4910ed83bbdffcae9d3df3c49306ec89b269ecac8c232345
