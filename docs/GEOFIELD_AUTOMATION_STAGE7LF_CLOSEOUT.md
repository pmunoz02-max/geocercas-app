# 7L-F — Cierre de pilotos controlados y pendientes operativos

4 de diciembre de2026. Estado: pilotos controlados cerrados en Preview; operación sostenida y Production NO autorizadas. Este documento es el resumen vigente; las notas «preparado», «pendiente» y las ventanas horarias de documentos anteriores se conservan como historia y no describen el estado actual.

## Resultado y conciliación

Lecturas de solo consulta del4 de diciembre07:08:59 y07:09:53 America/Guayaquil. Proyecto mujwsfhkocsuuahlrssn; organización de los pilotos Test Limite Org,5500b0ab-fa37-4232-89ae-31d70ccc56a9.

| Piloto real | Hora local | Resultado de dominio | Efectos y cierre |
|---|---|---|---|
| Infraestructura | 3 dic17:54 | Sin tick de dominio; una ejecución cron real | Sin delegación, admisión ni efectos; cierre automático |
| Página vacía | 3 dic21:56 | Un completed, un ciclo aceptado | Cero elementos/materializaciones; retirada de delegado |
| Una candidata | 3 dic23:13 | Un completed, un ciclo aceptado | Una ocurrencia/programación, luego cancelada; regla pausada |
| Fallo y recuperación | 4 dic00:30 y00:31 | retry_later/transient_lock y completed | Un ciclo aceptado vacío tras reanudación explícita; contador de fallo restablecido |
| Corte y limpieza | 4 dic00:49 y00:50 | Dos skipped/policy_disabled, generaciones29/30 | Cero ciclos aceptados/efectos; limpiar no habilitó la política |

Totales conciliados: siete ejecuciones del cron principal, seis ticks de dominio (tres completed, un retry_later y dos skipped), tres ciclos aceptados y una materialización. La única programación del piloto con candidata continúa cancelled/version2, sin dispatched_job_id; su regla está paused/version3. Cada completed corresponde a un ciclo completed, vínculo delegado y número exacto de recibos de efecto; los otros ticks carecen de ciclo y efectos. Ningún informe o despacho fue generado por estos pilotos.

El historial cron succeeded prueba que terminó la sentencia de infraestructura; no significa éxito funcional: el primer intento de recuperación fue succeeded en cron y retry_later en el journal. No sumar comprobaciones locales que comparten cobertura ni presentarlas como pilotos remotos.

## Estado final comprobado

- Job principal instalado y con metadatos válidos, inactive; comando original intacto.
- Los siete jobs con prefijo geofield-preview- (principal y seis auxiliares) están inactivos. El cron de mantenimiento hardware es ajeno a esta entrega y no se cambia.
- Control16 y admisión14 apagados; admisión sin bloqueo ni fallos consecutivos.
- Política31 deshabilitada, sin corte, delegado ni expiración de delegación. Ventana piloto vencida y conservada como historia.
- Cero ciclos running y cero reglas activas en la organización del piloto.
- Cinco tablas privadas con RLS, sin SELECT para anon/authenticated/service_role; runner sin EXECUTE para esos tres roles. Las rutas públicas de lectura autenticada existentes se conservan.
- Snapshots de preservación de cada piloto conservan fuentes, efectos previos y funciones dentro del alcance registrado. La conciliación final no modifica datos ni permisos.

No se ejecutó otra activación, prueba, limpieza ni despacho para elaborar este cierre. No se borran jobs, journals, eventos, recibos ni filas antiguas. Los scripts START anteriores son artefactos de un solo piloto y sus guardas ya no corresponden a las versiones actuales: no reutilizarlos como procedimiento de encendido permanente.

## Evidencia reproducible

Workspace outputs/GEOFIELD_AUTOMATION_STAGE7LF_CLOSEOUT.json contiene el snapshot final, conciliación y once comprobaciones aprobadas. Consulta reutilizable de solo lectura: supabase/verification/automation_stage7lf_closeout_readonly.sql. Las cifras son un snapshot del cierre, no una vigilancia continua.

Archivos históricos bajo outputs/:

| Archivo | SHA256 |
|---|---|
| GEOFIELD_AUTOMATION_STAGE7LF_PILOT_INFRA_COMPLETED.json | b5d71c9b4368a2430af05b036acd54b693def49d2b1a24e25f172ac7054acd23 |
| GEOFIELD_AUTOMATION_STAGE7LF_EMPTY_COMPLETED.json | 606d3f2ac213198619d97f6215c41509a333c1e02d1b94ad259de787f3e709e2 |
| GEOFIELD_AUTOMATION_STAGE7LF_CANDIDATE_COMPLETED.json | 5d03749eeb7912a0455582c977d12154bcb89ecd0a289c2205fb52b49b1a2945 |
| GEOFIELD_AUTOMATION_STAGE7LF_RECOVERY_COMPLETED.json | 442ab83f1cd62f936e9448bef12b7f060c8a23484078f55448cad1eb58e4c707 |
| GEOFIELD_AUTOMATION_STAGE7LF_EMERGENCY_COMPLETED.json | 1479155419125cbd8f09b5890e1254159f27f79e7f85af604034266693565af6 |

Estos informes incluyen lectura web autenticada con owner existente, recuperación de resultados, datos de cron y comprobación del cierre, con los límites específicos de cada entrega. La evidencia de una candidata no certifica cargas de cinco elementos, múltiples organizaciones ni una operación diaria continua.

## Pendientes y límites para operación sostenida

| Pendiente | Evidencia actual | Criterio para cerrarlo |
|---|---|---|
| Monitorización independiente | Diagnóstico web y piloto finito real de tres GET completados; journal recuperable y supervisor separado probados localmente (GEOFIELD_AUTOMATION_OBSERVER_SUPERVISOR.md) | Despliegue en entorno independiente con persistencia y canal autorizado; no hay servicio continuo ni prueba de caída del host |
| Cancelación por statement_timeout en Preview | Probe separado autorizado y cerrado el4 dic: cancelación a15,004s, marcador revertido y cierre automático; ver GEOFIELD_AUTOMATION_TIMEOUT_PROBE_REVIEW.md | Acredita cancelación de esa sentencia de infraestructura; no ejecutó run_tick ni todas sus rutas de timeout |
| Corte concurrente durante SQL en curso | Corte confirmado antes de despertar y generación antigua rechazada; controles locales existentes | Si se requiere evidencia remota, preparar carrera acotada y autorización aparte; nunca prometer interrupción de efectos ya confirmados |
| Retención y archivo | Historial conservado, sin política nueva de purga | Definir tipos, plazo, preservación de referencias, exportación/archivo, reversión y autorización exacta; probar envejecimiento y eliminación real con evidencia separada |
| Activación sostenida | Únicamente ventanas temporales de pilotos cerrados | Nuevo alcance, límites, delegado, ventana, monitor, cortes y procedimiento de apagado autorizados; no eliminar límites por conveniencia |
| Despacho/generación/entrega automáticos | El disparador solo materializa programaciones | Contrato y puertas independientes; estos pilotos no autorizan ejecutar trabajador ni enviar informes |

Medidas actuales: cron.job_run_details contiene6517 filas de todos los jobs, con fecha más antigua2026-09-28T03:12:00.117226Z. Su relación ocupa2998272 bytes; ticks131072 y eventos122880 bytes. Incluyen índices/espacio asignado y, en cron, otros trabajos del proyecto; no atribuirlos enteramente a7L-F ni extrapolar costos a partir de seis ticks. El funcionamiento del mantenimiento hardware no prueba retención de automatización. Un cron sano o backlog vacío tampoco acredita envejecimiento y eliminación completos.

Las tablas de journal tienen guardas de inmutabilidad. Retención no equivale a desactivar triggers o añadir un DELETE genérico: requiere diseño autorizado de archivo/retirada y análisis de FKs. No ejecutar una purga global de cron.job_run_details ni eliminar auditoría de otros jobs.

## Siguiente entrega propuesta

Observabilidad operativa de solo lectura, con señales normalizadas e inventario conciliado, antes de una activación sostenida. Alcance y aceptación en GEOFIELD_AUTOMATION_PERIODIC_OPERATIONS_PLAN.md. No añade programador, destinatarios, correos, webhooks ni acciones automáticas por sí sola. Retención y cualquier probe activo se preparan por separado.

Fase7 del plan maestro continúa parcial. Este cierre no da por terminadas integraciones/entregas/retención, no abre Fase8 automáticamente y no modifica los pendientes físicos diferidos de jornadas/GPS. Las referencias comerciales siguen distinguiendo pruebas simuladas, navegador y Android físico.

Fuentes actuales: [Supabase Cron](https://supabase.com/docs/guides/cron/quickstart), estados y conservación de historial; [changelog](https://supabase.com/changelog.md). Sin actualización de dependencias. Documentación y evidencia quedan locales; no se realizó push ni promoción a Production.
