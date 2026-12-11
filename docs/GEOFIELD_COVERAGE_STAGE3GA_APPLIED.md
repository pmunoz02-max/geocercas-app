# 3G-A aplicada en Preview

11 de diciembre de 2026. Archivo exacto autorizado GEOFIELD_COVERAGE_STAGE3GA_REVIEW.sql aplicado exclusivamente en mujwsfhkocsuuahlrssn. Migración20261211150915_coverage_assignment_history_stage3ga_preview. SHA256735b82c65c8caac07685fef8a9e9a8879af7a0810f1a2fe943f82578eed05bbe.

Tabla operation_assignment_versions vacía, RLS activa/cero políticas, tres triggers y dos funciones invoker con search_path vacío verificados. Esquema privado y ejecución de funciones cerrados para anon/authenticated/service_role.21 operaciones efectivamente denegadas, dos versiones sintéticas con campos de servidor y cadena correcta, duplicado rechazado y tres guardias de inmutabilidad comprobados en una transacción completamente revertida. Conteo final0. Conserva66 comprobaciones locales.

47 asignaciones,30.411 posiciones y15 versiones de geocerca conservadas. Huellas de asignaciones, actividades, geocercas e historial idénticas antes/después. No se instalaron hooks en fuentes, baseline, RPC de lectura ni cambios al mapa. No captura historia todavía.

Asesores: WARN sin cambios; único incremento INFO RLS sin políticas108→109, correspondiente a la nueva tabla deliberadamente cerrada. No conceder políticas para eliminar este aviso: su acceso requiere una futura API específica revisada. Referencia: https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy .

Evidencia privada: outputs/GEOFIELD_COVERAGE_STAGE3GA_APPLIED.json. Sin publicación web, APK, ubicación nueva ni Producción. Siguiente3G-B: integración transaccional/baseline observado y fronteras de activación/parada, antes de lectura histórica; aún no autorizada ni aplicada.
