# C3C-01 — Corrección exclusiva del coste de ceros finales

## Resultado y alcance

**GO para cerrar C3C-01 y continuar localmente a 5C.4.** Ejecutadas **961/961 pruebas**: las 931 anteriores intactas y 30 nuevas. El caso que agotaba dos segundos ahora devuelve el rechazo por tamaño esperado. No se implementa transporte, parser o endpoint ni se declara cierre integral de ADV-08.

Leídos /docs (ROADMAP, PROGRESS, STAGE1D) y auditoría FIX-02G.4C.5C.3C. Trabajo exclusivamente en rama preview; sin acceso remoto ni a Producción/main.

## Cambio único de implementación

En server/operations/reconciliationValidation.js se sustituye exclusivamente el bloque que obtenía digits mediante `coefficient.replace(/0+$/,'')` por un índice que avanza desde el final mientras encuentra el código ASCII del cero. Se crea como máximo un slice auxiliar del prefijo significativo; si el último carácter es no cero, se reutiliza el coeficiente sin recortarlo.

Cada iteración reduce el índice en uno y ninguna posición se revisita: coste O(k), con k igual al sufijo de ceros y nunca mayor que la longitud del coeficiente. El límite previo de lexema de 200000 caracteres permanece vigente antes de este cálculo. Para el caso adversarial de un run interior seguido de 1, el nuevo recorrido se detiene en la primera comprobación, sin retrocesos.

No se cambia la gramática numérica, el tratamiento de cero, los límites PostgreSQL, el cálculo de escala, el tamaño jsonb, los presupuestos estructurales ni el adaptador. El número de ceros finales eliminado de la vista auxiliar es exactamente el mismo; effectiveScale y renderedLength conservan su semántica. No se convierten valores históricos a Number ni se expanden exponentes.

El payload original no se recorta: solo cambia el modo de obtener una vista interna ya utilizada por la implementación anterior. UUID, fechas, strings, valores y lexemas numéricos, referencias y hashes históricos permanecen intactos.

## Pruebas

| Conjunto | Total | Aprobadas | Fallidas |
|---|---:|---:|---:|
| Anteriores solicitadas | 931 | 931 | 0 |
| Nuevas C3C-01 | 30 | 30 | 0 |
| Total | 961 | 961 | 0 |

Trece suites, exit code 0. No se modificaron expectativas previas ni se marcaron pruebas como fails/skip/xfail. La regresión fallida de 5C.3C pasa ahora sin alterar su deadline ni su caso sintético. Las pruebas previas de las 17 acciones/C-W-E-D-P, hashes locales, límites, getters, Proxy, arrays y números siguen pasando sobre las referencias PostgreSQL 17.11 ya existentes; no se reescriben esos oráculos.

Las 30 pruebas nuevas cubren runs interiores, sufijos y mezclas entre cero y 100000 ceros; signo/escala/exponentes; conservación del lexema en entradas congeladas, tanto aceptadas como rechazadas; precisión significativa frente a ceros finales; rechazo de una cifra fraccional significativa adicional; límite previo de lexema; caso original aislado y matriz de procesos acotados.

Comando: npm test -- src/test/operations-reconciliation-c3c01.test.js src/test/operations-reconciliation-validation.fix02g4c5c3c.test.js src/test/operations-reconciliation-validation.fix02g4c5c3b2.test.js src/test/operations-reconciliation-validation.fix02g4c5c3b1.test.js src/test/operations-reconciliation-validation.fix02g4c5c3a.test.js src/test/operations-reconciliation-validation.fix02g4c5c3.test.js src/test/operations-reconciliation-identity.fix02g4c5c2.test.js src/test/auth-router-boundary.fix02g4c5c1.test.js src/test/operations-api.test.js src/test/operations-execution-api.test.js src/test/forms-api.test.js src/test/operations-routing.test.js src/test/forms-routing.test.js --reporter=json --outputFile=supabase/verification/operations_reconciliation_c3c01/vitest-results.json

## Mediciones acotadas

El script original de la auditoría, sin cambios, devolvió ahora ok:false con `{path:'data',code:'payload_too_large'}` en aproximadamente **2.3232 ms** de validación. Antes no retornaba dentro del timeout de dos segundos. La entrada de 100002 dígitos sigue siendo rechazada: no se ha ampliado la admisión para hacer pasar la prueba.

La matriz separada de doce casos de 1000/10000/50000/100000 ceros interiores, finales y mixtos completó aproximadamente **9.7154 ms** en total. Todos conservaron el lexema y el resultado de admisión esperado por tamaño. RSS observado antes 48730112, después 51118080 bytes; no hubo OOM. Son muestras locales, no una promesa universal de latencia o memoria; los procesos hijos usan deadline dos segundos y heap V8 96 MiB.

Se conservan las limitaciones generales ya documentadas sobre entrada previamente materializada, intrínsecos nativos y adaptador interno de confianza. Esta entrega resuelve el patrón cuadrático concreto C3C-01, sin convertir esos límites generales en garantías absolutas nuevas.

## Integridad

Los doce archivos que contienen las 931 pruebas anteriores conservan sus SHA256, verificados con existing-test-checksums.json. Al deshacer únicamente el nuevo bloque en memoria se reproduce exactamente el SHA anterior del módulo: no hay otras modificaciones de implementación.

Antes: 2f101b3e0924c8fdc3ce83e5ee31660f828b50b99fd1e2764b608fb02c09b4fa.
Después: 31af67ea074d17ed7c8ed4ec5ec07596efbf407d67eb285d654c2e189869ecab.

Las **598 comprobaciones SQL permanecen intactas y no se reejecutaron**, conservando su último resultado documentado de 596 aprobadas/dos fallidas. Se verificaron las seis huellas del manifiesto SQL previo y las de instalación/rollback: 3785d8fdce114b07511bdebcf17517099af05be68ba7810cc00629124139beac y 31f125b6c81f91ad7c543e121353d44fb7297b153d53bfd201cebfc45793eb2f.

git diff --check aprobado. [Evidencias y reproducción](../../supabase/verification/operations_reconciliation_c3c01/README.md).

Sin SQL remoto ni ejecución SQL local en esta entrega, IndexedDB real, transporte nuevo, endpoint, commit, push o deploy. Producción/main intocables. El GO elimina el bloqueo local C3C-01; no autoriza publicación ni implica validación de la futura frontera HTTP completa.
