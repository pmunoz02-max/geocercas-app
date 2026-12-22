# FIX-02G.4C.5C.3A — auditoría independiente local

Dictamen: **NO-GO**. Implementación inalterada. 383 pruebas anteriores aprobadas; 172 adversariales nuevas: 160 aprobadas, 12 fallidas. Los fallos son expectativas reales no satisfechas, no tests marcados fails, skip ni xfail.

## Reproducción

1. Con Docker Desktop funcionando y postgres:17-alpine ya cacheada, ejecutar `python supabase/verification/operations_reconciliation_fix02g4c5c3a/run-oracle.py`.
2. Solo si finaliza con exit code 0, ejecutar Vitest sobre las nueve suites del informe. El archivo nuevo es `src/test/operations-reconciliation-validation.fix02g4c5c3a.test.js`.
3. Resultado esperado actual de Vitest: exit code 1 por los 12 fallos reproducidos. No modificar implementación ni pruebas anteriores para hacer verde la auditoría.

El generador crea un contenedor aleatorio, sin red, sin puertos ni volúmenes del host, memoria 512 MiB/CPU 1/PIDs 128, datos temporales en tmpfs y autenticación trust exclusivamente dentro del contenedor aislado. Solo se usa docker exec para psql. La función auxiliar pg_temp.audit y los valores sintéticos desaparecen al eliminar el contenedor en finally. No se cargan ni ejecutan escritores de negocio ni se accede a Supabase. Se espera la inicialización definitiva de PostgreSQL, no su servidor temporal de bootstrap.

El oráculo recoge 65 casos escalares/base y 15 tamaños de payloads rellenados medidos por PostgreSQL 17.11. Se serializan fixtures sintéticos únicamente para generar la prueba: no se añade transporte de producción. Los resultados Oracle se leen desde disco en Vitest; es necesario regenerarlos si cambian los casos. Los 172 tests no importan fixtures ni esquemas internos del validador; contrastan la lista de campos con el CASE real del SQL local.

El caso de recursos utiliza un proceso Node separado, timeout 2 segundos, salida limitada y terminación por spawnSync: no se provoca agotamiento de memoria del equipo. Demuestra expansión costosa de un grafo JS pequeño compartido, no un ataque remoto con JSON plano. El probe registra también una entrada sobredimensionada que produce 60005 llamadas al lector numérico antes de rechazarse.

## Evidencias

- oracle-results.json: resultados reales PostgreSQL, incluidos SQLSTATE y tamaños jsonb.
- vitest-results.json: nueve suites, 555 aserciones, 543 aprobadas y 12 fallidas.
- summary.json: resumen y lista de fallos.
- observations.json / probe.mjs: getter oculto invocado dos veces, mutación observable y recuento de recorrido.
- Informe: docs/changes/2026-12-21-fix02g4c5c3a-preview-audit.md.

Las 598 comprobaciones SQL anteriores no se ejecutan ni modifican. Sin SQL remoto, endpoint, transporte nuevo, commit, push o deploy.
