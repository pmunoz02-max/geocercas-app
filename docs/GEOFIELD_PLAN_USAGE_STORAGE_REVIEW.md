# Tamaño registrado de archivos de trabajo

Entrega local para Facturación y su CSV. Suma tamaños registrados de archivos atribuibles a la organización, sin descargar bytes ni devolver nombres, rutas, propietarios individuales o enlaces firmados.

## Alcance explícito

Se incluyen storage.objects con prefijo exacto `org_uuid/` en los seis buckets usados por los flujos de trabajo actuales: visit-evidence, incident-evidence, operations-evidence, dynamic-form-evidence-preview, incident-form-evidence-preview y automation-artifacts-preview. Los servidores de esos flujos construyen las rutas con la organización al inicio; no se infiere pertenencia por correo, propietario o coincidencia parcial.

Se contabilizan todas las versiones registradas conservadas, también archivos sin recibo de negocio posterior a una subida incierta. Se excluyen marcas de borrado (`is_delete_marker`), avatares, logos y cualquier ruta/bucket fuera del alcance. No es el almacenamiento total del proveedor, una factura, una prueba de existencia física o la recuperación Storage HTTP. No cambia cuotas vigentes.

Un tamaño ausente o inválido deja toda la medición como Sin medición/null. No se suman los tamaños conocidos para presentarlos como un total completo ni se sustituyen los desconocidos por cero. Un conjunto realmente vacío del alcance produce cero medido. Los tamaños son enteros decimales exactos, sin conversión a Number. Fuera del rango contractual, el total tampoco se presenta como medido.

## Lectura y compatibilidad

Nueva función STABLE `read_organization_storage_usage(uuid,uuid)`, SECURITY DEFINER, UTC y search_path vacío, con límites de tiempo y el guard de organización activa/doble membresía propietario-administrador existente. Solo service_role ejecuta la función.

La API solicita el agregado después de autenticar al actor. Valida organización, actor, alcance, integridad de conteos y hora de observación. Solo agrega el indicador para solicitudes opt-in `include=storage` o combinaciones canónicas con trackers/reports. Clientes anteriores conservan la respuesta previa. Si falta la función, continúa Sin medición sin romper las otras métricas.

La hora de observación es propia del stock de archivos, posterior al corte mensual 8C. No se presenta como reconstrucción histórica de archivos. Se incluye en la tarjeta y en columnas UTC/local adicionales del CSV. GPS y transferencia siguen sin medición; no se estima su consumo a partir de archivos o informes.

## Controles imprescindibles

Compilación y controles dirigidos de contrato, permisos y valores desconocidos aprobados. En una restauración local sintética: 100 bytes de una organización, 999 bytes de otra y una marca de borrado; solo los 100 bytes propios cuentan. Un tamaño faltante vuelve la medición desconocida. Actor de otra organización y ejecución directa authenticated denegados. No se subieron o descargaron archivos ni se generaron informes; contenedor detenido. Sin consultas ni pilotos de consumo en Preview.

## Instalación pendiente

SQL exacto en `supabase/preview-releases/plan-usage-storage/proposed.sql`, copia de `outputs/GEOFIELD_PLAN_USAGE_STORAGE_REVIEW.sql` en el espacio principal. Función y código pendientes de autorización para instalar/publicar exclusivamente en Preview. No cambia el SQL 8C o de informes ya aplicado, no activa retención, borrado, bloqueos, cobros, admisión Gratis o operación permanente. Sin contratar servicios.
