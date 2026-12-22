# FIX-02G.4E.1 â€” Cuerpo raw del endpoint en Vercel Preview

## Alcance

LeÃ­dos ROADMAP, PROGRESS, STAGE1D, informe 4E y antecedentes 5C.4/5C.6. Rama preview exclusivamente. Se corrige Ãºnicamente readRaw del endpoint de reconciliaciÃ³n; no se cambian el router compartido, los demÃ¡s endpoints, autenticaciÃ³n, RPC, SQL, permisos ni IndexedDB.

## ReproducciÃ³n y causa raÃ­z

POST real antes del cambio en https://preview.tugeocercas.com/api/operations-reconciliation, JSON sintÃ©tico vÃ¡lido y Bearer invÃ¡lido: **HTTP 400, {"error":"invalid_json_input"}**, en lugar de alcanzar Auth. Deployment anterior READY dpl_EnC6HZQz4SMzSj7xJEGjb6PCZpPZ.

La funciÃ³n es standalone Node, no una Pages API Route de Next.js. La primera ruta de vercel.json llega directamente a api/operations-reconciliation.js, que reexporta el handler; no pasa por api/auth/index.js ni hay un JSON.stringify intermedio.

El helper de Node de Vercel instala req.body como **accessor lazy**. Leer req.body ejecuta JSON.parse, cambia la propiedad por un valor object para un sobre JSON y redondea sus nÃºmeros a Number. config.api.bodyParser:false no desactiva ese helper standalone. El guard anterior comenzaba con req.body!==undefined: Ã©l mismo disparaba el parser antes de leer los bytes y luego rechazaba el objeto.

El runtime conserva y vuelve a servir los bytes originales mediante restoreBody/PassThrough. Se confirmÃ³ el comportamiento ejecutando directamente getBodyParser, setLazyProp y restoreBody del @vercel/node 5.7.1 instalado (dist/dev-server.mjs), sin iniciar su servidor ni conexiones remotas. El getter produce object y redondea 90071992547409.123456 a 90071992547409.12, mientras el stream conserva el lexema exacto. La regresiÃ³n usa tambiÃ©n un IncomingMessage y HTTP TCP local reales despuÃ©s del helper.

Esta inspecciÃ³n instrumentada del tipo/descriptor corresponde al runtime local. No se publicaron diagnÃ³sticos, payloads o tipos internos en respuestas ni se aÃ±adieron logs sensibles en Vercel. La prueba cloud antes/despuÃ©s verifica el efecto observable; no se afirma haber inspeccionado en memoria un proceso remoto.

Fuentes oficiales consultadas: [helper Node](https://github.com/vercel/vercel/blob/main/packages/node/src/serverless-functions/helpers.ts), [runtime standalone](https://vercel.com/docs/functions/runtimes/node-js). La versiÃ³n local ejecutada se identifica aparte; no se presupone que el deploy use la misma versiÃ³n exacta.

## CorrecciÃ³n

Object.getOwnPropertyDescriptor permite distinguir un valor raw propio (string/Buffer) de un getter sin ejecutarlo. Si hay accessor o falta body, se lee exclusivamente el stream original/reproducido con los lÃ­mites existentes. Un objeto ya parseado continÃºa rechazado: nunca se reconstruye con JSON.stringify(req.body). No se modifica el payload, su representaciÃ³n, preimÃ¡genes/hashes histÃ³ricos ni recibos. Si no hay bytes disponibles, falla cerrado; no inventa datos.

Se conservan lÃ­mites de bytes, chunks, timeout, content-length, UTF-8 y duplicaciÃ³n de claves, y la autorizaciÃ³n/validaciÃ³n posterior sin modificaciones. No se desactiva globalmente ningÃºn helper de Vercel.

## Pruebas locales

Nueva suite operations-reconciliation-vercel.fix02g4e1.test.js: **14 regresiones**, incluyendo helper real lazy, stream disponible, HTTP local, cinco familias, precisiÃ³n, duplicados, JSON roto, objeto consumido, raw string/Buffer, bytes ausentes y lÃ­mite de bytes. La suite nueva reproduce el fallo antes de la correcciÃ³n; no se alteran las pruebas anteriores.

- npm test -- src/test/operations-reconciliation- src/test/operations-historical-json.fix02g4c5c4.test.js src/test/auth-router-boundary.fix02g4c5c1.test.js: **1241/1241, 11 suites, exit 0**.
- npm run build: **exit 0**, 25.44 s; advertencias ordinarias de tamaÃ±o y plugins.
- git diff --check: correcto.
- Las 598 comprobaciones SQL y sus resultados anteriores no cambian; no se ejecuta SQL adicional. No se vuelve a afirmar 598/598.

## Publicacion y POST real - cierre documentado

Correccion 7e98e50dd6d3cba82a0d57c379f03f07fecbad7d publicada solo en preview. Vercel Ready: dpl_8PijxvmTm2RzwYePW8ZjkLmsV5su, target preview y SHA exacto. Sesion administrativa real: POST 200/not_found_as_of/can_dispatch:false, sin recibo inventado; token ausente/invalido 401, organizacion ajena 403, UUID invalido y clave duplicada 400. Cantidad raw 90071992547409.123456 aceptada; 90071992547409.1234567 rechazada sin redondeo. GO acotado para 4E.1, no cierre integral 4E ni comprobacion de un recibo historico confirmado. Evidencia original: supabase/verification/operations_reconciliation_fix02g4e1/results.json.

Esta seccion sustituye un parrafo pendiente que no se habia actualizado por discrepancia de codificacion del texto en el script de cierre. No representa una nueva prueba remota. No hubo SQL adicional, escritura de Operations/Storage, cambio de IndexedDB, main ni Produccion.
