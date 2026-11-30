# Incidencias 5F-D-A: lectura por lotes para reportes de gestión

2026-11-30. Propuesta exclusivamente para Supabase Preview `mujwsfhkocsuuahlrssn`. SQL exacto autorizado y aplicado como migracion `20261130170554`. La preparacion anterior se conserva como referencia. SHA256 del archivo exacto: `421FF07769FB19F965FD1C7726A18EFD57D18C49B26A38CCF1CC6E5005EEC9C4`.

## Problema y alcance

Prioridad y responsable ya se gestionan en el detalle, pero mapa, filtros y CSV todavía no incluyen esa gestión. La API5F-B consulta una incidencia cada vez; usarla para todo un reporte multiplicaría las solicitudes y podría producir exportaciones parciales. Esta base prepara una página conjunta y acotada de incidencias, catálogo y gestión. La integración API/interfaz vendrá tras aplicar y verificar este SQL con autorización específica.

Una nueva RPC `read_incident_management_report(org,actor,before,before_id)` y un índice dedicado `(org_id,received_at DESC,id DESC)`. Ninguna tabla nueva, backfill, escritura sobre incidencias/gestión/auditoría ni cambio de funciones anteriores. El índice se crea dentro de la transacción con lock_timeout2s y statement_timeout20s; si hay contención se revierte la transacción, sin aplicación parcial. La reversión elimina exclusivamente esta función y su índice, sin borrar datos ni usar CASCADE.

## Contrato y permisos

Solo propietario/administrador vigente en los dos modelos de membresía, organización activa y no suspendida. El módulo apagado conserva lectura autorizada del historial. Trackers, autores sin permiso administrativo y responsables asignados no adquieren acceso a reportes globales. La API futura debe obtener actor desde la sesión verificada. La función es SECURITY DEFINER con search_path vacío y timeout15s; EXECUTE revocado de PUBLIC, anon y authenticated, concedido únicamente a service_role. No abre acceso directo a tablas.

Máximo100 filas por página, con lectura de101 candidatos para saber si existe otra. Cursor exclusivo por recepción/UUID, ambos descendentes; requiere fecha finita y par completo. Incluye has_more y next explícitos, no offsets. Los joins limitados por organización se hacen una vez por página. No se añade el historial de eventos al conjunto; cada incidencia aparece una vez.

Cada fila conserva los campos de incidencias y catalog_selection con etiquetas congeladas al capturar. management contiene prioridad, responsable, snapshot de nombre/apellido, versión y última recepción/actor de gestión. Usa la asignación guardada, aunque la persona se haya renombrado o desactivado. No consulta correo, teléfono, documento ni directorio vigente. Si no existe gestión: Sin definir, sin responsable, versión0, sin insertar nada. Un registro explícitamente restablecido en5F-C sigue mostrando su versión2, no vuelve a aparentar que nunca fue gestionado.

Incluye identidad/organización, schema_version, kind, estado del módulo y hora UTC de generación de la página. Son lecturas actuales por página: no se promete una instantánea histórica uniforme entre varias peticiones si hay cambios concurrentes. Los futuros filtros/CSV deben indicar su alcance, respetar unidades/timestamps y fallar si falta una página; no declarar un archivo parcial como exportación completa.

## Base remota antes de preparar

Inspección de solo lectura: proyecto Preview ACTIVE_HEALTHY. Nueva RPC ausente, dos incidencias, una fila de gestión, dos eventos y dos operaciones del piloto5F-C. Hash incidents `da67fe7a4f2f554ff6b0ab9696777a7a`, triage `4c62de9354b0a614f870ef1b41a91568`. No se aplicó SQL ni se modificó Producción.

## Validación

Prueba aislada PostgreSQL17, contenedor sin red, migraciones reales de incidencias/catálogo/gestión y207 incidencias sintéticas. Cubre límites y cursores con205 empates de timestamp, última página y página vacía; aislamiento por organización; restricciones manager/trackers/viewers/membresías/organizaciones; módulo apagado; datos históricos tras renombrado e inactivación; gestión ausente y sin multiplicación por eventos; cierre de privilegios aun con grants por defecto amplios; funciones anteriores y hashes de datos intactos; reversión y reaplicación con historial poblado. 37 comprobaciones aprobadas; evidencia GEOFIELD_INCIDENTS_STAGE5FDA_LOCAL_TEST_RESULT.json.

No se publica aún API ni interfaz de reportes nuevos. La entrega posterior integrará esta lectura en mapa/filtros/tabla/CSV, con validación local y piloto autenticado. Sin APK, GPS, Auth nuevo, facturación ni Producción. Fase5 permanece parcial.

Referencias: [funciones y permisos de Supabase](https://supabase.com/docs/guides/database/functions), [índices multicolumna de PostgreSQL](https://www.postgresql.org/docs/17/indexes-multicolumn.html).

Inspeccion Preview solo lectura: lector nuevo ausente, dos incidencias y una fila de gestion con dos eventos/dos operaciones conservadas. Hash incident da67fe7a4f2f554ff6b0ab9696777a7a, hash gestion4c62de9354b0a614f870ef1b41a91568. Asesores del esquema existente consultados; no se presentan como validacion remota del SQL aun no aplicado. Evidencia GEOFIELD_INCIDENTS_STAGE5FDA_BASELINE.json.

## Aplicacion autorizada y verificacion remota

2026-11-30. Migracion incidents_management_report_stage5fda_preview / 20261130170554 aplicada exclusivamente en mujwsfhkocsuuahlrssn, SHA256 421FF07769FB19F965FD1C7726A18EFD57D18C49B26A38CCF1CC6E5005EEC9C4. Funcion con search_path vacio, timeout15s y ejecucion solo service_role; anon/authenticated denegados. Indice org/recepcion DESC/UUID DESC verificado.

Lectura real con owner vigente: dos incidencias, fin de pagina explicito; gestion restablecida version2 conservada y gestion ausente virtual version0. Catalogo conserva Flotas original, sin tomar el nombre posterior. Cursor exclusivo devuelve pagina vacia al final; infinito rechazado; actor no autorizado y tracker vigentes rechazados. Sin fixtures ni escrituras de datos de negocio.

Conteos y hashes de incidencias, gestion, auditoria y journal sin cambios: incidencias2, gestion1, eventos2, operaciones2. Todas las funciones publicas anteriores conservan hash1038fdd1f0263f5b77a376a251f55c3a. Asesores de seguridad: seis hallazgos preexistentes antes/despues, cero advertencias nuevas. Se conservan las37 pruebas locales de paginacion/seguridad; la comprobacion remota no se presenta como piloto HTTP o interfaz de reportes ya actualizada. Evidencia GEOFIELD_INCIDENTS_STAGE5FDA_APPLIED.json.

Base5F-D-A aplicada/verificada. Siguiente5F-D-B: integrar lectura por lotes en API, mapa/filtros/CSV y piloto autenticado. Sin APK, Auth nuevo ni Produccion.
