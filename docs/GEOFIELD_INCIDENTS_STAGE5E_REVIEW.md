# Incidencias 5E: catálogo histórico en mapa y reportes

Fecha: 2026-11-30. Alcance: web Preview exclusivamente.

El reporte utiliza la API compatible de 5D-B con catalog=1 en todas sus páginas. La tabla, los marcadores y el detalle muestran las etiquetas congeladas al registrar; no consultan nombres actuales del catálogo. Los filtros separan categorías anteriores y catálogo por ID, incluyen subcategorías y limpian la subcategoría al cambiar la categoría. Distintos nombres históricos de una misma categoría se conservan en las opciones.

El CSV conserva fechas UTC y añade procedencia, IDs, códigos, versiones y etiquetas ES/EN/FR originales. Mantiene protección contra fórmulas, comillas y saltos de línea. Los conteos y la gráfica representan incidencias observadas, no productividad ni horas trabajadas. Los cambios no requieren SQL ni modificación de datos existentes.

Validación: 73 pruebas de lógica/API y 2 de interfaz aprobadas; repetición final de 11 pruebas aprobadas; compilación Vite aprobada. Seis vistas aisladas simuladas ES/EN/FR, escritorio/móvil, sin errores JavaScript ni desbordamiento de página. La tabla utiliza desplazamiento horizontal en móvil. Se corrigió contraste del encabezado tras inspección visual. No se presenta esta simulación como un piloto autenticado.

Producción conserva la consulta anterior y sus columnas CSV. La nueva lectura se activa únicamente en desarrollo o preview.tugeocercas.com, excluyendo puentes Android. Sin APK, SQL ni escrituras en Supabase. Fase 5 permanece parcial: prioridad, responsable y acciones/resolución ampliadas están pendientes. Piloto autenticado específico de 5E pendiente de comprobación en Preview.
