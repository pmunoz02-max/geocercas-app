# Fase 7I-D-B — API de selección y despacho supervisado por lotes

2026-12-01. Exclusivamente Preview. Usa las RPC7I-D-A y7I-B ya autorizadas/aplicadas. No requiere SQL adicional, nuevas credenciales ni tablas. No modifica la interfaz7I-C.

`/api/automation-dispatch` se carga de forma diferida desde el router API compartido. Solo GET/POST, entorno Preview y bearer web de gestor verificado. Bloquea cualquier x-tracker-runtime, comprueba x-automation-user si está presente y deriva el actor del servidor. Cada escritura vuelve a comprobar permisos actuales, solicitante original, ventana y versiones en7I-B. El cuerpo no puede elegir actor, rol, trabajador, fuente, hora ni destino externo.

GET acepta únicamente org_id y limit textual1–5, con5 por defecto. Invoca una vez read_operation_automation_dispatch_candidates. Valida estrictamente ámbito, hora UTC, orden due_at/id, máximo de elementos, conteos, flags y coherencia de las ventanas antes de responder. Las banderas de solicitante/fuentes son información de la instantánea, no autorización de ejecución. GET no reserva ni despacha.

POST tiene este contrato cerrado:

```json
{
  "org_id": "UUID de la organización",
  "action": "dispatch_batch",
  "items": [
    {
      "schedule_id": "UUID de la programación",
      "operation_id": "UUID estable de esta operación",
      "expected_version": "1"
    }
  ]
}
```

Uno–cinco elementos; sin programaciones ni operaciones duplicadas, incluso al normalizar mayúsculas. Todos los elementos se validan antes de consultar identidad o iniciar SQL. Las versiones siguen siendo cadenas bigint exactas. El llamante debe conservar UUID/comando/actor antes de enviar; el servidor no inventa UUID ni reconstruye una selección automáticamente.

Los elementos se procesan secuencialmente, una RPC write_operation_automation_schedule por elemento, siempre con action=dispatch. No se consulta el selector dentro de POST ni se recorren más páginas. Cada RPC confirma su propia transacción. No hay transacción global ni recibo persistido de lote: la auditoría y el recibo duradero son por operación7I-B. Dos llamadas con los mismos UUID/cuerpos usan el replay de7I-B; el estado del informe global puede cambiar al resolver resultados inciertos.

Respuesta POST200: schema_version1, kind=automation_dispatch_batch, org_id/user_id verificados, execution_enabled=false, atomic=false, retry_mode=same_operations, stopped y results en el orden solicitado. Cada resultado contiene item, outcome, receipt y error. outcome puede ser confirmed, rejected, uncertain o not_attempted. Solo confirmed incluye recibo validado. error incluye code, http_status y retry_same_operation cuando procede. Un200 no implica éxito de todos los elementos.

Los conflictos definitivos de un elemento (incluidas fuentes obsoletas o versión terminal) permiten continuar con el siguiente. Permiso denegado o esquema ausente detiene el resto. Un error desconocido, timeout, fallo de transporte o recibo de éxito inconsistente se considera incierto y también detiene el resto; no se transforma en rechazo definitivo. Los elementos restantes son not_attempted. No se deshacen confirmaciones anteriores ni se cancelan programaciones automáticamente.

Deadline total45s, incluida identidad, y máximo12s por RPC. Con un segundo o menos de presupuesto no se inicia otro elemento. Abort de petición o cierre de respuesta detiene el flujo; una promesa tardía no inicia otra escritura. El SDK recibe señales combinadas. Cancelar una petición no acredita rollback: ante pérdida de respuesta, se conservan los UUID y se consulta7I-B por operación o se repite exactamente el lote. No hay reintentos internos ni bucles de polling. La interfaz de persistencia y confirmación del lote se implementará en7I-D-C.

Cache-Control no-store/private, Pragma no-cache, nosniff, cuerpo8192 bytes, selector100KB y recibo individual20KB. No se devuelven errores SQL internos ni secretos. La API no llama al trabajador, genera archivos, sube objetos, envía correos ni activa cron. Despachar crea solicitudes sin ejecutar.

Validación:203 pruebas API/regresión aprobadas en seis archivos, incluidos81 casos focalizados del nuevo contrato/API. Cubre ámbito, entrada cerrada, límites, permisos, flags, orden, procesamiento secuencial, resultados parciales, replay, rechazo definitivo, timeout total/individual, respuesta tardía, desconexión y regresiones7I-B/ejecución/UI. Build Vite2637 módulos aprobado; advertencias conocidas de tamaño y Browserslist. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7IDB_API_TESTS.json.

Integración local API→PostgreSQL17 sin red:13 escenarios aprobados con commits y recibos reales: dos despachos, replay de lote idéntico y recuperación de journal, versiones terminales, commit con respuesta perdida simulada, reanudación sin duplicados, conflicto independiente, solicitante original revocado ante admin vigente y fuentes cambiadas. Se conservan una solicitud por programación y cero reservas/intentos de trabajador. Identidad inyectada, no autenticación HTTP real; las ventanas usan fixtures locales maduros, no una espera real. Esquemas mínimos7A–7I-D-A; no se reproducen todos los triggers/Storage de Supabase. Evidencia outputs/automation-stage7idb-local/GEOFIELD_AUTOMATION_STAGE7IDB_SQL_API_TESTS.json.

Preflight remoto de solo lectura: selector7I-D-A presente;2 programaciones terminales/0 pendientes,5 solicitudes/3 fuentes/3 artefactos/3 objetos. Sin escrituras remotas de prueba ni migraciones en esta entrega. Piloto HTTP autenticado del nuevo endpoint pendiente de7I-D-C; la evidencia local no lo sustituye. Sin Producción, GPS/APK ni facturación.

Reversión de código: retirar la ruta API nueva y sus módulos, conservando la interfaz7I-C, las RPC7I-D-A/7I-B, programaciones, solicitudes y recibos. No borrar datos generados por futuros lotes. Documentación oficial consultada: [Supabase abortSignal](https://supabase.com/docs/reference/javascript/using-modifiers-abortsignal).


Cierre7I-D-B: runtime f504743dd5967d3f736e76c1ad6d959699b0a1d2 publicado en Preview con Vercel success. GET y POST anónimos reales devuelven401/authentication_required con Cache-Control:no-store,private, Pragma:no-cache y nosniff. Conteos remotos de cierre2 programaciones terminales/0 pendientes/5 solicitudes/3 fuentes/3 artefactos/3 objetos, iguales al preflight. Entorno local detenido y retirado. No se afirma un piloto HTTP autenticado de lotes; sigue pendiente de7I-D-C, interfaz con persistencia y confirmación. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7IDB_RESULT.json.
