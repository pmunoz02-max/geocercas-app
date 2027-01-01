# Evolution 7A — Inventario dirigido y primer bloque 7B

## Estado posterior 7B.1 / 7B.2

[7B.1 cerrada GO Preview web](changes/evolution-phase7b1-preview-rollout.md). [7B.2 implementada local](changes/evolution-phase7b2-adapters-local.md): mecánicas duplicadas de solicitudes GPS y transporte de geocercas consolidadas, sin cambiar autoridades, paginación o contratos. Conservar tablas/APIs/datos y candidatos inciertos. Sin publicación de 7B.2; diagnósticos inferiores son antecedentes.

## Actualización 7B.1

[7B.1 implementada local, GO](changes/evolution-phase7b1-organization-context-local.md): eliminados los fallbacks y la herencia de roles descritos abajo como evidencia de 7A. Clasificación conservar/simplificar sin cambios; ninguna retirada aprobada. El inventario siguiente conserva el diagnóstico previo y la propuesta original.

## Resultado

GO inventario y preparación de 7B local. NO-GO para retirar tablas, APIs o datos. Fases 1–6 cerradas. Base: preview, 97ecab4ebdbaf514a074adafc21d14e784e6e282, árbol inicialmente limpio. Solo documentación y código local inspeccionados; no se acredita el estado remoto actual ni ausencia de clientes externos. Si hay incertidumbre, conservar.

## Evidencias reutilizadas

- [2E consumidores](changes/2026-12-29-evolution-2e-consumers.md): catálogo, detalle, asignaciones y módulos consumidores certificados.
- [2F cierre](changes/2026-12-29-evolution-2f-phase2-close.md): cinco discrepancias de prueba resueltas; ocho pares sin mapa y seis legacy sin source preservados. Conteos de aquel cierre, no consultas actuales.
- Contratos locales certificados 2B/2D, guard territorial, lector 4B y aislamiento GPS FIX01. No se reinstalan ni reauditan globalmente.
- [Cierre Fase 6](changes/2027-01-01-evolution-phase6-authorized-legacy-close.md): disposición de 4.316 referencias del móvil autorizado; diez confirmados conservados. No acredita ausencia global de clientes/colas antiguas.

## Inventario y clasificación

«Simplificar» afecta consumidores, no autoriza eliminar datos o contratos. Ningún objeto está aprobado para retirar en 7A.

| Objeto / dominio | Autoridad y consumidores acreditados | Decisión |
|---|---|---|
| geofences / write_geofence_authorized | Autoridad transaccional 2B/2D. Ambas API usan server/api-lib/geofence-write.js y read_geofence_write_contract. Preserva cuotas, geometrías, asignaciones e historial. | **Conservar**. |
| geocercas / geocerca_geofence_map / source_geocerca_id | GET legacy en api/geocercas.js, proyecciones, identidades explícitas e historial. 2E cubre planificación, reportes, asignaciones, Operations, formularios, incidencias y cobertura. | **Conservar** tablas, URLs, mapas y triggers; **simplificar** adaptadores solo con equivalencia demostrada. Sin vínculos por nombre/geometría. |
| GeofenceForm, admin/GeocercasV2, GeofenceService, geocercasService | Código antiguo; admin/Geocercas reexporta GeocercasV2. No se demuestra acceso desde router principal ni ausencia total de consumidores. 2E acredita DML cerrado por 2B, no bypass vigente. | **Conservar**; candidatos a retirada de código tras demostrar alcance. |
| tracker_positions | api/send-position.js escribe con 3B OFF y consulta replay por UUID. gpsLatestReader, trackerApi, salud, cobertura y read_tracking_latest_preview de 4B leen esta tabla. | **Conservar**. La etiqueta antigua legacy no demuestra que positions sea sustituto listo. |
| positions / tracker_logs / tracker_latest / tracker_locations / tracker_geofence_events / hardware_observations / tracker_positions_legacy | Guard territorial y aislamiento contemplan estas vías. Historia, hardware y proyecciones tienen semánticas diferentes; ausencia de uso global no demostrada. | **Conservar** datos y protecciones. |
| Lectores GPS / TrackerDashboard | Administración paginada 4B; tracker propio, historia y realtime tienen contratos distintos. | **Simplificar** duplicación equivalente, conservando lecturas legítimas, privacidad y prohibición de fallback privilegiado ante denegación. |
| trackerSync/initTracker, trackerQueue, Tracker/TrackerPage y colas antiguas | Subgrafos legacy con envío/cola; App principal usa TrackerGpsPage. No demuestra ausencia de clientes almacenados o pendientes. | **Conservar**; candidatos de código. No vaciar/importar/reenviar colas. |
| organizations / memberships / org_members | geofence-authorization y reconciliationIdentity verifican vigencia y roles coherentes; también lectores GPS y automatización. | **Conservar** autoridad conjunta, revocación y roles por org. |
| AuthContext.hydrateClientContext / user_organizations | Contexto activo vía auth/AuthProvider y context/auth. Tras fallo o cero memberships recurre a user_organizations y asigna revoked_at:null. Mezcla ausencia y fallo. Backend mantiene comprobaciones propias. | **Simplificar**, prioridad 7B. Inconsistencia de contexto demostrada; no se demuestra bypass servidor. Conservar tabla. |
| TrackerPage / services/admin.ts / Admin antiguo | Fallback de organización y consumidor de user_organizations; alcance vigente no demostrado por router principal. | **Conservar** hasta resolver alcance. No activar rutas dormidas. |
| org_users y otras variantes documentadas | No se demuestra uso actual ni ausencia de dependencias SQL mediante búsqueda local. | **Conservar**; inspección de metadatos dirigida solo si se propone retirada. |
| asistencias / attendances / attendance_events y vistas | lib/attendance y services/asistencia usan asistencias; lib/offlineQueue inserta attendances. Asistencia no equivale a fichajes declarados o jornadas aprobadas. | **Conservar** datos, historia y colas; **simplificar** consumidores solo con equivalencia demostrada. |
| Asistencia y servicios sin ruta principal demostrada | App conserva ShiftsPage y ShiftCapturesPage. Ausencia en router principal no acredita abandono por todos los clientes. | **Conservar**; candidatos a retirada de código, no de tablas o datos. |

## 7B propuesto — Contexto de organización y fallbacks

Un bloque local agrupado, sin rediseñar autorización ni aprovisionamiento:

1. Separar membresía válida, ausencia confirmada, denegación e indisponibilidad. No fabricar vigencia desde una fila legacy ni interpretar error como lista vacía.
2. Reutilizar resolución autenticada existente, verificando primero su contrato. Actor de sesión y organización validada; localStorage solo como preferencia, nunca como permiso. Sin evidencia suficiente, fallar cerrado. Si falta un contrato servidor, presentar propuesta antes de ampliar alcance.
3. Preservar roles por organización, selección legítima entre organizaciones y validaciones memberships/org_members. No modificar RPC/RLS, invitaciones u onboarding; proteger su compatibilidad.
4. Limpiar contexto visible ante cambio actor/org o pérdida de permiso; ignorar respuestas tardías. Conservar contratos de consumidores de AuthContext y mensajes distintos para indisponibilidad y falta de acceso.
5. No borrar user_organizations ni habilitar escrituras antiguas. Resolver alcance de TrackerPage/Admin antes de cambiarlos. No abordar retiradas GPS/asistencia/geocercas en este bloque.

Archivos: src/context/AuthContext.jsx como objetivo principal; src/auth/AuthProvider.jsx y src/context/auth.js como puente existente, sin crear otro proveedor. Consumidores de selección/contexto solo si el cambio lo exige. server/api-lib/geofence-authorization.js y server/operations/reconciliationIdentity.js son referencias de autorización que se conservan.

Cierre: pruebas focalizadas de vacío/error/denegación, revocación, roles múltiples, cambio actor/org, respuestas tardías y compatibilidad de sesión/selección; build exit 0. Cero falsas membresías, pérdida de colas o acceso cruzado. Reutilizar pruebas existentes, sin repetir pilotos GPS ni certificaciones anteriores.

## Retirada posterior y riesgos materiales

Antes de clasificar como retirar: demostrar consumidores migrados, soporte de clientes y dependencias precisas. Solo si el objeto lo requiere, inspeccionar FK, vistas, funciones, triggers, RLS/grants y preparar impacto/recuperación. Tablas/APIs/datos requieren aprobación explícita. Sin DROP CASCADE, asociación por nombre, reactivación ni reescritura histórica. Rollback no restablece permisos vulnerables.

Riesgos relevantes: retirar autoridad activa por nombre antiguo; romper referencias y recibos; dejar clientes con colas incompatibles; confundir fallo con autorización o parcial con completo. No se abren auditorías especulativas.

## Verificación y límites

Solo documentación: este inventario y notas de precedencia en ROADMAP, PROGRESS y DB_SCHEMA_MAP. Revisar diff, espacios y enlaces locales. No se ejecutan suites/build por ausencia de cambio funcional; no se atribuyen resultados de pruebas nuevas. Sin SQL remoto, código funcional, eliminación, commit/push/deploy. 3B, retención y archivo OFF según cierre vigente; no se consultaron ni cambiaron flags remotos. Producción/main/DEMO fuera de alcance. Fase 7 abierta; fases 1–6 no se reabren.
