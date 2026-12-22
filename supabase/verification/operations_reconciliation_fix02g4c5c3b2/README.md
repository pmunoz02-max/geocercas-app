# FIX-02G.4C.5C.3B.2 — Seguridad estructural

GO local acotado: 774/774 pruebas, incluidas las 712 anteriores y 62 nuevas. Los diez archivos de pruebas anteriores conservan sus SHA256 y expectativas. Las cuatro regresiones restantes de la auditoría ahora pasan, incluida la observación histórica de recorrido del array de 30000 números.

## Reproducción

Ejecutar Vitest con las once suites indicadas en el informe; el archivo nuevo es `src/test/operations-reconciliation-validation.fix02g4c5c3b2.test.js`. Resultado esperado: exit code 0, 774 pruebas aprobadas. No hace falta Docker ni SQL: las referencias PostgreSQL de las pruebas numéricas anteriores siguen siendo las mismas y se conservan intactas.

- existing-test-checksums.json: diez fuentes previas, verificadas sin cambios.
- vitest-results.json: ejecución real de once suites.
- summary.json: resultados, presupuestos y SHA del módulo.
- Informe: docs/changes/2026-12-21-fix02g4c5c3b2-preview.md.

Se rechazan proxies nativos de Node antes de reflexionar sobre ellos; no se ejecutan accesores del payload. Los adaptadores numéricos son código interno de confianza y deben ser puros; no se pretende poner en una caja de aislamiento una función arbitraria del llamador. Los presupuestos acotan el recorrido del validador, no la memoria ya consumida al crear la entrada ni una llamada nativa indivisible de enumeración. Ver límites completos en el informe.

Sin SQL remoto, transporte nuevo, endpoint, IndexedDB real, commit, push o deploy. 598 SQL intactas y no reejecutadas; no se declara cierre integral de ADV-08.
