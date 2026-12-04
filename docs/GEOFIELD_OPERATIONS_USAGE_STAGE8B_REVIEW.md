# Fase 8B: exportación del resumen de uso

Preparada localmente el 4 de diciembre de 2026. Complementa el panel 8A verificado con sesión real en Preview; no completa la medición económica de la Fase 8.

Botón Descargar resumen CSV disponible solo con resultado confirmado visible. Exporta ese resultado, sin otra consulta ni escritura en el servidor. Cambiar período, organización o perder conexión retira el resultado y la exportación. La descarga conserva el corte de la consulta original; no garantiza que los permisos sigan vigentes después de ese corte.

CSV UTF-8 con BOM, comas, CRLF y escape de celdas mediante csvDocument existente. Incluye organización, período móvil, fechas UTC originales, hora local y zona IANA, diez conteos exactos sin conversiones de unidades, etiquetas ES/EN/FR y limitaciones. No exporta identidad del lector, nombres de personas, notas de capturas ni fotos. Costo/moneda vacíos y estado not_measured; nunca costo cero inventado. Bytes de fotos declarados no equivalen a consumo facturado.

39 pruebas de contrato/API/interfaz/CSV aprobadas y build Vite aprobado; conserva avisos existentes de tamaño y Browserslist. Piloto de descarga real y revisión visual del botón pendientes de publicación. No requiere SQL, nuevas tablas, móvil conectado, Paddle ni cambios de planes. Reversión: retirar botón y módulo CSV; ningún dato del servidor cambia.
