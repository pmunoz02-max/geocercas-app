# FIX-02G.4C.5C.3A — Auditoría adversarial independiente

## Dictamen

**NO-GO para integrar/publicar el validador de 5C.3 sin corregir los hallazgos.** Las 383 pruebas existentes pasan; las 172 adversariales nuevas producen 160 aprobadas y 12 fallidas, agrupadas en cinco hallazgos. No se modificó la implementación ni ninguna prueba anterior. No hay hallazgo alto/crítico demostrado; tres medios y dos bajos, con alcance condicionado expresamente cuando el caso solo existe en objetos JavaScript en memoria.

## Alcance y método

Leídos /docs (ROADMAP, PROGRESS, STAGE1D), informe 5C.3 y antecedentes 5C.1/5C.2. El diagnóstico 5B está en la conversación. Rama preview exclusivamente; Producción/main y Supabase remoto no se tocaron.

Se contrastó el módulo con los contratos originales core, crew, execution, device y photo, tablas stage1a/1c/1d y listas permitidas de read_operations_reconciliation. La prueba independiente extrae el CASE del SQL local y compara los campos de fixtures completas de las 17 acciones; no importa las listas ni fixtures del validador.

PostgreSQL **17.11** real en contenedor temporal aislado, imagen cacheada postgres:17-alpine, sin red/puertos/volúmenes del host, tmpfs y límites de CPU/memoria. 65 casos escalares/base y 15 mediciones adicionales de payloads rellenados a 59999/60000/60001 bytes. Solo se ejecutaron expresiones de UUID, numeric, bigint, regex y jsonb mediante un helper temporal; no escritores de negocio ni SQL remoto. El contenedor fue eliminado.

## Hallazgos medios

### AUD-01 — Sobreestimación del tamaño jsonb con exponentes (5 fallos)

Ubicación: reconciliationValidation.js, decimal/renderedLength, líneas 41–45 y consumidor inspect/size líneas 75/107–108.

La fórmula usa la longitud de rawDigits incluyendo ceros iniciales de una mantisa menor que uno. PostgreSQL los elimina cuando el exponente mueve la coma: 0.01e2 y 0.00000000000001e14 se representan como 1. La estimación del módulo cuenta respectivamente 3 y 15 caracteres en vez de uno. 0.1e1 cuenta dos en vez de uno.

Prueba: PostgreSQL midió payloads photo con esos valores dentro de location en 59999 y 60000 bytes. El módulo los rechaza como payload_too_large en cinco combinaciones donde SQL admite el tamaño; los de 60001 se rechazan correctamente. Controles 1e0 y -0.00e2 pasan. Son falsos rechazos, no una mutación ni un bypass de autorización.

Recomendación: contabilizar la representación numeric efectiva de PostgreSQL, conservando por separado el lexema original y su escala; no normalizar el payload para arreglar el tamaño.

### AUD-02 — Límite numeric aplicado al exponente bruto de cero (3 fallos)

Ubicación: decimal, línea 35.

PostgreSQL acepta 0e131072, 0e200000 y 0.0e131073 y devuelve numeric/jsonb textual 0 (un carácter); bigint/smallint también admiten ese 0. El módulo los rechaza antes de reconocer que la magnitud es cero, por m[2].length + exponent > 131072.

Los tres fallos se reproducen con valores legítimos dentro de location de una foto, donde no hay restricción de cantidad positiva. No se usa una cantidad de avance cero como supuesto caso válido: esa cantidad debe seguir siendo inválida por su contrato. El control 0e-16384 es rechazado tanto por PostgreSQL como por el módulo por escala fuera de rango.

Recomendación: contrastar rango/escala con la semántica numeric efectiva, incluyendo cero y exponentes, sin alterar el lexema histórico ni convertirlo mediante Number.

### AUD-03 — Recorrido sin presupuesto de trabajo ni corte temprano (1 fallo y observación adicional)

Ubicación: inspect, líneas 67–89; inspección previa al esquema línea 95; segundo recorrido línea 107; length usa expansión de string en array línea 27.

Un grafo con 24 objetos únicos, construido compartiendo dos referencias al mismo hijo en cada nivel, no termina dentro de dos segundos en un proceso Node separado. seen se elimina al salir de cada nodo: detecta ciclos pero no limita la expansión repetida del mismo subgrafo. El proceso se termina por timeout; no se permite que agote la memoria del equipo.

Una entrada con campo desconocido y array de 30000 números genera **60005 llamadas** al adaptador numérico antes de rechazarse. Se recorren valores antes de rechazar claves y se repite el recorrido para el tamaño. La profundidad 64 y el tope de 100 issues no son presupuestos de trabajo ni memoria. La conversión [...s] también puede amplificar la memoria de strings grandes, aunque no se provocó ni midió un OOM.

Alcance: el grafo compartido no es representable como alias en JSON plano; se demuestra un problema del módulo en memoria, no explotación remota. Para JSON plano se demuestra trabajo innecesario sobre una entrada ya rechazable, no agotamiento de CPU/heap. No hay endpoint integrado todavía.

Recomendación: presupuesto de nodos/bytes/trabajo y corte temprano; tratar alias/ciclos de forma definida antes de expandirlos; no materializar arrays de caracteres tras conocer un tamaño excesivo. No fijar la política definitiva de latencia únicamente a dos segundos: ese límite es el guardarraíl seguro de la prueba.

## Hallazgos bajos

### AUD-04 — Descriptores no enumerables eluden la inspección (2 fallos)

Ubicación: Object.keys/descriptor en inspect líneas 80–85 y lecturas posteriores data[k].

Un getter no enumerable en data.id no se inspecciona, pero se invoca dos veces al validar. El getter sintético modifica work_order_id del UUID original al UUID id; el módulo devuelve ok:true y el payload queda cambiado. observations.json conserva ambos UUID y el contador. La implementación no asigna directamente el campo: la mutación ocurre porque ejecuta código del objeto que había afirmado inspeccionar antes de leerlo.

También acepta un id requerido no enumerable que desaparece al serializarse como JSON, validando una representación distinta de la que una serialización estándar enviaría. Los objetos JSON.parse normales no pueden aportar esos descriptores; no se demuestra un vector remoto. Sí contradice la garantía general de no ejecutar accesores y de correspondencia con el payload para objetos en memoria.

Recomendación: validar descriptores propios, presencia y enumerabilidad antes de leer, o restringir explícitamente el contrato de entrada a un árbol de datos materializado seguro. No reparar haciendo enumerable ni copiando un valor inferido.

### AUD-05 — Array disperso oculto por propiedad extra (1 fallo)

Ubicación: inspect líneas 80–82.

El criterio keys.length === array.length acepta un array de longitud dos con índice 0, hueco en índice 1 y propiedad extra. El módulo lo trata como contenido válido, aunque JSON.stringify omite extra y sustituye el hueco por null. El cálculo de tamaño y la estructura examinada dejan de corresponder con los bytes potenciales de envío.

Es un caso de objeto JS en memoria, no de JSON plano recibido. No demuestra pérdida de un dato real ni de fotos. Recomendación: verificar índices propios consecutivos y ausencia de propiedades extra/accesores, sin rellenar huecos o reconstruir el original.

## Contraste de las 17 acciones

Las 17 fixtures completas pasan y la lista de campos coincide con el CASE del SQL local. Las 17 variantes con campo no permitido se rechazan. La matriz de 5C.3 se conserva sin cambios:

| Grupo | Acciones contrastadas | Resultado del contrato nominal |
|---|---|---|
| C | configure, create_unit, save_order, set_participant, publish, cancel, archive | Tipos/campos nominales, ausencia/null y opcionales contrastados; fallos transversales AUD-01/02 |
| W | save_crew, set_crew_member, bind_participant_crew | Versión cero numérica y crew_id:null explícito preservados; alta/baja/desvinculación no se mezclan |
| E | start, pause, resume, finish, record_progress, review_progress | Versiones positivas, límites de cantidades/revisión y campos contrastados |
| D | start/pause/resume/finish/record_progress con captured_at | La suite original conserva las variantes; no se aplican ventanas actuales |
| P | attach_photo | Metadatos, null/objeto location, tamaño y errores transversales verificados; sin acceso a objetos reales |

Se verificaron UUID mayúsculos, sin guiones, grupos de cuatro, llaves, nil, espacios, terminadores, incompletos y guiones finales. **No se reprodujo una discrepancia UUID/PostgreSQL en esos casos.** La sospecha inicial sobre salto de línea fue descartada por el oráculo: ambos rechazan. También coinciden los casos probados de regex de code y sha256, incluidos CR/LF.

Los controles bigint máximo, overflow, mínimo firmado, versiones positivas, 1 frente a 1.0, exponentes y cantidades con precisión hasta seis decimales pasan en los rangos ensayados. El mínimo bigint válido como cast no se acepta como versión positiva, correctamente. No se declara equivalencia exhaustiva para todo numeric: AUD-02 prueba que no la hay.

Fechas, catálogos timezone, precisión concreta de unidad, cantidad declarada y prerrequisitos continúan deferred según el contrato documentado: no se reinterpretan fechas con el reloj actual ni se consideran confirmados esos datos. Las fixtures congeladas de las 17 acciones no se modifican; el fallo de pureza encontrado requiere los descriptores de AUD-04.

## Resultados finales

| Conjunto | Total | Aprobadas | Fallidas |
|---|---:|---:|---:|
| Ocho suites existentes | 383 | 383 | 0 |
| Auditoría independiente nueva | 172 | 160 | 12 |
| Total ejecutado | 555 | 543 | 12 |

Vitest termina con exit code 1; ninguna expectativa fallida se marca fails/skip/xfail. Se conserva el resultado no verde. Las consultas locales de oráculo son 80 observaciones PostgreSQL separadas, no 80 regresiones SQL añadidas a las 598 previas.

Las primeras ejecuciones exploratorias se ampliaron al detectar el caso cero. Una medición nueva usó inicialmente booleanos, que retornan antes de llamar al lector numérico: se corrigió a números para medir ese recorrido. Otra ejecución del oráculo encontró la transición del servidor temporal de bootstrap al definitivo; el generador nuevo espera init process complete y la disponibilidad final. La última ejecución válida usa el oráculo ampliado de 65 casos y sus 15 variantes de tamaño; no se toman resultados viejos como cobertura de los casos nuevos.

## Integridad y límites

SHA256 del validador antes y después: **8a07c7a7fb536732df45d9226af5d4bb287411b3958c128f45ff45dceeaccbd5**. No se corrigió ningún hallazgo.

Las 598 comprobaciones SQL anteriores permanecen intactas y no se reejecutaron; último resultado documentado 596 aprobadas/dos fallidas. Verificadas las seis huellas del manifiesto anterior y las huellas de instalación/rollback: 3785d8fdce114b07511bdebcf17517099af05be68ba7810cc00629124139beac y 31f125b6c81f91ad7c543e121353d44fb7297b153d53bfd201cebfc45793eb2f.

No se hizo agotamiento destructivo de memoria ni carga de servicio. El benchmark de timeout depende de la máquina, por lo que se acompaña de la causa algorítmica y del recuento determinista; no se presenta como SLA medido de la aplicación. No hay prueba remota, de Android o de seguridad completa del futuro endpoint. No se ampliaron permisos ni se ejecutaron operaciones de negocio.

[Reproducción y evidencias](../../supabase/verification/operations_reconciliation_fix02g4c5c3a/README.md): oracle-results.json, vitest-results.json, summary.json y observations.json. Solo se añadieron pruebas/herramientas de auditoría y documentación. Sin SQL remoto, transporte nuevo, endpoint, commit, push ni deploy.
