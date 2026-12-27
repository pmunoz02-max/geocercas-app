# FIX-08 - Actualizacion coordinada del Service Worker en Preview

## Alcance y antecedentes

Leidos ROADMAP, PROGRESS, STAGE1D y cierres FIX-01 a FIX-07, incluidos integridad de recibos, exportacion/archivo trazable, mensajes y formato temporal. Solo Preview; no SQL, API, migraciones, IndexedDB real ni Produccion. Los conflictos kg/tm no se consultan, archivan, confirman ni reenvian.

## Diagnostico de la configuracion real

- Un solo worker publico, /operations-sw.js, scope /, limitado a preview.tugeocercas.com. No hay Workbox, plugin PWA ni otro worker de aplicacion. main, Forms offline, respuestas de incidencias y Fichajes son cuatro entradas Vite; Android/TWA comparte el ciclo de vida del navegador, sin cambiar APK ni puente nativo.
- Antes: cache fija geofield-operations-shell-v4; no cambiaba por release. HTML Forms se renovaba por red sin verificar todas sus dependencias; la preparacion podia escribir documentos nuevos en esa cache. El worker solo descargaba dependencias directas de algunas entradas, dejando fuera imports posteriores.
- Los tres preparadores enviaban GEOFIELD_ACTIVATE_FORMS_SHELL al worker en espera; este ejecutaba skipWaiting y despues clients.claim. No coordinaban otras pestañas ni operaciones en curso. Registro solo al entrar en Operations; sin aviso global de una version en espera.
- Vercel ya declara assets inmutables y no-store para el resto; se conservan esas cabeceras. El problema no se resuelve borrando IndexedDB, desregistrando el worker ni cambiando UUID.

## Solucion y contrato

1. operationsShellBuild genera en writeBundle un manifiesto embebido: SHA-256 de cada JS (incluidos imports lazy), CSS y fuente de assets; cuatro HTML y los dos manifiestos offline existentes. Incluye un identificador derivado de todos esos hashes. El worker fuente sin manifiesto falla cerrado; el build siempre lo genera. No se incluyen sourcemaps, PDFs, API, sesiones ni fotos.
2. Cada release usa geofield-operations-shell-v5-<hash>. La instalacion descarga solo el conjunto autorizado, con credentials omit y sin cache HTTP; comprueba status, MIME, ausencia de redireccion y SHA-256 antes de almacenar. Una descarga incompleta, cuota insuficiente o un cambio de deployment entre peticiones hace fallar la instalacion; la version anterior permanece activa. No se borra ninguna cache anterior.
3. Worker activo sirve sus propios documentos y recursos verificados. Las rutas SPA usan su index.html; las tres capturas offline usan sus HTML exactos. No usa caches.match global ni fallback a recursos de otra release. Una reparacion solo acepta los bytes del hash esperado; un recurso ajeno devuelve 503. API, autorizaciones, metodos escritores, archivos ajenos y origenes externos quedan fuera.
4. No skipWaiting, clients.claim, controllerchange con recarga, navegacion automatica ni mensajes de activacion. Incluso solicitudes ACTIVATE de codigo viejo se ignoran. El navegador activa naturalmente el worker nuevo cuando ya no quedan clientes de la version anterior: coordinacion conservadora de todas las pestañas, ventanas y TWA, sin depender de locks o de que una pestaña antigua coopere.
5. Aviso ES/EN/FR global y en entradas offline. Explica guardar cambios, esperar los envios, cerrar todas las ventanas GeoField incluida Android y volver a abrir con conexion. Se puede continuar usando la version actual. El boton solo comprueba; nunca cierra ni recarga nada. Registro updateViaCache none; comprobacion al montar y al volver/foco/conexion, limitada a una por minuto y sin solicitudes simultaneas en el monitor de una pestaña. Limpieza de listeners al desmontar y descarte de respuestas tardias.
6. Los preparadores comprueban el snapshot activo, incluso en primera instalacion antes de tener controller. No activan el waiting ni descargan HTML nuevo dentro de la cache antigua. Usan CHECK, tambien con un worker legacy, para evitar que su antiguo PREPARE escriba documentos de otra version. Si el snapshot no esta completo, no declaran disponibilidad offline.

Base del ciclo de vida: [documentacion de Chrome sobre actualizaciones de Service Worker](https://github.com/GoogleChrome/developer.chrome.com/blob/main/site/en/docs/workbox/handling-service-worker-updates/index.md). Se elige expresamente esperar al cierre de clientes, no la toma de control forzada.

## Conservacion

No se cambia transporte, sincronizacion, recibos, cuerpos, timestamps, fotos, sesiones, calculos ni esquema. El monitor y el worker no abren IndexedDB ni escriben almacenamiento de usuario. No hay reenvios, confirmaciones, limpiezas de storage, unregister o Storage remoto en este flujo. El cierre de sesion existente queda intacto y no se utiliza como mecanismo de actualizacion.

## Pruebas y evidencias

- Pruebas del worker adaptadas al nuevo manifiesto y contrato, conservando los escenarios anteriores de limites de cache, API/evidencias excluidas, reapertura offline, dependencias transitivas y HTML en lugar de JS. La antigua expectativa de reparar preparando una release en uso se sustituye por no mutarla; la reparacion de bytes exactos se prueba durante fetch/instalacion.
- Pruebas nuevas: fallo de integridad/rollover, recursos desconocidos, dos snapshots distintos y mensajes de tres clientes antiguos, aviso ES/EN/FR, deduplicacion, desconexion, error seguro, desmontaje, instalacion determinista y preparadores sin activacion/escritura de documentos. Sin IndexedDB real.
- Primera ejecucion focalizada: tres aserciones de snapshot binario de prueba fallaron por diferencia de realm en structuredClone/jsdom; no fallo del componente. Se reemplazo esa asercion sobre un objeto no utilizado por comprobaciones de ausencia de escrituras/limpiezas Storage. Resultado focalizado final: **48/48, cuatro archivos, exit 0, 15.88 s**.
- Regresiones afectadas: **2268/2268 pruebas en 60 archivos, exit 0, 234.34 s**. Seleccion Operations/Operations mas consumidores Forms, respuestas de incidencias y Fichajes offline. Incluye la seleccion focalizada; no se suman como pruebas distintas. Log local ignorado outputs/fix08-regression.log y salida outputs/fix08-tests-exit.txt.
- **npm run build: exit 0, 11.05 s**. Avisos de tamano de bundle/plugins no bloqueantes. Log local ignorado outputs/fix08-build.log.
- Manifiesto generado comprobado: 26 recursos, 3985449 bytes, todos los SHA-256 y las dependencias directas/transitivas offline presentes. Release local 89bff5138d033d43271f60a253d4f4cb085721ddcc32cb7f47ae7d7bec03c487.

## Limites residuales y operacion

No se declara prueba fisica Android/TWA ni piloto manual real de multiples pestañas. Los tests simulan workers/monitores separados y ausencia de activacion forzada; la coordinacion final depende del ciclo de vida nativo del navegador. Un TWA o pestaña que siga abierto mantiene la version anterior; minimizar no equivale a cerrar. No se puede inyectar el aviso en JavaScript antiguo ya cargado: la migracion inicial requiere cerrar y abrir cuando el usuario termine. No se fuerza para preservar trabajo.

El codigo no puede impedir que el usuario cierre con un formulario sin guardar; el aviso exige guardarlo y esperar envios. Los datos ya persistidos se mantienen. Las caches se retienen sin recoleccion automatica; falta de espacio impide la nueva instalacion conservadoramente y requiere soporte separado, sin borrado automatico. Tampoco fija versiones de APIs remotas: se conservan sus contratos actuales. El alcance de este cierre es frontend Preview, no promocion ni certificacion de Produccion.

## Decision y publicacion

**GO tecnico FIX-08 en Preview web.** Regresiones y build aprobados, diff de los mecanismos de datos/servidor/SQL vacio. Publicacion exclusivamente origin/preview y Vercel Ready verificados en el commit funcional indicado abajo. No se declara piloto fisico Android ni se activa operacion permanente.


## Publicacion y comprobacion HTTP real

- Commit funcional: **810274ca320b3f858a02c6bb4630f9fdcb7c3f06**, exclusivamente origin/preview.
- Vercel **READY**, deployment **dpl_Cf3hamtEfD6drfA1gNNeZicwEDnQ**; ref preview y SHA exacto comprobados.
- Deployment: https://geocercas-app-v3-cozzcoi34-pietros-projects-338208c7.vercel.app.
- Lectura HTTP sin sesion de https://preview.tugeocercas.com/operations-sw.js: **200**, application/javascript; charset=utf-8, manifiesto compilado presente. Cabecera efectiva observada: public, must-revalidate, max-age=0; el registro usa updateViaCache none. No se confunde la declaracion de no-store del repositorio con esa cabecera efectiva de Vercel.
- Release remota de este commit: **48de20e7cc67555d87048617d02f904337a621f8c0bd4d7e1d04eec729e2dcf1**. La release local anterior difiere porque se construyo en modo local, sin el SHA/entorno de Vercel; no se utiliza para validar bytes remotos.
- Los cuatro documentos remotos /index.html, /forms-offline.html, /incident-responses-offline.html y /shift-captures-offline.html devuelven **HTTP 200 y SHA-256 coincidente con el manifiesto remoto**, verificados sobre bytes. Evita asumir que un Ready basta si la plataforma modificase el HTML durante la entrega.
- Esta comprobacion HTTP no equivale a una prueba manual de instalacion/multiples pestañas/Android. No hubo cookies, datos privados, llamadas API escritoras, Storage ni IndexedDB real.

**GO final FIX-08 para Preview web, dentro del alcance y limites registrados.** El commit documental siguiente conserva estas evidencias del commit funcional; no cambia codigo. Main, Produccion y operacion permanente intactos.
