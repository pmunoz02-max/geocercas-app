# Protección permanente GPS — implementación local

Fecha: 2026-12-29. Alcance exclusivo Preview. Sin instalación remota, commit, push ni despliegue.

## Resultado
GO para revisión/instalación controlada posterior; NO-GO para declarar protección desplegada o reactivar 3B. La configuración remota no se consultó ni cambió en esta tarea. Se conserva el último estado acreditado: 3B OFF.

## Implementación
El guard transaccional común protege INSERT/UPDATE de posiciones y proyecciones conocidas: tracker_positions, positions, tracker_logs, tracker_latest, tracker_locations, hardware_observations y tracker_geofence_events. Triggers ENABLE ALWAYS cubren escritores privilegiados de aplicación y RPC antiguas; se retira escritura directa a clientes y se añade RLS restrictiva. Las formas de tablas no soportadas abortan la instalación.

PERSONAS: organización y membresía vigentes, identidad verificable, asignación y geocerca activas tanto al capturar como al recibir; interioridad obligatoria. No se infieren correspondencias por nombre. La identidad ambigua falla de forma segura.

FLOTAS: modalidad privada del servidor, activo/dispositivo real y autorización explícita auditada, vigente, no revocada y anterior a la captura. Para usuarios, exige además sesión runtime válida. El perfil fleet, el plan comercial y el payload del cliente no autorizan exterior. Sin autorización exterior válida se aplica restricción; hardware sin identidad suficiente se rechaza.

Los recibos nuevos verifican posición, organización, actor, fecha y coherencia del payload. Reconocer un recibo histórico no inserta otra posición. Se preservan UUID, datos originales e historial. No se crean autorizaciones de flota durante la instalación.

El receptor distingue rechazo definitivo HTTP 422 de indisponibilidad 503, sin exponer SQL ni invalidar la sesión por rechazo de privacidad. La función Edge legacy pasa los bytes originales al receptor Preview, sin una segunda escritura privilegiada ni reconstruir payloads. Los pendientes offline no se borran ni reciben UUID nuevo.

## Evidencias locales
- 53/53 comprobaciones SQL aprobadas en PostgreSQL 17.6 aislado, datos sintéticos, red deshabilitada. Resultado: outputs/GPS_PRIVACY_LOCAL_RESULTS.json. No se declara compatibilidad ejecutada con otra versión.
- 74/74 pruebas afectadas de cliente/receptor/transporte, seis archivos, exit 0.
- npm run build: exit 0; advertencias previas sin bloqueo.
- Casos: escritura directa, RPC definer, identidad ajena, revocación concurrente, autorizaciones de flota, recibos, hardware, conservación de posición/recibo histórico y parada segura.

## Impacto y límites
La protección agrega consultas y locks de lectura a organización, membresía, asignación y autorización para serializar revocaciones. No hay evidencia de rendimiento masivo. No reescribe posiciones ni recalcula eventos históricos.

Una captura offline requiere vigencia al capturar y al ingresar: si la asignación expiró entretanto se rechaza y se conserva el pendiente. No se reescriben fechas. Personas no generan nuevos EXIT basados en almacenar una posición exterior; tampoco se inventa un evento por ausencia. Las flotas explícitamente autorizadas conservan su posibilidad de transiciones.

Los stores inventariados quedan protegidos; nuevos stores o cambios DDL requieren revisión. El propietario PostgreSQL puede alterar sus propios controles: no se promete protección frente a un superusuario malicioso. La interfaz administrativa de autorización exterior no forma parte de este cambio; no se amplían grants a clientes. El gateway físico permanece fuera de certificación. El adaptador Edge fue probado como handler puro, no empaquetado/desplegado en Deno real.

## Archivos y procedimiento
[Instalación/impacto/rollback](../GPS_PRIVACY_GUARD_INSTALL_ROLLBACK.md). [Retirada propuesta del piloto](../GPS_PILOT_EXTERIOR_RETIREMENT_PROPOSAL.md). El SQL 4B de ciclo de vida previamente preparado es independiente y no se instala aquí.
