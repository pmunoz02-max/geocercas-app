# Preview 7D — SQL pendiente de autorización

Exclusivamente mujwsfhkocsuuahlrssn. SQL NO aplicado. Leer docs/GEOFIELD_AUTOMATION_STAGE7D_REVIEW.md antes de aprobar.

Migración20261201114019_automation_stage7d_preview.sql y proposed.sql. SHA256 a41654d9d8fcfce8fe49a325d1b1fe834dcf840798ab0701c2bc32ef2ba267e5.

## Reproducción local

Crear contenedor desechable PostgreSQL17 geofield-stage7d-local con --network none, sin puertos publicados, contraseña solo sintética. Ejecutar local-test.py indicando un directorio de salida. Comprueba aislamiento y reconstruye exclusivamente los esquemas sintéticos public/storage del contenedor; aplica las migraciones reales6B/7A/7B/7C/7D. El esquema Storage de esa prueba es simulado y no representa el servicio de archivos real.

Después, desde la raíz del checkout, ejecutar Node24 supabase/preview-releases/automation-stage7d/local-worker-test.mjs con el mismo directorio de salida. Usa el trabajador real y RPC reales mediante Docker/psql, con almacén de bytes simulado en memoria. No utiliza claves ni red de Supabase. Detener el contenedor al terminar.

rollback-empty.sql restaura7C y solo retira objetos7D vacíos. Se niega si existe cualquier fuente/artefacto/objeto o estado succeeded. No usarlo como mecanismo de borrado de informes.

El piloto real de Storage queda pendiente de aplicar el SQL exacto autorizado. No configurar cron ni envíos externos en esta entrega.
