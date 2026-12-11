# 3D-A aplicada en Preview

El 10 de diciembre de 2026 se aplicó el archivo exacto autorizado exclusivamente en `mujwsfhkocsuuahlrssn`, migración `20261211040137`.

SHA256: `75ad8ca6a7e22fd3d5f0add5e62f669d6032843886bd39a18ec2a47d7de36ef8`.

Verificación remota: tabla vacía, RLS habilitado, cero políticas y tres triggers. Helpers invoker con search_path vacío. Anon, authenticated y service_role sin permisos de tabla, esquema privado ni ejecución del preparador; 18 intentos efectivos rechazados en transacción revertida.

Conservadas 15 geocercas con huella `5a83b127cdfa8de24ab3471120e61b5e` y 30.411 posiciones GPS. Advertencias de seguridad idénticas antes/después; INFO RLS sin políticas 106→107 por la tabla intencionalmente cerrada.

Evidencia privada local: `outputs/GEOFIELD_COVERAGE_STAGE3DA_APPLIED.json`. Previamente pasaron 50 comprobaciones PostgreSQL/PostGIS locales. No se ejecutó reversión, backfill, escritura de versiones reales, publicación web ni cambios a Producción.

Siguiente pendiente: integrar escritura autenticada y conservación de versiones ante cambios de geocercas, con frontera de activación explícita; después lectura/mapa histórico. La base aplicada aún no reconstruye geometría anterior ni atribuye trabajo o superficie.
