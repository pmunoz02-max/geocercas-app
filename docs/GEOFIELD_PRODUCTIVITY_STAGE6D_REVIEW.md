# Fase 6D — Exportaciones de productividad

2026-11-30. Solo Preview. CSV UTF-8 con BOM, Excel .xlsx real y vista imprimible para guardar PDF desde el navegador. No añade SQL, endpoints, dependencias, APK ni cambios de Producción.

Exporta la misma instantánea confirmada/validada en6C, con generación UTC original, hora local/zona, período de recepción [from,to), agrupación, org/usuario, unidades por ID y versiones textuales de todas las órdenes fuente. No vuelve a consultar el servidor ni vuelve a calcular aprobaciones. Cambiar identidad/filtro o perder conexión retira los controles al retirar el informe.

CSV:37 columnas localizadas, delimitador coma, quoting completo/BOM; contexto y versiones fuente JSON por fila. Informe vacío lleva una fila de contexto explícitamente vacía, sin inventar métricas0. Cantidades usan punto; importar como texto en Excel para conservar precisión. Nombres parecidos a fórmulas se neutralizan, incluidos prefijos de espacios/tabulaciones. Saltos/comillas y Unicode preservados.

Excel: paquete OOXML ZIP STORE sin dependencias, tres hojas Resultados/Contexto/Órdenes fuente localizadas. Solo inlineStr/texto y formato@, sin fórmulas/macros/vínculos externos. Cantidades, porcentajes e IDs/versiones exactos incluso fuera del rango numérico seguro. Encabezados verdes, wrap, anchos, filtro/fila congelada. No genera totales entre unidades ni fórmulas que dupliquen metas. Metas/rendimiento/costos indisponibles quedan vacíos. Contexto explica semántica y límites.

Imprimible: HTML local escapado con CSP cerrada, sin recursos remotos. Cada resultado tiene ficha legible y valores exactos; contexto y órdenes fuente incluidos. Botón Imprimir abre el diálogo normal: Guardar como PDF es elección del usuario; no se afirma descarga PDF automática. Los datos no se envían a un conversor externo. Errores de popup/archivo en rojo.

Rechaza celdas >32767 caracteres, controles XML inválidos y presupuesto de exportación >16 millones de caracteres estimados; no trunca. El límite puede ser menor que el de consulta: reducir selección. Los object URLs se revocan tras60s.

210 pruebas API/motor/regresión/UI/serializadores aprobadas; build2617 correcto. ZIP CRC, XML de8 miembros, lectura independiente openpyxl (solo inspección), tipos textuales, grandes decimales/versiones y CSV37 columnas comprobados en ES/EN/FR. Importación/renderización con artifact_tool revisada: su importador convierte algunas cadenas numéricas a número para visualizar; no es evidencia de redondeo del archivo, cuyos tipos/valores exactos se verificaron independientemente. Revisión en Excel y piloto autenticado reales pendientes al publicar.

Referencias primarias: https://learn.microsoft.com/en-us/dotnet/api/documentformat.openxml.spreadsheet.cell (inlineStr), https://developer.mozilla.org/en-US/docs/Web/API/Window/print y https://developer.mozilla.org/en-US/docs/Web/API/URL/createObjectURL_static.