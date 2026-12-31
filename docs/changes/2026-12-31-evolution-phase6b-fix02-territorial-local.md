# Fase 6B FIX02 - verificador territorial canonico y autorizacion offline local

## Decision y alcance

GO de implementacion y preparacion local. No se autoriza ni se ejecuta instalacion remota, publicacion web/Android o cierre fisico de Fase 6. Preview exclusivo mujwsfhkocsuuahlrssn; rama preview, HEAD base 6a751c5e3a1c6147de6517c10676cfdfc9409b67 sin commit. El telefono no se toca y los 2330 pendientes reales no se leen ni se reenvian. La prueba de conservacion usa 2330 posiciones inventadas, no un inventario nuevo del movil.

Este informe sustituye exclusivamente el bloqueo del verificador SQL/local y la falta de autorizacion offline descritos en el informe FIX02 local anterior. Conserva sus limitaciones sobre datos legacy plaintext y ausencia de certificacion fisica. 3B, retencion y archivo no se activan.

## Autoridad SQL unica

Migracion aditiva: supabase/migrations/20261231170000_gps_capture_territorial_authorization_preview.sql. Crea UNICAMENTE public.authorize_tracker_capture_preview(text,jsonb), SECURITY DEFINER, propietario postgres, search_path vacio, UTC y tiempos acotados. EXECUTE exclusivamente postgres/service_role; no nuevos grants de tablas ni esquemas privados. No modifica autoridades, RLS, tablas, contratos de escritura, posiciones, recibos, tombstones ni eventos existentes.

El token runtime se resuelve por hash SHA-256 en servidor. No se obtiene actor del cuerpo; sus UUID se contrastan contra la sesion. Bloqueos de lectura en orden organizacion/membresia/runtime y relectura del mismo org/actor/hash impiden cambiar la identidad entre consultas. Exige organizacion activa no suspendida, membresia tracker no revocada y org_members tracker activo coherente. Roles de otras organizaciones no autorizan esta. Despues reutiliza gps_privacy_private.assert_point y gps_retirement_private.check_sample, incluidas parada privada, sujeto desactivado y UUID retirado (410).

Usa public.geofences canonica y gps_ingestion_private.measure_fence; asignaciones vigentes tanto al capturar como al autorizar. Se respeta prioridad de geofence_id explicito y solo, si falta, source_geocerca_id explicito. Nunca nombre o geometria parecida. Conserva estados status/estado, is_deleted, relacion personal del mismo actor/org, start/end_time y fechas UTC segun el guard existente. No otorga exterior ni siquiera a modalidad fleet: requiere interior asignado ademas del guard privado.

La verificacion no constituye recibo: ok:true/stored:false. La reserva de lectura/advisory lock heredada no escribe datos. La RPC no se declara STABLE/lock-free ni se ejecuta en transaccion READ ONLY: sus autoridades certificadas requieren READ COMMITTED y bloqueos de lectura. Las pruebas nativas demuestran cero cambios en posiciones/recibos/eventos y sesion por consultas de autorizacion.

## Contrato y versiones

Conserva el contrato de un permiso de captura exacta (UUID, scope, fecha, cuerpo intacto) con valid_for_ms entre 1 y 5000; se reduce si vence antes sesion/asignacion. Android y web no lo extienden a cinco segundos.

offline_lease opcional contiene schema_version, kind gps_territorial_lease, org/user/runtime_session_id, geofence_id/assignment_id, geometry_revision y assignment_revision SHA-256 de las filas canonicas observadas, issued_at_ms, expires_at_ms, max_age_ms y geometry. No contiene observaciones GPS, tokens, recibos ni nombres. Las revisiones son huellas del contenido observado, no versiones historicas inventadas. Se mantienen unidas a la geometria dentro de un unico sobre cifrado; nunca se mezcla una revision nueva con coordenadas de otra version.

Maximo cinco minutos desde emision; limite inferior por expiracion de runtime, end_time de asignacion o fin de su end_date UTC. Se devuelve solo una geocerca asignada que contiene la captura autorizada, elegida por UUID estable. No es un permiso para todas las zonas ni para seguimiento exterior.

Circulos: misma prioridad de properties.shape/center/radius del medidor canonico sobre columnas. No se sustituye el circulo por su poligono aproximado. Poligonos y multipoligonos: geom canonica WGS84, huecos incluidos, GeoJSON a 15 decimales sin simplificacion. Limites locales: 4096 vertices, 16 componentes, 64 anillos por componente y cuerpo geometrico 48 KB; sin cruce de antimeridiano. Si no es representable con seguridad, no se emite lease offline, pero sigue disponible la autorizacion online exacta. Circulos no representables tampoco caen al poligono aproximado.

## Autorizacion verificable sin conexion

Android GpsTerritorialLease/GpsTerritorialLeaseStore acepta el sobre solo desde el endpoint HTTPS Preview ya autenticado. No es un documento firmado portable: la cadena de confianza es TLS del servidor + autenticacion AES-GCM mediante Android Keystore no exportable en almacenamiento privado noBackupFilesDir. No existe importacion desde archivos externos ni fallback plaintext. No se agrega infraestructura de claves de firma, tarifas o permisos.

Solo funciona en el mismo arranque del dispositivo (BOOT_COUNT verificable), token y epoca de identidad. Cache cifrada atomicamente; contenido y revisiones ligados por AEAD. Fallo de clave, manipulacion, falta de BOOT_COUNT o esquema desconocido deniega. Cambio de actor/org/token/epoca o reinicio requiere renovar online. Caducidad con reloj monotono desde el inicio de consulta (incluye demora de red); cambios del reloj de pared no prolongan el plazo. Se rechazan capturas antiguas, futuras y fechas invalidas, sin reescribir el payload original. Parser compatible con Android anterior a API 26; no requiere java.time.

Offline: sin red validada, comprobar primero lease local y geometria, crear permiso de un solo uso para payload exacto y encolar cifrado exclusivamente si sigue vigente e identidad coincide al insertar. Se vuelve a comprobar plazo despues del cifrado y dentro de la transaccion. No renovar runtime ni consultar/reproducir legado offline. Sin lease valido, no persistir coordenadas nuevas. Puede enviarse mas tarde una captura YA autorizada y cifrada; el servidor vuelve a decidir.

Circulo local usa distancia elipsoidal Android con margen interior conservador de al menos 5 metros. Poligonos excluyen bordes o su proximidad de 1e-7 grados, huecos y exterior. Estos margenes pueden rechazar puntos legitimos cercanos al limite; nunca son tolerancia exterior. Casos no soportados fallan cerrados.

Online: refrescar siempre en vez de confiar en una lease antigua; denegacion, respuesta invalida o indisponibilidad no reciclan cache. Un rechazo definitivo conocido al enviar tambien invalida la cache de la misma identidad, protegido frente a respuestas tardias. Nuevos registros cifrados no son confirmados hasta recibo valido; exclusiones/retirados/bloqueados/inconclusos conservan las reglas de FIX02.

Limitacion necesaria: una revocacion o cambio geometrico no puede notificarse a un dispositivo desconectado. La autoridad local representa una concesion del servidor con caducidad maxima de cinco minutos; no se afirma revocacion instantanea offline. En cuanto el cambio se conoce online se invalida; el servidor decide definitivamente en cada insercion. No se amplian seguimiento territorial ni almacenamiento exterior autorizado.

## Historicos y privacidad

Los 2330 registros historicos y sus copias no se migran, archivan, borran ni reenvian. La cache nueva no lee sus coordenadas y la cola nueva no los importa. UUID/cuerpos/fotos/recibos/historial originales se conservan. Los datos legacy plaintext siguen pendientes de disposicion explicitamente autorizada; este cambio no los cifra retrospectivamente ni elimina copias. Solo se invalida el archivo NUEVO de autorizacion, no una fila historica.

No nuevas coordenadas en preferencias o diagnosticos. La geometria autorizada se cifra fuera de respaldos; no se registra cuerpo de peticion/respuesta ni ubicacion observada. Se conservan allowBackup=false y exclusiones de nube/transferencia. No se usa Storage ni se modifican permisos de ubicacion del telefono.

## Evidencia local

SQL definitivo: **48/48**, exit 0, PostgreSQL **17.12** nativo en WSL y **PostGIS 3.7.1** real. Cluster nuevo sin TCP y socket privado, paquetes locales reutilizados; parado correctamente al terminar. Docker agoto el arranque del contenedor sintético y no se presenta como reparado. No se reinicia el motor ni se borran volumenes/datos existentes. El arnes nativo es la evidencia acreditada; el arnes Docker queda como alternativa reproducible, no como pase.

Cobertura: privilegios anon/authenticated/service, SECURITY DEFINER/search_path, org/actor/runtime, revocaciones y membresias incoherentes, bloqueo privado/sujeto, vigencia en ambas fechas y plazos reducidos, circulos y propiedades, huecos, versiones, no sustitucion de circulos no soportados, UUID retirado, cero escrituras de autorizacion, concurrencia real de revocacion, conservacion de 2330 posiciones sinteticas y sus recibos/eventos, rollback bloqueado por consumidor PL/pgSQL, rollback seguro y reinstalacion. Evidencia: docs/verification/GPS_CAPTURE_TERRITORIAL_LOCAL_RESULTS.json.

Reproduccion SQL: python supabase/verification/gps_capture_territorial_native.py. Reutiliza outputs/GPS_NATIVE_WSL_PATH.txt, prepara otro cluster aislado y no conecta a Supabase. Web: npm test -- src/test/phase6b-fix02-authorization.test.js src/test/phase6b-territorial-lease.test.js src/test/phase6b-fix02-health.test.jsx src/test/phase6b-native-health.test.jsx src/test/send-position-telemetry.test.js. Android: gradlew.bat :app:testDebugUnitTest --tests com.fenice.geofieldgps.GpsTerritorialLeaseTest --tests com.fenice.geofieldgps.GpsFix02Test --tests com.fenice.geofieldgps.GpsHealthSnapshotTest --tests com.fenice.geofieldgps.RuntimeSessionRenewalRegressionTest :app:assembleDebug --offline --console=plain.

Web: 112 comprobaciones distintas acreditadas: 25 autorizacion HTTP, 18 validacion lease, 6 salud v2, 25 compatibilidad salud v1 y 38 receptor. Pase inicial 110/110 y pase final 43/43 de los dos modulos modificados (incluye dos regresiones nuevas de caducidad). Build web exit 0, 20.69 s, 2843 modulos. No se ejecuta suite general ni se repiten auditorias ajenas.

Android: 80/80 en pase final, segun JUnit XML: 34 FIX02, 20 lease offline, 14 salud y 12 renovacion. testDebugUnitTest y assembleDebug exit 0, 42 s. Candidata debug v28/1.11-preview-gps-fix02, package com.fenice.geofieldgps.preview; no se entrega ni instala actualizacion. Cifrado de tests con clave AES sintetica: no certifica hardware Keystore ni comportamiento fisico del telefono.

Correcciones surgidas de pruebas: conflicto de nombre org/paquete JSON del fixture, retroceso del reloj, y fingerprint historico que inicialmente incluia fechas runtime deliberadamente modificadas por la prueba. Se corrigio el fixture para separar historicos de sesiones; ademas se compara el runtime antes/despues de las consultas. No se ocultaron pruebas ni se alteraron expectativas de suites anteriores.

## Impacto y recuperacion

Sin cambios en posiciones, historial, limites comerciales, Dodo/Paddle o planes. Se agrega una consulta online por captura candidata y una cache territorial cifrada; offline no hay sondeos nuevos. No se atribuye ahorro de bateria medido. El coste SQL esta acotado por statement_timeout y tamanos de respuesta; utiliza las autoridades e indices existentes, sin nuevo job ni activacion de 3B.

Instalacion futura requiere autorizacion separada: comprobar proyecto Preview exacto y estructura/versiones/ACL privadas compatibles; verificar 3B y lifecycle OFF; aplicar solo la migracion nueva (las propuestas previas de outputs quedan sustituidas), ejecutar gps_capture_territorial_verify.sql de metadatos y un piloto independiente autorizado. Primero RPC y web, despues APK de firma/destino verificados. Nada de esa secuencia se ejecuta aqui.

Rollback: supabase/verification/gps_capture_territorial_rollback.sql y copia outputs/GEOFIELD_PHASE6B_FIX02_TERRITORIAL_ROLLBACK.sql. Retirar/deshabilitar consumidor primero; esperar hasta cinco minutos a expiracion de concesiones offline ya emitidas. Requiere confirmacion de inventario de consumidores; detecta dependencias catalogadas mediante DROP RESTRICT y referencias textuales PL/pgSQL. SQL dinamico construido por fragmentos no es universalmente detectable: si el inventario es incierto, abortar. Nunca CASCADE ni restauracion del dispatcher v27. Solo se retira la RPC nueva, no tablas/datos/guards privados. Recuperacion por version posterior, sin desinstalar, borrar almacenamiento ni reactivar historicos.

Sin SQL remoto, commit, push, deploy, Produccion/main/DEMO, Google Play o cambios de flags. GO local para presentar la instalacion; NO-GO para declarar despliegue, piloto fisico o cierre integral de Fase 6 antes de la autorizacion y evidencia correspondientes.
