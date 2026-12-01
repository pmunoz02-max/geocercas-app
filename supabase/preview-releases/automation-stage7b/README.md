# Preview 7B

SQL no aplicado. Revisar docs/GEOFIELD_AUTOMATION_STAGE7B_REVIEW.md y obtener autorización exacta para mujwsfhkocsuuahlrssn.

proposed.sql es copia exacta de migrations/20261201110013_automation_stage7b_preview.sql.
SHA256:590d5e5fc8b4ee6351b6c2143f5c30e9f7664755ad5b858e07e70dd38d575eae.

Pruebas locales: crear contenedor desechable PostgreSQL17 llamado geofield-stage7b-local con --network none, sin puertos publicados y contraseña sintética local. Ejecutar Python local-test.py desde este checkout y detener contenedor al terminar. El script comprueba aislamiento y reconstruye exclusivamente el esquema sintético de ese contenedor; nunca apunta a Supabase. Emite evidencia en el directorio outputs del workspace. Requiere Docker y la migración7A versionada.

rollback.sql preserva todas las filas7A y retira únicamente las funciones7B. No usar rollback-empty7A cuando existan solicitudes. No ejecutar migraciones sobre Producción.
