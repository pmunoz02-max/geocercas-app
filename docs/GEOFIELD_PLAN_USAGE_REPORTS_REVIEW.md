# Informes confirmados en el consumo mensual

Preparado localmente después del contador de trackers. Facturación compara los informes CSV/XLSX confirmados con los cupos propuestos sin modificar contratación, Paddle o límites efectivos.

## Definición y fuente

Un informe corresponde a un recibo de `operation_automation_artifacts`, contado en el mes calendario UTC por `verified_at`, hasta el mismo instante de la consulta general. La unicidad `(org_id,job_id)` evita duplicar el mismo trabajo confirmado por reintentos. Cuenta archivos creados por el generador a solicitud o mediante programación. No cuenta descargas repetidas, exportaciones directas de datos, intentos fallidos sin recibo ni reservas pendientes. Un archivo eliminado después no revierte el consumo histórico de generación.

No se genera un informe para consultar este indicador. No se leen rutas, archivos, URLs privadas o payloads de trabajos. No se interpreta como medición de transferencia o almacenamiento.

## Implementación

- Función nueva `read_organization_report_usage(uuid,uuid,timestamptz)`, STABLE, SECURITY DEFINER con search_path vacío, UTC y límites de tiempo. Verifica organización activa, actor y doble membresía vigente mediante el guard existente. Solo service_role puede ejecutarla.
- La referencia temporal deriva del resultado 8C, no del navegador. La función admite únicamente un instante finito, no futuro y reciente, evitando consultas arbitrarias de períodos abiertos.
- La API existente solicita solo el conteo y valida actor, organización, inicio de mes e instante exactos. Respuesta de otra organización o ventana se rechaza.
- `include=reports` o `include=trackers,reports` es explícito; clientes anteriores conservan la respuesta sin medición adicional. La función 8C no se reemplaza ni cambia su contrato.
- Si falta la nueva función, el indicador permanece Sin medición/null. No se inventa cero. Las métricas GPS, almacenamiento y transferencia no cambian.
- ES/EN/FR explican el alcance y mantienen comparaciones informativas, sin bloqueos nuevos.

## Comprobaciones imprescindibles

Compilación aprobada y controles dirigidos de identidad, organización, ventana, compatibilidad y ausencia de fuente. La función SQL se instaló únicamente en el laboratorio sintético existente: compila, devuelve cero real cuando no hay recibos, rechaza actor de otra organización, rol authenticated directo e instante fuera de la ventana admitida. No se generaron informes; contenedor detenido. No se hicieron consultas ni pilotos de consumo en Preview.

## Estado y autorización pendiente

SQL exacto en `supabase/preview-releases/plan-usage-reports/proposed.sql`, copia de `outputs/GEOFIELD_PLAN_USAGE_REPORTS_REVIEW.sql` en el espacio principal. Función nueva pendiente de autorización para instalar exclusivamente en Preview; código pendiente de autorización para publicar. No se modifica la función 8C ya aplicada, ni se activan programadores, trabajador permanente, retención, admisión Gratis, cuotas o cobros. Sin servicios contratados.
