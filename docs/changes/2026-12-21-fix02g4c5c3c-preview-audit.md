# FIX-02G.4C.5C.3C — Auditoría final combinada

## Dictamen para 5C.4

**NO-GO.** Las 774 comprobaciones anteriores pasan y las correcciones funcionales de tamaños, ceros, getters y arrays se mantienen. Sin embargo, la combinación de un escalar numérico grande y el presupuesto estructural reproduce un coste excesivo de CPU: el límite de trabajo no refleja el retroceso de una expresión regular interna. Debe resolverse C3C-01 antes de avanzar a 5C.4.

No se modificó la implementación ni ninguna expectativa anterior. Se añadieron únicamente pruebas, herramientas de auditoría aisladas y documentación. No se oculta el fallo nuevo: Vitest termina con exit code 1.

## Alcance y método independiente

Leídos ROADMAP, PROGRESS, STAGE1D e informes 5C.3A, 5C.3B.1 y 5C.3B.2. Rama preview; ninguna conexión a Supabase ni a Producción/main.

Se ejecutó PostgreSQL **17.11** real, imagen local cacheada, contenedor temporal sin red/puertos/montajes del host y con tmpfs/límites. Se usaron exclusivamente datos inventados. Las referencias nuevas no importan listas de acciones, fixtures o expectativas del validador: se obtienen de las RPC originales y de conversiones reales de PostgreSQL.

Se cargaron los bootstrap locales y los contratos existentes stage1a, stage1b/correctivo de conflictos, stage1c, stage1d y stage1e. No se cargó una corrección nueva de reconciliación ni se ejecutaron las 598 comprobaciones previas. Se emitieron 33 solicitudes locales aceptadas, cubriendo 17 acciones y las familias C/W/E/D/P. Los hashes de operations_requests y los de work_device_events para capturas D se compararon con sus preimágenes originales en SQL y coincidieron. Los recibos no se usaron para reconstruir el payload de entrada; cada caso conserva la solicitud sintética emitida.

Se añadieron 27 referencias escalares/base y 30 mediciones de payloads a 59999/60000/60001 bytes. El caso numérico lento se ejecutó solo en procesos hijos con timeout y heap V8 limitado a 96 MiB, sin permitir agotamiento del equipo. El contenedor fue eliminado al terminar.

## Hallazgo bloqueante C3C-01 — Coste cuadrático residual en normalización auxiliar de coeficiente

Gravedad **media**, asociada a VAL-03/AUD-03. No se demuestra explotación remota: no existe todavía el endpoint y no se realizó carga sobre ningún servicio.

Ubicación: server/operations/reconciliationValidation.js:56, `coefficient.replace(/0+$/,'')`. El contador de trabajo suma text.length en la línea 99, pero esa medida no representa el coste de esta expresión regular cuando hay un run interior largo de ceros que termina en un dígito no cero.

Caso sintético: coeficiente `1`, seguido de **100000 ceros**, seguido de `1`, entregado como escalar privado sin pérdida dentro de photo.location. PostgreSQL 17.11 lo admite como numeric/jsonb y devuelve longitud textual **100002**. El escalar no excede el límite existente de lexema de 200000 caracteres, su inspección declarada cabe en el presupuesto de trabajo 262144 y su tamaño entra en el techo estructural de 256 KiB. Su campo ya excede el máximo de data de 60000 bytes, por lo que debería rechazarse sin un coste desproporcionado.

Antes de alcanzar ese rechazo, la búsqueda de ceros al final prueba múltiples comienzos del run interior y retrocede hasta el dígito final. El patrón permite coste cuadrático respecto al run. El proceso aislado no devuelve resultado en **dos segundos**, tanto fuera de Vitest como en la regresión nueva. El marcador previo a validate confirma que el proceso ya había cargado el módulo y entraba al validador; resource-results.json conserva ese marcador y el timeout, aproximadamente 2.031 s de pared total.

No se confunde el contador con un profiler de instrucciones ni el umbral con un SLA universal de dos segundos. La causa algorítmica y el caso repetido muestran que el presupuesto lógico por caracteres no cubre este coste interno; no es una promesa de límite duro frente a cualquier llamada nativa. Aquí hay un patrón concreto corregible, más allá de los límites generales de reflexión y callbacks ya documentados.

Recomendación para una entrega posterior: calcular los ceros finales con una operación demostrablemente lineal y acotada, conservando el lexema original; revisar otros pasos del cálculo numérico frente al presupuesto real y conservar esta regresión. No se aplica esa corrección en esta auditoría.

## Estado conjunto de los cinco hallazgos

| Hallazgo de 3A | Estado auditado |
|---|---|
| 1: tamaño textual jsonb/exponentes | Corrección preservada en referencias previas y nuevas; tamaños límite contrastados con PostgreSQL |
| 2: cero con exponentes válidos | Corrección preservada, incluidos límite del parser y escala fraccional |
| 3: recursos acumulados | Grafos compartidos, profundidad, nodos, claves y memoria estructural se rechazan de forma acotada en los casos probados; **no cerrado integralmente por C3C-01** |
| 4: descriptores/getters/mutaciones | No se ejecutan getters ni trampas Proxy en los casos combinados; se preservan los límites de confianza documentados |
| 5: arrays dispersos/propiedades extra | Rechazo preservado, también combinando huecos, propiedades extras y escalares privados |

## Contratos SQL y representación

| Familia | Acciones / variantes efectivamente ejecutadas localmente |
|---|---|
| C | configure, create_unit (kg y tm), save_order, set_participant alta/baja, publish, cancel, archive |
| W | save_crew alta/actualización/desactivación, set_crew_member alta/baja, bind_participant_crew vinculación/desvinculación/revinculación |
| E | start, pause, resume, finish, record_progress, review_progress |
| D | start, pause, resume, record_progress y finish con captured_at |
| P | attach_photo con metadatos sintéticos y location con array |

Las 33 solicitudes aceptadas pasan después por el validador tanto en su representación nativa como con escalares numéricos marcados privadamente, conservando el contenido congelado. La familia detectada coincide en cada caso. Las preimágenes hash se comprobaron sobre el JSONB original de las solicitudes, no sobre vistas internas del validador. Para D se comprobaron el hash E sin captured_at y el hash D con la captura íntegra. Esto verifica estos casos funcionales; no vuelve a certificar toda la evidencia histórica de la RPC de reconciliación ni sustituye las 598 pruebas SQL.

Las pruebas anteriores de UUID compatibles con PostgreSQL y contratos de campos opcionales/null permanecen aprobadas; la auditoría nueva conserva además ausencia/null de referencias y fechas y las distinciones de altas/bajas/desvinculaciones. No se aplican ventanas actuales ni se reinterpretan capturas temporales.

Las entradas congeladas y las instantáneas de lexemas conservan UUID, fechas, strings, números, identidad de referencias y representación numérica. No se encontró una mutación nueva ni un getter ejecutado. El caso que no retorna por coste de CPU se termina en su proceso de prueba, sin datos reales pendientes o archivos que puedan perderse.

## CPU, memoria y profundidad: evidencia y límites

El proceso estructural combinado ensaya un grafo compartido con escala extrema, un array de longitud excesiva, strings acumulados y Proxy junto a un escalar. Los cuatro se rechazan y se activan **cero trampas**. En la ejecución separada registrada se observaron aproximadamente **5.46 ms**, RSS antes **48701440** y después **49790976** bytes (incremento aproximado 1.04 MiB). Son observaciones de esos casos, no un máximo universal ni un SLA; el proceso hijo tiene heap V8 96 MiB, que no equivale a un límite absoluto de RSS.

Los controles de profundidad y presupuesto siguen pasando, incluidos los tests previos de caché por profundidad y tamaños repetidos. C3C-01 demuestra que esos controles no bastan para el coste numérico acumulado.

Se conservan las limitaciones documentadas: entrada ya materializada, reflexión nativa indivisible, runtime/intrínsecos de confianza y callback numberText interno que debe ser puro. No se sometió el equipo a OOM ni se intentó ejecutar un adaptador arbitrario que no retorna. El rechazo de Proxy se verificó con detección nativa Node, no se extrapola a otro runtime.

## Compatibilidad con el futuro parser sin pérdida

Las nuevas fixtures usan escalares inmutables de prototipo nulo y una marca **privada WeakMap**, sin depender de campos que un cliente pueda falsificar. Las 17 acciones aceptadas por SQL funcionan con ese adaptador; objetos de cliente con campos lex, numericLexeme u originalNumericText no son interpretados como números. También se combinan esos escalares con arrays, referencias compartidas, getters ocultos y Proxy.

Esto prueba la interfaz posible con una representación futura de confianza, no implementa un parser JSON ni un transporte. No demuestra interoperabilidad con una biblioteca concreta de escalares de prototipo distinto, detección de claves JSON duplicadas, ni un round-trip de bytes/hashes por HTTP. Esas garantías siguen siendo trabajo de 5C.4 y su frontera correspondiente, cuando se desbloquee el avance.

## Resultados

| Conjunto | Total | Aprobadas | Fallidas |
|---|---:|---:|---:|
| Existentes solicitadas | 774 | 774 | 0 |
| Nuevas combinadas independientes | 157 | 156 | 1 |
| Total | 931 | 930 | 1 |

Doce suites. Exit code 1 por la regresión real de C3C-01; sin skips, fails o xfail. Las otras 156 pruebas nuevas pasan, incluidos los contratos reales y las marcas privadas. Se verificaron las huellas de los once archivos previos: sin cambios.

La repetición final incorporó la verificación de hashes locales a la evidencia de contratos. Una utilidad nueva de captura del timeout necesitó manejar stdout tanto str como bytes de Python; se corrigió solo esa herramienta de auditoría y se registró correctamente la observación. Ni la implementación ni las pruebas anteriores cambiaron.

## Integridad y cierre

SHA256 del validador antes/después: **2f101b3e0924c8fdc3ce83e5ee31660f828b50b99fd1e2764b608fb02c09b4fa**.

Las **598 comprobaciones SQL permanecen intactas, no reejecutadas**; su último resultado documentado sigue siendo 596 aprobadas y dos fallidas. Verificadas las seis huellas del manifiesto previo y las de instalación/rollback: 3785d8fdce114b07511bdebcf17517099af05be68ba7810cc00629124139beac y 31f125b6c81f91ad7c543e121353d44fb7297b153d53bfd201cebfc45793eb2f.

[Reproducción y evidencias](../../supabase/verification/operations_reconciliation_fix02g4c5c3c/README.md): resultados PostgreSQL, contratos/hashes, informe Vitest, timeout, memoria y huellas. git diff --check aprobado; laboratorio eliminado.

**No avanzar a 5C.4 hasta resolver C3C-01 y repetir esta comprobación combinada.** No se declara cierre integral de ADV-08. Sin transporte nuevo, endpoint, SQL remoto, IndexedDB real, commit, push o deploy. Producción/main intocables.
