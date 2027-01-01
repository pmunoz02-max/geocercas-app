# Evolution 7C — Retiradas justificadas y decisión de conservación

## Cierre posterior 7D

La decisión de conservación queda aceptada en el [cierre integral de Evolution](GEOFIELD_EVOLUTION_FINAL_REPORT.md). Fase 7 cerrada en Preview; los estados de preparación inferiores describen momentos anteriores. Ninguna tabla, API o dato se retira en 7D.

## Decisión ejecutada

**GO para cerrar la preparación 7C con conservación explícita; ninguna retirada física propuesta para ejecución inmediata.** 7B cerrado GO tras piloto tracker y administrativo del paquete Preview 575b14849b35921aba2c1e843b46c7abb7aea25f. Fase 7 no se declara íntegramente cerrada por este documento. No se modifica código funcional en 7C.

No hay una tabla/API/dato cuya retirada esté justificada por las evidencias actuales: las autoridades y compatibilidades siguen activas. Las duplicaciones demostradas de implementación ya se eliminaron en 7B.1/7B.2 sin retirar contratos. No se inventa una migración o pérdida de compatibilidad para cumplir un objetivo nominal de eliminación legacy.

## Base acotada de decisión

Reutiliza [inventario 7A](EVOLUTION_PHASE7_LEGACY_INVENTORY.md), cierres 2B–2F, 3–6 y [rollout/cierre 7B](changes/evolution-phase7b2-preview-rollout.md). Inspección local dirigida: referencias de los candidatos concretos y fuentes de los sourcemaps del último build local ya aprobado, incluidas sus entradas offline. No nuevo build, suites, inspección de filas/esquema remoto o auditoría general. El build local no equivale a inventario de todos los clientes externos.

## Objetos que se conservan y condición de salida

| Ámbito / objetos exactos | Dependencia o motivo actual | Condición de salida; no ejecución autorizada ahora |
|---|---|---|
| geofences, write_geofence_authorized, read_geofence_write_contract | Autoridad transaccional 2B/2D y ambos clientes vigentes | Conservar como autoridad; no es objetivo de retirada legacy. |
| geocercas, geocerca_geofence_map, source_geocerca_id, /api/geocercas | Proyección/compatibilidad, referencias históricas, GET certificado y consumidores 2E. Casos sin correspondencia explícita preservados en 2F | Solo proponer retirada si dejan de tener consumidores y dependencias, con contrato compatible de referencias/UUID, migración demostrada y aprobación de datos/DDL. Sin asociar por nombre o geometría similar. |
| /api/geofences y clientes públicos existentes | Contrato activo del catálogo/editor/reportes/costos | Conservar firmas y rutas; compartir transporte no sustituye endpoint ni modelo. |
| tracker_positions y lectores 4B/SDK | Escritor activo con 3B OFF; dashboard, salud, historial y realtime dependen de él | Requerir sustitución completa autorizada de lectores/escritores/recibos/proyecciones antes de plantear retirada. No activar 3B como atajo ni equiparar tabla a positions por el nombre del roadmap antiguo. |
| positions, tracker_logs, tracker_latest, tracker_locations, tracker_geofence_events, hardware_observations, tracker_positions_legacy | Vías contempladas por guard territorial/RLS, historia, hardware y proyecciones de semántica diferente; ausencia global de consumidores no demostrada | Solo inspección de dependencias del objeto elegido si existe una necesidad material y propuesta concreta de sustitución; preservar política territorial y antirreintentos. Sin limpiar registros para facilitarla. |
| organizations, memberships, org_members | Autorización conjunta, revocación y roles por organización en geocercas, reconciliación y GPS | Conservar autoridad efectiva. Retirar una variante exigiría contrato equivalente transaccional, adaptación de consumidores y SQL aprobado; no es parte de esta entrega. |
| user_organizations, org_users y variantes documentadas | Fallback eliminado del contexto activo en 7B.1, pero referencias legacy permanecen (services/admin.ts y TrackerPage, entre otras). No se ha acreditado ausencia de dependencias SQL | No reintroducir fallback. Conservar tabla; proponer retirada solo tras sustitución de consumidores realmente necesarios y dependencias conocidas del objeto. |
| asistencias, attendances, attendance_events y vistas históricas | Diferencias de significado frente a fichajes declarados y jornadas; librerías/colas antiguas conservan referencias | No intercambiar ni inferir asistencia/jornadas. Solo unificar si hay equivalencia de datos/semántica demostrada y autorización de migración; nunca vaciar colas automáticamente. |
| contratos de GPS legacy/recibos/retiradas y compatibilidad Android | Cierre Fase 6 limitado al móvil autorizado, no a todos los clientes | Conservar protección contra reimportación/reintentos y evidencias mínimas; no usar el saneamiento de aquel móvil para aprobar eliminación global. |

## Código antiguo: candidatos secundarios conservados

Los siguientes 14 archivos existen pero no aparecen entre las fuentes del último build local aprobado. La búsqueda dirigida de referencias muestra subgrafos antiguos (por ejemplo admin/Geocercas reexporta GeocercasV2, initTracker importa trackerSync, Tracker importa trackerQueue y Asistencia importa lib/attendance). No se ha demostrado que sean una vía activa del producto; tampoco se pretende demostrar que sean un bypass.

- src/components/GeofenceForm.jsx
- src/pages/admin/GeocercasV2.jsx
- src/services/GeofenceService.js
- src/services/geocercasService.js
- src/lib/geocercasCatalog.js
- src/pages/Asistencia.jsx
- src/lib/attendance.js
- src/services/asistencia.js
- src/lib/offlineQueue.js
- src/tracker/initTracker.js
- src/tracker/trackerSync.js
- src/lib/trackerQueue.js
- src/pages/Tracker.jsx
- src/pages/TrackerPage.jsx

**Decisión: conservar en este bloque, no retirar por obligación.** Ausencia del build permite identificar una posible limpieza de mantenimiento, pero eliminar estos fuentes no reduce consultas, almacenamiento o carga del cliente desplegado. No hay problema funcional material que obligue a hacerlo ahora. No se abre una investigación general de dispositivos o casos improbables.

Condición de salida concreta: que una modificación necesaria toque ese subgrafo o se apruebe una limpieza acotada por lista exacta, confirmando que no adquirió un consumidor/entrada vigente. La retirada de fuentes, si se aprueba entonces, se hará separada de APIs, SQL, datos y colas; su recuperación será restauración de esos paths desde el commit base. Esta condición no impide cerrar la decisión 7C de conservación.

## Cambios exactos de esta ejecución

- Nuevos: este documento y evidencia local GEOFIELD_EVOLUTION_7C_DECISIONS.json.
- Actualizados: EVOLUTION_PHASE7_LEGACY_INVENTORY.md (estado y clasificación vigente), ROADMAP_ARCHITECTURE_EVOLUTION.md, GEOFIELD_OPERATIONS_PROGRESS.md y changes/evolution-phase7b2-preview-rollout.md (cierre real 7B). DB_SCHEMA_MAP.md recibe una nota de precedencia de 7C, no cambios estructurales.
- Código funcional modificado/eliminado en 7C: ninguno.
- Tablas, vistas, funciones, grants/RLS, triggers, rutas API y datos a modificar/eliminar: ninguno.
- SQL de instalación y rollback: no procede; no existe un paquete DDL/DML aprobado ni necesario para esta decisión.

## Impacto y recuperación segura

Impacto funcional y de datos cero por 7C: no cambia permisos, geometrías/UUID, historial, cuotas o tarifas. No se promete ahorro de infraestructura por conservar objetos activos. Simplificación de mantenimiento ya acreditada en 7B; no confundirla con reducción de datos.

Rollback de 7C: solo deshacer sus secciones documentales y retirar el nuevo documento mediante revisión de diff, preservando los cierres/evidencias anteriores y otros cambios locales. No usar reset/clean global, restaurar grants antiguos, activar 3B, reinstalar migraciones ni recuperar colas retiradas. No se ejecuta rollback en esta entrega.

Si apareciera una regresión material del código 7B.2 (no observada en el piloto), la recuperación corresponde a un commit Preview nuevo que restaure exactamente src/lib/geocercasApi.js, src/lib/geofencesApi.js, src/lib/gpsAdminLatestReader.js y src/lib/gpsLatestReader.js desde 9af77a96. Los dos helpers añadidos en 7B.2 pueden conservarse sin uso; no es necesario eliminarlos para recuperar. Se mantiene la corrección de identidad 7B.1 y no se tocan datos/SQL; no es un rollback necesario para 7C ni una acción ejecutada aquí.

## Criterios de cierre y siguiente paso

Cerrados 7B y la preparación/decisión 7C: autoridades y compatibilidades tienen decisión/motivo/condición de salida, hay impacto y recuperación definidos, y no se ejecutaron retiradas no justificadas. **NO-GO para eliminación física de tablas/APIs/datos en el estado actual.** El siguiente paso del plan es 7D, aceptación/cierre documental del alcance conservado, sin inventar un rollout destructivo si la lista de retiradas sigue vacía. Fase 7 permanece abierta hasta ese cierre; no se añade funcionalidad ni se reabren fases 1–6.

GPS, 3B, retención y archivo no activados. Sin SQL remoto, commit/push/deploy de 7C o cambios en Producción/main/DEMO. No se repiten pruebas anteriores: solo revisión documental, enlaces y diff.
