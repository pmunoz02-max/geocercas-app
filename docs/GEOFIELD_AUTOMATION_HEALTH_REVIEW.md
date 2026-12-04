# Observabilidad — primera entrega: SQL de lectura

4 de diciembre de 2026. Aplicado con autorización exacta únicamente en Preview `mujwsfhkocsuuahlrssn`. Production fuera de alcance.

## Aplicación y comprobación remotas

SQL autorizado SHA256 `bec93dab7e429d839ca9ae4d7e8af5157b16aa8b24390c9e377292ba1c636b59`, aplicado mediante migración `automation_trigger_observability_preview`. Dependencia existente cotejada antes de aplicar. Lectura a las 07:40:27 hora America/Guayaquil (12:40:27 UTC), dentro de transacción READ ONLY con rol service_role y contexto del owner vigente: siete ejecuciones, seis ticks inspeccionados, cero discrepancias y señales vacías. No es un piloto HTTP ni una sesión web de usuario.

Verificados privilegios: anon/authenticated sin EXECUTE; service_role con EXECUTE del diagnóstico, sin acceso directo a ticks ni ejecución del trabajador. Actor inexistente rechazado. Programador instalado/válido/inactivo; control16 apagado, política31 apagada sin delegado, cero ciclos en ejecución. No se crearon ticks ni se activó cron. Advisors sin hallazgos referidos al endpoint nuevo; existen hallazgos generales del proyecto, por lo que no se certifica ausencia global de avisos de seguridad. Evidencia: `outputs/GEOFIELD_AUTOMATION_HEALTH_APPLIED.json`.

## Alcance

`read_operation_automation_health(org, actor)` añade un diagnóstico STABLE sin ejecutar el trabajador ni modificar políticas, permisos de tablas, cron o datos. Mantiene la validación existente del actor owner/admin vigente en ambas fuentes de membresía. Solo service_role puede invocarlo; la futura API debe obtener el actor desde la sesión autenticada, nunca desde el cuerpo de la petición.

Lee el estado existente, las últimas 50 ejecuciones de infraestructura de las últimas 24 horas y los últimos 50 ticks de la organización. Devuelve instante UTC, límites y truncamiento explícitos. La infraestructura es compartida: sus fallos no se atribuyen automáticamente a esta organización. No devuelve comandos, mensajes crudos, actores ajenos ni tokens.

Señala metadatos incompatibles, atención funcional actual, discrepancias de ciclo/vínculo/recibos, fallos históricos de infraestructura dentro de la ventana, ejecuciones sin fin durante más de tres minutos y ventanas vencidas con job aún activo tras un minuto. La ausencia de actividad solo se señala si la autorización efectiva está lista y han pasado tres minutos desde la última configuración o tick. Es una señal para revisión, no prueba de fallo: la rotación entre organizaciones puede demorar la siguiente selección. No hay vigilancia continua ni notificaciones externas.

La conciliación cuenta recibos de efectos y comprueba ciclo completed y vínculo delegado. No afirma verificar el contenido completo del artefacto ni todas las reglas de negocio. Los ticks fuera del límite y ejecuciones fuera de la ventana no quedan certificados por este diagnóstico.

## Validación

Pruebas rollback-only en PostgreSQL local aislado con red none: 16 controles, incluyendo owner/admin, tracker, revocación, organización ajena, permisos de ejecución, salida saneada/acotada, recibos, fallo cron sin tick y lecturas repetidas sin nuevas filas. Fixtures sintéticas; no constituye piloto autenticado remoto ni prueba de cancelación por timeout.

Fuente: `supabase/verification/automation_health_local.py`. Resultado externo: `outputs/GEOFIELD_AUTOMATION_HEALTH_LOCAL.json`. El test crea la función dentro de cada transacción y revierte; no deja el endpoint instalado localmente. La migración comprueba la huella de su dependencia de lectura existente y falla ante divergencias.

Reversión revisable: `supabase/verification/automation_health_rollback.sql`, elimina solo el endpoint nuevo. No debe ejecutarse sin revisar dependencias cuando exista API consumidora.

## Puerta siguiente

SQL y comprobaciones remotas completados. Pendientes: API HTTP GET autenticada, contrato estricto, interfaz ES/EN/FR y piloto de lectura con sesión real. Retención, activación sostenida, cancelación por timeout y despacho siguen separados.

La separación entre cron de infraestructura y journal funcional sigue el modelo documentado de [Supabase Cron](https://supabase.com/docs/guides/cron). Se revisó el changelog actual; no se actualizan SDK, CLI ni extensiones en esta entrega.
