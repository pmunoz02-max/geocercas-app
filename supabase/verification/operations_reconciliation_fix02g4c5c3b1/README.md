# FIX-02G.4C.5C.3B.1 — AUD-01/AUD-02

Corrección exclusivamente numérica. 555 comprobaciones anteriores: 551 aprobadas y cuatro fallidas de AUD-03/04/05. Nuevas: 157/157. Total 712, 708 aprobadas y cuatro fallidas. Exit code 1 deliberadamente conservado; no se altera ninguna expectativa previa.

## Reproducción

Con postgres:17-alpine cacheada y Docker funcionando, ejecutar `python supabase/verification/operations_reconciliation_fix02g4c5c3b1/run-oracle.py`. Solo si finaliza correctamente, ejecutar Vitest sobre las diez suites del informe, incluido `src/test/operations-reconciliation-validation.fix02g4c5c3b1.test.js`. Los resultados originales 3A no se sobrescriben.

El oráculo usa PostgreSQL 17.11 temporal: sin red, puertos o montajes del host, tmpfs, 512 MiB, CPU 1 y PIDs 128. Se elimina en finally. 41 casos base (31 números y diez payloads de tamaño) más 30 medidas exactas de límites. Solo se ejecutan expresiones sintéticas y una función temporal pg_temp, sin esquema ni datos remotos. No es transporte de producción.

La nueva prueba de cero con exponente 1073741823 usa un proceso hijo aislado con timeout dos segundos y salida limitada. Comprueba que 100 validaciones no intentan crear potencias del tamaño del exponente. No cambia la prueba previa de grafos compartidos de AUD-03, que sigue fallando.

- oracle-results.json: referencia obtenida de PostgreSQL antes de la corrección.
- existing-test-checksums.json: nueve archivos previos, verificados intactos después.
- vitest-results.json: ejecución real de las diez suites.
- summary.json: resultados y SHA antes/después.
- Informe: docs/changes/2026-12-21-fix02g4c5c3b1-preview.md.

Sin SQL remoto, transporte nuevo, endpoint, IndexedDB real, commit, push o deploy. Las 598 comprobaciones SQL previas no se modifican ni se reejecutan.
