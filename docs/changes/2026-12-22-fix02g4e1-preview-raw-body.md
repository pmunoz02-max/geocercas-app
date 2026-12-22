# FIX-02G.4E.1 — Cuerpo raw del endpoint en Vercel Preview

## Alcance

Leídos ROADMAP, PROGRESS, STAGE1D, informe 4E y antecedentes 5C.4/5C.6. Rama preview exclusivamente. Se corrige únicamente readRaw del endpoint de reconciliación; no se cambian el router compartido, los demás endpoints, autenticación, RPC, SQL, permisos ni IndexedDB.

## Reproducción y causa raíz

POST real antes del cambio en https://preview.tugeocercas.com/api/operations-reconciliation, JSON sintético válido y Bearer inválido: **HTTP 400, {"error":"invalid_json_input"}**, en lugar de alcanzar Auth. Deployment anterior READY dpl_EnC6HZQz4SMzSj7xJEGjb6PCZpPZ.

La función es standalone Node, no una Pages API Route de Next.js. La primera ruta de vercel.json llega directamente a api/operations-reconciliation.js, que reexporta el handler; no pasa por api/auth/index.js ni hay un JSON.stringify intermedio.

El helper de Node de Vercel instala req.body como **accessor lazy**. Leer req.body ejecuta JSON.parse, cambia la propiedad por un valor object para un sobre JSON y redondea sus números a Number. config.api.bodyParser:false no desactiva ese helper standalone. El guard anterior comenzaba con req.body!==undefined: él mismo disparaba el parser antes de leer los bytes y luego rechazaba el objeto.

El runtime conserva y vuelve a servir los bytes originales mediante restoreBody/PassThrough. Se confirmó el comportamiento ejecutando directamente getBodyParser, setLazyProp y restoreBody del @vercel/node 5.7.1 instalado (dist/dev-server.mjs), sin iniciar su servidor ni conexiones remotas. El getter produce object y redondea 90071992547409.123456 a 90071992547409.12, mientras el stream conserva el lexema exacto. La regresión usa también un IncomingMessage y HTTP TCP local reales después del helper.

Esta inspección instrumentada del tipo/descriptor corresponde al runtime local. No se publicaron diagnósticos, payloads o tipos internos en respuestas ni se añadieron logs sensibles en Vercel. La prueba cloud antes/después verifica el efecto observable; no se afirma haber inspeccionado en memoria un proceso remoto.

Fuentes oficiales consultadas: [helper Node](https://github.com/vercel/vercel/blob/main/packages/node/src/serverless-functions/helpers.ts), [runtime standalone](https://vercel.com/docs/functions/runtimes/node-js). La versión local ejecutada se identifica aparte; no se presupone que el deploy use la misma versión exacta.

## Corrección

Object.getOwnPropertyDescriptor permite distinguir un valor raw propio (string/Buffer) de un getter sin ejecutarlo. Si hay accessor o falta body, se lee exclusivamente el stream original/reproducido con los límites existentes. Un objeto ya parseado continúa rechazado: nunca se reconstruye con JSON.stringify(req.body). No se modifica el payload, su representación, preimágenes/hashes históricos ni recibos. Si no hay bytes disponibles, falla cerrado; no inventa datos.

Se conservan límites de bytes, chunks, timeout, content-length, UTF-8 y duplicación de claves, y la autorización/validación posterior sin modificaciones. No se desactiva globalmente ningún helper de Vercel.

## Pruebas locales

Nueva suite operations-reconciliation-vercel.fix02g4e1.test.js: **14 regresiones**, incluyendo helper real lazy, stream disponible, HTTP local, cinco familias, precisión, duplicados, JSON roto, objeto consumido, raw string/Buffer, bytes ausentes y límite de bytes. La suite nueva reproduce el fallo antes de la corrección; no se alteran las pruebas anteriores.

- npm test -- src/test/operations-reconciliation- src/test/operations-historical-json.fix02g4c5c4.test.js src/test/auth-router-boundary.fix02g4c5c1.test.js: **1241/1241, 11 suites, exit 0**.
- npm run build: **exit 0**, 25.44 s; advertencias ordinarias de tamaño y plugins.
- git diff --check: correcto.
- Las 598 comprobaciones SQL y sus resultados anteriores no cambian; no se ejecuta SQL adicional. No se vuelve a afirmar 598/598.

## Publicación y POST real

Pendiente registrar commit, Ready y POST real posterior. El GO final depende de alcanzar la frontera Auth y obtener respuesta autenticada válida, sin operaciones de escritura ni Storage.
