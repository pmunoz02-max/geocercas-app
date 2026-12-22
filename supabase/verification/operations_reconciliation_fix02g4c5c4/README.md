# FIX-02G.4C.5C.4 — Parser y transporte numérico sin pérdida

GO local acotado. 961 pruebas previas intactas + 134 nuevas = 1095/1095 en catorce suites. Sin endpoint, SDK RPC, conexiones HTTP reales, SQL remoto, commit, push o deploy.

## Reproducción

1. Ejecutar `node supabase/verification/operations_reconciliation_fix02g4c5c4/prepare-hash-cases.mjs`. Usa identidad y DB simuladas, nunca conecta a Supabase; guarda las nueve entradas originales y sus cuerpos RPC.
2. Con Docker y postgres:17-alpine cacheada, ejecutar `python supabase/verification/operations_reconciliation_fix02g4c5c4/run-hash-oracle.py`. El contenedor temporal no tiene red/puertos/montajes del host; tmpfs, 512 MiB, CPU 1 y PIDs 128. Se elimina en finally. Solo instala pgcrypto localmente y un helper pg_temp para contrastar preimágenes; no instala la migración de reconciliación ni cambia RPC existentes.
3. Ejecutar Vitest con las catorce suites listadas en el informe, incluida `src/test/operations-historical-json.fix02g4c5c4.test.js`. Resultado esperado: exit code 0 y 1095 aprobadas.

- hash-inputs.json: originales sintéticos y cuerpos preparados, sin secretos ni datos reales.
- hash-results.json: nueve comparaciones PostgreSQL 17.11 C/W/E/D/P, incluida base E de D, controles de escala/exponentes y bigint.
- vitest-results.json / summary.json: resultados finales.
- existing-test-checksums.json: trece fuentes anteriores, verificadas intactas.
- Informe: docs/changes/2026-12-21-fix02g4c5c4-preview.md.

Las 598 comprobaciones SQL anteriores están intactas y no se reejecutan. El único SQL de esta entrega se ejecutó en el laboratorio local aislado.

El transporte preparado usa un fetch inyectado en pruebas y un destino fijo de lectura Preview en producción de código; no se conectó a ninguna ruta, UI, worker o proceso permanente. El código no debe importarse al frontend con credenciales de servicio.
