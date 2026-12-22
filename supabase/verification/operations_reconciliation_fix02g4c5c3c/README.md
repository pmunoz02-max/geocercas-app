# FIX-02G.4C.5C.3C — Auditoría final combinada

**NO-GO para avanzar a 5C.4.** 774 pruebas previas aprobadas; 157 nuevas: 156 aprobadas y una fallida por coste numérico residual. Total 931, 930 aprobadas/una fallida. Implementación y once archivos de pruebas previos intactos por SHA256.

## Reproducción

1. Con Docker Desktop y postgres:17-alpine cacheada, ejecutar `python supabase/verification/operations_reconciliation_fix02g4c5c3c/run-oracle.py`. Esperar exit code 0 antes de usar los archivos de referencia.
2. Ejecutar Vitest sobre las doce suites del informe. La nueva es `src/test/operations-reconciliation-validation.fix02g4c5c3c.test.js`. Resultado actual: exit code 1 por una aserción real, sin fails/skip/xfail.
3. Para el caso aislado, ejecutar `node --max-old-space-size=96 supabase/verification/operations_reconciliation_fix02g4c5c3c/numeric-resource-probe.mjs` bajo un timeout externo. El script run-resource-probe.py lo limita a dos segundos y guarda la observación; capturar un timeout no significa que la prueba pase.
4. combined-resource-probe.mjs mide los controles estructurales combinados en otro proceso; no incluye el escalar lento en esa medición.

El oráculo crea un contenedor aleatorio sin red, puertos ni montajes del host, tmpfs, memoria 512 MiB, CPU 1 y PIDs 128. Ejecuta expresiones sintéticas, bootstrap local y copias existentes de las RPC de negocio sobre datos inventados, nunca contra Supabase. Se elimina en finally. Los metadatos de Storage son filas sintéticas locales, sin subir, descargar o eliminar archivos reales.

Las RPC originales aceptaron 33 solicitudes que cubren las 17 acciones y las cinco familias; se contrastaron los hashes guardados con las preimágenes C/W/E/P y, para D, con las dos preimágenes base E y captura D. El oráculo añade 27 casos escalares/base y 30 tamaños medidos. No se modifican ni reejecutan las 598 comprobaciones SQL previas.

## Evidencias

- oracle-results.json: PostgreSQL 17.11, números, tamaños y caso de coeficiente de 100002 dígitos.
- writer-contracts.json: 33 solicitudes originales sintéticas y resultados/hashes.
- vitest-results.json: doce suites, 931 aserciones.
- summary.json: dictamen y huellas.
- resource-results.json: timeout separado con marcador que prueba entrada al validador.
- combined-resource-results.json: RSS/tiempo/trampas de los casos estructurales.
- existing-test-checksums.json: once fuentes anteriores conservadas.
- Informe: docs/changes/2026-12-21-fix02g4c5c3c-preview-audit.md.

No hay parser ni transporte de producción nuevo: las marcas privadas WeakMap son fixtures para comprobar el contrato futuro. Sin endpoint, SQL remoto, IndexedDB real, commit, push o deploy. Producción/main intocables.
