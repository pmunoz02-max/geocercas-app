# Fase 7C — Reservas y límite de intentos

2026-12-01. Exclusivamente Preview mujwsfhkocsuuahlrssn. SQL exacto7C autorizado y aplicado; ver cierre siguiente. Producción sin cambios.

## Resultado

Una solicitud7B puede reservarse por un ejecutor identificado, renovarse dentro de un plazo absoluto, registrar un fallo recuperable o cancelarse. Un ejecutor antiguo no puede modificar la reserva nueva. Cada comando tiene su operation_id, recibo histórico e historial inmutable; repetirlo no consume otro intento.

Esta entrega implementa el control transaccional y su lectura autenticada. No genera archivos ni habilita trabajadores/cron. No existe transición succeeded: el éxito necesita verificar un artefacto íntegro en una entrega posterior. artifact_execution_enabled=false expresa este límite. No se presenta una reserva como una exportación realizada.

## Política fija del servidor

| Concepto | Regla |
| --- | --- |
| Intentos | Máximo3 por solicitud, sin reinicio automático |
| Reserva |60 segundos desde el reloj del servidor |
| Renovación | Hasta60 segundos desde cada renovación, nunca más de5 minutos desde el inicio del intento |
| Reintento tras fallo transitorio | Esperar30 segundos después del primero y120 después del segundo |
| Reserva abandonada | Otro ejecutor espera vencimiento más esa espera; consume un intento nuevo |
| Tercer intento abandonado | La siguiente reclamación registra exhausted, sin cuarto intento |
| Protección del ejecutor | worker_id, lease_id aleatorio y fence textual igual al número de intento deben coincidir, con reserva vigente |
| Cancelación | Inmediata en estados no terminales; limpia la reserva e invalida al ejecutor |
| Fuentes | Se comparan todas las versiones originales de órdenes al reclamar o renovar; diferencia produce conflict, sin cambiar las versiones esperadas |

El cliente no puede ampliar plazos, cambiar el máximo, aportar horas propias ni enviar errores libres. Códigos admitidos de fallo: transient_timeout, transient_storage y permanent_invalid_source. Un fallo permanente termina en failed; el tercero transitorio termina en exhausted. Estados terminales: cancelled, conflict, failed, exhausted. No se rearman; una solicitud nueva requiere una decisión explícita y otro identificador.

No hay proceso de expiración en segundo plano. Un estado reserved puede conservar una fecha vencida hasta recibir otro comando. Su fecha, token y estado actuales, y no el nombre del estado por sí solo, determinan la vigencia.

## Contrato de control cerrado

RPC control_operation_automation(p_org,p_actor,p_job,p_operation,p_command), EXECUTE solo service_role. p_command tiene exactamente action, worker_id, lease_id, fence y failure_code. action es claim/renew/fail/cancel. En claim solo worker_id es no nulo; en renew/fail se requieren también lease_id y fence textual1–3; failure_code solo se completa para fail. cancel exige los cuatro campos restantes nulos. UUID se normalizan antes de comparar comandos.

Se exige actor owner/admin vigente en organización activa y membresías canónica/legacy válidas. Para claim/renew también se comprueban los permisos actuales del solicitante original, incluso antes de repetir un recibo. Se conservan bloqueos compartidos de autorización durante la transacción. Un administrador vigente puede cancelar aunque el solicitante ya haya perdido permisos. El servicio futuro deberá derivar p_actor de una sesión verificada o autorización interna: conocer su UUID no autentica a nadie. No existe endpoint HTTP público de claim/renew/fail/cancel en7C.

Bloqueo transaccional por org/operation_id deduplica comandos; por org/job_id serializa estado e historial. Bloqueo de fila y reloj leído después de esperar impiden dos reservas vigentes. No se mantienen transacciones abiertas durante generación de archivos o peticiones externas. El estado y su recibo/evento se confirman juntos; si falla la auditoría, se revierte el cambio completo.

El recibo repetido es histórico e idéntico, aun si su fecha ya venció. No es permiso para trabajar: antes de ejecutar o finalizar una futura exportación habrá que comprobar o renovar la reserva actual. Un comando diferente bajo el mismo ID devuelve PT409 operation_conflict. Reserva ocupada, no vencido el plazo de reintento, token antiguo o estado terminal también devuelven PT409 con códigos internos específicos. No se reintenta con un ID nuevo automáticamente.

Las referencias verificadas son las versiones de órdenes guardadas por7A. Esto no constituye una copia congelada de todos los avances ni impide que las fuentes cambien después de terminar la transacción. El trabajador posterior deberá definir la lectura consistente y volver a verificar permiso, fuente y reserva en la confirmación del artefacto. No se promete consistencia de archivos que todavía no se generan.

## Consulta de estado

RPC read_operation_automation_execution y GET /api/automation?org_id=UUID&mode=execution&id=JOB_UUID. Sesión web owner/admin verificada, Preview solamente, runtime tracker rechazado. Antes del primer comando devuelve execution:null. Después devuelve estado y los últimos50 eventos por versión descendente, con history_truncated explícito; no afirma entregar el historial completo.

La consulta no devuelve lease_id. Versiones y fence viajan como texto, horas UTC con seis decimales. La API comprueba identidad, estructura, topes, fechas, coherencia estado/eventos y ausencia del token. Un DTO incorrecto se rechaza con503; sin migración devuelve503 automation_not_ready. Cada HTTP hace una sola lectura RPC con plazo20 segundos, no-store/private y sin reintentos internos. El POST7B y su documento original permanecen compatibles.

## Objetos y reversión

Dos tablas nuevas: operation_automation_executions, estado mutable cerrado, y operation_automation_execution_operations, recibos/eventos append-only. RLS sin políticas y sin grants para PUBLIC/anon/authenticated/service_role. FK compuestas org/job y org/actor. Dos helpers invoker privados sin EXECUTE cliente/servicio y dos RPC definer con search_path vacío y EXECUTE solo service_role. No se alteran las funciones, tablas ni filas7A/7B. No se crean usuarios Auth, buckets ni claves.

Migración generada mediante CLI:20261201112049_automation_stage7c_preview.sql. SHA256225c659d21021e8216416d9fbb94485097316227e44c72fb8520c1b609539797. proposed.sql y outputs/GEOFIELD_AUTOMATION_STAGE7C_REVIEW.sql son copias exactas. Aplicar únicamente tras autorización de este SQL en mujwsfhkocsuuahlrssn.

rollback-empty.sql retira solo objetos7C y solo cuando ambas tablas están vacías. Con cualquier historial se niega con55000 execution_history_exists; no borra solicitudes7A ni historial de ejecución. Con datos, la contingencia es detener el trabajador futuro y preparar una migración correctiva preservando el historial.

## Evidencia

-94 comprobaciones PostgreSQL17 locales, contenedor desechable --network none, sin puertos. Incluyen dos sesiones concurrentes reales: misma operación recibe exactamente el mismo resultado; operaciones/ejecutores distintos no comparten reserva. También expiración, backoff, límite3, token/fence antiguos, cancelación, permiso actual del solicitante, cambio de fuente, rechazo de éxito y campos arbitrarios, fallo inyectado de auditoría con reversión atómica, denegaciones reales de tablas/helpers/RPC, historial limitado, inmutabilidad y reversión protegida. Los avances de reloj se simularon exclusivamente cambiando fechas en fixtures locales; no equivalen a un piloto físico ni a un trabajador real.
-143 pruebas Vitest aprobadas:44 de lectura de ejecución y99 de regresión de automatización7B/productividad. El DTO de consulta procede de PostgreSQL real local y está versionado como fixture sintética; se verifica que nunca se publique lease_id.
-Baseline remoto leído: cero jobs/referencias/eventos,6 órdenes y5 avances; hashes93922c8f1f163bce621043652e507949 y9c75938eb945a82a6537748c476143b9. Funciones7AB hash090e09a5a39aef9f4cec3a78b5e45f5f. Tabla de ejecución aún ausente. No se ejecutó SQL7C remoto ni piloto autenticado7C.

Resultados en outputs/GEOFIELD_AUTOMATION_STAGE7C_SQL_TESTS.json y GEOFIELD_AUTOMATION_STAGE7C_API_TESTS.json. Compilación Vite aprobada:2617 módulos, con advertencias existentes de tamaño de bundle y Browserslist antiguo; sin cambios de dependencias. Contenedor local detenido. Relectura remota confirma hashes7AB/fuentes intactos y ambas tablas7C ausentes. La publicación de la lectura Preview se registra por separado al cerrar la preparación. Los controles nuevos remotos solo se podrán verificar tras autorizar/aplicar el SQL exacto.

Referencias primarias consultadas: [bloqueos PostgreSQL17](https://www.postgresql.org/docs/17/explicit-locking.html) y [changelog Supabase](https://supabase.com/changelog.md); sin cambio relevante al contrato SQL usado.

## Aplicación autorizada y cierre remoto

2026-12-01 — Aplicado el SQL7C exacto autorizado con SHA256225c659d21021e8216416d9fbb94485097316227e44c72fb8520c1b609539797, únicamente en mujwsfhkocsuuahlrssn. Historial remoto automation_stage7c_preview /20261201113514. No se modificó el archivo autorizado ni sus copias.

Dos tablas con RLS, cero políticas y sin acceso directo de anon/authenticated/service_role. Dos RPC definer ejecutables solo por service_role y dos helpers privados invoker sin EXECUTE de esos roles; search_path vacío en las cuatro funciones. Verificación real de43 denegaciones de tabla/helper/RPC/inmutabilidad, además de rechazo tracker y contratos no admitidos.

Dentro de una transacción revertida: estado inicial nulo, primera reserva, recibo idéntico sin segundo intento/evento, conflicto de contenido, rechazo de otro ejecutor, renovación, consulta sin lease_id, rechazo de fence antiguo, vencimiento simulado, nueva reserva con token distinto, máximo3 y bloqueo del cuarto, cancelación y esperas30/120s tras fallos transitorios. Para simular el tiempo se cambiaron fechas exclusivamente en las filas de ejecución creadas por esta prueba; no se alteró ninguna orden ni avance. La prueba no ejecutó exportaciones reales ni acreditó tiempos físicos de espera.

Final: cero jobs/referencias/eventos7A y cero ejecuciones/operaciones7C. Seis órdenes/cinco avances, hashes de fuentes93922c8f1f163bce621043652e507949 /9c75938eb945a82a6537748c476143b9 y hash de funciones7AB090e09a5a39aef9f4cec3a78b5e45f5f sin cambios. Avisos WARN y sus hallazgos idénticos. INFO RLS sin políticas75→77 corresponde a las dos tablas nuevas cerradas; no se abren políticas para silenciar ese aviso.

Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7C_APPLIED.json y GEOFIELD_AUTOMATION_STAGE7C_REMOTE_VERIFICATION.sql. Se conservan los resultados locales94 SQL/143 API y compilación previa, sin atribuirlos a una repetición en este cierre. Código de consulta Preview51f94c9 desplegado con Vercel success y guardas HTTP401/403/405 verificadas en preparación; no se afirma piloto HTTP autenticado nuevo.

Siguiente entrega: trabajador controlado, lectura consistente de fuentes y artefactos privados verificables. No existe generación automática, transición de éxito ni entrega externa habilitada en7C.
