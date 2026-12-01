# 6B — Revisión antes de migración remota

proposed.sql es copia exacta del archivo creado por Supabase CLI. Solo aplicar después de autorización exacta en Preview mujwsfhkocsuuahlrssn. rollback.sql elimina la única RPC nueva y conserva fuentes.

La prueba local usa el contenedor temporal geofield-stage6b-local con postgres:17-alpine, --network none, sin puertos publicados. local-test.py verifica ese aislamiento antes de reconstruir únicamente su esquema sintético. No ejecutarlo contra otro servidor o contenedor de datos reales.

Iniciar un contenedor vacío con ese nombre, imagen y aislamiento; ejecutar local-test.py con el directorio deseado de evidencia como primer argumento; detener el contenedor al finalizar. El proceso no descarga ni transmite datos del proyecto. La réplica es mínima: no sustituye la validación remota tras autorización.
