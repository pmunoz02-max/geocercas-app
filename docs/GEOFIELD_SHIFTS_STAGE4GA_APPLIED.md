# 4G-A aplicada exclusivamente en Preview

Archivo exacto autorizado por usuario, SHA256 b26166bf4ffed1e259b1d5dac38e1f38b99c8c4fb9657cdaedce15d90ad83d6e. Proyecto mujwsfhkocsuuahlrssn ACTIVE_HEALTHY. Migración20261211031053_shifts_review_stage4ga_preview.

Tabla de revisiones vacía con RLS/cero políticas, tres triggers activos y dos helpers invoker privados/search_path vacío. Veintiuna denegaciones reales a anon/authenticated/service_role sobre tabla y helpers aprobadas. Snapshot de dos recibos y cadena revisión1→2 verificados, tracker rechazado y UPDATE/DELETE/TRUNCATE bloqueados dentro de transacción revertida. Cero revisiones persistidas.

Cuatro jornadas y cuatro fichajes intactos: hashes antes/después b4c962a35fe2f203deab8d6196482b6c y ebb3939c24d3e1bddd6076d1a541b734. Conserva45 pruebas locales. No API/UI nueva, decisiones reales, APK, GPS o Producción. Siguiente4G-B: RPC/API autenticada con recuperación idempotente y conflictos de versión/fuente; después4G-C interfaz/piloto.

Asesores: único hallazgo nuevo INFO RLS sin políticas para operation_shift_reviews (105→106), esperado para la tabla cerrada sin grants. Avisos WARN existentes sin cambios. Referencia: https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy.
