# Consumo frente a cupos propuestos — entrega local

Facturación incorpora una consulta informativa del mes calendario UTC y del catálogo de geocercas activas. Solo se carga al pulsar Consultar consumo. Cambiar el plan de referencia compara cifras; no cambia la suscripción, Paddle, permisos ni límites aplicados. La consulta no registra actividad ni genera informes.

## Incluido

- Nueva función STABLE `read_organization_plan_usage(uuid,uuid)`, solo ejecutable por service_role. Reutiliza la comprobación existente de organización activa y doble membresía de propietario/administrador.
- API GET `/api/auth?route=plan-usage&org_id=...`, autenticada y limitada a Preview. Identidad derivada del token, rechazo de runtime tracker, respuestas privadas sin caché y validación de la organización del resultado.
- Facturación ES/EN/FR: registros confirmados, desglose de respuestas/incidencias/acciones/visitas/avances/fichajes, geocercas del catálogo activo, comparación con cuatro propuestas y avisos informativos al 80/95/100%.
- Datos no instrumentados —trackers, GPS, bytes almacenados, transferidos e informes automáticos— mantienen null y Sin medición. No se sustituye lo desconocido por cero ni se usa actividad de colaboradores como número de trackers.
- Cambio de organización/usuario elimina el estado anterior y cancela solicitudes pendientes. Acceso a gestión de la suscripción vigente conservado. Producción no muestra esta propuesta.

## Qué cuentan las cifras

Cada fila confirmada de dynamic_form_responses, incidents, incident_corrective_actions, field_visits, work_progress_entries y operation_shift_captures cuenta una vez en el mes UTC por received_at, created_at o recorded_at según su fuente. Se excluyen fotos, lecturas, reintentos idempotentes y filas importadas externas. La ventana comienza el día 1 UTC, termina en la fecha de consulta y se reinicia el día 1 del mes siguiente. No es la ventana móvil 7/30/90 días del resumen anterior.

Las geocercas son filas activas del catálogo unificado geofences en el instante consultado; no se reconstruye el máximo histórico. Los restantes contadores no se deducen de tablas parciales o de reservas de archivos.

## Comprobaciones imprescindibles realizadas

Compilación completa aprobada. Pruebas dirigidas de límites de entorno, identidad y organización, mediciones desconocidas, suma de componentes y calendario UTC. Instalación exclusivamente en una restauración sintética local del esquema autorizado: la función compila, devuelve la organización solicitada y rechaza actor de otra organización y ejecución directa authenticated. Ese contenedor quedó detenido. No se repitió un piloto remoto o físico.

## Instalación pendiente

SQL exacto para revisión: `supabase/preview-releases/plan-usage-stage8c/proposed.sql`, idéntico a `outputs/GEOFIELD_PLAN_USAGE_STAGE8C_REVIEW.sql` en el espacio principal. No aplicado remotamente. Código no publicado. Si la función aún no existe, la pantalla informa que la medición no está instalada; no modifica la gestión vigente.

No crea tablas, activa bloqueos, aplica la política de admisión Gratis, impone retención, migra planes, cambia cobros ni arranca programadores/trabajadores. Instalar la función y publicar requieren autorización aparte; el permiso anterior sobre Preview cubría únicamente lectura de estructura. Operación permanente apagada; servicios no contratados.
