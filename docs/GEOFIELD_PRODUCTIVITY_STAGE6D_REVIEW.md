# Fase 6D — Exportaciones de productividad

2026-11-30. Solo Preview. CSV UTF-8 con BOM, Excel .xlsx real y vista imprimible para guardar PDF desde el navegador. No añade SQL, endpoints, dependencias, APK ni cambios de Producción.

Exporta la misma instantánea confirmada/validada en6C, con generación UTC original, hora local/zona, período de recepción [from,to), agrupación, org/usuario, unidades por ID y versiones textuales de todas las órdenes fuente. No vuelve a consultar el servidor ni vuelve a calcular aprobaciones. Cambiar identidad/filtro o perder conexión retira los controles al retirar el informe.

CSV:37 columnas localizadas, delimitador coma, quoting completo/BOM; contexto y versiones fuente JSON por fila. Informe vacío lleva una fila de contexto explícitamente vacía, sin inventar métricas0. Cantidades usan punto; importar como texto en Excel para conservar precisión. Nombres parecidos a fórmulas se neutralizan, incluidos prefijos de espacios/tabulaciones. Saltos/comillas y Unicode preservados.

Excel: paquete OOXML ZIP STORE sin dependencias, tres hojas Resultados/Contexto/Órdenes fuente localizadas. Solo inlineStr/texto y formato@, sin fórmulas/macros/vínculos externos. Cantidades, porcentajes e IDs/versiones exactos incluso fuera del rango numérico seguro. Encabezados verdes, wrap, anchos, filtro/fila congelada. No genera totales entre unidades ni fórmulas que dupliquen metas. Metas/rendimiento/costos indisponibles quedan vacíos. Contexto explica semántica y límites.

Imprimible: HTML local escapado con CSP cerrada, sin recursos remotos. Cada resultado tiene ficha legible y valores exactos; contexto y órdenes fuente incluidos. Botón Imprimir abre el diálogo normal: Guardar como PDF es elección del usuario; no se afirma descarga PDF automática. Los datos no se envían a un conversor externo. Errores de popup/archivo en rojo.

Rechaza celdas >32767 caracteres, controles XML inválidos y presupuesto de exportación >16 millones de caracteres estimados; no trunca. El límite puede ser menor que el de consulta: reducir selección. Los object URLs se revocan tras60s.

210 pruebas API/motor/regresión/UI/serializadores aprobadas; build2617 correcto. ZIP CRC, XML de8 miembros, lectura independiente openpyxl (solo inspección), tipos textuales, grandes decimales/versiones y CSV37 columnas comprobados en ES/EN/FR. Importación/renderización con artifact_tool revisada: su importador convierte algunas cadenas numéricas a número para visualizar; no es evidencia de redondeo del archivo, cuyos tipos/valores exactos se verificaron independientemente. Revisión en Excel y piloto autenticado reales pendientes al publicar.

Referencias primarias: https://learn.microsoft.com/en-us/dotnet/api/documentformat.openxml.spreadsheet.cell (inlineStr), https://developer.mozilla.org/en-US/docs/Web/API/Window/print y https://developer.mozilla.org/en-US/docs/Web/API/URL/createObjectURL_static.
## Publicación y piloto

2026-11-30 — 6D publicada en Preview, runtime fb024ec885e9e35e901578672f5a7e5856bdc67e, Vercel success. Piloto owner existente Test Limite Org: CSV real3511 bytes y Excel real16870 bytes descargados,2 filas/37 columnas CSV y3 hojas XLSX; aprobado2+1, versiones11/7 y generación2026-12-01T04:22:54.533269Z idénticos. Lectura independiente valida CRC, cantidades/versiones textuales y contexto America/Guayaquil. Vista imprimir/guardarPDF abierta; gate del navegador impide observar blob: y no se eludió. Guardado/QA PDF y vista nativa Excel pendientes, sin confundir renderizador que coerciona texto con archivo real.210 pruebas/build2617 aprobados.6 órdenes/5 avances y hashes previos idénticos; sin SQL/APK/GPS/Producción. Exportación CSV/XLSX verificada, flujo imprimible implementado con comprobación final manual pendiente. Evidencia GEOFIELD_PRODUCTIVITY_STAGE6D_PILOT_RESULT.json.

2026-11-30 — Usuario confirma «ok funciona» tras la indicación de Imprimir → Guardar como PDF. Verificación funcional manual PDF confirmada por el usuario; no se atribuye inspección automática al navegador.6D cerrada dentro del alcance CSV/XLSX y vista imprimir/guardarPDF. No implica completar otras funciones futuras de Fase6 ni pendientes físicos/Fase4.
