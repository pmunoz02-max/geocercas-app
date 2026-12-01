# Fase 7D — Trabajador y artefactos privados verificables

2026-12-01. Exclusivamente Preview mujwsfhkocsuuahlrssn. SQL exacto autorizado y aplicado. Piloto autenticado de subida/descarga real CSV y XLSX aprobado; ver cierre final. Producción sin cambios.

## Resultado

Un owner/admin puede ejecutar una solicitud7B concreta. El trabajador obtiene una reserva7C, conserva una instantánea de las fuentes, genera CSV o XLSX, sube sin sobrescribir, descarga de nuevo los bytes y verifica tamaño/SHA256. Solo entonces solicita confirmar succeeded. La confirmación vuelve a comprobar permisos, reserva, versiones y huella de todos los datos fuente. Un archivo incompleto, una reserva antigua o una fuente diferente no se publica como exitoso.

Trabajador acotado a una solicitud por petición, iniciado explícitamente por una sesión web autorizada. No hay cron, bucle de cola, entrega por correo ni ejecución desatendida. Se mantienen máximo3 intentos y esperas30/120s de7C; un reintento requiere la misma operación para conciliar una respuesta perdida, o una nueva decisión explícita cuando corresponda otro intento. No se inventa otro ID automáticamente.

## Flujo e integridad

1. Una lectura7D comprueba que la migración y el bucket privado están disponibles antes de consumir una reserva7C. Sin SQL instalado devuelve503 automation_not_ready y no modifica solicitudes.
2. claim usa operation_id del cliente; worker_id y operaciones de renovación/finalización se derivan de forma estable. La reserva se valida en PostgreSQL, incluyendo permisos actuales del solicitante original.
3. prepare conserva una sola instantánea inmutable por org/job/intento/lease. Usa la RPC real6B para una lectura consistente de las órdenes completas, máximo10000 avances y2000000 bytes. SHA256 lo calcula PostgreSQL sobre reports JSONB canónico; se excluye la hora de lectura para poder comparar contenido en consultas posteriores. El formato, filtros, idioma y zona proceden de la solicitud original inmutable.
4. Node reutiliza el cálculo6B/6C y los generadores6D, conserva cantidades/versiones como texto y neutraliza fórmulas CSV. Se separó su validador puro del cliente web para reutilizarlo en Node sin importar Auth del navegador. No se añadieron dependencias. El archivo final tiene un límite de2097152 bytes y solo puede ser CSV/XLSX; no PDF.
5. Renueva antes de subir y antes de confirmar. Upload usa upsert:false y una ruta fija org/job/intento/lease.ext; no acepta rutas, destinatarios, URLs ni bytes aportados por el cliente. Ante duplicado descarga el objeto existente y exige exactamente el hash/tamaño calculados; nunca lo sobrescribe.
6. Tras descargar, Node calcula de nuevo SHA256 sobre los bytes reales y verifica el tamaño anunciado y el recibido. finish vuelve a leer6B y comparar la huella completa; detecta cambios de avances incluso cuando no cambió la versión de la orden. Vuelve a comprobar el vencimiento después de los bloqueos y lecturas de metadatos. Conflicto de fuente registra conflict sin artefacto.
7. succeeded, manifiesto y recibo/evento complete se guardan en una transacción. Un fallo al insertar el manifiesto revierte también el éxito y el evento. Misma operación/contenido devuelve el mismo recibo sin duplicar archivo lógico, intento o confirmación. succeeded pasa a ser terminal para el controlador7C.

La comparación final tiene como referencia la instantánea SQL de esa sentencia, no promete datos eternamente actuales ni bloquea cambios de negocio posteriores. El archivo representa la copia conservada al preparar el intento; generated_at y la zona se incluyen en el informe. Un cambio posterior a la publicación no altera esa copia histórica.

PostgreSQL comprueba la existencia, ruta, tamaño y MIME del objeto; no lee su binario desde Storage. La comprobación criptográfica de bytes corresponde al servidor Node de confianza antes de invocar finish. Se vuelve a comprobar al descargar. El rol service_role es parte de esa frontera de confianza; no se entrega al navegador ni se ofrece una RPC pública a usuarios para afirmar su propio hash.

## API y acceso privado

- POST /api/automation-worker con JSON exacto org_id, job_id, operation_id y action:"run". Sesión web owner/admin verificada, organización vigente y x-tracker-runtime rechazado. No recibe parámetros de lease, worker, ruta ni formato. Máximo4096 bytes de cuerpo.
- GET /api/automation-worker?org_id=UUID&job_id=UUID descarga el artefacto confirmado. Verifica permisos actuales en SQL y hash/tamaño de Storage antes de emitir bytes; devuelve Content-Disposition seguro, Content-Length, X-Content-SHA256, nosniff y no-store/private. No usa enlaces públicos ni URLs firmadas que sobrevivan al control de permisos.
- POST devuelve solo estado y manifiesto público reducido: identificador, formato, tamaño, hashes y fecha verificada. Nunca bucket, ruta, token de reserva ni URL. Una respuesta perdida después del commit se concilia leyendo el artefacto y verificando sus bytes, sin nueva subida o intento.
- Cada paso tiene hasta15 segundos dentro de un presupuesto total45s; AbortController impide continuar pasos posteriores tras agotar el presupuesto. Vercel configura60s para la función unificada api/auth/index.js, dejando margen al cierre. Un timeout de red no prueba que SQL no haya confirmado; se conserva el mismo ID y se concilia. No hay reintentos internos de escritura.
- La consulta de ejecución7C admite succeeded y eventos complete, sigue ocultando lease_id y conserva compatibilidad con las respuestas previas. La marca artifact_execution_enabled indica capacidad del contrato, no sustituye state/manifest.

Las categorías de errores expuestas son seguras; no se devuelven detalles internos de SQL/Storage. Un objeto confirmado que posteriormente falte o cambie se rechaza al descargar; no se afirma disponibilidad perpetua.

## SQL revisable y protección

Migración generada por CLI:20261201114019_automation_stage7d_preview.sql. SHA256 a41654d9d8fcfce8fe49a325d1b1fe834dcf840798ab0701c2bc32ef2ba267e5. Copias exactas proposed.sql y outputs/GEOFIELD_AUTOMATION_STAGE7D_REVIEW.sql.

- Bucket automation-artifacts-preview privado, límite2MiB y dos MIME permitidos. Política RESTRICTIVE TO PUBLIC sobre storage.objects excluye este bucket del acceso directo de clientes, incluso si ya existen políticas permisivas amplias. service_role usa el acceso de backend. Se comprobó que otros buckets no cambian de acceso.
- Dos tablas nuevas cerradas, operation_automation_sources y operation_automation_artifacts: RLS sin políticas ni grants directos para anon/authenticated/service_role. Instantáneas/manifiestos inmutables; FK compuestas vinculan org/job/intento/lease, actor y operación de confirmación. Una sola publicación por org/job.
- Tres RPC nuevas definer: prepare, finish y read artifact, EXECUTE exclusivo service_role y search_path vacío. Un helper privado invoker live_lease sin EXECUTE para clientes/servicio.
- Se amplía explícitamente el CHECK de estado7C a succeeded y se reemplazan dos funciones7C: control reconoce succeeded como terminal; read conserva la forma y anuncia capacidad de artefactos. No cambia la definición7A/7B ni la RPC6B. No hay backfill, activaciones de negocio ni usuarios Auth nuevos.

rollback-empty.sql restaura ambas funciones7C y su CHECK original únicamente si no hay instantáneas, artefactos, objetos de este bucket ni estados succeeded. Con historial se niega con55000 artifact_history_exists. No borra archivos ni historial; una contingencia con datos requiere una corrección conservadora.

Si un intento falla después de subir, puede quedar un objeto privado sin manifiesto publicado. No se devuelve por la API y no se elimina automáticamente, porque una confirmación incierta podría haber tenido éxito. La conciliación protege las confirmaciones válidas; la limpieza y retención de objetos no publicados necesitan una entrega específica. No se promete recolección automática en7D.

## Evidencia y límites

-80 comprobaciones PostgreSQL17 locales sin red: captura/hash de fuente, idempotencia, metadatos requeridos, cambio de avances sin cambio de versión, reserva vencida/cancelada, terminal succeeded, unicidad, carreras reales de confirmación, atomicidad ante fallo de manifiesto, inmutabilidad, permisos de tres roles, política restrictiva frente a allow amplio y rollback vacío/protegido. Storage SQL fue un esquema simulado: no acredita una subida real a Supabase.
-5 recorridos integrados con Node y RPC PostgreSQL reales: CSV y XLSX generan bytes y se recuperan con hash exacto; corrupción y cambio de fuente impiden publicar; pérdida de respuesta tras commit se concilia sin otro upload/intento. El almacén de bytes fue una simulación en memoria, indicado en GEOFIELD_AUTOMATION_STAGE7D_WORKER_INTEGRATION.json.
-284 pruebas Vitest aprobadas, incluyendo trabajador/descarga, privacidad del manifiesto, rechazo de identidad y rutas falsas, doble plazo, recuperación, compatibilidad7B/7C, cálculo, CSV/XLSX, cliente y panel de productividad. Fixture de captura y succeeded procedente de PostgreSQL local real. No se confunden estas pruebas con un piloto web autenticado contra Storage real.
-Vite build aprobado,2618 módulos. Advertencias existentes de tamaño de bundle y Browserslist antiguo; no cambios de dependencias. Importación Node directa del trabajador aprobada.
-Baseline remoto: cero jobs/ejecuciones/journal,6 órdenes y5 avances; hashes93922c8f1f163bce621043652e507949 /9c75938eb945a82a6537748c476143b9. Bucket y tablas7D ausentes. No se ejecutó SQL7D remoto ni se subieron archivos remotos.

Resultados locales en outputs/GEOFIELD_AUTOMATION_STAGE7D_SQL_TESTS.json, GEOFIELD_AUTOMATION_STAGE7D_API_TESTS.json y GEOFIELD_AUTOMATION_STAGE7D_WORKER_INTEGRATION.json. La publicación Preview del código y sus guardas públicas se registra en GEOFIELD_AUTOMATION_STAGE7D_PREPARED.json. Hasta autorizar/aplicar SQL, el trabajador no puede consumir intentos. Después corresponde verificar SQL remoto y completar un piloto autenticado con Storage real, antes de afirmar que la subida real está validada. Sin cron, APK/GPS, facturación o Producción.

Referencias: [Storage privado Supabase](https://supabase.com/docs/guides/storage/buckets/fundamentals), [duración de funciones Vercel](https://vercel.com/docs/functions/configuring-functions/duration) y [changelog Supabase](https://supabase.com/changelog.md).

## Aplicación autorizada y verificación remota

2026-12-01: aplicado el archivo exacto autorizado, SHA256a41654d9d8fcfce8fe49a325d1b1fe834dcf840798ab0701c2bc32ef2ba267e5, únicamente en Supabase Preview mujwsfhkocsuuahlrssn. Historial remoto automation_stage7d_preview /20261201120652. No se alteró el SQL revisado ni sus copias.

Bucket automation-artifacts-preview public=false, límite2097152 y dos MIME previstos; política storage.objects RESTRICTIVE TO PUBLIC con USING/WITH CHECK que excluyen este bucket. Dos tablas RLS/cero políticas y sin acceso directo cliente/servicio; tres RPC nuevas EXECUTE solo service_role y helper privado invoker sin EXECUTE de esos roles. Search_path cerrado en cuatro funciones nuevas.

Verificación en transacción revertida: alta/reserva temporal, captura real6B y SHA256 calculado por PostgreSQL, repetición idéntica de captura, rechazo de finalización sin objeto, huella incorrecta, ruta inyectada, tracker, ejecutor distinto y reserva cancelada. Lectura de ejecución anuncia capacidad7D y oculta lease_id; un manifiesto no confirmado no se puede leer.42 denegaciones efectivas de tablas/helpers/RPC/inmutabilidad. La primera consulta de prueba tenía un nombre de variable ambiguo y se corrigió con un alias; no se modificó la migración.

No se insertaron filas falsas en storage.objects ni se simuló un éxito remoto. Después del rollback: cero jobs/ejecuciones/journal/fuentes/artefactos/objetos de prueba; hashes de órdenes93922c8f1f163bce621043652e507949 y avances9c75938eb945a82a6537748c476143b9 intactos. Asesores WARN y hallazgos idénticos; INFO RLS sin políticas77→79 esperado por las dos tablas nuevas cerradas.

Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7D_APPLIED.json y GEOFIELD_AUTOMATION_STAGE7D_REMOTE_VERIFICATION.sql. Se conservan80 controles SQL,284 pruebas API y5 recorridos integrados locales previos; no se presentan como pruebas de Storage remoto. Código Preview90cdce3 ya publicado con Vercel success y HTTP401/403/405 verificado en preparación. No se repitió build porque este cierre solo documenta aplicación/verificación SQL.

Siguiente paso necesario para cerrar el piloto7D: ejecutar CSV/XLSX mediante sesión web autorizada, subir realmente al bucket privado, verificar checksum en descarga y conciliar una repetición. Esa subida real todavía no se ha probado. Sin cron, envíos externos, APK/GPS o Producción.

## Piloto autenticado con Storage real aprobado

2026-12-01 — Usuario solicita completar el piloto real. Sesión Chrome existente de propietario, organización Test Limite Org5500b0ab-fa37-4232-89ae-31d70ccc56a9. Se usó la orden PRUEBA1D móvil ya finalizada, con2 declarados/2 aprobados, sin modificarla. Las llamadas salieron de la aplicación mediante authFetch y la sesión normal; no se extrajeron credenciales ni se pasaron claves de servicio al navegador.

Se añadieron controles explícitos de piloto bajo /productividad?lang=es&pilot7d=1, visibles solo en preview.tugeocercas.com y esa organización de prueba. No ejecutan nada al montar, conservan IDs en sessionStorage por identidad/filtros/versiones, permiten repetir con el mismo ID y verifican SHA256 con WebCrypto antes de guardar el archivo descargado. El backend conserva toda la autorización.79 pruebas UI/API/regresión aprobadas y build2619 módulos; Preview812dfc0 desplegado con Vercel success.

| Formato | Job | Artefacto | Bytes | Intentos / confirmaciones |
| --- | --- | --- | --- | --- |
| CSV | e01f924b-94db-4b30-8394-7600305a4e15 |0536e65f-fe5b-46cf-b405-580e316c2edb |2041 |1 /1 |
| XLSX | e93c113b-900b-4fac-92d6-649902adf99b |142e1d31-51f6-4c01-a2d9-dc0c53fe9398 |15263 |1 /1 |

SHA256 CSV: be594937f76cab9d91cebf1273d4d8cbf4cd80050dbcd843ff6c0dc118fde89f.
SHA256 XLSX: bb3226e9b0fed48d02349ea567547b87f2da5ce63b165134e1dc39604eaf6166.

Ambos coinciden en manifiesto SQL, comprobación del trabajador, navegador y archivos realmente guardados en Descargas. Se pulsó Repetir para cada formato: mismo artefacto y hash; cada ejecución mantiene attempts1, version4 y un solo evento complete. Resultado total2 solicitudes,2 fuentes,2 manifiestos y2 objetos reales de Storage, sin duplicados. Se conservan estos registros/archivos del piloto para revisión; no se purgó historial inmutable.

Descarga anónima por API rechazada401; rutas públicas de Storage de ambos archivos rechazadas400; bucket sigue public=false. El CSV tiene37 columnas y una fila de resultados, con declarado/aprobado2. XLSX ZIP/CRC y XML válidos,3 hojas, cantidades como texto y cero fórmulas activas en resultados. Órdenes y avances conservan exactamente sus hashes anteriores.

Evidencia en outputs/GEOFIELD_AUTOMATION_STAGE7D_REAL_PILOT.json, GEOFIELD_AUTOMATION_STAGE7D_DOWNLOADED_FILES.json, GEOFIELD_AUTOMATION_STAGE7D_PUBLIC_ACCESS.json y GEOFIELD_AUTOMATION_STAGE7D_FILE_QA.json. Los archivos permanecen en Descargas con nombre piloto7d-JOB.csv/xlsx; la pestaña del resultado queda abierta.7D validada dentro del alcance de trabajador manual autenticado y artefactos privados; no implica cron, programación, entrega externa, limpieza automática ni completar todos los pendientes del plan maestro.
