# 3I-C: inspección visual de observaciones GPS

Preparada el11 de diciembre de2026 para Preview. No publicada. Reutiliza API3I-B y lector3I-A ya autorizados/verificados. No SQL nuevo, permisos, captura GPS ni APK.

## Interfaz

Cobertura GPS conserva el análisis actual y añade una inspección independiente debajo del mapa. Pulsar un punto selecciona su UUID y abre el panel; la lectura exige Consultar diagnóstico. También puede abrirse desde Inspeccionar observación GPS y elegir en una lista accesible de puntos aceptados del análisis mostrado. Orden cronológico descendente/UUID para empates y páginas locales de100, sin truncar el conjunto ni consultar más datos por paginar. El clic en mapa ubica la página de la observación. No se incluyen puntos descartados por ese análisis ni se promete un catálogo completo de posiciones sin ruta actual.

El umbral de precisión del diagnóstico inicia con el del análisis y puede cambiarse1–1000m, sin modificar filtros globales, mapa, cuadrícula, movimiento ni CSV. La lectura usa exclusivamente position_attribution. Muestra resolved/ambiguous/unmatched/unknown/excluded con lenguaje explícito; razones de exclusión/desconocimiento traducidas, hora declarada no verificada, recepción, corte de consulta, precisión declarada, desconocimiento de simulación, contadores y todas las coincidencias guardadas. Actividad/números de versión provienen del diagnóstico, no de nombres actuales. La sección desplegable de fuentes conserva UUID de posición, huella y versiones de asignación/geometría/referencia. Geometría no marcada activa se advierte. No dibuja una atribución histórica como si actualizara el mapa ni presenta coincidencia como trabajo/asistencia/horas/superficie certificados.

Volver a consultar la misma observación usa exactamente huella/UUID/calidad de la lectura previa. El cliente vuelve a validar contrato y huella; conflicto409 o respuesta inconsistente ocultan el resultado anterior, muestran error rojo y no disparan una consulta nueva automática. Consultar diagnóstico permite una nueva lectura explícita. La huella solo protege la fila GPS, no congela el historial ni conserva respuesta antigua.

Cambiar observación/precisión, paginar, cerrar, cambiar fuentes de puntos/API/usuario/organización o reiniciar análisis cancela y borra resultados/huellas. Identidad/API/selección/calidad se estampan en las respuestas; generación y AbortController descartan respuestas tardías. La inspección no hace lecturas automáticas al abrir ni al pulsar un punto. ES/EN/FR con claves alineadas, formularios etiquetados, errores rojos, alternativa al mapa por lista y diseño fluido.

## Validación y alcance

132 pruebas distintas en9 archivos aprobadas: interfaz, clic de mapa, integración de CoveragePanel y limpieza al cambiar filtro, contrato/API, mapas/historia previa. Casos de todos los estados, relectura exacta/conflicto, falso éxito con huella distinta, calidad inválida, datos malformados, cierre/identidad/selección durante vuelo, paginación de205 observaciones y traducciones. Build2719 módulos aprobado. Revisión visual local sintética de lectura y exclusión por precisión; no es un piloto nativo positivo. Fixtures/servidor de revisión eliminados/detenidos. Sin dependencias nuevas.

Reproducción: node node_modules/vitest/vitest.mjs run src/test/gps-inspection-ui.test.jsx src/test/gps-inspection-map.test.jsx src/test/gps-inspection-integration.test.jsx src/test/coverage-ui.test.jsx src/test/coverage-history-ui.test.jsx src/test/assignment-context-ui.test.jsx src/test/gps-observed-attribution-api.test.js src/test/gps-observed-attribution.test.js src/test/coverage-geometry.test.js; node node_modules/vite/bin/vite.js build.

## Publicación y piloto pendiente

Tras aprobar el commit exacto, publicar solo preview. Sesión owner Test Limite Org → Cobertura GPS → Últimas capturas → Consultar mapa. Abrir inspección por lista y pulsando un punto, consultar con50m, comprobar unknown de registros anteriores al historial, horas locales/fuentes, reconsultar misma huella, bajar a1m para exclusión si precisión observada supera ese valor, cerrar/reabrir y limpiar al cambiar filtro. No crear posiciones ni asignaciones ni cambiar filas para fabricar conflicto. Ese caso ya está cubierto por simulación y piloto HTTP3I-B. Restaurar filtros/vista al final.

Test Limite Org conserva cero posiciones declaradas posteriores al inicio histórico de asignaciones: no afirmar resolved positivo real con este piloto. Cobertura histórica por intervalo/equipo sigue pendiente; no se reclasifican puntos por cuadrilla actual. No Producción, main, monetización, activación permanente, Android ni reorganización general de la app.
