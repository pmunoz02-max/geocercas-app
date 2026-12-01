# Fase 7A — Fundación cerrada de automatización

2026-11-30. Preparada exclusivamente para Supabase Preview mujwsfhkocsuuahlrssn. SQL NO aplicado. Continúa el plan maestro tras6D; no afirma cerrar pendientes físicos/Fase4 ni toda Fase6 futura.

## Problema y alcance

Las exportaciones6D dependen de una sesión abierta. Para automatizar luego una exportación sin duplicados se necesita registrar una solicitud estable, su alcance original y auditoría antes de diseñar trabajadores o integraciones.7A añade únicamente tres tablas cerradas y sus restricciones. No existe cola ejecutable ni estado queued/running/succeeded: el único evento es requested, que no acredita ejecución ni entrega.

Primera definición admitida: productivity_export versión1, CSV o XLSX, agrupación order/person/crew/activity/geofence, ES/EN/FR, zona IANA existente, período opcional por recepción y1–50 órdenes con versiones bigint textuales. El PDF6D depende del diálogo del navegador y no se ofrece como formato automático. No acepta destinatarios, URLs, correos, secretos ni claves adicionales. No hay programación horaria, cron, webhook, correos, subida de archivos, bucket, trabajador ni conexión con proveedores externos.

## Esquema y garantías de fundación

- operation_automation_jobs: solicitud inmutable, org/actor existentes, operation_id único por organización, request canónica y SHA256 calculado por servidor; hora de recepción del servidor. JSON <=65536 bytes y claves/tipos estrictos. La huella incluye organización, actor, tipo y petición; no es mecanismo de autenticación.
- operation_automation_job_orders: referencias originales con versión esperada. FK compuestas impiden mezclar organizaciones. La creación valida versiones vivas y toma FOR SHARE en orden de UUID; se conservan hasta terminar la transacción. Después no se rebasa automáticamente a otra versión.
- operation_automation_events: evento requested v1 derivado de la misma solicitud, actor/hora/huella coincidentes. Solicitud, referencias y evento se crean atómicamente. Un fallo del evento revierte todo el INSERT.

Se normaliza el orden de referencias, UUID y versiones textuales; instantes del período se conservan en UTC con microsegundos. Cambiar usuario, organización, filtros, formato o versiones altera la huella. La hora pedida por el cliente y su posible huella no sustituyen el reloj/huella del servidor.

Las tres tablas tienen RLS sin políticas y sin privilegios PUBLIC/anon/authenticated/service_role. Cuatro helpers en esquema operation_automation_private sin USAGE ni EXECUTE para clientes/servicio: SECURITY INVOKER y search_path vacío. No hay RPC pública nueva ni grants sobre fuentes. Membresías canónica y legacy vigentes owner/admin y organización activa/no suspendida se verifican también en el guard del INSERT.7B deberá derivar el actor de la sesión verificada;7A no es una API utilizable.

UPDATE/DELETE/TRUNCATE bloqueados en estas tablas; las FK RESTRICT conservan solicitudes y referencias históricas. La retención/eliminación futura requerirá un flujo explícito. Reversión separada rollback-empty.sql se ensaya y se niega si hay registros; no borra solicitudes almacenadas. No se cambia ni se elimina ninguna fila existente.

## Puertas de las siguientes entregas

7B: API autenticada owner/admin, lectura por organización, alta/replay/conflictos. Debe buscar operation_id existente antes de validar de nuevo las versiones vivas: un replay devuelve la misma solicitud original; otro contenido bajo el mismo ID devuelve conflicto. El UNIQUE es la base de deduplicación concurrente, no una API idempotente completa en7A.

7C posterior: contrato/SQL revisable para claim/lease, fencing, intentos/reintentos limitados, cancelación, artefactos privados y conciliación. Antes de ejecutar, volver a verificar organización/permisos y comparar TODAS las versiones originales de fuente. Un cambio provoca conflicto explícito, nunca lectura silenciosa de versiones nuevas. Solo confirmar éxito tras artefacto íntegro verificable; Storage y trabajador requieren pruebas propias.

Programación y conectores externos se decidirán después, con destino, datos, permisos y límites explícitos. Esta preparación no autoriza enviar mensajes, datos ni archivos a terceros.

## Validación

103 comprobaciones aprobadas (cero fallos), PostgreSQL17.11 local, contenedor temporal --network none y sin puertos; esquema mínimo basado en claves/columnas vivas, no réplica de todos los triggers existentes. Casos: creación atómica, hash canónico, bigint fuera del rango JS, validaciones/tamaños/períodos, denegaciones de roles, RLS/políticas, helpers invoker/cerrados, referencias cruzadas, fuentes obsoletas, inmutabilidad, fallo del evento sin filas parciales, dos sesiones con mismo operation_id, bloqueo de versión fuente y reversión vacía/rechazo con datos. El rechazo inicial de TRUNCATE del padre ocurre por FK antes del trigger y se verifica por separado el TRUNCATE de las tres tablas.

La rama solo añade SQL, pruebas y documentación; no cambia el frontend validado6D, de modo que no se repite su build/pruebas como si hubiera runtime nuevo. No hay piloto remoto7A hasta autorización/aplicación. Baseline remoto:6 órdenes/5 avances y hashes93922c8f1f163bce621043652e507949 /9c75938eb945a82a6537748c476143b9; tablas/esquema7A ausentes.

SQL generado mediante Supabase CLI: supabase/migrations/20261201043056_automation_stage7a_preview.sql. Copias exactas proposed.sql y outputs/GEOFIELD_AUTOMATION_STAGE7A_REVIEW.sql. SHA2567c7b8409972ffd59d68e5c587902aaa7b73672ef8ff016cad18bae6f8032f808. Se requiere autorización de ESTE SQL exclusivamente en mujwsfhkocsuuahlrssn.

Referencias primarias revisadas: https://supabase.com/changelog.md (sin cambio relevante para este esquema), https://supabase.com/docs/guides/database/postgres/row-level-security y https://www.postgresql.org/docs/17/functions-binarystring.html (sha256(bytea)).
Cierre local: contenedor temporal detenido. SQL NO aplicado; relectura remota conserva el baseline y no existen los tres objetos7A ni su esquema privado.

## Aplicación autorizada

2026-12-01 — SQL7A exacto autorizado y aplicado exclusivamente en Supabase Preview mujwsfhkocsuuahlrssn, migración automation_stage7a_preview /20261201105031. SHA2567c7b8409972ffd59d68e5c587902aaa7b73672ef8ff016cad18bae6f8032f808 verificado. Tres tablas RLS/cero políticas/cero grants cliente o service_role; seis FKs y cuatro helpers invoker privados con search_path vacío/EXECUTE exclusivo postgres.7 aserciones remotas de integridad y69 denegaciones reales aprobadas en transacción revertida: creación solicitud/referencias/evento, hash, versiones, duplicación, tracker, fuente obsoleta, formato no soportado, destino externo, inmutabilidad, accesos de tres roles y helpers. Cero solicitudes/referencias/eventos al terminar;6 órdenes/5 avances y hashes93922c8f1f163bce621043652e507949 /9c75938eb945a82a6537748c476143b9 intactos. WARN de asesores idénticos; INFO RLS sin políticas72→75 esperado por las tres tablas cerradas. Se conservan103 pruebas SQL locales previas; no se afirma piloto HTTP ni cola ejecutable. Sin RPC pública, worker, cron, Storage, envíos, APK, GPS o Producción. Siguiente7B API de solicitudes/replay/conflictos con actor verificado. Evidencia GEOFIELD_AUTOMATION_STAGE7A_APPLIED.json.
