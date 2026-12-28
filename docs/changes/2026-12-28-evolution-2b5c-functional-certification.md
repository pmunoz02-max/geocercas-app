# Evolution 2B.5C - Certificacion funcional en curso

Estado vigente: tracker certificado; desactivacion de geocerca persistida. NO-GO de cierre hasta verificar en Preview la correccion material de sincronizacion de la asignacion descrita al final. Rama preview, base d714d9d94782a7a7344a335361a49c2c74db2b45. Solo mujwsfhkocsuuahlrssn / preview.tugeocercas.com.

## Evidencia reutilizada

[Rollout 2B.5B FIX02](2026-12-28-evolution-2b5b-fix02-rollout.md): creacion200 con recibo, cuota409 sin escritura, aislamiento administrativo/anonimo, permisos, historial y huellas intactas; Vercel Ready/SHA base. No repetir ni reinstalar las cuatro migraciones.

## Evidencia real nueva

- Reutilizada geocerca sintetica fca81784-5065-44ea-bf6e-979456591041, PILOTO_EVOLUTION_2B5B_FIX02_01, org pruebatugeo ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a.
- GET administrativo200. POST action=update200, saved=1, mode=updated, automatic_retry=false. Recibo contract_version=1/kind=geofence_write_result/model=geofences, actor e0075bde-e518-4898-aabe-c34ecc3deb29, UUID/org coherentes. Solo descripcion sintetica editada; updated_at=2026-12-28T16:00:38.793312Z confirmado READ ONLY. Geometria/UUID conservados, activa, is_default=false, source_geocerca_id=null.
- Editor /geocerca: ENTERPRISE5/250, seleccionar solo piloto y Mostrar en mapa -> Showing selected geofence on map, zoom17.
- Consumidor /asignaciones: catalogos autorizados y piloto disponible. Creacion desde UI una sola vez: POST201 requestId32136.443, asignacion bcd1baf9-ce80-4504-8b6b-6b11efc91fe5; tracker_sync_ok=true, tracker_sync_error=null, mode=delete_insert, tracker_assignment_id=d1199f0c-8974-4149-9ef2-e9c50f7c8a7f. GET posterior200 y fila visible.
- Tracker existente49715346-0f7b-4f81-9286-c27000263c0b, persona3e2d1bca-48a3-465b-ad2d-91e39aeb878f, actividad existente Deshoje026bdbd5-a866-4da0-8b7e-6cab06db5c35. Membresia vigente y org_members activo comprobados READ ONLY; no cambios de roles/persona/actividad ni asignaciones antiguas.
- UI28/12/2026 00:00-23:59: start_time2026-12-28T05:00:00Z, end_time2026-12-29T04:59:00Z. Sincronizacion existente por fechas UTC: start_date2026-12-28/end_date2026-12-29, period=[2026-12-28,2026-12-30), period_tstz=null, frecuencia5min. No atribuir precision horaria a este permiso; cerrar asignacion al terminar piloto. Persistencia exacta de tracker_assignment comprobada READ ONLY.
- /dashboard muestra las cinco opciones del org, incluido piloto. Seleccionarlo cambia Geocercas:1 a2 sin fallo del panel/mapa. No se generan observaciones GPS.

## Pendientes

Sesion real tracker para GET asignado, aislamiento y POST rechazado sin escritura. Luego sesion administrativa para desactivar la geocerca sintetica/cerrar asignacion y comprobar recibo, cuota, historial y huellas previas. No sustituir Auth real por SET ROLE ni cerrar por simulacion.

Sin cambios funcionales, SQL estructural, migraciones nuevas, reparaciones, commit/push/deploy ni Produccion en este punto. No se repiten suites acreditadas sin cambios de codigo.

## Sesion real tracker certificada

Cuenta pmunoz02@gmail.com, actor49715346-0f7b-4f81-9286-c27000263c0b comprobado antes de cada POST, token de la sesion real de Chrome usado solo en fetch same-origin, nunca exportado. Proyecto exacto por clave de sesion y origen Preview. Sin SET ROLE ni suplantacion.

- GET /api/geofences?org_id=ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a HTTP200: devuelve exactamente piloto fca81784-5065-44ea-bf6e-979456591041 (no default, asignado) y QuitoA0504daca-3d69-4175-985d-179ed71a874b (default autorizado). GET por UUID del piloto200.
- POST update sintetico en /api/geofences HTTP403 {ok:false,error:forbidden}.
- Mismo POST en /api/geocercas HTTP403 {ok:false,error:forbidden,version:geocercas-api-evolution-2b5a}. No cambios de datos legacy.
- GET org sin membresia02797ce4-d710-489f-b00b-9a620651ca33 HTTP403 no_membership.
- GET por UUID A1 no asignada13fb94d2-8d7b-46e8-af20-04a37d9a7078 del mismo org HTTP404 not_found; no fuga de su contenido.
- Supabase READ ONLY posterior confirma descripcion administrativa original, updated_at2026-12-28T16:00:38.793312Z, active=true e historial version1/observed intactos. La edicion solo de descripcion no genera una version geometrica nueva, coherente con el trigger existente.
- Hubo timeout de observacion CDP3s en un primer bloque de consultas negativas. Se investigo primero por GET/persistencia sin cambios antes de obtener evidencias HTTP con timeout ampliado; no reenvio automatico ni afirmacion basada en el timeout.
- La UI Inicio conserva org seleccionado anterior28b86... pese al intento de cambiar a pruebatugeo; las pruebas HTTP anteriores usan org explicito y autoritativo. No se certifica persistencia de selector UI. Abrir /tracker-gps mostro inicializacion; se volvio inmediatamente sin aceptar permisos ni iniciar una prueba GPS. No se declara captura GPS certificada.

Lectura asignada y rechazo de escrituras: GO. Cierre global2B aun pendiente de sesion administrativa para desactivacion/cierre de asignacion, cuota e integridad final. No commit/push aun; no cambios funcionales ni SQL estructural.

## Cierre administrativo y fallo material detectado

Sesion real owner pruebatugeo@gmail.com, misma org y mismos UUID. Desde UI, Desactivar solo la asignacion sintetica: PATCH HTTP200 requestId9376.313, status=inactive, tracker_sync_ok=true, tracker_assignment_id=ec66f76b-b2ed-43d6-8ae1-68b25e78c169. Sin embargo estado seguia activa y READ ONLY demostro tracker_assignments.active=true. La funcion normalizeActiveStatus combinaba status/estado mediante OR: una baja canonica no anulaba el alias antiguo. La respuesta ok de sincronizacion no bastaba para acreditar cierre. Hallazgo material, no se cierra 2B aun.

La geocerca sintetica se desactivo una sola vez desde UI: seleccion exclusiva -> Eliminar seleccionadas -> aceptar confirmacion. El dialogo bloqueo temporalmente la observacion CDP; se resolvio el mismo dialogo con control nativo, sin repetir la solicitud. No se capturo la respuesta HTTP/recibo de esa desactivacion: no se inventa. Evidencias posteriores: UI4/250, piloto ausente de activas, GET administrativo200 con active=false, UUID/geometria/descripcion conservados, updated_at2026-12-28T20:46:00.241477Z. Historial version1 activa y version2 inactiva encadenada a la primera, observada2026-12-28T20:46:00.296313Z. No borrado fisico.

Correccion acotada api/asignaciones.js: status explicito prevalece sobre alias legacy para sincronizacion; si no hay status se respeta estado legacy. Una escritura explicita de estado alinea ambos alias; una solicitud sin estado no los reescribe. No migracion ni reparacion masiva. Los datos/roles/contratos de geocercas no cambian. Casos nuevos de regresion y PATCH completo con cliente Supabase simulado: 222/222 pruebas afectadas, exit0 (220 en4archivos mas2integrales). npm run build exit0 (2824modulos). Avisos existentes de tamanos de chunks y Browserslist no bloquean la compilacion.

Huellas READ ONLY finales parciales: canonicas previas23b9f1316915f801a9b7b8176d3cf740; geometria previa2427b7a6fbbfb5410965cfc9ff6e5dc8; referencias previas3f52af418d98023b028dd6bbb5295133; legacy0ef56f8f00f5e40c79f22f7b013e5ec6; mapa0filas. Test Limite Org conserva canonica14ea1893a6fe80821469fa128c939f9c, geometria2c1858f5148cb42da4ef0dab4999b32d, referencias7b7762d183ff38ea6c92b45aa06fa6d8. Las modificaciones permitidas son solo piloto y su nueva asignacion.
