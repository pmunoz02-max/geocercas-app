# Contrato permanente de GPS retirado — implementación local

Estado: implementado y probado solo en local, sin SQL remoto, borrados reales, commit, push ni deploy. Sustituye el diseño anterior de custodia: **no conserva coordenadas retiradas, cuerpos, recibos originales ni JSON de posiciones**.

## Registro mínimo
Esquema privado gps_retirement_private, RLS forzada, grants retirados a PUBLIC/anon/authenticated/service_role. samples conserva solo batch_id, org_id, user_id, position_id, receipt_id opcional, client_position_id opcional, request_key y capture_mac. La presencia de la fila significa retirada permanente; no hay reactivación automática.

Se reutilizan UUID y claves idempotentes de los recibos existentes. Si nunca existió recibo, no se inventa su UUID: receipt_id queda NULL. Para un legado sin UUID ni recibo se deriva la clave capture: de la identidad verificable; no se presenta como un recibo histórico. Una HMAC SHA-256 con clave privada estable reconoce la captura por ámbito, tiempo y coordenadas de entrada sin guardar estos valores. Solo se persiste la huella; no hay hash público de coordenadas ni payload de respaldo. El cálculo usa tipos PostgreSQL y UTC, sin modificar los originales.

La clave privada y las marcas son inmutables. Las decisiones guardan identificador, ámbito, aprobador, operador, fecha UTC, razón, conteos y digest del manifiesto, sin coordenadas. installation conserva exclusivamente la definición SQL previa para rollback, no datos GPS.

## Vías de protección
- read_tracker_withdrawal_preview(text,jsonb), solo postgres/service_role, valida organización activa, membresía tracker vigente y runtime activo/no revocado/no caducado. Actor y organización proceden del runtime; el cuerpo solo puede coincidir con ellos. Devuelve una comprobación, nunca confirmación de persistencia.
- Antes del replay 3B y de crear cursor, assert_open rechaza una marca con PT410 gps_position_withdrawn. Los recibos activos y sus hashes quedan intactos.
- Triggers ALWAYS de inserción/actualización en los ocho stores inventariados y los recibos impiden recreación por servicio, legacy o clientes antiguos. Permanecen los guards de privacidad originales.
- DELETE de tracker_positions y receipts exige una marca previa autorizada. La retirada no puede eludirse mediante un borrado directo sin marca.
- La retirada adquiere el mismo bloqueo de ámbito que las comprobaciones y escrituras. Requiere READ COMMITTED; revocaciones y fallos abortan. La repetición exacta de una decisión devuelve un recibo de retirada con stored:false, no un recibo de almacenamiento.

Un UUID retirado no puede reutilizarse, incluso con otro cuerpo. Un cliente sin UUID se reconoce por la misma identidad de captura; si no aporta tiempo estable, se rechaza sin asignar una nueva fecha. Nuevas adquisiciones con tiempo diferente permanecen permitidas por la política de privacidad. Otros actores/organizaciones no heredan las marcas.

## HTTP y clientes
La API consulta la retirada antes de replay/geocercas/insert. HTTP 410, ok:false, stored:false, gps_position_withdrawn, retryable:false. Respuestas inválidas o contrato no disponible producen un error seguro, sin fallback a escritura ni éxito falso. El adaptador Edge conserva el 410 y el cliente web lo trata como error tipado, no como confirmación. No se borran pendientes ni se modifican UUID/fotos/sesiones/IndexedDB real. Clientes antiguos pueden seguir intentando enviar; la protección de base impide recreación aunque ignoren el diagnóstico.

GEOFIELD_GPS_RETIREMENT_ENABLED es un gate de despliegue HTTP de servidor, false por defecto hasta instalación autorizada. Con true solo funciona en rama/entorno Preview y proyecto mujwsfhkocsuuahlrssn; si falta RPC falla de forma segura. Los triggers permanentes no tienen gate y no pueden desactivarse con un campo del cliente. No habilita GEOFIELD_GPS_3B_ENABLED.

## Retirada transaccional y proyecciones
retire_samples es privado, solo operador postgres con aprobación explícita y administrador activo en ambas membresías. Verifica manifiesto acotado, UUID, ámbito, huellas de posición/recibo, guards efectivos y orden de la RPC. Marca primero, retira después recibos y posiciones en la misma transacción; no deja FK huérfanas ni inventa eventos.

Eventos existentes o copias/duplicados no revisados abortan. Cursor/fence_state se retiran únicamente con huellas explícitas y ausencia de posiciones canónicas retenidas del actor que pudieran justificar otro estado. No se reconstruyen ENTER/EXIT. Los registros legacy legítimos no se eliminan por semejanza de lugar/fecha. La vista de cobertura se recalcula por su fuente; no se borra una vista.

## Recuperación
Antes de COMMIT: ROLLBACK completo, incluidos recibos, posiciones, estados y marcas. Después de COMMIT: **las coordenadas retiradas no son recuperables desde este contrato**. No hay custodia ni copia de reversión; no se promete purgar backups preexistentes del proveedor. La parada segura bloquea nuevas escrituras, mantiene 3B apagada y conserva las marcas.

La retirada física del contrato solo se admite antes de su primer uso, tras retirar consumidores, sin marcas ni decisiones. Una vez usado, el rollback se niega a eliminar las claves. No DROP CASCADE ni desactivar controles. Retirar dependencias en orden: no eliminar 4B mientras este contrato dependa de lifecycle_mode; después de usarlo, preservar las estructuras necesarias y aplicar parada, no desinstalación.

## SQL y evidencias
- [Migración](../../supabase/migrations/20261229220104_gps_retired_capture_contract_preview.sql), SHA256 f4df321766ac8a69ac24b7848b7f2ef84d899dc475dc6acd3d317e641b03abd8.
- [Ejecución del piloto, separada y no ejecutada](../../supabase/verification/gps_pilot_retirement_execute_review.sql).
- [Preflight](../../supabase/verification/gps_retirement_preflight_readonly.sql), [verificación](../../supabase/verification/gps_retirement_verify.sql).
- [Parada](../../supabase/verification/gps_retirement_stop.sql), [rollback antes de uso](../../supabase/verification/gps_retirement_rollback.sql).
- [Resultados](../verification/GPS_RETIREMENT_LOCAL_RESULTS.json): 59/59 SQL PostgreSQL 17.6 sintético, 97/97 pruebas afectadas, build exit 0. No certificación remota o Android nueva.
