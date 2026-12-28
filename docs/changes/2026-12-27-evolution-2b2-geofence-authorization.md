# Evolution 2B.2 - Autorizacion comun de geocercas, solo local Preview

## Alcance y estado

Implementacion local sobre preview, base 7d83a714. Proyecto permitido en la frontera: HTTPS mujwsfhkocsuuahlrssn.supabase.co; VERCEL_ENV=production se rechaza. No se consulto Supabase remoto en este paso. No se aplico SQL ni se repararon datos/correspondencias; no se hizo commit, push o deploy. Esta entrega no cierra las vulnerabilidades RLS/helpers existentes del diagnostico 2A.

## Cambios

api/geofences.js y api/geocercas.js usan server/api-lib/geofence-authorization.js. Se retiran sus resolutores duplicados y el fallback a service_role. Solo se crea cliente con clave anon configurada y Authorization del usuario verificado. La presencia de una clave service en configuracion no concede permisos ni crea otro cliente. El diagnostico protegido env conserva has_service_role como indicador de configuracion, no de uso.

Identidad por JWT comprobado con Auth; Bearer y cookies existentes, incluida tg_at. No se confia en actor, rol, runtime o user_id del cuerpo. No se incorpora soporte nuevo de credenciales runtime opacas: x-tracker-runtime no habilita este API. Los endpoints existentes de captura/runtime no se modifican.

Organizacion: selectores explicitos (incluidos duplicados en query, item y cabecera) deben ser UUID compatibles entre si. Nunca se sustituye una organizacion explicita denegada por otra. Sin selector: current_org_id, user_current_org y por ultimo membresia default unica/organizacion unica. Una preferencia persistida denegada no produce fallback silencioso. No se elige el rol mas alto entre organizaciones.

Se exige mismo actor/org, membresia no revocada, org_members activo con rol unico y proyeccion memberships con el mismo rol unico reconocido (owner/admin/tracker), organizacion activa y no suspendida. Ambiguedad o contradiccion se rechaza sin reparacion. Cada solicitud reconsulta las dependencias, sin cache positiva de autorizacion. Auth invalida: 401; sin permisos: 403; solicitud invalida: 400; dependencia no disponible: 503; fallo inesperado: 500 seguro. Sin detalles SQL/stack en las nuevas respuestas publicas de error.

Lecturas conservan items/item, version y rutas existentes; get denegado conserva la forma del endpoint (404 canonicamente o item:null en legacy). Filtro por org exacta incluso sobre respuestas RPC. Trackers: geocercas activas asignadas dentro de fechas validas inclusivas en UTC, o predeterminada activa con membresias tracker verificadas. Se conserva el significado historico COALESCE(active,true) de tracker_assignments para active NULL; fechas invalidas o ausentes no autorizan. El filtro no cambia la elegibilidad usada por otros modulos. Lectura legacy solo por source_geocerca_id explicito, nunca nombre o coincidencia entre los dos tipos de UUID; omite fuentes eliminadas. La lista legacy incluye is_deleted para esta comprobacion. Seleccion directa de DB simulada en tests respeta proyeccion de columnas.

## Escrituras: cerradas deliberadamente

Tras autenticar y autorizar: trackers, revocados, externos o roles desconocidos reciben 403 antes de acceso a recursos de negocio. Owner/admin reciben HTTP 503/geofence_write_contract_unavailable para upsert/delete. No se invoca ninguna escritura, RPC mutadora, cuota, trigger ni Storage. Una variable GEOFENCE_SQL_CONTRACT_READY no puede habilitar el camino antiguo: el bloqueo es incondicional y sin feature flag. Acciones no soportadas conservan 400; HEAD/OPTIONS sus respuestas previas.

El codigo anterior de geometria, referencias y eliminacion conservadora permanece detras del bloqueo, sin activarlo. Debe reemplazarse por el contrato transaccional auditado de 2B.3; no basta retirar el bloqueo o volver a ejecutar consultas check-then-write. La revocacion concurrente/atomicidad de escrituras NO se declara resuelta por esta entrega. Quotas e historia no se alteran, y no se reinterpretan estados ni corresponden nuevos UUID.

## Pruebas

- Matriz Vitest final afectada: 503/503, siete archivos, exit 0, 19.07 s.
- Dentro de ella: 95 pruebas de frontera y compatibilidad en dos archivos. No sumar de nuevo el subconjunto.
- Node con --experimental-test-module-mocks --test: 18/18, exit 0. En el primer intento sin la opcion, mock.module no estaba disponible: 13 pasadas y un archivo fallido. Se repitio con la opcion requerida, sin cambiar esos tests.
- Los cuatro casos anteriores geofences-handler se conservan como aislamiento de organizacion, cuerpo string, ausencia de fallback y conservacion de historia. Se actualiza expresamente el contrato esperado: antes se esperaba una mutacion exitosa; ahora se exige 503 y cero mutaciones. No se deshabilita ni omite ningun caso. La desactivacion SQL real queda para 2B.3.
- Casos nuevos: JWT/cookie, roles multiples entre orgs, proyecciones contradictorias, revocacion, organizacion suspendida/inactiva, selectores incompatibles, no escalamiento por payload/header, errores seguros, contexto persistido, Preview exacto, preflight, catalogos y asignaciones, fechas invalidas, fuentes legacy, filtros no destructivos, peticiones concurrentes y bloqueo independiente de flags.
- npm run build: exit 0, 11.84 s. Warnings existentes de Browserslist, bundles y opciones oxc/esbuild, sin error de compilacion. No se ejecuta suite completa ni PostgreSQL local/remoto en esta fase; no se reutiliza el 7015/7015 del ciclo anterior como resultado actual.

## Riesgos y siguiente entrega

**GO local 2B.2: pruebas afectadas y build terminaron con exit 0.** NO-GO para habilitar escrituras o considerar cerrado el endurecimiento global. RLS y permisos SQL antiguos no han cambiado; clientes que acceden directamente a Supabase quedan pendientes de 2B.3/2B.4. Las lecturas se acreditan con dobles del cliente Supabase/respuestas Auth y tests de contratos; no se ejecutan politicas RLS reales ni un piloto remoto autenticado. Si falta permiso JWT para una dependencia, se rechaza sin fallback privilegiado; no se amplian grants aqui.

Siguiente: implementar y probar localmente el guard transaccional y sus consumidores. Conservar los triggers historicos, cuotas, firmas y datos originales; despues cerrar RLS/ACL atomicamente y preparar rollback que no reabra permisos inseguros. Sin backfill del mapa ni reparacion de los estados detectados en 2A.2.
