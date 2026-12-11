# 3F: resumen CSV de Cobertura GPS

Preparado el 11 de diciembre de 2026. Sin publicación ni escrituras remotas.

## Entregable

La fase de reportes del plan maestro se extiende al análisis de Cobertura GPS ya disponible. Después de consultar, el gestor puede descargar un CSV de dos columnas Campo/Valor del mismo resultado. No hace otra petición: conserva el corte de recepción, la huella de contexto, período UTC y hora local con zona, organización, filtros enviados, parámetros de calidad, conteos, cortes, exclusiones, distancia estimada y resumen de la cuadrícula elegida.

La selección de actividad añade su ID, nombre/estado observado, alcance actual, totales base/seleccionados/otras/sin actividad y recepción desconocida sin atribución. Todas mantiene el contador original. Los resultados vacíos conservan ceros explícitos y el aviso de que no prueban ausencia de trabajo.

No exporta puntos, coordenadas, geometrías ni trayectorias individuales. Tampoco exporta la geometría histórica del panel independiente, intervalos de movimiento ni información no mostrada como resumen. La actividad actual no se presenta como labor ejecutada ni atribución histórica; no calcula superficie, asistencia u horas trabajadas. La atribución histórica de actividades/cuadrillas sigue pendiente de fuentes versionadas.

## Integridad y formato

Solo permite exportar con un resultado completo validado y su consulta capturada. Rechaza organización, período, calidad, actividad o conteos inconsistentes; valida que la cuadrícula concilie con observaciones aceptadas. Un cambio de filtro elimina resultado y descarga; cambiar solo la resolución recalcula los conteos localmente y los exporta sin red. Los fallos producen mensaje rojo.

CSV UTF-8 con BOM, separador coma, filas CRLF y campos entre comillas. Escapa comillas/saltos y neutraliza fórmulas de hoja de cálculo; decimales con punto sin redondear. La interfaz y el alcance se ofrecen en ES/EN/FR; claves técnicas y query_json conservan nombres estables. Para Excel con configuración regional de punto y coma, importar mediante Datos > Desde texto/CSV y elegir coma.

## Validación y puerta pendiente

31 pruebas distintas aprobadas en cinco archivos: exportación, coherencia y CSV, interfaz/descarga, cobertura UI, actividad UI y cliente. Compilación correcta de 2.709 módulos. Pruebas con datos sintéticos, sin ubicación del dispositivo ni modificación de Supabase. El piloto autenticado con descarga real queda pendiente de publicar el commit exacto en Preview y comprobarlo en Test Limite Org con datos existentes.

No hay SQL nuevo, cambios de permisos, APK ni Producción. La revisión integral de módulos y los costos con clientes reales siguen diferidos conforme a la decisión del usuario.
