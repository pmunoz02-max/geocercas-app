# 3D-B: captura transaccional de versiones de geocercas

Preparada el 10 de diciembre de 2026. No aplicada en Supabase; requiere autorizar el SQL exacto de outputs.

## Comportamiento

Las altas, cambios de geometría canónica, nombre o estado activo y bajas físicas de `public.geofences` generan una versión en la misma transacción. Si la versión no puede guardarse, también falla la modificación de origen. Los cambios exclusivamente de descripción, auditoría, geocerca predeterminada o representación JSON equivalente no crean versiones adicionales cuando la geometría resultante permanece idéntica.

La captura está en la tabla común, por lo que cubre tanto las escrituras directas como los espejos generados por `public.geocercas`. No añade un endpoint, no cambia el mapa ni expone el historial a los clientes. La integración conserva la lógica existente de cuotas y geocerca predeterminada.

## Activación y primera observación

La migración bloquea brevemente escrituras de geofences, exige historial vacío y crea una primera observación de todas las geocercas existentes junto con los hooks, en una única transacción. El preflight de Preview encontró 15 geocercas compatibles y cero versiones. La tabla privada de activación conserva hora del servidor y número inicial de observaciones.

No se copian `created_at` ni `updated_at` como fechas de validez. La geometría anterior a cada primera observación sigue siendo desconocida. La hora observada tampoco acredita la fecha efectiva de una edición ni el instante de commit; una lectura futura deberá tratar correctamente transacciones en curso y GPS recibido con retraso. No se reconstruyen asignaciones, labores o cuadrillas históricas.

## Identidad y protección

- JWT de usuario: actor derivado de `auth.uid()`, sujeto a las dos membresías administrativas comprobadas por 3D-A. No se confía en campos editables como `updated_by`.
- JWT service_role de los servidores existentes: actor desconocido. Es una operación del servidor, no prueba de qué persona la ejecutó. SQL administrativo sin JWT se identifica también como desconocido.
- El helper de captura es SECURITY DEFINER para escribir en la tabla cerrada sin conceder privilegios de historial al escritor de origen. Tiene search_path vacío, referencias cualificadas, verifica tabla/evento de trigger y revoca ejecución a clientes/service_role.
- RLS y ausencia de grants de 3D-A permanecen. La nueva tabla privada de activación también tiene RLS, sin grants ni políticas.
- Se verifica que la última versión coincida con OLD antes de guardar una modificación o baja. Se rechazan cambios de UUID u organización de una fila y TRUNCATE; no se registran traslados ambiguos ni borrados masivos sin eventos por fila.
- DELETE guarda una marca de baja con la geometría anterior. La recreación posterior del mismo UUID continúa la cadena. Soft delete registra el estado que realmente llega a geofences, sin fingir una baja física.
- La igualdad es EWKB exacta; no equivalencia topológica. Un orden de vértices distinto puede generar otra versión.

## Corrección necesaria de la ruta antigua

El preflight detectó que `sync_geocerca_to_geofence` fija search_path a public, aunque PostGIS está en extensions. La prueba local reproduce el fallo original. El mismo SQL cualifica tipos y funciones PostGIS y fija search_path vacío en tres funciones existentes: `geojson_to_geom_4326_any`, `tg_geofences_set_geom` y `sync_geocerca_to_geofence`.

Se mantienen sus cuerpos y reglas de conversión, salvo esas referencias y configuración. CREATE OR REPLACE conserva sus permisos existentes. La migración compara las huellas de los cuerpos previamente revisados y aborta si cambiaron, evitando sobrescribir una edición posterior. No modifica las reglas de cuotas, planes o facturación.

## Validación y límites

`supabase/verification/coverage_history_stage3db_local.py` restaura las definiciones reales de los triggers/funciones de Preview en una base PostgreSQL 17/PostGIS desechable, dentro de un contenedor sin red. Usa organizaciones, personas y geometrías sintéticas; no copia filas de clientes. Evidencia: `outputs/GEOFIELD_COVERAGE_STAGE3DB_LOCAL.json`.

57 comprobaciones aprobadas. Comprueba conversión y huecos, baseline no retroactivo, fallos de activación atómicos, cambios directos y por puente antiguo, actor JWT, permisos cruzados/revocados, operaciones del servidor, rollback de cambios, borrado y recreación, concurrencia, cierre de acceso y parada sin pérdida de snapshots. No sustituye un piloto autenticado de Preview tras autorización. No requiere recompilar la UI o actualizar Android para probar este cambio SQL.

Las restricciones heredadas de 3D-A impiden guardar versiones en organizaciones suspendidas/inactivas y restringen eliminar organizaciones o actores referenciados. Después de activar, un cambio de geocerca que no cumpla esas condiciones falla completo. Se conserva esa conducta y no se conceden excepciones silenciosas.

## Parada conservadora

El archivo independiente `GEOFIELD_COVERAGE_STAGE3DB_STOP_REVIEW.sql` retira solamente los hooks de captura, registra stopped_at y conserva todas las versiones. Requiere autorización propia para ejecutarlo. Mantiene la corrección de referencias PostGIS; no reinstala las funciones antiguas defectuosas.

Tras una parada, los cambios nuevos no se observan. El intervalo debe tratarse como desconocido y una reactivación exige otra migración revisada; esta migración no se reutiliza para ocultar esa interrupción. No se ejecuta la reversión vacía 3D-A sobre un historial con datos.

Siguiente entrega: lectura y visualización histórica, distinguiendo geometría conocida/desconocida y sin convertir GPS en superficie trabajada ni asistencia.
