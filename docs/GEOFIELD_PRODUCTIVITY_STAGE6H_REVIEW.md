# 6H: Excel y vista imprimible de comparaciones

Preparado el 12 de diciembre de 2026 (America/Guayaquil). Añade acciones ES/EN/FR al resultado vigente de 6F, utilizando la misma comparación validada sin nuevas consultas.

Excel contiene resultados con las cinco métricas A/B/delta, contexto UTC y hora local y versiones de órdenes fuente en tres hojas. Cantidades e identificadores son texto exacto para evitar redondeos. No contiene fórmulas, macros ni enlaces externos. Reutiliza el escritor XLSX de 6D con validación de tablas y celdas; sus pruebas de regresión siguen aprobadas.

La vista imprimible incluye contexto, todas las cantidades, presencia por período, porcentaje de aprobado y versiones fuente. Abre una pestaña local autocontenida y permite imprimir o guardar PDF desde el navegador. No genera automáticamente un PDF descargable. Escapa contenido y restringe recursos mediante CSP; informa en rojo si se bloquea la apertura. Limita impresión a 200 filas y 2 MB de HTML, fallando sin truncar. Mantiene las limitaciones interpretativas de 6F: revisión conocida al consultar, cantidades absolutas por unidad, sin certificación de horas o superficie.

Validación: 75 pruebas en seis archivos aprobadas (14 nuevas), compilación Preview aprobada y git diff --check correcto. Lectura independiente openpyxl/ZIP de archivos ES/EN/FR confirmó tres hojas, texto exacto, integridad y ausencia de vínculos/macros. PDF sintético generado por Chrome: tres páginas renderizadas y revisadas visualmente, sin cortes de cantidades ni versiones. Evidencias locales en outputs/GEOFIELD_PRODUCTIVITY_STAGE6H_* y GEOFIELD_STAGE6H_PAGE-*.png. Las muestras son sintéticas, no un piloto autenticado.

Pendiente: publicar el commit autorizado y verificar descarga real XLSX y apertura de impresión en Test Limite Org usando datos existentes, sin enviar ubicación. No requiere SQL ni modificaciones de datos. No publicado todavía; Producción y Android intactos.
