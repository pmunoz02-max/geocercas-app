# 7L-A — Fundación cerrada de ciclos y reservas

2026-12-02. Preparación exclusivamente para Supabase Preview `mujwsfhkocsuuahlrssn`. SQL **no aplicado**; pendiente de autorización del archivo exacto `outputs/GEOFIELD_AUTOMATION_STAGE7LA_REVIEW.sql`.

Añade `operation_automation_cycles` y `operation_automation_cycle_events`. RLS activa sin políticas, sin acceso directo para PUBLIC/anon/authenticated/service_role. Tres helpers privados SECURITY INVOKER con search_path vacío y zona UTC; reutilizan require_actor y freeze_record existentes. No altera funciones anteriores ni concede acceso RPC. El creador/último actor se vinculan a la organización por FK compuesta.

El reloj, slot UTC, reserva de 60 segundos, plazo de diez minutos y token inicial se generan en el servidor. Índices únicos impiden dos ciclos abiertos por organización y dos inicios en el mismo minuto. No se libera el cupo por caducidad de forma silenciosa. Recuperar requiere una reserva caducada, nueva versión/token y menos de tres intentos; el servidor renueva el token y acota la reserva al plazo original. Completar con token antiguo, versión antigua, reserva vencida o creador revocado se rechaza. Un administrador actual puede detener un ciclo de un creador revocado. No se implementa todavía un escritor que use estas reservas para producir efectos; esa comprobación transaccional pertenece a 7L-B.

Cada cambio registra una instantánea exacta, inmutable y única por versión; borrado y truncado se rechazan. Reversión sin CASCADE: bloqueo con tiempo limitado, rechazo si existe cualquier ciclo o evento, eliminación exclusivamente de los objetos de esta entrega si están vacíos. Con historia se requiere otra reversión que la preserve.

Pruebas locales en PostgreSQL 17 sin red, dependencias mínimas sintéticas y migraciones previas reales: compilación/reversión/reaplicación, reloj servidor, roles y revocación, referencias, transiciones y terminales, token/versiones, expiración, plazo, intento máximo, auditoría, carreras de dos sesiones e integridad de funciones previas. Las ramas temporales usan fixtures locales de expiración expresamente identificados, sin alterar el reloj del sistema; las carreras usan sesiones concurrentes reales. No equivale a un piloto remoto ni a un programador en marcha. Resultado exacto en `outputs/GEOFIELD_AUTOMATION_STAGE7LA_SQL_TESTS.json`.

Lectura de metadatos Preview confirma ausentes las dos tablas propuestas. No se aplica SQL, ni se activa cron, trabajador, informes o Producción. Diseño y puertas siguientes en GEOFIELD_AUTOMATION_STAGE7L_PLAN.md.

Referencias revisadas: [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) y [cambios recientes de Supabase](https://supabase.com/changelog.md). No se requiere actualización de SDK, CLI o PostgreSQL para esta preparación local.

Resultado final: 83 controles aprobados, cero fallos, PostgreSQL17.12 sin red. SHA256 del SQL propuesto: ba3ffee36ea90a511935efca4a1da12b05b0443125ffdf8489efac9c2bcccd56. Preview conserva ocurrencias3/programaciones10/solicitudes9/ejecuciones4, hash de solicitudes e62ce1f97de8b4f561e54d27eb3d3313; ambas reglas del piloto pausadas y ambas programaciones canceladas sin despacho. Tablas nuevas ausentes. Evidencia: outputs/GEOFIELD_AUTOMATION_STAGE7LA_RESULT.json.
