# Fase 7I-B — API idempotente y despacho controlado

2026-12-01. Preparada exclusivamente para Preview mujwsfhkocsuuahlrssn. SQL adicional NO aplicado; requiere autorización exacta. Sin cambios de interfaz, cron, ejecución de archivos, correos, APK/GPS ni Producción.

## Comportamiento y contratos

`/api/automation-schedules` usa el router API compartido con carga diferida. Solo web owner/admin verificado; bloquea runtime tracker y pistas de identidad que no coinciden. La organización y el actor se revalidan en SQL. GET admite schedules (lista), schedule (detalle) y operation (recuperación del recibo propio). POST acepta únicamente org_id, operation_id y command; no acepta actor, rol, worker ni destino externo.

Comandos cerrados: create con template_job_id/due_at/expires_at; cancel/dispatch/expire con schedule_id/expected_version textual exacta. Instantes ISO con offset/Z normalizados a UTC de seis decimales. Las fechas locales sin offset se rechazan. Se conservan límites7I-A: futuro1min–90d, ventana1min–24h y100 pending por organización. No se edita una programación ni se renuevan sus versiones fuente silenciosamente.

Una operación conserva comando canónico, SHA256 y recibo inmutable. Mismo UUID/actor/comando devuelve el mismo recibo, incluso tras cambios posteriores de estado; UUID con otro cuerpo/actor devuelve conflicto. Se verifican permisos actuales antes de replay. El recibo está marcado historical_receipt=true: no sustituye una lectura del estado actual. Recuperar por operación se limita al actor original; los gestores vigentes pueden consultar el detalle organizacional y cancelar/expirar con una operación propia.

Despachar una programación por llamada bloquea la fila y comprueba versión, reloj y permisos vigentes del solicitante original. Usa el UUID de programación como operación del nuevo job7B. Bloquea esa operación antes de comprobar que no exista una solicitud manual que colisione. Job, referencias, eventos, transición y recibo se confirman en una sola transacción. Carreras de cancelación/despacho tienen un único ganador; un fallo no deja un job huérfano. La nueva solicitud queda sin ejecutar: generar el archivo requiere el trabajador7D/7G separado. No se activan despachos periódicos ni automáticos.

Listado50 por página, keyset por created_at/id descendentes y cursor opaco ligado a org/actor. Un índice nuevo cubre esa consulta. La instantánea temporal fija la pertenencia por creación; el estado mutable es el vigente en la lectura de cada página, no una instantánea MVCC retenida entre páginas. La RPC GET STABLE mantiene detalle/eventos consistentes dentro de una petición. El detalle tiene una o dos versiones, porque7I-A solo permite creación y transición terminal.

## Seguridad y verificación

Una tabla de recibos nueva con RLS/cero políticas/cero grants directos. Tres helpers invoker privados y dos RPC SECURITY DEFINER exclusivas service_role, con search_path vacío,15s/2s y UTC. Las tablas7I-A siguen cerradas. No se modifican funciones7A–7I-A. Recibos congelados contra UPDATE/DELETE/TRUNCATE, FK a la versión de auditoría y guard de coherencia de comando/huella/snapshot. Rollback sin CASCADE conserva tablas y filas7I-A y rechaza perder recibos7I-B.

API no-store, cuerpo máximo8192 bytes y resultado máximo1MB. Deadline total30s cubre identidad, SQL y validación; un actor resuelto tarde no inicia SQL. Sin reintentos internos: timeout de escritura devuelve uncertain_result/retry_same_operation. Ausencia de migración/schema-cache devuelve503 schedules_not_ready. Cuota devuelve422 schedule_limit; conflictos409, denegación403. Se valida todo el documento devuelto, las versiones, el evento, el ámbito y el cursor antes de responder.

68 controles PostgreSQL17.12 local sin red: replay/conflictos, revocación, estado obsoleto, despacho/expiración, atomicidad, carreras reales de creación idéntica y cancelar/despachar, dos páginas sin duplicados, permisos y rollback conservador. Maduración/expiración de fechas usa desplazamiento explícito de fixtures solo en la base local efímera; no demuestra una espera real de reloj.208 pruebas API/regresión aprobadas, incluyendo fixtures reales SQL→validador/API con identidad sintética verificada, timeout y regresiones de ejecución7B–7H. Build Vite2633 módulos aprobado; advertencias conocidas de bundle/Browserslist. No se afirma piloto HTTP autenticado de la API nueva.

Lectura remota de preparación: tablas7I-A vacías; recibos/RPC7I-B ausentes;4 jobs/3 artefactos/3 objetos y hashes de órdenes93922c8f1f163bce621043652e507949/avances9c75938eb945a82a6537748c476143b9 conservados. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7IB_SQL_TESTS.json y GEOFIELD_AUTOMATION_STAGE7IB_API_TESTS.json. Hash exacto de SQL y publicación se registran al cerrar la preparación.

Documentación consultada: [Supabase RPC](https://supabase.com/docs/reference/javascript/rpc) y [changelog](https://supabase.com/changelog.md). No se actualizaron SDK ni dependencias.

Cierre de preparación: runtime aac79445c47358a46d3484f838afc0f7835d653c publicado en Preview con Vercel success. GET anónimo de la API devuelve401/no-store. Arranque autenticado de Productividad verificado en Chrome sin escrituras nuevas. SQL aún NO aplicado; SHA256 del archivo de revisión según Get-FileHash registrado en outputs/GEOFIELD_AUTOMATION_STAGE7IB_PREPARED.json. Sin prueba HTTP autenticada de escritura nueva hasta aprobación/aplicación. Se conservan68 SQL/208 API y build2633 anteriores.

SHA256 exacto del SQL autorizado pendiente: 3bc4007f6a5fd6bcb1a7fc6ca18c63bd964d7d47548dfc8e1c78ca71c729bbf7.

2026-12-01 — APLICADA con autorización explícita exclusivamente en Preview mujwsfhkocsuuahlrssn: automation_stage7ib_preview /20261201144105. SHA256 3bc4007f6a5fd6bcb1a7fc6ca18c63bd964d7d47548dfc8e1c78ca71c729bbf7. Prueba remota en transacción revertida: creación, replay idéntico, rechazo de despacho anticipado, cancelación, recuperación del recibo histórico, detalle actual y dos recibos de auditoría. RLS activa/cero políticas; anon y authenticated sin acceso RPC; service_role con acceso RPC y sin grants directos a la tabla. Quince operaciones directas SELECT/INSERT/UPDATE/DELETE/TRUNCATE denegadas para los tres roles. Tras rollback: programaciones/eventos/recibos 0/0/0; solicitudes4/artefactos3. Despacho positivo y concurrencia cubiertos localmente; piloto HTTP autenticado y espera real remota pendientes. Sin cron, ejecución automática ni Producción. Siguiente 7I-C: interfaz y piloto autenticado.
