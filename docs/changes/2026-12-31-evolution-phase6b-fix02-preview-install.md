> Actualizacion fisica: v28 instalada y datos conservados; ver [piloto real v28](2026-12-31-evolution-phase6b-fix02-v28-physical-pilot.md). Conteo previo real2651 pendientes; exterior excluido. Interior y concesion offline/vencimiento siguen pendientes.

# Fase 6B FIX02 - instalacion integral Preview y preparacion del piloto fisico

## Estado real antes de publicacion

Usuario autoriza instalar SQL aprobado, publicar web solo en preview y preparar APK/piloto. Se verifico mujwsfhkocsuuahlrssn (pruebatugeo), ACTIVE_HEALTHY, PostgreSQL 17.6/PostGIS 3.3.7. No se accede a Produccion, main, DEMO ni Google Play. Las 240 comprobaciones locales previas (48 SQL,112 web,80 Android) se reutilizan; no se repiten.

El preflight de metadatos verifica columnas/tipos necesarios y autoridad evolution-2d1-v1 ready. Los cuerpos desplegados de assert_point (8c029defd24faf03ed23b20ec66b5f77), check_sample (fdb301da9bdaf1dc00c71351be483c24) y measure_fence (de7489facc825e341593ff3e7564afd7) coinciden exactamente con las migraciones probadas localmente. No fue necesaria adaptacion funcional ni otra migracion.

Se instala UNICAMENTE gps_capture_territorial_authorization_preview, fuente 20261231170000_gps_capture_territorial_authorization_preview.sql, mediante apply_migration con confirmacion local de proyecto. Resultado success:true. No reinstala autoridades anteriores ni altera tablas/RLS. RPC postgres/SECURITY DEFINER/search_path vacio/UTC/statement_timeout5s; source_md5 8482333c2098f8280ca1611a31136be7. EXECUTE anon=false/authenticated=false/service_role=true/postgres=true.

## Verificacion remota del contrato

Sesion runtime existente del tracker en pruebatugeo; credencial usada exclusivamente dentro de SQL, nunca extraida ni mostrada. Puntos sinteticos obtenidos de la geometria autorizada se usan solo para consultar permiso, sin insertarlos en posiciones.

- Interior canonico: ok:true/stored:false, lease acotada valida. No equivale a recibo.
- Actor diferente: PT403.
- Organizacion diferente: PT403.
- Captura anterior a vigencia: PT422.
- Exterior: PT422.
- No existe runtime antiguo revocado/expirado del mismo actor/org disponible para ese caso remoto: se registra sin acreditar pase. La revocacion concurrente y rechazo estan cubiertos por las 48 pruebas nativas y el cuerpo exacto desplegado. No se revoca una sesion real ni se inventa una credencial para fabricar evidencia.

Snapshot 2026-12-31T16:25:16.989152Z: 34065 posiciones, digest f1e75e68da39c2e58623a89f7b4dd84e; 17 tombstones, digest338d3fe295677ae4efbaa06346b15c33. Ambas huellas permanecen iguales tras instalar. Recibos/eventos 0 previos; sin operaciones de captura/envio. 3B enabled=0, lifecycle distinto de disabled=0; parada privacidad block_all=false sin cambios.

## Web

Commit funcional 9ec7840b5a5ce64314e3ec3221c8177ceafd8938, push exclusivamente origin/preview. Vercel dpl_GLAnNArHvRuzQHRQyP9g5fQbsf9z READY, target preview, branch preview y SHA exacto comprobados mediante CLI autenticada. URL geocercas-app-v3-e4kg1y0dp-pietros-projects-338208c7.vercel.app. El alias preview.tugeocercas.com y geocercas-app-v3-git-preview-pietros-projects-338208c7.vercel.app resuelven a ese mismo deployment. No promocion ni cambios de variables/dominios.

POST HTTPS real al alias /api/auth?route=gps-capture-authorization sin credencial devuelve HTTP401, cuerpo seguro invalid_runtime_session y Cache-Control:no-store. Acredita route y entorno/proyecto habilitados; no se atribuye autorizacion positiva HTTP sin runtime del movil. El pase positivo del contrato SQL fue remoto y no almaceno posiciones. Se reserva HTTP autenticado completo para el piloto fisico, sin extraer secretos.

No se repiten tests/build web aprobados: el despliegue Git realizo su build habitual. El diff staged paso control documental y comprobacion de credenciales antes del push. Las fuentes Android permanecen en su proyecto local y bundle con huellas, no se suben APK, llaves, preferencias ni datos al repositorio.

## APK Preview preparado

assembleDebug --offline exit0, 4s (sin repetir pruebas). Candidata v28/1.11-preview-gps-fix02, com.fenice.geofieldgps.preview, target36. Apksigner verifica firma; certificado SHA256 10e76827e4cc3edba8aca683e38a5150e3be86bd35a3292b5bcc1d9d29164adb, igual al APK v27 documentado del telefono. Actualizacion prevista sobre v27: install -r, nunca uninstall/clear.

APK local outputs/GEOFIELD_EVOLUTION_PHASE6B_FIX02_PREVIEW_V28.apk. SHA256 91c8682625a747a3e451afe4750ef35fba24af0c82f894069c7c542fe0bfa70d. Verificados endpoints compilados de autorizacion/envio Preview y ref mujwsfhkocsuuahlrssn de la clave publica anon compilada, sin revelar la clave. Conserva allowBackup=false y reglas de exclusion. No se publica ni distribuye en Google Play. No se ha instalado en el telefono en este punto.

## Piloto fisico preparado, no certificado

1. Conectar telefono desbloqueado y depuracion USB aceptada. Verificar paquete/firma/version instalada; comprobar solo metadatos, conteos y hashes locales de sesion/cola/preferencias, nunca extraer coordenadas. Si el contador real cambio desde 2330 por v27, registrar el valor real sin borrar ni corregir filas.
2. Actualizar v27->v28 con install -r; sin desinstalar/vaciar almacenamiento. Antes de abrir, comparar huellas y firstInstallTime; originales SQLite/preferencias deben conservarse. No usar downgrade v27 como rollback, pues reactivaria el dispatcher antiguo.
3. Abrir Preview en misma identidad/org. Los historicos quedan historical_held, no enviables, sin archivarlos ni confirmarlos. Comparar sus revisiones/conteos/hashes; ninguna fila antigua se importa en cola nueva.
4. Interior real: usuario se situa dentro de geocerca activa asignada y vigente. Esperar captura natural; comprobar permiso territorial, nueva cola cifrada y solo despues recibo explicito/posicion legitima. Nunca forzar reenvio historico ni inventar ubicacion. Distinguir servicio activo de persistencia.
5. Desconexion: con lease reciente y valida, desconectar Wi-Fi/datos con el usuario, conservar GPS. Solo nuevas capturas interiores dentro de vigencia pueden encolarse cifradas; no aparecen confirmadas. Fuera del margen seguro/borde o sin permiso no se guardan.
6. Vencimiento: conservar desconexion mas de cinco minutos desde autorizacion; nuevas coordenadas no se deben persistir. No asumir que el intervalo comercial garantice una captura dentro de esta ventana breve. No se aumenta frecuencia ni se amplian permisos para forzar un pase.
7. Exterior real: sin ampliar asignaciones, verificar rechazo/exclusion y ausencia de nueva posicion y coordenada local persistida. Diagnostico sin coordenadas; no atribuir rechazo al servicio apagado. No reactivar 3B.
8. Reconectar: refrescar permiso, enviar solo nuevas capturas ya autorizadas de cola cifrada; el servidor vuelve a validar. Exclusiones/410/bloqueos no se reintentan, respuestas tardias no confirman otra identidad. Comprobar historicos intactos otra vez y cerrar con evidencia real o limites explicitos.

## Recuperacion y decision

SQL privado instalado sin fallo material. Si falla el consumidor, conservar guards y legacy retenido; no borrar filas ni reactivar codigo v27. Rollback de RPC solo tras retirar consumidor/inventario y caducidad de concesiones ya emitidas (hasta cinco minutos), DROP RESTRICT, nunca CASCADE. Recuperacion Android por version posterior conservando datos y claves.

GO SQL, publicacion web Preview y APK preparado; NO-GO cierre fisico/Fase6 hasta ejecutar el piloto. Telefono no detectado en la comprobacion USB; se aviso al usuario para conectarlo. No se declara instalada v28 ni comprobada la cola real de nuevo. No se declara cierre de Fase6. Sin cambios de planes, tarifas, suscripciones o permisos territoriales. 3B/retencion/archivo OFF.


## Integridad al preparar la actualizacion

Tras publicacion funcional se repite solo la comparacion de huellas: 34065 posiciones previas y 17 tombstones conservan exactamente los digest registrados, recibos/eventos siguen 0 y flags3B/lifecycle siguen 0. Los 2330 registros son la evidencia anterior del dispositivo, no se reinterpretan como filas nuevas del servidor. El APK conserva el hash verificado y aun no ha sido instalado. Se solicita conexion USB con el telefono desbloqueado, sin pedir borrar almacenamiento ni cambiar de cuenta.
