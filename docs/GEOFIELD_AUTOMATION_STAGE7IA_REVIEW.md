ESTADO ACTUAL: SQL exacto autorizado y aplicado solo en Preview mujwsfhkocsuuahlrssn el 2026-12-01. Migración automation_stage7ia_preview /20261201141315. SHA25623adb43c78e03053d9034541c43d9452eb6d2c7932920481734eeb44fbb4676f verificado antes de aplicar.

Verificación remota: tablas RLS/cero políticas/cero grants a clientes y service_role; tres funciones invoker privadas con search_path vacío/cero EXECUTE. Prueba funcional revertida: creación/huella/auditoría, unicidad, fechas inmutables, versión, expiración/despacho prematuros, cancelación terminal, congelación y tracker.33 denegaciones reales de tablas/funciones para anon/authenticated/service_role. Tablas nuevas0/0;4 jobs/3 fuentes/3 artefactos/3 objetos conservados. Hashes de órdenes93922c8f1f163bce621043652e507949, avances9c75938eb945a82a6537748c476143b9 y funciones anteriores2bd5fd385b4a8c0b45cacf044834d033 iguales antes/después. Conservadas64 pruebas locales; sin cron/cola activa, UI nueva ni Producción. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7IA_APPLIED.json. Siguiente7I-B RPC/API idempotente y despacho controlado.

DOCUMENTO ORIGINAL DE PREPARACIÓN:

# Fase 7I-A — Fundación de programaciones únicas

2026-12-01. Propuesta SQL exclusivamente para Supabase Preview mujwsfhkocsuuahlrssn. NO aplicada. La aplicación publicada conserva 7H; esta entrega no modifica frontend, API, Android ni Producción.

## Contrato

Una programación identifica una solicitud7B inmutable como plantilla. La plantilla conserva formato CSV/XLSX, agrupación, idioma, zona horaria, período y versiones textuales exactas de las órdenes. Despachar crea una solicitud nueva cuya operación es el UUID de la programación; nunca vuelve a ejecutar el job usado como plantilla. Una misma programación puede vincular un solo job de despacho, de la misma organización, solicitante y solicitud exacta. Cambio de datos fuente provoca conflicto, sin refrescar versiones silenciosamente.

Primera entrega de programación: una ejecución única. due_at/expires_at son instantes absolutos timestamptz; la interfaz posterior mostrará la zona de la plantilla. El contrato futuro de API exigirá ISO con offset o Z, sin aceptar horas locales ambiguas. No se incluyen recurrencia diaria/semanal ni interpretación de horas durante cambios DST en esta fundación.

Fecha de creación: entre un minuto y90 días en el futuro. Ventana de despacho mínima un minuto/máxima24h; fuera de ella no se permite despacho. Máximo100 programaciones pending por organización, serializadas al insertar para evitar superar el cupo con solicitudes concurrentes. Horas de creación/actualización asignadas por servidor. No se altera el reloj ni registros de Preview.

Estados: pending → cancelled/dispatched/expired; terminales inmutables. No se edita la fecha ni la plantilla: cancelar y crear una programación distinta es una acción explícita. Cada transición exige versión anterior+1 y actor gestor actual. Despachar también exige permisos actuales del solicitante original y versiones fuente vigentes. Cancelar o expirar no elimina datos. Al despachar, API posterior deberá crear el job y cambiar el estado en la misma transacción.

## Seguridad y alcance

Dos tablas nuevas con RLS, sin políticas ni grants a PUBLIC/anon/authenticated/service_role. Tres funciones privadas SECURITY INVOKER, search_path vacío y sin EXECUTE para esos roles; cinco triggers generan y verifican auditoría, congelan eventos y rechazan borrado. FKs por organización; índices para fecha pendiente, referencias y actores. No se cambia ninguna función7A–7D ni permisos existentes. Operaciones idempotentes de edición/cancelación/despacho se implementarán mediante RPC cerradas en7I-B; una unicidad de operación no sustituye ese contrato de replay.

No se crea cron, RPC pública, cola activa, credencial, tarea Vercel, entrega por correo/webhook, subida o borrado de archivos. Aplicar la fundación deja tablas vacías y no programa ninguna ejecución. La activación de un despachador y cualquier tarea periódica requieren entregas posteriores y autorización específica.

## Verificación

Pruebas PostgreSQL17 en contenedor efímero --network none, sin puertos ni volumen persistente. Fixtures sintéticas mínimas7A/7B/7C; no reproducen todos los triggers del entorno Supabase. Se verifican instalación/reversión vacía/reaplicación, acceso denegado a tres roles, datos obsoletos, membresía revocada, terminales, vínculo de despacho y cupo concurrente. Las pruebas de fecha vencida usan un desplazamiento de fixture local con triggers temporalmente desactivados; no certifican una espera real ni un trabajador autónomo. El hash de definiciones anteriores se conserva. La reversión se niega cuando existen datos y no usa CASCADE.

Evidencia: outputs/GEOFIELD_AUTOMATION_STAGE7IA_SQL_TESTS.json. No se declara piloto remoto ni programación activa. La lectura de Preview confirma ausencia de las tablas propuestas; conteos previos4 solicitudes/3 artefactos/3 objetos. Resultado y huella exacta se registran al cerrar la preparación.

Fuentes consultadas: [RLS Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security), [changelog](https://supabase.com/changelog.md). No se actualizaron SDK ni CLI.

Cierre de preparación:64/64 comprobaciones locales aprobadas. SHA256 del SQL de revisión:23adb43c78e03053d9034541c43d9452eb6d2c7932920481734eeb44fbb4676f. SQL NO aplicado; no hubo push/deploy de aplicación en esta entrega. La prueba de ventanas vencidas utiliza desplazamiento de fixtures solo en la base local efímera, sin afirmar una espera real de reloj ni un piloto de ejecución programada.


