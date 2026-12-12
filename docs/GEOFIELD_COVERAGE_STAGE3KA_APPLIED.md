# 3K-A aplicada y verificada en Preview

11 de diciembre de2026, America/Guayaquil. SQL exacto GEOFIELD_COVERAGE_STAGE3KA_REVIEW.sql autorizado y aplicado únicamente en mujwsfhkocsuuahlrssn. SHA2567b7dba4d3394356eb03dbf16a85a3267294bbde42cb69a4d64062824dfe7d2b1. Migración20261212045139 coverage_crew_membership_history_stage3ka_preview.

Tabla operation_crew_membership_versions vacía, RLS activa/cero políticas, tres triggers y dos funciones privadas SECURITY INVOKER con search_path vacío; función de preparación con UTC/DateStyle ISO. Verificados21 accesos directos denegados para anon/authenticated/service_role: select, insert, update, delete, truncate y ambas funciones privadas. Pruebas en transacción revertida; cero versiones retenidas.

Antes/después idénticos:2 cuadrillas/2 pertenencias/1 vínculo de orden y sus tres huellas;47 versiones de asignación/15 geometrías/15 referencias y sus huellas. Triggers de fuentes idénticos y32.418 posiciones GPS conservadas. No baseline ni hooks de fuentes instalados; captura todavía no activa.

Asesores: único cambio esperado INFO RLS Enabled No Policy112→113 por la tabla deliberadamente cerrada. Resto idéntico tras eliminar timestamps de recogida. No se abrieron políticas para ocultar el aviso. Referencia: https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy.

Los77 controles locales PostgreSQL17.5 WASM siguen siendo evidencia separada; no se afirma concurrencia nativa, espera de bloqueo ni captura integrada. Docker Desktop no disponible en preparación. Evidencia privada outputs/GEOFIELD_COVERAGE_STAGE3KA_APPLIED.json.

Sin escrituras de negocio, fixtures persistentes, ubicación nueva, publicación web, API/UI, APK o Producción. No cambian atribuciones de órdenes ni se reconstruye historia anterior. Siguiente3K-B: captura transaccional, baseline observado sin retroactividad y parada conservadora, con pruebas nativas de concurrencia antes de activar captura.
