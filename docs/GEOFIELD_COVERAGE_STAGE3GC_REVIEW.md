# 3G-C: consulta histórica autenticada de asignaciones

Preparada el 11 de diciembre de 2026. SQL no aplicado y API/interfaz no publicadas; exclusivamente Preview mujwsfhkocsuuahlrssn. Sin capturas nuevas, modificaciones de fuentes, APK ni Producción.

## Resultado funcional

Cobertura GPS añade una sección independiente de consulta de asignaciones históricas observadas. Catálogo obtenido solo del historial de la organización, incluyendo asignaciones borradas y su última etiqueta de actividad observada. Selección por UUID y momento local; el detalle usa la versión guardada para ese momento, no relaciones o nombres vivos.

Conocida: muestra versión, primera observación y hora observada local, nombre/estado de actividad, identificadores directos y alternativos de persona/usuario/geocerca, fechas/rango/horas declaradas, ambos estados legacy y baja lógica. False se muestra como No, null como No declarado/desconocido. Baja física conserva los datos con aviso de que no constituyen una asignación vigente. Antes de la primera observación y desde una parada devuelve desconocido, sin sustituir valores actuales ni mostrar otro snapshot.

Los UUID se muestran completos en el detalle sin resolver nombres actuales de personas o geocercas. No incluye teléfonos, correos, documentos, tarifas, actor o motivo de auditoría ni coordenadas GPS. El catálogo emplea la última etiqueta observada para identificar la asignación; la versión del detalle es la que corresponde al instante elegido.

No recalcula GPS con asignaciones históricas, no resuelve el puente histórico geocerca–geofence ni cuadrillas, no determina labor ejecutada, asistencia u horas trabajadas. El mapa/CSV de análisis actual siguen utilizando su fuente y alcance anteriores. La hora observada no certifica hora efectiva de edición ni instante de commit.

## Contrato y permisos

RPC public.read_assignment_history(uuid,uuid,uuid,timestamptz), STABLE/SECURITY DEFINER, search_path vacío, UTC y tiempo límite10s. Solo service_role puede ejecutarla; exige claim de servicio, organización activa y ambas membresías administrativas vigentes del actor derivado por el servidor. No concede SELECT directo ni cambia la captura3G-B.

GET /api/coverage con mode=assignment_history_setup o assignment_history, assignment=UUID y at=ISO UTC. Parámetros cerrados, sesión web de gestor, rechazo runtime/tracker y revalidación al finalizar; mismos no-store, cancelación,25s y límites de concurrencia existentes. Catálogo hasta2.000 asignaciones; SQL hasta2,5MB y respuesta HTTP hasta3,5MB. No devuelve un catálogo parcial.

Validador compartido HTTP/browser verifica organización, UUID seleccionado, instante, contrato cerrado y los18 campos del snapshot, tipos, versión/evento y hash de contenido. Conserva microsegundos al verificar límites temporales. Descarta resultados incompatibles, valores conocidos después de una parada y datos tardíos de otra cuenta/organización. UI ES/EN/FR con errores rojos; cerrar/cambiar selección elimina el resultado.

La reversión independiente retira solo la RPC; conserva versiones y captura activa. Requiere autorización propia si se necesitara. La migración de lectura no modifica las fuentes ni genera versiones.

## Verificación realizada

87 pruebas distintas en6 archivos HTTP/UI/regresión:39 de asignaciones históricas y48 de cobertura/geometría/actividad/CSV. Build correcto de2.712 módulos. Revisión visual en navegador local con datos simulados: conocida, desconocida anterior a observación y baja física; flags falsos y valores desconocidos diferenciados. El fixture temporal se retiró.

35 controles SQL con PostgreSQL17.5 WASM mediante PGlite0.3.14, en memoria con datos sintéticos. Compilación/reversión/reaplicación, catálogo vacío, versiones antiguas/renombradas/bajas/recreación, parada y desconocidos, permisos de servicio y denegaciones de roles, revocación, aislamiento de organización, fechas inválidas, tamaño máximo, no mutación y paso del JSON SQL real por el validador HTTP/browser.

Docker Desktop se abrió, pero su motor siguió fallando al ejecutar WSL --version. Se usó el motor WASM indicado, no se presenta como PostgreSQL nativo/Docker ni como piloto remoto. Las pruebas SQL también pasaron en versiones WASM16.4 y19.0 durante la recuperación del entorno; la evidencia final corresponde a17.5. PGlite se instaló exclusivamente en outputs privados, sin cambiar package.json/lockfile de la app. Para reproducir: instalar @electric-sql/pglite@0.3.14 en una carpeta desechable y ejecutar node supabase/verification/coverage_assignment_history_stage3gc_local.mjs RUTA_DE_LA_CARPETA.

Preflight remoto solo lectura:47 versiones, captura3G-B activa y lector aún inexistente. No se aplicó DDL remoto durante esta preparación. El piloto administrativo real pendiente usará Test Limite Org y datos existentes, sin nuevas escrituras ni ubicación.

SQL exacto: outputs/GEOFIELD_COVERAGE_STAGE3GC_REVIEW.sql
SHA256: c25ac768f83769ab4039bf4784c63f2aaca2c2c70be8c3a869d063d1c4b3cb3d
Evidencia privada: outputs/GEOFIELD_COVERAGE_STAGE3GC_LOCAL.json
Rollback: outputs/GEOFIELD_COVERAGE_STAGE3GC_ROLLBACK_REVIEW.sql

Tras autorizar archivo y commit concretos: aplicar únicamente Preview, verificar permisos y lectura con fuentes intactas, publicar en preview y realizar piloto de lectura conocido/desconocido. Referencia oficial revisada: https://supabase.com/docs/guides/database/functions .
