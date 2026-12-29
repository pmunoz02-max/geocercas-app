> Guard instalado en Preview (2026-12-29); 3B continúa OFF. Esta instalación no autoriza reactivación. [Resultados](changes/2026-12-29-gps-privacy-4b-preview-install.md).

> Prioridad de privacidad (2026-12-29): 3B sigue OFF. Guard permanente implementado y probado solo en local; no reactivar ni declarar protección remota instalada. Seguir primero [el procedimiento del guard](GPS_PRIVACY_GUARD_INSTALL_ROLLBACK.md). Este aviso prevalece sobre instrucciones históricas de activación del piloto.

## BLOQUEO VIGENTE — Privacidad personas/flotas

[Regla permanente](GPS_PRIVACY_PERSONS_FLEETS.md):personas solo dentro de geocercas activas/asignadas/vigentes;exterior solo flotas explícitamente autorizadas,por defecto restringido y con guard en servidor. Mantener3B OFF. Los GO técnicos y pilotos anteriores no autorizan su reactivación sin cerrar la vía de inserción directa y el guard común. El modo full_route del org piloto deshabilitado no es autorización permanente.

## Resultado del rollout autorizado

GO piloto conjunto3A/3B: ver [evidencia real](changes/2026-12-29-evolution-phase3ab-preview-certification.md). Instalación y Ready/SHA comprobados;17 posiciones/recibos reales,cero duplicados,historia intacta. Política cerrada y flagOFF guardado para deployment de cierre. Las secciones de propuesta local inferiores se conservan como antecedente; su estado no instalado queda sustituido por este resultado. No reinstalar migración.

## Rollout controlado autorizado — 2026-12-29

Autorizada instalación/publicación solo preview y piloto full_route con sesión Android existente para certificación conjunta3A/3B. Sustituye el orden anterior que exigía cerrar primero3A: su exclusión espacial inside_only es el caso que resuelve3B. No cambia consentimiento/runtime.

Preflight READ ONLY satisfactorio: tipos e índice UUID compatibles, sin triggers de posiciones/eventos, contrato2D ready. Baseline32418 posiciones, MD5 d7b8c15e8b181de5a2dabb7603bf30b3;0 eventos. Instalación3B completada, ACL/RLS/search_path correctos y enabled_orgs=0. Conteo/huella originales idénticos tras instalar. Variable GEOFIELD_GPS_3B_ENABLED=true solo Preview/rama preview, efectiva en nuevo despliegue.

Secuencia: publicar; comprobar Ready/SHA; habilitar solo pruebatugeo ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a full_route; observar captura real/recibo; reintentar exactamente la misma muestra sin exponer credenciales; comparar posiciones/recibos/eventos y huellas históricas. Ante fallo material, deshabilitar política piloto, conservar evidencias y detener certificación; parada documentada si procede. No retirar esquema tras uso. Al finalizar deshabilitar política piloto; no se autoriza operación permanente.

---

# Evolution 3B — SQL local definitivo, impacto y recuperación

Estado: implementación local, NO instalada ni publicada. 3A sigue en Preview b864286e; su captura/reintento real pendiente. La autorización para avanzar localmente se basa en el diagnóstico operativo, no en certificar ese piloto.

## Archivos revisables
- Instalación propuesta: supabase/migrations/20261229150239_evolution_3b_gps_ingestion_preview.sql.
- Inspección mínima propuesta: supabase/verification/evolution_3b_preflight_readonly.sql (sin ejecutar remotamente).
- Verificación: supabase/verification/evolution_3b_verify.sql.
- Parada preservadora: supabase/verification/evolution_3b_stop.sql.
- Retirada antes de uso: supabase/verification/evolution_3b_remove_reviewed.sql.
- Pruebas reproducibles: supabase/verification/evolution_3b_local.py y evolution_3b_fixture.sql, sin red, solo datos inventados.
- Consumidor API: server/api-lib/gps-ingestion.js, integración en api/send-position.js. GEOFIELD_GPS_3B_ENABLED ausente/false conserva 3A. Al activar, exige VERCEL_ENV=preview, VERCEL_GIT_COMMIT_REF=preview y SUPABASE_URL exacta https://mujwsfhkocsuuahlrssn.supabase.co; contrato faltante falla cerrado, sin INSERT alternativo.

## Estructura e impacto
1. Esquema privado con cinco tablas: políticas de organización, perfil por tracker, recibos/payload original, cursor temporal por tracker y estado derivado por geofence. RLS forzada, sin acceso directo PUBLIC/anon/authenticated/service_role. No reescribe tablas runtime ni membresías.
2. RPC ingest_tracker_observation_preview(text,jsonb), SECURITY DEFINER postgres, search_path vacío, UTC, solo service_role/postgres. Resuelve identidad desde hash de runtime existente y revalida org/membresía/vigencia dentro de transacción. Locks compartidos protegen revocación; cursor serializa solo tracker/org. No crea tokens o cuentas.
3. tracker_positions se reutiliza sin añadir columnas: se conservan UUID y todos los campos guardados de muestras anteriores. Nuevas posiciones también fuera de geocerca si org eligió full_route. inside_only permanece una opción expresa. No cambian planes, cuotas ni cobros. Full_route aumenta almacenamiento y volumen observado; no activa retención/purga ni operación permanente.
4. tracker_geofence_events se reutiliza: cinco columnas nuevas anulables gps_receipt_id, gps_position_id, gps_recorded_at, gps_rule y gps_context_hash; FKs y único parcial por recibo/geofence/tipo. Ningún UPDATE/backfill de eventos históricos. Sus valores previos permanecen; las columnas nuevas son null para filas anteriores. No se toca DEMO ni su configuración/datos; el nombre histórico de la migración original no activa ese entorno.
5. Ningún cambio de geometrías, mapas, asignaciones o historial de geocercas. El contexto documenta geometría/asignaciones al procesar, no reconstruye geometría histórica al momento de captura.

## Contrato de recibo
schema_version=1, kind=tracker_ingest_receipt; ok/stored/duplicate; receipt_id, position_id, org_id/user_id, recorded_at original, idempotency (client_uuid o legacy_exact_payload), evaluation y events_created. API valida identidad/forma/coherencia y no confirma respuestas inválidas. Reintento retorna mismo recibo/posición, duplicate=true y events_created=0, sin nuevas escrituras de observaciones/eventos.

UUID repetido con payload diferente →409 position_idempotency_conflict. Histórica sin recibo verificable →409 historical_position_unverified; no adopta ni duplica silenciosamente. Sin hora de captura estable →400 stable_capture_time_required. Token no válido401, permiso revocado403, contrato/operación no disponible503; detalles SQL no llegan al cliente.

Legacy: después de activación, solicitud exactamente igual con hora original estable comparte recibo lógico. No deduplica por cercanía ni por una ventana temporal. Sin UUID no puede demostrar identidad física universal: dos muestras indistinguibles (mismo JSON y timestamp) no pueden separarse sin mejorar el emisor. Si un cliente cambia el timestamp al reenviar, no se inventa que sea el mismo punto. La migración no fabrica IDs de muestras anteriores.

## Ruido y temporalidad
- Originales siempre conservados bajo full_route; precisión grande/desconocida no descarta un punto.
- Radio de precisión que alcanza el borde, mock explícito o fuente simulada impide transición derivada; reinicia evidencia pendiente.
- Estado inicial/contexto nuevo establece baseline sin inventar ENTER; confirmaciones y permanencia son configurables por organización y tracker, con perfiles worker/machinery/fleet/custom, sin velocidad universal.
- Puntos atrasados/empates se guardan sin retroceder estado ni generar eventos repetidos. Capturas futuras quedan como future_time_unverified y no adelantan cursor. No hay reprocesamiento histórico automático.
- Posición+recibo+estado+evento en una transacción: falla el evento, se revierte la muestra nueva completa. Un reintento conserva el mismo payload/UUID.

## Secuencia futura (requiere aprobación, no ejecutada)
1. Confirmar branch preview, proyecto mujwsfhkocsuuahlrssn y autorización del archivo exacto; mantener flag API OFF. Completar certificación 3A antes del rollout funcional nuevo.
2. Ejecutar únicamente la inspección READ ONLY preparada; contrastar tipos, índices, triggers y consumidores reales de tracker_positions/eventos. El fixture es contrato sintético, no copia completa de triggers remotos; no se declara instalación remota lista sin ese contraste. Si hay diferencia material, detener y ajustar localmente antes de instalar.
3. Instalar solo la migración nueva en una transacción; no reinstalar Fase 2. Comprueba prerrequisitos/columnas/índice único y aborta si no coinciden. Notifica recarga de esquema a PostgREST. No incluye políticas enabled ni datos por organización: instalada queda inactiva.
4. Ejecutar verificación de ACL/RLS/search_path/readiness y enabled_orgs=0. Conservar evidencia de integridad previa. Después, mediante otra aprobación, publicar 3B en preview y configurar un único piloto: fila org_policy explícita con enabled=true y capture_mode acordado, perfiles si procede y flag API true. Nunca promover a Producción.
5. Piloto breve de captura, reintento y transición contextual, sin reparar datos históricos. No activar permanentemente por ese piloto.

## Rollback y parada
Parada segura: API flag OFF antes de revocar RPC, ejecutar evolution_3b_stop.sql autorizado. Deshabilita políticas y revoca service_role; conserva posiciones, recibos, contexto y eventos. Una reversión de código no borra muestras. Tener presente que retornar al receptor 3A restablece su política inside-only para nuevas muestras; no reenviar automáticamente posiciones ya confirmadas por 3B.

Retirada física solo antes de uso y tras retirar consumidor: evolution_3b_remove_reviewed.sql aborta si hay datos/configuración o consumidor literal identificado; DROP RESTRICT protege dependencias directas. Sin DROP CASCADE ni borrado de filas. SQL dinámico y consumidores HTTP no se prueban exhaustivamente mediante catálogos; el operador debe confirmar que el consumidor está retirado. Si hay duda o datos, usar parada lógica y no retirar esquema.

## Verificación local
Resultados finales se registran en docs/changes/2026-12-29-evolution-phase3b-local.md y outputs/EVOLUTION_3B_LOCAL_RESULTS.json. Red Docker none, sin puertos, datos y hashes de sesión inventados exclusivamente para fixtures. No credenciales operativas ni consultas remotas.
