# 4D inicial: desplazamiento GPS experimental

2026-11-30. Alcance exclusivo Preview: `/cobertura-gps` y la API existente `/api/coverage`, con sesión web owner/admin. Cálculo de solo lectura sobre el conjunto completo 3A y sus controles de autorización, contexto, snapshot, ventana, calidad y presupuesto. Sin migración SQL, APK, nuevas credenciales, cambios de permisos ni Producción.

## Resultado

La sección Movimiento GPS estimado clasifica pares consecutivos como sin desplazamiento neto detectable, lento, rápido, no clasificable o datos insuficientes. No identifica caminar, rondar, vehículo, trabajo ni asistencia. `field_validated` permanece false: la validación física del modelo sigue pendiente.

Regla `gps-displacement-v1`: distancia esférica entre puntos y rango heurístico calculado con la suma de precisiones declaradas. No representa un intervalo de confianza estadístico. Solo se clasifican pares aceptados de al menos 30 segundos y como máximo el menor de 300 segundos y el filtro de continuidad. Rango completo hasta 0,5 km/h: no detectable; entre 0,5 y 7: lento; desde 12 y dentro del filtro de velocidad: rápido. Otros rangos quedan sin clasificar. Un límite menor de 30 s impide clasificar; un filtro de velocidad menor de 12 deshabilita rápido.

Cada serie se separa por organización, persona, geocerca y asignación. Ventana completa por serie: bordes sin observación, huecos, puntos rechazados, saltos y tiempos duplicados conservan su motivo. No se unen puntos a través de rechazos, ni se suman duraciones entre series como horas de una persona. La pantalla muestra conteos y segundos de cada intervalo, orden descendente y carga visual de 100 filas; el cálculo no se trunca. Sin observaciones no se inventa una serie ni se concluye ausencia de trabajo.

## Límites de fuente

Se mantienen las asignaciones y geometrías actuales de 3A, sin atribución histórica inmutable de cuadrilla o trabajo. Los tiempos y precisiones son declarados; las capturas antiguas sin estado de simulación conservan esa incertidumbre. Dos posiciones no describen el trayecto intermedio ni descartan movimientos de ida y vuelta. No usar estas etiquetas para nómina o certificación de presencia.

## Validación

Pruebas deterministas de bandas, incertidumbre, tiempos duplicados, huecos, rechazo de calidad/simulación, antimeridiano, separación de series y particiones aleatorias sin mutar datos. Pruebas de interfaz verifican idiomas, límites, paginación y rechazo de contexto inconsistente. Seis vistas Chrome aisladas ES/EN/FR × escritorio/móvil, con datos explícitamente simulados, sin desbordamiento horizontal ni errores de navegador. Evidencia en `outputs/GEOFIELD_MOVEMENT_STAGE4D_*` del espacio de trabajo. Resultado de regresión, build y piloto web se registra al completar la publicación.

Validación siguiente: contraste con recorrido físico conocido, horarios y estados de referencia, sin convertir las heurísticas en etiquetas de actividad antes de reunir esa evidencia.

Cierre 4D inicial 2026-11-30: 58/58 pruebas focalizadas finales aprobadas, incluyendo snapshot común y UI corregida; regresión amplia previa 773/774, único fallo del selector de prueba resuelto en repetición. Build y seis vistas simuladas aprobados. Commit runtime 371b338ed6094fc47b52e7bd4e1e37970e821b31 publicado en preview; Vercel success. Piloto autenticado de consulta pendiente: conexión de pestaña devolvió Debugger unattached y alternativa nativa detectó actividad manual, por lo que se detuvieron los clics. No se cambiaron datos remotos durante esta comprobación. Validación física sigue pendiente.


## Ajuste 4D v2 — 2026-11-30

Regla gps-displacement-v2: acumula observaciones aceptadas consecutivas en ventanas sin solapamiento hasta alcanzar al menos30 s, sin exceder el menor de300 s y el filtro de continuidad. Cada enlace intermedio debe pertenecer a un segmento aceptado de3A; rechazo, duplicado temporal, salto o hueco vacía el acumulador y conserva el motivo del corte. Si el siguiente punto excede el presupuesto total, se conserva el prefijo corto sin clasificar y se inicia la siguiente ventana en el último punto. Los restos menores de30 s no se clasifican. Las ventanas consecutivas pueden compartir un punto límite, pero no duración. Cada ventana compara únicamente sus extremos, sin reconstruir el recorrido ni descartar idas y vueltas. Se conserva point_count, partición temporal por serie y la misma separación de permisos/organización/snapshot. Sin SQL, nuevas consultas remotas, APK o cambios de GPS nativo. Sigue experimental y pendiente de contraste físico.

Validación local: 96/96 pruebas de cálculo, API, UI y cobertura aprobadas, incluyendo capturas cada5 s, restos, puntos intermedios rechazados/simulados, duplicados, huecos, presupuesto de ventana, recorrido de retorno y partición temporal. Build Preview correcto. Publicación y consulta autenticada se registrarán a continuación.


2026-11-30 — Ajuste 4D v2 publicado como 8e34641 (Vercel success) y consulta owner verificada en Preview. Misma ventana histórica:387 puntos,383 aceptados,4 excluidos, aviso383 sin estado de simulación conocido y cuadrícula119 conservados. Nuevas112 ventanas:19 sin desplazamiento neto detectable,2 lentas,38 rápidas,43 no clasificables,10 insuficientes; son etiquetas heurísticas no validadas físicamente. Detalle muestra ventana30,01 s y resto9,97 s, fechas locales descendentes; paginación100→112 sin truncar cálculo, botón final desaparece. 96 pruebas relevantes y build aprobados. Solo lectura; sin SQL/APK/Producción. Evidencia GEOFIELD_MOVEMENT_STAGE4D_V2_WEB_PILOT_RESULT.json. Siguiente: contraste físico documentado con reposo y caminata conocidos; no inferir trabajo/asistencia.

