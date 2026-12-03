# 7L-E — Equidad entre páginas delegadas

2026-12-03, America/Guayaquil. Exclusivamente Supabase Preview `mujwsfhkocsuuahlrssn`. SQL autorizado, aplicado y verificado; piloto web de rotación y recuperación completado con limpieza confirmada. Ver cierre final. El disparador periódico continúa fuera del alcance.

## Problema y comportamiento propuesto

El núcleo 7L-D-B adquiere siempre con cursor nulo. Con más reglas activas que el límite de una página, los ciclos vuelven a examinar las primeras reglas y pueden relegar indefinidamente las posteriores, aunque las primeras no tengan candidatas.

7L-E conserva por organización el último UUID examinado y una revisión monotónica. Cada adquisición delegada nueva empieza después de ese UUID con un horizonte fresco. Al terminar la última página vuelve al inicio. Si todas las reglas superiores desaparecieron de la lista activa, hace una única consulta adicional al inicio. No recorre todas las páginas en una petición: cada consulta examina como máximo el límite vigente de 1–5 reglas; el retorno del ciclo sigue conteniendo una sola página.

Las páginas vacías, fuentes desactualizadas y ocurrencias ya materializadas cuentan como visitas. Un grupo estable de N reglas se visita completamente en ceil(N/L) adquisiciones aceptadas desde el inicio de un recorrido, con límite L estable. No es una garantía de tiempo: cuotas, pausas, cambios de reglas, corte, caducidad y fallos pueden detener el recorrido. Tampoco garantiza materializar todas las ocurrencias: la ventana futura, el presupuesto y la revisión de cada efecto siguen siendo obligatorios. Una configuración de baja frecuencia puede ser insuficiente para atender todas las fechas antes de que pasen.

El cursor pertenece a la organización; cambiar delegado o generación no lo reinicia. No conserva el horizonte vencido de un cursor del navegador. La selección y los recibos existentes mantienen su contrato estricto y su orden dentro de la página; no se afirma un orden global por fecha. La navegación manual y el coordinador manual conservan su comportamiento.

## Atomicidad y seguridad

Dos tablas cerradas: `operation_automation_page_positions` para la posición actual y `operation_automation_page_turns` para cada visita inmutable, vinculada al ciclo delegado y su generación. La visita registra revisión, cursor anterior/siguiente y reglas examinadas. RLS activada sin políticas ni acceso directo para anon/authenticated/service_role. Cuatro helpers privados SECURITY INVOKER con search_path vacío y EXECUTE revocado a los roles de API.

Solo se sustituye el núcleo privado `write_cycle_core`. La lectura de posición ocurre bajo el bloqueo de política que ya mantiene el escritor delegado. La visita y posición se escriben después de insertar el recibo de adquisición, dentro de la misma transacción y del plazo de reserva. Fallar el plan, journal, validación de política o reserva revierte adquisición y cursor juntos. No se añaden RPC públicas ni se cambia la configuración de permisos.

El replay devuelve el recibo previo antes de alcanzar el avance. GET, reclaim, materialización, completar y detener no mueven el cursor. Un ciclo running sigue bloqueando nuevas adquisiciones: el recorrido no salta una operación incierta para seguir trabajando. Los UUID de sus elementos y el plan permanecen congelados. Detener exige la operación explícita ya existente; el cursor no certifica que los elementos pendientes hayan sido materializados.

Se conservan los rechazos por desbordamiento de resolución/candidatas: un error no descarta slots silenciosamente ni adelanta la página. El futuro disparador necesitará detener y presentar ese error para revisión; no debe convertirlo en un bucle de reintentos. La equidad no autoriza ignorar esos bloqueos.

## Validación local

- PostgreSQL17.12 real en contenedor sin red: **76 controles aprobados**, con dependencias sintéticas y envejecimiento explícito solo en fixtures locales. Nueve reglas, páginas de dos, vuelta completa sin repetición, página final parcial, páginas vacías e inelegibles, cambio de delegado/generación/límite, cola pausada, cero reglas y regla nueva.
- Concurrencia real: dos sesiones con el mismo UUID recuperan el mismo recibo y una sola visita; dos UUID distintos no crean dos ciclos. Fallo de journal revierte todo el avance. Corte, permisos y generación inválida no mueven posición.
- DML y lectura directa denegados en ambos objetos para los tres roles de API; historial congelado, retroceso de revisión rechazado, truncado conjunto bloqueado y reversión con historial rechazada. Reversión vacía restaura exactamente las funciones anteriores y admite reaplicación.
- **14 selecciones PostgreSQL** aceptadas por el validador JavaScript actual sin modificar su contrato. **198 pruebas de regresión** aprobadas en seis suites. Una prueba existente dependía de la fecha real después de caducar su fixture: se fijó su reloj y se añadió rechazo explícito de delegación caducada. No hay cambios de código de producto web.

Evidencia: `outputs/GEOFIELD_AUTOMATION_STAGE7LE_SQL_TESTS.json`, `GEOFIELD_AUTOMATION_STAGE7LE_CONTRACTS.json`, `GEOFIELD_AUTOMATION_STAGE7LE_REGRESSION.json` y `GEOFIELD_AUTOMATION_STAGE7LE_REVIEW.json`. Generador reproducible, SQL estático y reversión en `supabase/preview-releases/automation-stage7le/`.

## Plan de aplicación y reversión preparado antes de autorizar

Archivo para revisar: `outputs/GEOFIELD_AUTOMATION_STAGE7LE_REVIEW.sql`; SHA256 en el JSON de revisión. Antes de aplicarlo: comprobar proyecto exacto y núcleo previo MD5 `2985649561bc3ffca5db8de480345413`; detenerse ante divergencia. Lectura remota de preparación: objetos nuevos ausentes, política v6 deshabilitada, ciclos3/ocurrencias5/programaciones12/solicitudes9/ejecuciones4. No se escribió en Preview.

Después de autorización del archivo exacto: registrar migración y comprobar objetos, permisos, núcleo, datos anteriores y regresión remota revertida. No inicializar posiciones ni conceder delegación automáticamente. El piloto con sesión real requerirá un alcance temporal vigente y separado si necesita habilitar acceso.

La reversión vacía restaura el núcleo anterior y elimina los objetos nuevos, sin CASCADE. Rechaza cualquier visita o posición existente; con historial se necesita una reparación posterior que conserve la auditoría, no borrarla para permitir rollback.

Siguiente puerta: validar en Preview la rotación aplicada y la recuperación durable; diseñar después, por separado, el disparador con parada ante comandos inciertos y errores. No hay cron, trabajador, despacho, informes, credenciales, cambios Android/GPS, facturación ni Producción.

Referencias de revisión: [bloqueos PostgreSQL](https://www.postgresql.org/docs/17/explicit-locking.html) y [RLS de Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security). La evidencia del cambio procede de las pruebas locales y lecturas indicadas.

## Aplicada en Preview — 2026-12-03

Archivo exacto autorizado aplicado como `20261203144151_automation_stage7le_preview.sql`, SHA256 `6cb210fad3b429a2b0284ff0d627127ef7585c37f81edda7a30564a07d949a54`. Núcleo previo comprobado por su MD5; objetos nuevos ausentes y cero ciclos running/políticas habilitadas antes de aplicar. Registro local creado mediante CLI y alineado con la versión real del historial remoto; su contenido coincide byte a byte con el archivo autorizado.

Comprobación remota posterior en solo lectura aprobada: tablas nuevas vacías 0/0, RLS sin políticas, grants directos cerrados y cuatro helpers privados sin SECURITY DEFINER ni EXECUTE para los roles de API. Treinta intentos reales de SELECT/INSERT/UPDATE/DELETE/TRUNCATE, para anon/authenticated/service_role en ambos objetos, denegados en transacción revertida. Se conservaron configuración v6 deshabilitada y sin delegado, ciclos3, ocurrencias5, programaciones12, solicitudes9, ejecuciones4 y sus huellas previas; también la huella de todas las funciones anteriores salvo el núcleo sustituido. Nueva huella del núcleo `7b6d11575834ad36b07343deafdffda2`.

Advisors: dos INFO `rls_enabled_no_policy` para los objetos nuevos, esperados porque son tablas internas cerradas sin acceso de API. No se deben crear políticas para silenciar esos avisos. Referencia: https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy.

Evidencia `outputs/GEOFIELD_AUTOMATION_STAGE7LE_APPLIED.json`; 76 controles SQL locales, 14 selecciones y 198 regresiones previas conservados. La aplicación/verificación SQL queda cerrada. No se concedió delegación ni se hizo un piloto web de rotación; ese piloto sigue pendiente con alcance temporal separado. Disparador periódico, despacho, informes y Producción sin cambios.

## Piloto web parcial y limpieza — 2026-12-03

Se crearon seis reglas de prueba en pausa y se obtuvo confirmación de delegación propia por hasta30min, sin materializar, despachar ni generar informes. Configuración7, habilitación8, vencimiento16:42Z. Las seis reglas se activaron con sesión owner real. Una adquisición77b8fa13-d2a1-408b-9ebf-d9dc3aa572f1 creó el cicloe9c0e9aa-3446-47da-b912-0d9b96b5af16 y exactamente una visita revision1 con las primeras cinco reglas. Al cerrar/reabrir la pestaña, GET recuperó el mismo recibo, plan y UUID, con un envío de adquisición. La visita no se duplicó.

El primer intento de detener cruzó el vencimiento de reserva: conflicto, GET sin recibo y archivo local del intento sin efecto. Se preparó otra operación2a9f49c1-6f06-440b-a094-655c4fd6e0ce con el estado actualizado y se confirmó cierre por lease_expired. No se alteró el comando anterior ni se materializaron sus cinco candidatas.

Antes de la segunda admisión, la revisión automática del navegador no pudo completarse por límite de uso; después se desconectó Chrome. No se cambió a otra vía de escritura para saltar el bloqueo. La delegación caducó; al reconectarse se realizó solo limpieza: deshabilitar2661901a-4a1d-42b2-9ffe-0f56e41d6daa, retirar delegado y restaurar límitesfc078a76-3391-40ca-bd4a-6ea15c1dffb7. Las seis reglas quedaron pausadas v3. Comprobación16:49:45Z: política10 deshabilitada sin delegado/vencimiento, límites300/1/1/1, cero reglas activas y ciclos running; visitas1. Ocurrencias5/programaciones12/solicitudes9/ejecuciones4 y sus hashes originales intactos.

Evidencia histórica de la interrupción: outputs/GEOFIELD_AUTOMATION_STAGE7LE_PILOT_PROGRESS.json y GEOFIELD_AUTOMATION_STAGE7LE_PILOT_CLEANUP.json. En ese momento faltaban segunda página y vuelta. Se completaron después con nueva confirmación temporal, como consta a continuación.

## Piloto completado y limpieza final

2026-12-03 — Piloto autenticado 7L-E completado y limpiado. Tras nueva confirmación temporal se reactivaron las mismas seis reglas, política11/12, vencimiento17:22Z. Segunda adquisición d7178fe1-b0c7-4514-8b7b-cc48d0399c42 visitó solo la sexta regla; GET recuperó el recibo tras cerrar/reabrir pestaña. Tercera adquisición57c65c13-7c18-4d2f-853f-36dbbeae2af1 volvió a las primeras cinco, respetando el intervalo300s. Journal revisiones1/2/3, reglas examinadas5→1→5, seis UUID únicos y continuidad entre generaciones8 y12. Candidatas5/0/0: las últimas páginas vacías se deben al horario pasado y también avanzan. Primer ciclo detenido por lease_expired; otros dos completados v2, un intento de reserva cada uno. Ninguna materialización, despacho ni informe.

Limpieza con sesión real confirmada por lectura17:06:29Z: política14 deshabilitada, delegado/vencimientoNULL, límites300/1/1/1; seis reglas piloto pausadas v5, demás reglas sin cambios y cero running. Ciclos6 totales; ocurrencias5/programaciones12/solicitudes9/ejecuciones4 y sus hashes originales intactos. Cursor revision3 conservado para auditoría. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7LE_PILOT_COMPLETED.json. Queda cerrada la puerta de equidad y recuperación. Siguiente: diseñar por separado el disparador periódico con autenticación, límites y parada ante comandos inciertos; aún no está instalado. Producción sin cambios.
