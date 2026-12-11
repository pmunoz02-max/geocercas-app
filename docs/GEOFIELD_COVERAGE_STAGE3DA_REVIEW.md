# 3D-A: base cerrada de versiones de geocercas

Preparada el 10 de diciembre de 2026. Solo para revisión; no aplicada en Supabase.

## Problema y resultado

Cobertura 3A–3C consulta las geometrías actuales. Una edición puede cambiar la interpretación de puntos antiguos. Esta entrega prepara versiones inmutables de geometría, nombre y estado, con cadena por organización/geocerca, huellas SHA256 y hora de observación impuesta por el servidor.

No activa capturas ni modifica el mapa. La integración de escritura con la geocerca real y la lectura histórica son pasos posteriores. El primer registro no acredita qué geometría existía antes de su hora de observación; tampoco resuelve por sí solo la atribución de GPS recibido con retraso.

## Contenido y límites

- Tabla nueva `operation_geofence_versions`, RLS activo sin políticas y sin permisos directos para anon, authenticated o service_role.
- Helpers privados invoker, search_path vacío; sin API pública ni hooks sobre las tablas existentes.
- Polígonos y MultiPolygon WGS84 2D válidos, con huecos conservados, coordenadas acotadas y máximo 1 MiB de EWKB.
- Versiones encadenadas bajo bloqueo por organización/geocerca; rechazo de contenido consecutivo idéntico; actualización, borrado y truncado rechazados.
- Hash de EWKB exacto: no equivale a comparación topológica. Cambiar orden de vértices puede producir otra huella.
- Actor opcional significa desconocido; si se proporciona, ambas membresías deben permitir administración. El futuro escritor autenticado deberá derivarlo de la sesión y cotejar todos los datos contra la geocerca real.
- No FK a la geocerca mutable: permite retener historia tras su eliminación. Por ello esta fundación no prueba por sí sola la procedencia del snapshot.
- FK restrictivas a organización y actor conservan referencias; una vez existan versiones pueden impedir eliminar esas entidades. Se deberá resolver su ciclo de vida sin borrar la historia.
- Sin backfill ni inferencias de superficie trabajada, labores, cuadrillas, asistencia o productividad. Asignaciones históricas continúan siendo un pendiente independiente.

## Verificación y reversión

Runner: `supabase/verification/coverage_history_stage3da_local.py`, PostgreSQL/PostGIS real en contenedor sin red y base desechable. Comprueba geometrías, campos impuestos por servidor, cadena, concurrencia, permisos e inmutabilidad. 50 comprobaciones aprobadas. La evidencia local se entrega en `outputs/GEOFIELD_COVERAGE_STAGE3DA_LOCAL.json`.

La reversión independiente solo acepta tabla vacía; rechaza descartar versiones. No debe ejecutarse remotamente sin autorización específica.

## Siguiente integración

Antes de habilitar datos reales, implementar escritura autenticada e integración completa de altas/ediciones/bajas con límite temporal de activación explícito. Después, API/mapa deben distinguir geometría histórica conocida de desconocida y documentar GPS tardío. No se presenta esta base como mapa histórico terminado.
