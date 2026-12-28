# Evolution 2B.5B - Secuencia preparada, NO ejecutada

## Estado vigente: GO Preview web con FIX02

[Cierre y evidencias reales](changes/2026-12-28-evolution-2b5b-fix02-rollout.md). Las cuatro migraciones permanecen instaladas: **no reinstalar**. Recuperacion 2B.5A ejecutada y verificada; escrituras geocercas habilitadas exclusivamente Preview/preview. Rechazo cuota409 y creacion200 con recibo/persistencia acreditados en organizaciones separadas y capacidad previamente comprobada. No hubo alteracion de planes, cuotas o historicos. Los estados NO-GO siguientes son evidencia historica, no el estado vigente.

Para una incidencia material nueva: parada evolution_2b5a_stop.sql, comprobar scopes/resultado por UUID y poner gate OFF; conservar RLS, datos y recibos. No reenviar unknown ni recuperar automaticamente. Una siguiente recuperacion debe verificar el contrato instalado y el commit desplegado; nunca repetir instalaciones. No Promote a Production ni activacion de automatizacion permanente.

## FIX02 preparado localmente - No ejecutar aun

[Informe de errores y resultados](changes/2026-12-28-evolution-2b5b-fix02.md). No hay migracion adicional. Las cuatro migraciones anteriores ya estan instaladas; writer/readiness siguen revocados y gate false. No SQL remoto ni publicacion en esta entrega.

Para una fase posterior expresamente autorizada: publicar FIX02 con gate OFF; verificar Preview Ready/SHA y lecturas. Si se recupera el contrato, usar el procedimiento auditado 2B.5A y sus verificadores, antes de activar. Distinguir rechazo confirmado 409 plan_limit_exceeded/outcome=rejected/automatic_retry=false de unknown por transporte/recibo perdido. No reenviar ninguno automaticamente. Ante unknown investigar UUID/recibo/persistencia; ante cuota revisar capacidad, sin cambiar planes ni historicos implicitamente.

El piloto anterior NO persistio; conservar su evidencia. Comprobar capacidad antes de otra creacion; si next supera el limite real, la comprobacion correcta es un rechazo 409 sin escritura, no un falso exito. Un piloto positivo requiere capacidad autorizada; no desactivar una geocerca real, elevar limites ni eludir cuotas para obtenerlo. Todo fallo material vuelve a parada SQL auditada + gate OFF. El rollback de FIX02 es de codigo local/publicacion, no necesita reparar ni revertir datos o SQL; no desplegar codigo viejo inseguro.

> Estado actualizado: las cuatro migraciones YA estan instaladas. Piloto unico detenido por cuota con HTTP500; writer/readiness revocados y gate false. No reejecutar migraciones ni activar. [Ejecucion con FIX01 y parada](changes/2026-12-28-evolution-2b5b-fix01-rollout.md). Las secciones siguientes se conservan como procedimiento historico; la recuperacion requiere resolver el fallo y nueva fase autorizada.

> Estado real: ejecutado hasta deployment Preview OFF; NO-GO antes de SQL por 403 en lectura de organizations con RLS sin politicas. Autorizacion adicional 2B.5A ya concedida. [Ejecucion y parada](changes/2026-12-28-evolution-2b5b-execution.md). No continuar este procedimiento sin corregir y verificar esa lectura.

Exclusivamente Supabase Preview `mujwsfhkocsuuahlrssn` y Vercel Preview de la rama `preview`. Esta preparacion NO autoriza SQL remoto, commit/push/deploy ni cambios de datos. Produccion y main intocables. Obtener autorizacion para ejecutar los archivos concretos y el piloto antes de esa fase.

## FIX01 local: secuencia revisada, aun no autorizada para ejecutar

La lectura directa de organizations no debe resolverse con grants SELECT/politicas mas amplias ni service_role. FIX01 usa public.read_geofence_organization_role(uuid), SECURITY INVOKER, con JWT de usuario y el predicado self-only de 2B.4 sin modificar su cuerpo. Devuelve solo owner/admin/tracker o null; no acepta actor. Las consultas existentes de membresias permanecen y el resultado debe coincidir con su rol. No se cambian otros consumidores de organizations.

Esta secuencia FIX01 sustituye el orden de los pasos 1 a 3 historicos siguientes. La precondicion antigua de GET exitoso antes de instalar 2B.4 ya no es ejecutable: el predicado depende de 2B.4. En un nuevo rollout autorizado:
1. Mantener el deployment seguro actual OFF; registrar el 403 conocido como mantenimiento, no como autorizacion de activar. Verificar Preview exacto y flag false.
2. Revisar y autorizar expresamente el cuarto archivo `supabase/migrations/20261228141844_evolution_2b5b_fix01_organization_status_preview.sql`, ademas de 2B.3/2B.4/2B.5A. No inferir autorizacion remota de esta preparacion local.
3. Instalar 2B.3 -> 2B.4 -> 2B.5A -> FIX01, cada transaccion completa. Ningun despliegue anterior conoce esta RPC; mantener gate OFF durante toda la secuencia. Sin reparaciones.
4. Ejecutar los tres verificadores existentes y `supabase/verification/evolution_2b5b_fix01_verify.sql`. Revisar tambien que organizations conserve RLS, cero politicas y grants previos. Verificar matriz de actor/org y rechazo de tracker para POST.
5. Publicar exclusivamente el commit revisado FIX01 en Preview con gate OFF; acreditar Ready/SHA, GET administrativo exitoso, lecturas tracker solo asignadas/default y POST administrativo 503 por gate (no 403 de organizations). Si falta RPC: 503 seguro, sin fallback.
6. Solo entonces considerar activacion y piloto conforme a los pasos 4/5 siguientes y autorizacion vigente. Esta entrega mantiene todo OFF.

Parada FIX01: `supabase/verification/evolution_2b5b_fix01_rollback.sql` revoca ambas capacidades de lectura directa, sin DROP ni CASCADE, sin afectar el uso interno del predicado por las politicas definer. Es un rollback logico: conserva funciones, tablas y dependencias indirectas, cierra esta frontera API. Si el writer se activo en una fase posterior, ejecutar primero la parada 2B.5A; revocar la lectura no cancela una escritura iniciada. No volver a APIs antiguas inseguras. Para recuperar ejecutar `supabase/verification/evolution_2b5b_fix01_recover.sql`, que concede las dos capacidades y verifica definiciones/ACL en la misma transaccion; volver a ejecutar los cuatro verificadores; nunca reenviar una solicitud perdida. No reejecutar la migracion a ciegas: aborta si ya existe.

## 0. Identidad y parada previa

1. Verificar proyecto conectado mediante identificador/host Supabase exacto; current_database(), un nombre de org o un GUC no acreditan el proyecto. Comprobar rama local y destino remoto preview, diff y commits que se publicaran. No desplegar automaticamente todo el workspace si hay cambios ajenos.
2. Mantener `GEOFIELD_GEOFENCE_WRITES_ENABLED=false` (o ausente) en el entorno Vercel **Preview**. No modificar el entorno Production. El handler nuevo falla cerrado sin esa autorizacion de despliegue. Si se requiere una parada inmediata con un contrato ya activo, revocar SQL antes de esperar el redeploy; las variables de un deployment no cambian instancias ya creadas.
3. Comprobar sin imprimir credenciales: SUPABASE_URL=https://mujwsfhkocsuuahlrssn.supabase.co, anon key del mismo proyecto y SUPABASE_SERVICE_ROLE_KEY de backend del mismo proyecto. Nunca usar una variable publica VITE_/NEXT_PUBLIC_ para service_role, ni inyectarla en assets frontend. El token del usuario se usa solo para getUser/autorizacion/lecturas; nunca sustituye a la credencial backend de la RPC.
4. Revisar inventario actual de tablas, funciones, cuotas, tenant, triggers, vistas y consumidores contra 2A/2B. Un cambio no revisado o precondicion fallida implica parar; no quitar guards, reparar datos, adoptar mapas por nombre o conceder DML para continuar.

El flag nuevo no bloquea un deployment antiguo que no lo conoce. Por eso primero se publica este codigo con el gate OFF y se verifica; despues se instala SQL, y al final se habilita el mismo commit. No hay ejecucion automatica de migraciones en npm run build. Mantener la ventana de mantenimiento acordada para consumidores directos antiguos hasta completar el cierre SQL.

## 1. Desplegar primero el codigo seguro con el gate OFF

1. Revisar el diff completo. Crear commits coherentes de codigo/pruebas, SQL/procedimiento y DOCS (`[allow-docs]` segun las reglas del repo), incluidos los cambios locales previos 2B.2/2B.3/2B.4 que necesita este paquete. No incluir secretos, fixtures de usuarios reales ni outputs ignorados. Esta entrega NO crea esos commits.
2. Ejecutar `git push origin preview` unicamente tras comprobar rama/remoto y autorizacion. No push main, merge ni promocion.
3. En Vercel, comprobar deployment **Preview Ready**, commit SHA exacto y branch preview; no deducirlo solo de que una URL cargue. Mantener flag OFF y confirmar la version geocercas-api-evolution-2b5a en la respuesta legacy, lecturas autenticadas e inadmisibilidad de escrituras con el gate OFF. La version canonica se verifica contra el SHA del deployment, no se inventa un marcador previo.
## 2. SQL: orden exacto

Ejecutar manualmente solo los archivos siguientes, cada uno completo con su BEGIN/COMMIT; no `db push` de todas las migraciones pendientes:

1. `supabase/migrations/20261227204019_evolution_2b3_geofence_write_preview.sql` si y solo si aun no esta instalado. Si existe, verificar su definicion esperada y el punto de instalacion; no recrearlo ciegamente.
2. `supabase/migrations/20261228010813_evolution_2b4_geofence_authorization_preview.sql` si y solo si aun no esta instalado. Mantiene API cerrada y RLS/helpers endurecidos. No reejecutar sobre un paquete ya instalado: aborta expresamente.
3. `supabase/migrations/20261228012948_evolution_2b5a_geofence_contract_preview.sql`: funcion de disponibilidad de solo lectura, exclusiva backend, que exige el paquete 2B.4 revisado. No altera el writer ni los datos. Un paquete incompleto aborta su instalacion.

No ejecutar fixtures/runners remotos. No llamar al writer sobre datos reales como sustituto de verificar metadatos.

Huellas de los archivos preparados:

- `20261227204019_evolution_2b3_geofence_write_preview.sql`: `0baf687da3a7a1bc533a93a5515a5d416b3769a56a41cc77891d0cfb4ce04633`.
- `20261228010813_evolution_2b4_geofence_authorization_preview.sql`: `9db5858b20096dba83029e14f6523fc6ae842c249b1276506d80f24bf1315810`.
- `20261228012948_evolution_2b5a_geofence_contract_preview.sql`: `695826c220950f7ed36abf4fea23fb8741c641477f05b54fc1038346f0e6e3e4`.

## 3. Verificacion SQL READ ONLY

En este orden:

1. `supabase/verification/evolution_2b3_verify.sql`.
2. `supabase/verification/evolution_2b4_verify.sql`.
3. `supabase/verification/evolution_2b5a_verify.sql`.

Acreditar las ACL, RLS y triggers, las definiciones revisadas y `revision=evolution-2b5a-v1, ready=true`. La funcion de disponibilidad no es un permiso de actor: el writer vuelve a comprobar actor/organizacion/roles con bloqueos en su transaccion. Si hay fallo, API permanece OFF y se aplica parada, sin reparar datos. Comparar UUID, mapas/geometrias/historial con las evidencias anteriores de solo lectura.

## 4. Activacion final, solo tras SQL y verificaciones

Tras verificar SQL y entorno, configurar `GEOFIELD_GEOFENCE_WRITES_ENABLED=true` **solo Preview**, redeploy del mismo commit revisado y volver a acreditar Ready/SHA/entorno. No habilitar desde parametros, cookies o flags del navegador. El flag no habilita una ruta antigua: solo readiness + RPC auditada.

## 5. Piloto funcional acotado (pendiente de autorizar y ejecutar)

Con sesion administrativa real en Test Limite Org, sin capturar ubicacion nueva: crear una geocerca sintetica por la UI/API activa, registrar POST/respuesta/UUID/recibo y comprobar persistencia, lectura posterior, cuota e historia. Si se incluye legacy, usar geometria inventada y documentar sus UUID de fuente/espejo distintos. Borrar equivale a desactivar, nunca eliminar filas ni cascadas; conservar recibos/historia. Usar una asignacion de prueba solo si se autoriza especificamente; no modificar asignaciones reales para probar compatibilidad. Tracker y org ajena deben ser rechazados sin escrituras. No tocar kg/tm ni IndexedDB.

HTTP 200 solo se entrega tras validar el recibo de esta RPC. No es un recibo de idempotencia ni autoriza reenvios. Si hay timeout, respuesta invalida o resultado desconocido, investigar por UUID/lectura autorizada antes de repetir; no crear otra solicitud ciegamente. Una creacion sin id puede haber persistido con UUID generado aun si se pierde la respuesta. Las confirmaciones funcionales del piloto remoto no quedan acreditadas por las pruebas sinteticas locales.

## 6. Parada/rollback seguro

1. Ejecutar `supabase/verification/evolution_2b5a_stop.sql` en el proyecto Preview verificado: revoca EXECUTE del writer y readiness. Conserva RLS, guards, versiones, mapas, asignaciones y datos. Una llamada ya iniciada puede terminar: esperar su finalizacion y comprobar scopes vacios.
2. Dejar flag OFF en Vercel Preview y desplegar el mismo codigo seguro si hace falta; no volver a una version con lecturas privilegiadas o rutas de escritura antiguas. Lecturas del usuario siguen separadas de la credencial de escritura. No DROP CASCADE ni restauracion de ACL/politicas permisivas.
3. Resolver la causa material sin reparar datos como parte de la parada. Si se decide recuperar, ejecutar `evolution_2b5a_recover.sql`: concede ejecucion dentro de una transaccion y exige disponibilidad exacta; cualquier fallo revierte las concesiones. Luego ejecutar las tres verificaciones READ ONLY, activar el gate solo tras revisarlas y verificar nuevo deployment. La recuperacion NO reenvia la solicitud previa.
4. Si falla una instalacion, su propia transaccion revierte. Detener cualquier contrato instalado en un paso anterior con el rollback logico correspondiente. No retirar fisicamente 2B.3 mientras existan consumidores de 2B.4/2B.5A; los scripts de retirada deben abortar.

## Evidencias locales

Informe: changes/2026-12-28-evolution-2b5a-api-integration.md. Resultados, logs completos y hashes en outputs/EVOLUTION_2B5A_*. El laboratorio usa PostgreSQL y HTTP loopback reales, con adaptador de wire Supabase/identidad sintetica; no usa Auth o PostgREST remotos ni certifica Vercel/Chrome/Android. La validacion remota pertenece a 2B.5B.
