# Fase 6C — Interfaz de productividad

2026-11-30. Exclusivamente Preview. Sin migración SQL ni APK nueva.

/productividad integra la lectura6B para owner/admin web; ruta y pestaña cerradas para tracker, viewer, Android y Producción. No cambia los informes previos.

Selección explícita de1–50 órdenes; lista paginada completa (máximo2000, rechazo ante duplicación/cursor repetido o lista incompleta). Agrupa por orden, persona, cuadrilla histórica, actividad y geocerca, siempre por ID de unidad. Cantidades como cadenas decimales exactas; separador localizado sin Number. Sin total combinado de unidades. Metas/cumplimiento solo por orden completa sin período; aprobación parcial separada del rechazo. Estado de revisión actual, no reconstrucción histórica.

Período opcional por recepción del servidor [desde,hasta), introducido en hora local y convertido a UTC; hora de generación y rango visibles con zona local. No usa captura GPS ni horas declaradas. No infiere horas validadas, costos ni rendimiento de vehículos.

Solo GET con authFetch y pistas de identidad verificadas por API existente. Sin caché local, escritura, reintento automático ni cola. Respuestas ligadas a org/usuario/consulta; cancelar y descartar al cambiar selección, agrupación, fechas, identidad o perder conexión. Refresco limpia resultados y selección. Errores en rojo y límites explícitos; ningún resultado parcial. La interfaz valida nuevamente identidad, período, unidades/cantidades textuales y versiones. Catálogos actuales de personas/actividades solo dan nombres; UUID original visible. Cuadrillas no se reclasifican por membresías o nombres actuales.

185 pruebas API/motor/regresión/cliente/pantalla/ruta aprobadas; build2615 módulos correcto. Conservadas advertencias previas de Browserslist y tamaño de bundle. ES/EN/FR con mismas claves; cambios en app.tabs limitados a productivity. Tabla con scroll interno y encabezados semánticos, selección en área acotada. Piloto visual/autenticado pendiente al publicar.

No añade CSV/Excel/PDF en esta fase; exportaciones avanzadas posteriores. Pendientes físicos/Fase4 registrados se conservan.
Piloto autenticado owner en Test Limite Org: órdenes/persona conciliadas en primer turno; continuación verifica cuadrilla histórica1 frente a2 sin atribución, actividad Caminar3 y geocerca sin atribución3. Fechas: observado control nativo con valor visible pero sin actualización de estado al evento input; capturado onInput además de onChange y añadida regresión.186 pruebas y build2615 aprobados; repetición temporal pendiente de despliegue. Sin escritura de fuentes.
