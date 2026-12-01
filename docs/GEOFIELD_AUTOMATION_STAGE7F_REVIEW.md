# Fase 7F — Solicitudes de informes desde Productividad

2026-12-01. Interfaz web de solicitudes privadas en Preview, sin SQL nuevo.

Después de consultar Productividad, el gestor puede registrar CSV o XLSX con las versiones, agrupación, período, idioma y zona local consultados. Registra una solicitud: no ejecuta automáticamente el trabajador. El historial7E permite consultar el estado real; ejecución manual general, cancelación/reintento del trabajador y programación quedan para entregas posteriores.

El identificador se conserva en sessionStorage antes de enviar. Reintentos de confirmación incierta y remontaje con la misma cuenta/organización/consulta/formato reutilizan la operación. El identificador se limita a la pestaña: no promete recuperación tras cerrarla ni entre dispositivos. Si el almacenamiento no está disponible no se envía. Un doble clic no duplica; confirmación desactiva el botón. Identificadores/resultados se aíslan por contexto; desmontaje aborta e ignora respuestas tardías.401/403 retira resultados y bloquea nuevas solicitudes hasta renovar contexto. Conflicto de versión pide consultar nuevamente.

API7B existente: POST autenticado no-store, actor verificado por servidor; no nuevas rutas, SQL, grants ni dependencias. Canonicalización y validación estricta de solicitud/documento extraídas a módulo puro compartido navegador/servidor; mismas versiones textuales y comparación estructural JSON.

222 pruebas aprobadas en9 archivos de contrato/API/UI/regresión7B–7E/Productividad, incluidas timeout30s sin reintento automático, operación incierta, almacenamiento no disponible, identidad tardía y locales ES/EN/FR. Build Vite2628 módulos aprobado, advertencias conocidas de bundle/Browserslist. Publicada en Preview, runtime c82ef48b1b88b1da1c20aa69924231aea87c398e, Vercel success. Piloto Chrome owner en Test Limite Org: solicitud CSV42a0dfd8-455b-45d3-a17b-04dfdb6b8a41 confirmada; historial3 solicitudes, nueva con estado Aún no ejecutada. Consultar nuevamente y solicitar CSV devuelve el mismo job mediante operación4d0ba6d1-299f-4128-ba84-f4b8a1104b83. No se ejecutó el trabajador ni se afirma archivo generado en7F. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7F_WEB_PILOT.json.

