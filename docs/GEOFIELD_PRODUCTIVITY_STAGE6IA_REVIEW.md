# 6I-A: base de plantillas compartidas de productividad

Preparado el 12 de diciembre de 2026, America/Guayaquil. Continúa la brecha de plantillas compartidas registrada en 6E. No sustituye las preferencias locales existentes ni los trabajos/plantillas de automatización: una definición reutilizable no es una solicitud de informe ni congela sus fuentes.

## Entrega

Contrato lib/productivity-shared-template.js y tabla cerrada operation_report_template_versions. Cada revisión conserva organización, identidad de plantilla, versión, predecesora, operación, actor, motivo, nombre, definición, hash y recepción del servidor. Versiones inmutables; retirar conserva definición e historia y es terminal. Reutilizar un nombre retirado crea otra identidad. Nombres NFC de 1–80 caracteres, unicidad exacta entre activas de la organización, hasta 100 activas. Se serializan escrituras mediante la fila de organización; versiones/predecesoras erróneas y cambios vacíos fallan. El futuro escritor deberá adquirir primero ese mismo bloqueo y verificar la revocación en cada operación.

Definición v1: informe simple o comparación, 1–50 UUID de órdenes ordenados y distintos, agrupación existente, período fijo opcional o dos períodos explícitos no solapados; formato CSV/XLSX/PDF, ES/EN/FR y zona válida. UTC canónico con microsegundos. Sin cantidades, resultados, credenciales, fotos, ubicación, nombres de personas, fuentes congeladas, fechas móviles ni ejecución programada. El esquema no confiere acceso a ninguna orden. Referencias UUID dentro de JSON no tienen FK: futura API debe comprobar la selección completa y su organización al guardar, cargar y ejecutar; nunca aplicar una parte silenciosamente. Comparaciones futuras rechazadas al guardar; las fechas de resumen conservan reglas existentes.

RLS habilitada sin políticas; cero privilegios de tabla/esquema/helpers para PUBLIC/anon/authenticated/service_role. Helpers SECURITY INVOKER y search_path vacío. Ninguna RPC, ruta HTTP, interfaz, suscripción, cron o trigger sobre tablas de negocio. FKs RESTRICT a organización/actor e historia: preservar auditoría puede impedir borrados futuros de organización/cuenta. Índices para organización/identidad/versión, predecesora, actor y recepción.

## Validación y límites

76 controles SQL con PostgreSQL WASM: aplicar, revertir vacío y reaplicar; historia, hash/fecha, nombres, límite, nulidades/formatos/fechas, denegaciones, revocación y conservación de fuentes sintéticas. Docker no estaba activo; no se afirma concurrencia nativa. Antes de habilitar escrituras en 6I-B, probar carreras de versión, nombre, cupo y revocación en PostgreSQL nativo. Verificación usa fixtures mínimos y no reproduce todos los triggers de Preview.

Validación JS: 75 pruebas aprobadas en 3 archivos; build Preview aprobado. Pruebas JS y build se registran en outputs/GEOFIELD_PRODUCTIVITY_STAGE6IA_TESTS.json y GEOFIELD_PRODUCTIVITY_STAGE6IA_BUILD.txt. SQL local: GEOFIELD_PRODUCTIVITY_STAGE6IA_SQL_TESTS.json. No existe piloto autenticado de plantillas compartidas en esta entrega.

## Aplicación propuesta y siguiente paso

Archivo exacto revisable: outputs/GEOFIELD_PRODUCTIVITY_STAGE6IA_REVIEW.sql, copia de la migración 20261213001000_productivity_shared_templates_stage6ia_preview.sql. NO aplicado. Reversión sin CASCADE solo si la historia está vacía, en supabase/verification/productivity_shared_templates_stage6ia_rollback.sql. Si hay datos, la reversión aborta y requiere un plan de conservación. Instalación transaccional con lock_timeout 2 s y statement_timeout 15 s.

Después de autorización exacta, verificar metadatos del proyecto y aplicar exclusivamente en Preview mujwsfhkocsuuahlrssn; comprobar vacío/RLS/grants y fuentes intactas. 6I-B: API de guardar/editar/retirar/listar/detalle con permisos, orden completo del mismo org, versión esperada, replay exacto por operación y recuperación. 6I-C: interfaz y piloto real de compartir entre sesiones autorizadas. Compartir filtros no comparte resultados ni otorga permisos de negocio.

Costos con clientes reales, revisión global de Inicio y pruebas físicas GPS siguen diferidos. Sin publicación, SQL remoto, Producción, APK ni facturación.
