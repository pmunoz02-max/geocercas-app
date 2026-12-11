# 3D-C: API y mapa de geometría histórica observada

Preparada el 11 de diciembre de 2026. SQL y publicación pendientes de autorización; no modifica todavía Preview.

## Resultado

Cobertura incorpora una consulta independiente de geometría histórica por geocerca y momento local. El catálogo incluye UUID con baja registrada. El mapa dibuja únicamente la versión observada disponible: antes de la primera observación o después de una parada devuelve desconocido, sin sustituir la geometría actual; una baja devuelve su estado sin dibujar un polígono vigente. Las versiones inactivas se pueden consultar con aviso explícito. Conserva polígonos, MultiPolygon y huecos.

Las fechas son observaciones del servidor, no intervalos certificados de validez física. Una transacción iniciada antes puede hacerse visible después; nuevas lecturas pueden incorporar observaciones previamente no confirmadas. No se promete una reconstrucción persistente por instante ni se vincula GPS tardío a una versión por hora de recepción.

La consulta histórica no recalcula la selección de puntos GPS. El análisis GPS existente continúa condicionado por asignaciones y geometrías actuales, y la nueva pantalla lo declara. No calcula superficie trabajada, horas, asistencia, labores o cuadrillas históricas.

## SQL y permisos

RPC nueva `public.read_geofence_history(org,actor,geofence,at)`, STABLE, SECURITY DEFINER, search_path vacío. Solo service_role puede ejecutarla y debe aportar el claim de servidor. Verifica organización habilitada y ambas membresías administrativas del actor. El endpoint deriva ese actor de su sesión, no de parámetros del cliente, y vuelve a comprobar sus permisos antes de responder.

El catálogo usa exclusivamente versiones de la organización. La lectura puntual devuelve versión, nombre, estado, límites de observación y geometría; omite actor, motivo y campos de auditoría no necesarios. No abre permisos directos sobre versiones ni activación y no modifica captura, snapshots o geocercas. Su reversión retira solamente la RPC, con autorización independiente.

Límites: 2.000 geocercas por catálogo, 2,5 MB para la respuesta SQL y 3,5 MB en HTTP; no se entregan catálogos parciales. Consulta puntual sin fecha futura. La RPC usa un snapshot de lectura por llamada; API mantiene timeout, cancelación y límite de concurrencia de Cobertura. El catálogo no es paginado: superar su límite requiere una futura ampliación revisada.

## API y pantalla

Reutiliza `GET /api/coverage` con `mode=history_setup` o `mode=history&geofence=UUID&at=ISO`. Solo Preview y sesión web administradora; runtime Android, escrituras, fechas/IDs inválidos y parámetros no previstos se rechazan. Respuestas privadas sin caché. La validación compartida rechaza datos incoherentes, geometrías malformadas y campos de más antes de renderizar.

Consulta desplegable bajo los filtros de Cobertura, con etiquetas ES/EN/FR, fecha local y errores rojos. Carga el catálogo solo al abrir; cancela lecturas antiguas al cambiar filtros, cerrar o cambiar identidad/organización. No mezcla su polígono con los puntos del análisis actual ni altera la cola offline de Android.

## Validación

- 79 pruebas HTTP, contrato, UI y regresión de Cobertura aprobadas en siete archivos.
- 35 comprobaciones PostgreSQL 17/PostGIS aislado: `supabase/verification/coverage_history_stage3dc_local.py`, con organizaciones, versiones y geometrías sintéticas. Valida permisos, aislamiento, lecturas anteriores, baja/recreación, parada, fechas, catálogo completo y límite sin resultados parciales. JSON real de PostgreSQL pasa el validador compartido HTTP/navegador.
- Build correcto (2.707 módulos) y revisión visual local en Chrome con aviso de datos simulados. Verificados mapa con hueco, desconocido y baja sin mapa de reemplazo. No se enviaron ubicaciones del dispositivo ni se modificaron datos de Preview.

Evidencia local: `outputs/GEOFIELD_COVERAGE_STAGE3DC_LOCAL.json`. El piloto con sesión administrativa de Preview sigue pendiente de aplicar el SQL y publicar el commit concreto de entrega.
