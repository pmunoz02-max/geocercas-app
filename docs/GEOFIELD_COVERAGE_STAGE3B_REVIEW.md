# Cobertura GPS 3B — API y mapa Preview

2026-11-29. Implementación de lectura para owner/admin web en Preview. No requiere SQL adicional ni APK. Producción y facturación sin cambios.

API GET /api/coverage: autentica usuario y organización, verifica ambas membresías activas, rechaza runtime Android, parámetros no admitidos y respuestas parciales. Revalida acceso/contexto antes de responder. Usa la RPC 3A y geometría canónica PostGIS mediante GeoJSON; conserva huecos y MultiPolygon. No modifica posiciones, asignaciones ni geocercas.

Ventana máxima 24 horas; máximo 10.000 puntos, 2.000 filas por catálogo, 2,5 MB de geometría y 3,5 MB de respuesta. Tiempo servidor 25 s. Limitador de análisis por instancia (cuatro simultáneos, uno por actor/organización); no es un limitador distribuido. Paginación de catálogos verificada con count exacto incluso con páginas del gateway menores de las solicitadas.

Mapa /cobertura-gps: filtros de fechas locales, persona, geocerca y calidad. Muestra puntos aceptados, exclusiones, saltos y huecos; permite consultar últimas capturas históricas. Cambiar filtros cancela y descarta resultados anteriores. Fechas con zona local. Geocercas son referencias actuales: no constituyen un contexto espacial histórico inmutable.

Las uniones opcionales son discontinuas y estimadas; pueden atravesar fuera de una geocerca. Su longitud es una estimación entre puntos, no distancia trabajada ni recorrido continuo probado. No calcula superficie trabajada, asistencia, nómina ni avance aprobado. La ausencia de puntos no demuestra ausencia de trabajo. GPS sin bandera de simulación no equivale a dispositivo físicamente validado.

Validación: 646 pruebas completas sin fallos; compilación Vite configurada para Preview correcta. Seis revisiones visuales sintéticas (ES/EN/FR, escritorio/móvil), sin desbordamiento ni errores JavaScript. Pruebas API/SDK usan HTTP simulado y verifican permisos, cancelación, páginas completas y GeoJSON. Estas evidencias no sustituyen la consulta autenticada real del piloto.

Piloto pendiente: owner/admin de Test Limite Org, abrir Cobertura GPS en Preview, Últimas capturas y Consultar mapa. Confirmar mapa, límites y contadores. No iniciar 3C por este cierre.

2026-11-29 — 3B publicada en Preview, commit c42cf00bc66dde82769f3dcc95a6fe615c208f00, Vercel success. Página HTTP 200; API rechaza anónimo 401, runtime 403, token inválido 403 y POST 405. Cinco comprobaciones remotas aprobadas, sin escritura. Piloto owner/admin autenticado pendiente.
