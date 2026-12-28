# Evolution 2B.5A - Integracion transaccional de ambas API

## Alcance

Solo implementacion local en rama preview, a partir de HEAD 7d83a714. Sin SQL remoto, reparacion de datos, commit, push, deploy ni Produccion. Se conservan los archivos locales de 2B.2/2B.3/2B.4. No se habilita operacion permanente ni se contratan servicios.

## Implementacion

- api/geofences.js y api/geocercas.js delegan sus mutaciones al unico adaptador server/api-lib/geofence-write.js. Se retiran las ramas duplicadas/inaccesibles de insert/upsert/update/delete, consultas previas de referencias, ownership con fallback de tenant y fallback de borrado duro a blando. Las lecturas existentes conservan autenticacion JWT, RLS y filtros por asignacion de 2B.2; la credencial service no se usa para lecturas de catalogo.
- Se conserva el autorizador 2B.2: getUser, org exacta, membresia vigente y rol canonico coherente. Actor y org de escritura proceden de ese contexto, nunca del cuerpo. Se rechazan tracker/revocados/externos/desconocidos y no se amplian tokens runtime.
- Gate GEOFIELD_GEOFENCE_WRITES_ENABLED=true, apagado por defecto y exclusivo del despliegue Preview. Host Supabase exacto, sin Production. La antigua variable GEOFENCE_SQL_CONTRACT_READY no activa nada. Faltar clave backend, RPC, paquete/endurecimiento o permisos implica 503 sin fallback. No se imprime ni publica la credencial service_role.
- Nueva RPC read_geofence_write_contract, migracion independiente 20261228012948_evolution_2b5a_geofence_contract_preview.sql. SECURITY DEFINER, search_path vacio, STABLE/solo lectura, EXECUTE postgres/service_role, canal confiado comprobado. Revisa cuerpos/configuracion/propietario del writer y guards 2B.4, RLS/FORCE/ACL de tabla y columna, presencia de guards y triggers de cuotas/historia y permisos de helpers. Devuelve revision/version y ready, sin filas de usuario. No cambia writer, UUID, cuotas o historial. Un paquete incompleto hace abortar la instalacion.
- Por escritura: readiness sin cache; una sola llamada a write_geofence_authorized. Nada de DML REST, Storage, reintentos automaticos o reparacion. El writer vuelve a autorizar transaccionalmente. La disponibilidad es un gate de despliegue; no sustituye la autorizacion de actor ni garantiza seguridad frente a un DBA que modifique el esquema entre peticiones.

## Compatibilidad y limites explicitos

Se aceptan payload directo o wrapper item. upsert sin UUID significa create; upsert con UUID es update, sin crear si falta. create explicito puede conservar un UUID suministrado. delete exige UUID exacto y solo desactiva/soft-delete. No hay eliminacion por nombre/codigo, bulk implicito ni adopcion por nombre. Se devuelven item e items, saved/deleted, mode y el recibo verificado: los clientes geofencesApi/geocercasApi siguen recibiendo item. Las representaciones geometricas canonicas actuales FeatureCollection/Polygon y circulos siguen validadas en PostgreSQL; no se convierte geometria historica en la API.

Legacy: se alinean los alias de geometria enviados en esta nueva solicitud, para que un patch geometry no quede eclipsado por geojson antiguo. Se rechazan alias contradictorios. Un cambio solicitado de active/activa/activo alinea esos flags; no se recorren ni reparan filas anteriores. Los campos de auditoria, tenant y calculados recibidos se eliminan del comando; SQL mantiene su autoridad. Campos desconocidos se rechazan, sin simular persistencia de color/coordenadas de consumidores antiguos no contratados. Servicios/rutas antiguas con CRUD directo permanecen cerrados por 2B.4: no se reabren ni se certifican como migrados. La ruta activa NuevaGeocerca usa la API canonica.

UUID, arrays de referencias, geometrias, cuota, revocacion, fuente legacy, asignaciones e historial siguen sujetos a 2B.3/2B.4. El borrado de un canonico con asignaciones conserva esas filas y su UUID. No se mezcla tenant UUID con org UUID.

El body se lee una vez, con limites de bytes, nodos y profundidad; JSON invalido/Infinity se rechaza. Se comprueban version/kind, actor/org/UUID/modelo/accion, mode y coherencia basica de la fila del recibo, incluida desactivacion. Respuesta ausente/invalida nunca produce ok:true. Se normalizan errores mediante codigos y mensajes permitidos: 403 autorizacion, 400 entrada/geometria, 409 conflicto/cuota identificada, 429 rate guard identificado, 503 contrato/dependencia, 500 inesperado y 502 recibo invalido; sin detail/hint/stack/SQL dinamicos. Una respuesta perdida o invalida tras enviar el writer tiene outcome unknown y automatic_retry=false. La RPC no es idempotente: una creacion sin UUID cuya respuesta se pierde exige investigar antes de repetir. No se promete recuperacion automatica del recibo original ni se inventa un historial de operaciones.

## Laboratorio y validacion

Pruebas nuevas en src/test/geofence-write.evolution2b5a.test.js, conservando las expectativas de las 95 pruebas anteriores de bloqueo por defecto/autorizacion. El runner evolution_2b5a_local.py reutiliza los escenarios nativos 2B.4, instala tambien readiness y verifica parada/recuperacion, falta de contrato, ACL y triggers deshabilitados. Los scripts 2B.3/2B.4 y sus suites originales no se modifican.

El harness evolution_2b5a_http_local.mjs ejecuta ambas API reales mediante HTTP loopback y supabase-js, con adaptador de wire a RPC PostgreSQL locales. Datos y Auth sinteticos, no proceso PostgREST ni Auth reales; se intercepta y rechaza cualquier salida remota/Storage o mutacion REST. Se prueban formas de cliente, recibos, persistencia, asignaciones, historial, cuota, geometria y recuperacion sin DML alternativo. PostgreSQL 17.6/PostGIS 3.3.7 en contenedor propio sin red ni puertos; los callbacks de billing/tenant son sinteticos como en 2B.4. No equivale a un piloto autenticado en Vercel/Chrome/Android.

## Resultados

**GO para iniciar Evolution 2B.5B**, sujeto a su autorizacion y ejecucion real en Preview. No es una validacion remota ni cierre de la Fase 2.

- **npm test completo: 7184/7184 en 287 archivos, exit 0**, comando npm test -- --maxWorkers=4 (solo limita concurrencia; no filtros/omisiones). Duracion 765.91 s. Los mensajes de excepciones intencionadas de pruebas de mocks/error boundaries permanecen en el log; no se ocultaron ni desactivaron pruebas.
- **npm run build: exit 0**, 38.07 s. Warnings existentes de oxc/esbuild, Browserslist y tamano/tiempos de chunks, sin fallo de compilacion.
- **173/173 pruebas focalizadas de las API, exit 0**, tres archivos, 8.40 s. Incluye las 95 previas y 78 nuevas; estan incluidas tambien en la suite completa, no son 173 pruebas adicionales al total.
- **124/124 comprobaciones SQL locales, exit 0**, con 2B.3 + 2B.4 + 2B.5A instaladas juntas. Incluye los escenarios nativos previos, paquete incompleto, permisos revocados, exposicion de helper, trigger deshabilitado, recuperacion abortada y recuperacion correcta. No se modificaron las migraciones ni pruebas originales 2B.3/2B.4.
- **20/20 escenarios HTTP locales contra ambas API y las RPC PostgreSQL instaladas**, sin DML REST ni operaciones Storage. Persistencia, recibo, geometria, cuota, asignacion, historial y recuperacion acreditados en datos inventados. Auth y adaptador wire sinteticos: no sustituye el piloto PostgREST/Vercel/Chrome.
- Docker inicial tuvo timeout de arranque; el motor volvio a responder sin reiniciarlo ni modificar contenedores ajenos. Se amplio el tiempo de arranque del runner local y se garantizo su limpieza. El primer harness HTTP confundia un booleano psql con JSON; se corrigio solo el adaptador de pruebas, sin cambiar codigo funcional ni migraciones para superar una expectativa. La ejecucion final es la de estos resultados.

Evidencias: outputs/EVOLUTION_2B5A_NPM_TEST.log, EVOLUTION_2B5A_BUILD.log, EVOLUTION_2B5A_LOCAL_RESULTS.json y EVOLUTION_2B5A_VALIDATION_SUMMARY.json. Los outputs permanecen locales/ignorados; no contienen claves reales ni se publican.

Huellas: 2B.3 `0baf687da3a7a1bc533a93a5515a5d416b3769a56a41cc77891d0cfb4ce04633`; 2B.4 `9db5858b20096dba83029e14f6523fc6ae842c249b1276506d80f24bf1315810`; 2B.5A `695826c220950f7ed36abf4fea23fb8741c641477f05b54fc1038346f0e6e3e4`.

La secuencia exacta esta en [runbook 2B.5B](../EVOLUTION_GEOFENCE_PREVIEW_2B5B_RUNBOOK.md): publicar codigo seguro con gate OFF, instalar los tres SQL en orden, verificar READ ONLY y activar finalmente el mismo commit en Preview. Parada SQL primero si se requiere cerrar un contrato activo; no rollback a un deployment inseguro. Esa secuencia NO se ha ejecutado. Rama preview y HEAD 7d83a714 conservados; sin SQL remoto, reparacion, commit/push/deploy ni Produccion.

## Referencias oficiales consultadas

[RPC JavaScript](https://supabase.com/docs/reference/javascript/rpc), [claves de API y uso backend](https://supabase.com/docs/guides/getting-started/api-keys), [changelog](https://supabase.com/changelog.md). Sin actualizaciones de dependencias ni cambios de facturacion.
