# 3J-C: interfaz de consulta histórica por persona y período

Preparada el11 de diciembre de2026, America/Guayaquil. Se integra en Cobertura GPS sin exigir primero un análisis del mapa. Usa exclusivamente la API3J-B ya publicada; sin SQL nuevo, escritura de negocio, captura GPS, APK o Producción. Publicación y piloto con sesión real pendientes.

## Comportamiento

Panel desplegable ES/EN/FR con selección de persona, alternativa de ID de usuario histórico cuando ya no figura en la lista actual, fechas locales, botones de últimas capturas/última hora, precisión1–1000m y tamaños de página1/2/5/10. Intervalo semiabierto de hasta24h y final no futuro, convertido a UTC canónico mediante los helpers existentes. Campos etiquetados, ayuda del ID separada de su etiqueta y errores en rojo/role alert. La lista de personas utiliza setup actual como conveniencia; no se presenta como catálogo exhaustivo de identidades históricas.

Consulta explícita: abrir no consulta. Una página a la vez, número de página y cinco conteos exactos de esa página; nunca total acumulado del período. Filtros propios, independientes del mapa/actividad/geocerca/cuadrícula/CSV. Muestra persona, período, precisión elegida, recepción de corte y hora de consulta local con zona, filas cronológicas con hora declarada no verificada/recepción/precisión/estado/razón y aviso de simulación desconocida. Fuentes desplegables conservan UUID/huella, contadores, todas las coincidencias y versiones observadas; sin sustituir nombres de actividad históricos por actuales. Sin estimaciones de horas, asistencia, hectáreas o trabajo.

Navegación hacia adelante con Página siguiente y cursor exacto firmado. No mantiene páginas anteriores ni ofrece un retroceso que reconsulte falsamente con otro corte. Iniciar consulta nueva vuelve a la primera página explícitamente sin cursor, con un nuevo corte del servidor. La pantalla explica esa navegación y que varias páginas no constituyen una instantánea inmutable. Fin y página vacía diferenciados. No se añaden exportaciones ni capas nuevas al mapa.

Valida contrato HTTP cerrado antes de mostrar: campos/contador/orden con microsegundos, identidad/ventana/calidad/límite, diagnósticos individuales, corte conservado y cursor presente solo cuando hay más páginas. El cliente no verifica HMAC ni lee sus campos: el servidor realiza esa comprobación. Detecta UUID repetido entre páginas aun si una fila cambió de hora y exige iniciar de nuevo; conserva solo IDs vistos, no acumula datos ni totales. No garantiza capturar borrados o cualquier cambio concurrente de fuentes.

Durante cada lectura oculta el resumen anterior. Reintentar esta página conserva exactamente filtros/cursor/puntero/corte/número tras error transitorio; sin reintento automático.400 de continuación se muestra como cursor vencido/incompatible, elimina continuidad y exige consulta nueva. Revocación/conflicto tampoco ofrecen reintento automático. Cambiar filtros, cuenta, organización, API, cierre o desmontaje cancela y limpia resultados/cursor/reintento; generación, identidad y filtro estampados impiden resultados tardíos y fugas entre cuentas. Ref de operación bloquea doble envío. Cursores solo en memoria, sin localStorage/IndexedDB.

## Validación y límites

222 pruebas distintas/11 archivos aprobadas,52 nuevas: helper local/UTC, validación HTTP, interfaz, integración independiente de mapa, cinco estados, cursores/reintentos, cambios de ámbito, cancelación/tardíos, duplicados entre páginas, errores, i18n y regresión de diagnóstico/mapa/historial/API. Build2723 módulos aprobado. Sin dependencias nuevas.

Revisión visual local Chrome con fixtures sintéticos rotulados SIMULACIÓN LOCAL: formulario, resumen de dos observaciones, segunda página de una, fuentes desplegadas y validación roja. No equivale a piloto nativo, móvil físico ni prueba positiva real posterior al inicio del historial. Primera conexión local aislada agotó espera; servidor temporal con acceso a Chrome permitió inspección. Fixture/servidor detenidos y archivos eliminados antes de compilar/commit. No se tocaron permisos/zoom ni preferencias del navegador.

Evidencia privada outputs/GEOFIELD_COVERAGE_STAGE3JC_TESTS.json y GEOFIELD_COVERAGE_STAGE3JC_RESULT.json. La falta de GPS posterior a historia en Test Limite Org sigue sin resolverse; unknown esperado con sus datos existentes. No se fabrican posiciones/historia para mostrar resolved.

## Puerta de publicación y piloto

Tras autorización del commit exacto, publicar solo preview. Sesión administrativa Test Limite Org → Cobertura GPS → Consultar historia GPS por persona. Elegir P M, últimas capturas y dos observaciones/página. Verificar página1 unknown y conteos, página2 con mismo corte/UUID distintos, detalle/horas locales; precisión1m conserva excluded; cambiar filtros limpia resumen; reinicio vuelve a página1 y sin cursor. Conservar fuentes/versión47/15/15, sin escrituras ni ubicación nueva. No declarar piloto completo antes de observarlo. La autorización SQL3J-A anterior no se reutiliza como autorización de publicación nueva.
