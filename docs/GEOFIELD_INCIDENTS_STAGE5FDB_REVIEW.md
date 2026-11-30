# Incidencias 5F-D-B: API, mapa, filtros y CSV de gestión

2026-11-30. Preview exclusivamente; reutiliza SQL5F-D-A ya aplicado. Sin SQL nuevo ni modificación de incidencias o gestión.

## API y carga completa

GET `/api/incident-triage?org_id=...&mode=report` utiliza read_incident_management_report, hasta100 incidencias por página, cursor exclusivo before/before_id UTC con precisión de microsegundos. Solo propietario/administrador web con sesión y membresías verificadas; tracker y runtime quedan denegados antes de consultar RPC. Identidad esperada mediante x-incident-triage-user; actor jamás procede del cuerpo. No-store/private, plazo RPC25s y respuesta máxima1MB. Usa la función Vercel existente, sin endpoint serverless adicional. Los modos de gestión anteriores conservan sus contratos.

La respuesta SQL se valida antes de añadir nombres de autores: identidad/org, clase y versión del contrato, tamaño de página, señal de fin, cursor, orden, ausencia de duplicados, scope de incidencia y gestión, prioridades, versiones y snapshots. Nombres de autores se consultan en una sola consulta acotada por organización y IDs de esa página. Responsable siempre procede del snapshot guardado al asignar, sin directorio actual. Fallo de esquema, permisos, página o nombres impide reconocer la carga como completa; no hay fallback silencioso al reporte anterior sin gestión.

El cliente solicita páginas secuencialmente, una lectura de reporte por página; conserva microsegundos y orden de UUID, rechaza repeticiones/solapamientos y no deduplica silenciosamente. Límite10.000 filas; si existen más, se muestra error y no se habilita exportación. Cada petición tiene plazo30s y se cancela al actualizar o desmontar la vista. Identidad/org se comprueban en cada página; las respuestas tardías no publican resultados.

## Interfaz y exportación

Mapa de incidencias en web Preview activa la lectura por lotes. Filtros nuevos por prioridad y responsable, incluido Sin responsable, combinados con fechas, categoría/subcategoría, estado, afectación, geocerca, autor y título existentes. Opciones de responsables agrupadas por ID, conservando nombres históricos; personas distintas no se fusionan por tener el mismo nombre.

Tabla y popup de mapa muestran prioridad, responsable y versión de gestión. Colores/tamaños del mapa siguen representando afectación; no se reinterpretan como prioridad. Abrir detalle consulta también gestión vigente mediante la API5F-B, sin multiplicar consultas por toda la lista. La tabla admite desplazamiento horizontal en móvil. La gráfica y los contadores siguen contando incidencias observadas, no horas ni productividad.

CSV conserva columnas y snapshots de catálogo existentes; añade prioridad localizada y código estable, responsable histórico/ID, versión de gestión, actualización UTC y local con zona del navegador, actor de gestión y horas UTC de lectura por página/inicio/fin. Se conserva protección contra fórmulas, comillas y saltos de línea. Se exportan únicamente las filas que coinciden con los filtros, después de completar y validar todas las páginas. Gestión virtual v0 y gestión explícitamente restablecida v2 permanecen distinguibles.

Las páginas representan datos actuales consultados durante la carga, no una instantánea histórica única entre peticiones. La interfaz informa que prioridad/responsable pueden cambiar después. La trazabilidad temporal de la exportación no convierte las horas declaradas ni GPS en tiempo trabajado.

## Validación y alcance

237 pruebas aprobadas: API, validación de páginas,205 empates de recepción, precisión de microsegundos,10.000 filas con cola aún abierta, páginas fallidas/repetidas, aislamiento de identidad, cancelación, filtros combinados, snapshots, CSV seguro, edición5F-C y regresiones de catálogos/captura/reportes anteriores. Build2586 módulos correcto. Seis vistas Chrome aisladas ES/EN/FR escritorio/móvil con tres incidencias sintéticas, mapas sin teselas externas, filtros y descarga CSV; archivos CSV analizados con lector estándar y tres filas/IDs/códigos/horas correctos. Sin errores JS ni desbordamiento global. Inspeccionadas escritorioES y móvilFR; fixtures locales retirados antes de compilar/publicar.

Activación web solo en desarrollo o preview.tugeocercas.com, sin puentes Android. El camino anterior permanece como predeterminado fuera de este alcance. Sin SQL, APK, Auth nuevo, GPS ni Producción. Piloto autenticado previsto de solo lectura en Test Limite Org: dos incidencias existentes, filtros Sin definir/Sin responsable, popup/detalle con versiones2 y0 y CSV real descargado/analizado. No crear ni modificar incidencias para comprobar el reporte.

## Publicación y piloto autenticado completados

Runtime 0b3232849fc0c0389f10a97e052111ef38152f11 publicado exclusivamente en Preview; Vercel success. Sesión owner existente de Test Limite Org: dos resultados, versiones de gestión0 y2; prioridad Alta devuelve cero y deshabilita CSV; Sin definir/Sin responsable combinados con catálogo histórico devuelve una fila. Limpiar filtros devuelve dos. Detalle real confirma prioridad, responsable y versión0. El popup se verificó en las pruebas locales; no se abrió durante el piloto real.

CSV real incidencias-2026-11-30 (1).csv descargado y analizado: dos filas, versiones0/2, códigos unassigned, responsables vacíos, snapshot original Flotas y marcas UTC de página/inicio/fin presentes. Conserva columna local America/Guayaquil. No se modificó ninguna incidencia: conteos2/1/2/2 de incidencias/gestión/eventos/operaciones conservados; hashes jsonb_agg de incidencias y gestión coinciden exactamente con la base5F-D-A. Sin SQL nuevo ni Producción. El piloto real no prueba un responsable asignado: ese caso está cubierto por las pruebas automatizadas y vistas simuladas.
