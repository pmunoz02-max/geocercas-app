# 7L-D-A — Base de configuración por organización

Preparada y aplicada con autorización explícita el2 de diciembre de2026 (America/Guayaquil), exclusivamente en Supabase Preview mujwsfhkocsuuahlrssn. La fecha UTC del nombre de migración es3 de diciembre; no cambia la fecha local de esta revisión.

Archivo exacto: outputs/GEOFIELD_AUTOMATION_STAGE7LDA_REVIEW.sql. SHA256: `9a96a0d30b3426b8adc4589021d52d0359d483e8484751f9c681cbaccaa9e45c`. Archivo local generado por CLI a las022620 UTC y alineado después con la versión remota aplicada: `20261203023502_automation_stage7lda_preview.sql`; contenido idéntico a proposed.sql y al archivo de revisión. Reversión solo vacía en outputs/GEOFIELD_AUTOMATION_STAGE7LDA_ROLLBACK_EMPTY.sql.

Dos tablas cerradas: configuración única por organización e historial exacto por versión. RLS habilitada sin políticas y sin grants directos a PUBLIC/anon/authenticated/service_role. Cuatro helpers privados SECURITY INVOKER con search_path vacío; no se crea RPC pública ni se cambia ninguna función anterior.

Inicialización exclusivamente de propietario vigente, desactivada y sin delegado. Parámetros con límites SQL: intervalo300–3600s, ciclos/hora1–12, candidatas/ciclo1–5 y materializaciones/díaUTC1–100; iniciales300/6/5/100. Delegación a owner/admin vigente de la misma organización, con vencimiento servidor entre ahora y30 días al asignar, renovar o habilitar. Reconfigurar requiere una versión ya desactivada y sigue desactivada. Activar es otro cambio explícito. Actor/organización se verifican por los catálogos actuales y JWT de servicio, sin autorizar por user_metadata.

Corte enclavado: propietario o administrador vigente puede poner emergency_stop=true y periodic_enabled=false. Un administrador no cambia otros campos. Solo propietario limpia el corte; esa escritura sigue desactivada y la reactivación ocurre por separado. Revocación o caducidad del delegado no impiden desactivar ni activar el corte. Las versiones consecutivas impiden actualizaciones perdidas y ofrecen una generación para el futuro control del trabajador. Motivo obligatorio y reloj del servidor; la escritura falla completa si falla la auditoría.

109 controles PostgreSQL17.12 aprobados en contenedor sin red, con dependencias mínimas sintéticas: valores por defecto, extremos/tipos, roles inconsistentes/revocados, caducidad, permisos, auditoría/rollback, reconfiguración separada, corte, dos carreras reales y30 denegaciones directas. Reversión vacía/reaplicación y rechazo de reversión con historial comprobados. El script remoto también se ejecuta localmente contra una organización sintética y revierte sus cambios. Evidencia: outputs/GEOFIELD_AUTOMATION_STAGE7LDA_SQL_TESTS.json.

Comprobación remota durante preparación: tablas propuestas ausentes; ciclos2, ocurrencias4, programaciones11, solicitudes9, ejecuciones4. Cantidades y hashes de solicitudes, programaciones y ocurrencias intactos entre inicio y fin. Evidencia histórica outputs/GEOFIELD_AUTOMATION_STAGE7LDA_REVIEW.json.

## Aplicación autorizada y verificación remota

Migration automation_stage7lda_preview /20261203023502 aplicada exclusivamente en Preview. El script GEOFIELD_AUTOMATION_STAGE7LDA_REMOTE_CHECKS.sql comprobó configuración inicial, delegación temporal, habilitación de bandera sin trabajador, corte enclavado, limpieza separada, versión obsoleta, límites, auditoría exacta, helpers privados y30 denegaciones directas para anon/authenticated/service_role. Toda la prueba se revirtió; configuración/eventos quedan0/0. Los datos anteriores conservan cantidades y hashes y todas las funciones anteriores conservan su hash. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7LDA_APPLIED.json.

Advisor de seguridad: solo dos INFO asociados a las nuevas tablas por RLS sin políticas, intencionales con grants revocados; sin hallazgos para los nuevos helpers. Los demás hallazgos del proyecto quedan fuera de esta entrega. [Descripción del aviso](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy).

## Alcance pendiente y autorización

Esta base almacena política y límites; **no aplica aún presupuestos a efectos ni detiene el coordinador 7L-C**. No tiene ruta de escritura para usuarios o servicio. 7L-D-B debe añadir RPC idempotentes, recuperación y aplicación atómica del corte/generación y contadores en el trabajo delegado. 7L-D-C añadirá interfaz/piloto. El disparador periódico conserva una puerta posterior explícita y debe resolver equidad de páginas y recuperación durable. No se habilitan cron, trabajador, despacho, generación de informes, distribución o Producción.

La autorización específica del archivo se recibió y ejecutó. Cubre únicamente esta base cerrada en Preview; no habilita la delegación real ni la ejecución periódica. Siguiente7L-D-B: RPC idempotentes y control atómico de admisión/efectos.

Referencias revisadas: [RLS y grants de Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security), [changelog](https://supabase.com/changelog). No se actualizan SDK, CLI ni configuración alojada.
