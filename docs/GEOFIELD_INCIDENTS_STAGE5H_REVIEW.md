# GeoField5H: concentración de incidencias por cuadrícula

2026-11-30. Exclusivamente web Preview. Sin SQL nuevo ni cambios en API, incidencias, acciones, GPS, APK o Producción.

## Alcance

Mapa de incidencias permite alternar entre puntos individuales y Conteos por cuadrícula después de completar el reporte5F-D-B. Reutiliza exactamente los registros filtrados por fecha de observación, categoría/subcategoría histórica, afectación, estado, geocerca, autor, título, prioridad y responsable. No hace peticiones adicionales al cambiar vista, filtros o tamaño. No usa solamente las50 filas visibles de la tabla.

Reutiliza observationGrid de Cobertura GPS: proyección cilíndrica equivalente esférica con paralelo estándar30° y origen global fijo, tamaños nominales50/100/250m. No altera ese motor ni sus contratos. La celda de un registro no cambia por añadir o quitar otros registros a igual tamaño. Forma y distancias sobre el terreno varían con latitud; no afirma cuadrados geodésicos ni calcula área afectada. ±180° se normaliza a una sola identidad de meridiano. El mapa base Leaflet no representa latitudes mayores a±85,0511287798066°; esos registros se cuentan como excluidos del mapa, separados de coordenadas inválidas/ausentes.

Cada incidencia cuenta una vez, sin ponderación por gravedad/prioridad, acciones correctivas, número de fotos, personas o tiempo. Se exige fuente completa y máximo10.000 registros. ID ausente o duplicado impide calcular/exportar una concentración; no se deduplica silenciosamente. Coordenadas no numéricas, booleanas, vacías, no finitas o fuera de rangos geográficos se excluyen y muestran por separado. Se conserva cero como coordenada válida. El total filtrado se concilia con ubicadas+inválidas+fuera del mapa.

Colores azules con escala absoluta fija1/2–4/5–9/10+, independiente del máximo o de los filtros. No representan afectación, riesgo, tasa de incidencia ni resolución. El popup da celda/conteo/tamaño. Se dibujan solo celdas ocupadas; celdas vacías no prueban ausencia de incidencias ni vigilancia completa. La tabla de celdas pagina50, sin limitar cálculo ni exportación.

## CSV y permisos

Exportar concentración CSV descarga todas las celdas ocupadas del resultado filtrado, con ID, tamaño, conteo, límites geográficos, proyección, totales/exclusiones, horas UTC de lectura del reporte y filtros JSON. No añade títulos, IDs individuales o nombres personales. El CSV individual previo permanece disponible y no cambia sus columnas. Se reutiliza escape de CSV/protección contra fórmulas; los límites negativos pueden conservarse como texto protegido, igual que la exportación previa.

Exportación deshabilitada si no hay celdas; una carga incompleta/fallida no se presenta como concentración completa ni exportable. Activación ligada a management de5F-D-B, solo owner/admin de la ruta web de Preview/desarrollo. El reporte anterior fuera de ese alcance conserva los puntos y no incorpora el selector nuevo.

## Validación

83 pruebas locales aprobadas de cuadrícula, coordenadas, conteo10.000 sin muestreo, duplicados, origen fijo, antimeridiano, límites, filtros, registros más allá de la página50, CSV, contratos5F-D-B y regresión de cobertura. Seis vistas Chrome aisladas ES/EN/FR escritorio/móvil con HTTP simulado e incidentes sintéticos:12 registros,11 ubicados en2 celdas con conteos10/1 y1 excluido. Cambios de tamaño/filtro y cero resultados bloquean CSV; seis descargas analizadas con2 filas/suma11/exclusiones/horas/filtros. Sin errores JS ni desbordamiento global. Se inspeccionaron escritorioES y móvilFR; encabezado con contraste corregido y fixtures retirados antes de compilar.

Piloto autenticado previsto de solo lectura con sesión owner existente en Test Limite Org: dos incidencias anteriores, tamaños, filtro de catálogo histórico y descarga real de concentración. No crear ni modificar registros de prueba para esa comprobación. Publicación/piloto pendientes al preparar este documento. Fase5 continúa parcial: formularios por incidencia, indicadores de resolución e integración Android/offline siguen fuera de5H.

Build final2592 módulos aprobado. Avisos habituales de Browserslist/chunks/plugins y avisos transitorios de tamaño de gráfica durante desmontaje en fixture; sin errores de página ni desbordamiento. Sin cambios de API/SQL.

## Publicación y piloto de lectura completados

Runtime004a988ea55b73068dfc5eb9c3c2af2ac6e20242 publicado en Preview, Vercel success. Sesión owner existente en Test Limite Org: dos incidencias ubicadas en dos celdas100m, cero coordenadas inválidas/fuera de mapa; cambio250m, catálogo histórico devuelve una incidencia/una celda, prioridad Alta devuelve cero y deshabilita exportación, limpiar filtros restituye dos. CSV real incidencias-concentracion-250m-2026-11-30.csv descargado y analizado:2 filas, suma2, tamaño250, exclusión0, horas UTC y filtros JSON presentes. No se abrió un popup de celda durante el piloto real; su contenido se cubre por pruebas locales y vistas simuladas.

Conciliación remota solo lectura: incidentes2, acciones2/eventos6/operaciones6 sin cambios y hashes de incidencias/triage/acciones idénticos antes/después. Sin SQL, API, GPS nuevo, Auth nuevo, APK ni Producción. Registro de avances actualizado. Alcance validado5H web de conteos, no área afectada ni indicadores de resolución. Evidencia GEOFIELD_INCIDENTS_STAGE5H_WEB_PILOT_RESULT.json.
