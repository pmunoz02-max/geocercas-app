# C3C-01 — Corrección lineal y acotada

GO acotado para cerrar C3C-01 y continuar localmente a 5C.4. No se implementa ese siguiente entregable.

Resultado: 931 pruebas previas intactas + 30 nuevas = 961/961, exit code 0. Las 598 SQL permanecen intactas, sin reejecutar ni cambiar su último resultado documentado de 596 aprobadas/dos fallidas.

## Reproducción

Ejecutar Vitest sobre las trece suites indicadas en el informe. La nueva es `src/test/operations-reconciliation-c3c01.test.js`. No hace falta Docker ni SQL: las referencias PostgreSQL previas se consumen sin modificarlas.

Para las mediciones aisladas:

- `node --max-old-space-size=96 supabase/verification/operations_reconciliation_fix02g4c5c3c/numeric-resource-probe.mjs`, con deadline externo de dos segundos: ahora devuelve rechazo por tamaño.
- `node --max-old-space-size=96 supabase/verification/operations_reconciliation_c3c01/bounded-resource-probe.mjs`, también bajo el deadline: doce variantes de runs interiores/finales/mixtos de 1000 a 100000 ceros.

Los valores medidos no son un SLA de producción y el límite V8 no es un límite absoluto de RSS.

## Evidencias

- vitest-results.json y summary.json: 961 pruebas aprobadas.
- existing-test-checksums.json: doce fuentes anteriores conservadas.
- change-integrity.json: reconstruir en memoria el bloque previo reproduce exactamente su SHA256, demostrando que no cambió otra parte del módulo.
- original-case-results.json: caso de 100002 dígitos rechazado en aproximadamente 2.32 ms de validación local.
- bounded-resource-results.json: matriz de doce casos, aproximadamente 9.72 ms total, todos conservan el lexema.
- Informe: docs/changes/2026-12-21-c3c01-preview-fix.md.

Sin modificaciones de payload/hash, transporte nuevo, endpoint, SQL remoto, IndexedDB real, commit, push o deploy. Solo Preview; Producción/main intocables.
