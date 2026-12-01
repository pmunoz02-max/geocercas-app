# 5I-E-D-D-A — API para integración Android

2026-11-30, exclusivamente Preview.

Las API de respuestas y fotos de formularios de incidencias aceptan x-tracker-runtime=1 usando identifyOperationsActor: token opaco vigente, organización exacta, membresías activas y rol tracker. No se interpreta un runtime como sesión web. Un marcador distinto de la cadena 1 se rechaza antes de identificar. Un actor runtime gestor se rechaza antes de RPC o Storage. La pista de usuario debe seguir coincidiendo con el actor verificado.

Los RPC existentes mantienen permisos de autor de la incidencia, lectura original, validación, idempotencia y journal. La subida conserva hash, tamaño, ruta derivada y confirmación; el token no se añade a respuestas ni fotos.

Validación: 237 pruebas de API de respuestas/fotos, autenticación nativa y regresión de Operations aprobadas. Incluye GET/POST runtime, subida runtime, marcadores inválidos y denegación antes de datos. Sin SQL nuevo ni escrituras remotas de prueba.

Este incremento prepara el servidor. Los clientes siguen rechazando el puente Android y la UI no se habilita allí todavía. Siguiente: puente con endpoints fijos, almacenamiento/captura offline Android, compilación y piloto físico. APK v24 sin modificar ni reinstalar; Producción intacta.

Build Vite aprobado: 2609 módulos. Advertencias previas de tamaño de chunks y Browserslist antiguo; sin cambios de dependencias.
