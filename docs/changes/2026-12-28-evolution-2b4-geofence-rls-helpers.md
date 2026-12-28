# Evolution 2B.4 - RLS, helpers y mapa legacy

## Alcance

Implementacion exclusivamente local para Preview `mujwsfhkocsuuahlrssn`, sobre 2B.3. Sin SQL remoto, reparacion de datos, commit, push ni deploy. La API conserva el bloqueo incondicional HTTP 503/geofence_write_contract_unavailable de 2B.2; esta migracion no habilita escrituras desde clientes.

## Cambios preparados

Migracion `supabase/migrations/20261228010813_evolution_2b4_geofence_authorization_preview.sql`. Transaccion unica, timeout de locks de 2 s y de instalacion de 30 s. Precondiciones sobre los cuerpos revisados de 2B.3 y helpers de conversion/sincronia vigentes de 3D-B, propietario y triggers historicos/cuotas/tenant habilitados. Las huellas de definicion toleran solo CR de finales de linea Windows; no se modifica ningun payload historico. Herencia/particiones no revisadas abortan. No se ejecutan writers ni se actualizan filas de negocio durante la instalacion.

1. Reemplaza todas las politicas de geofences, geocercas y geocerca_geofence_map; no deja politicas permisivas como alternativas. RLS y FORCE RLS en las tres tablas, una politica de SELECT por tabla, sin politicas de mutacion.
2. Revoca privilegios de tabla y columna a PUBLIC/anon/authenticated/service_role, incluidos DML, TRUNCATE, TRIGGER y REFERENCES; concede solo SELECT a authenticated/service_role. Revocar la tabla no basta para quitar concesiones de columna independientes: ambas se eliminan.
3. Predicados de lectura con search_path vacio, sin parametro actor: toman auth.uid y el rol autenticado. Org activa/no suspendida, rol unico coherente entre memberships vigente y org_members activo. Owner/admin en una org no eleva su rol tracker en otra. Roles desconocidos, proyecciones contradictorias o revocadas quedan sin acceso.
4. Tracker solo canonicos activos predeterminados o asignados con fechas UTC inclusivas. Conserva active NULL como activo en tracker_assignments; fechas ausentes/expiradas no habilitan acceso. Legacy requiere source_geocerca_id explicito de un canonico elegible, sin inferir identidad por nombre. El mapa requiere ambos extremos en su organizacion y una correspondencia de fuente verificable, ademas de permisos para leerlos. Una fila contaminada/incompleta queda oculta, sin repararla.
5. Las vistas publicas dependientes, incluidas las indirectas, pasan a security_invoker conservando definicion/columnas. Asi el propietario postgres de la vista no elude la RLS base. Las lecturas dependen tambien de los permisos/RLS de las otras tablas consultadas: no se amplian.

## Cierre de escrituras privilegiadas

Eludir RLS mediante un helper SECURITY DEFINER era posible aun quitando DML al cliente. Se incorpora una tabla privada transitoria de capacidades: transaction_id xid8, backend_pid, org_id y actor_id. Sin politicas ni privilegios de cliente/service_role. Solo require_writer, privado al propietario, la crea despues de los bloqueos y comprobaciones de 2B.3. El writer la elimina antes de RETURN; cualquier fallo revierte la capacidad y los cambios en la misma subtransaccion. No hay un GUC controlable por cliente que la pueda acreditar, ni capacidad reutilizable despues del retorno o desde otra conexion/transaccion.

Las tres tablas requieren esa capacidad en guards de fila BEFORE y AFTER, y prohiben TRUNCATE. El control AFTER observa los valores resultantes de otros triggers BEFORE; no se confia en el orden de nombres para impedir redirecciones. Se protegen organizacion, UUID, fuente y extremos del mapa. El tenant se verifica mediante el contrato legacy existente ensure_tenant_id_for_org: no se supone tenant_id=org_id y no se cambia el mapa org/tenant existente. No se crea un backfill.

Se revoca EXECUTE de todas las sobrecargas instaladas del inventario de mutadores antiguos, incluidos sync_geocerca_to_geofence, ensure_default_geofence_for_org, ensure_geofence_for_geocerca, create/insert/upsert/delete legacy, stubs de falso exito, el seed demo, helper de tenant y funciones de cuota/trigger relacionadas. Los wrappers de lectura legacy identificados conservan firma/resultados y pasan a SECURITY INVOKER. No se reescriben globalmente is_org_admin/is_member_of_org usados por otros dominios.

El trigger invocador tg_geofences_after_ensure_default se adapta a SECURITY DEFINER de alcance estrecho, search_path vacio, tabla/evento verificados y capacidad obligatoria. Sus llamadas al helper restringido siguen funcionando bajo el propietario. Los triggers legacy y de cuota/historia mantienen cuerpos, firmas y datos; PostgreSQL no exige EXECUTE al cliente al disparar un trigger ya instalado. El helper ensure_default conserva cuerpo y usa search_path vacio, con referencias public calificadas.

## Consumidores y compatibilidad

- API geofences/geocercas: ninguna activacion o modificacion adicional; continúan los bloqueos de 2B.2.
- TrackerDashboard, Planificacion, mapas y servicios que leen tablas: siguen usando SELECT bajo RLS; acceso asignado/default probado en SQL nativo.
- Puente legacy, seleccion de predeterminada, cuota y capturas de versiones: funcionan dentro del writer y conservan UUID/referencias/historial. No se completan los ocho mapas historicos ausentes ni se corrige el estado discrepante observado en 2A.
- Los CRUD directos antiguos de GeofenceForm/GeocercasV2, GeofenceService y rpc_crear_geocerca, si aun se invocan, fallan cerrados; no se mantienen como puertas alternativas. Su futura adaptacion al writer requiere la fase de integracion API, no reabrir permisos. AdminPersonal/rpc_admin_assign_geocerca era un stub neutro en la inspeccion; queda restringido para evitar aparentar una mutacion autorizada que no existe.
- Las cascadas de borrado de cuenta/organizacion hacia estas tablas sin contexto autorizado tambien quedan bloqueadas. No se autoriza borrado masivo ni se ofrece un bypass de mantenimiento. La RPC conserva soft-delete/desactivacion.
- service_role conserva SELECT confiado y BYPASSRLS para backend; no es una credencial publicable. El guard exige el contrato aun para DML ejecutado por helpers postgres. No protege frente a un DBA que altere funciones/tablas o deshabilite triggers: ese administrador ya controla la base.

## Verificacion, parada y limites

`supabase/verification/evolution_2b4_verify.sql`: READ ONLY, ACL de tabla/columnas, RLS, guards y capacidad privada sin filas. Complementa evolution_2b3_verify.sql. `evolution_2b4_rollback.sql`: parada logica, revoca EXECUTE del writer y conserva RLS endurecida, datos e historia. No restaura politicas inseguras. La retirada fisica de 2B.3 queda bloqueada por los consumidores/objetos de 2B.4; no DROP CASCADE. Una llamada ya iniciada no se cancela revocando EXECUTE; esperar su finalizacion antes de dar la parada por completada.

Reproduccion: `python supabase/verification/evolution_2b3_local.py` (95 originales intactas) y `python supabase/verification/evolution_2b4_local.py` (ambas migraciones juntas). Cada runner crea y elimina su propio contenedor sin red/puertos, imagen cacheada public.ecr.aws/supabase/postgres:17.6.1.063, datos inventados. No admite URL remota. Los esquemas de identidad, configuracion de cuotas, tenant y callbacks son sinteticos; conversion/historia/bridge/core de cuotas reutilizan los cuerpos revisados. El laboratorio no es una copia completa de billing ni certifica todos los clientes existentes o Android.

Los guards nuevos, permisos, cuotas y funciones se prueban con concurrencia nativa: revocacion antes/despues del writer, ultimo cupo concurrente, definer antiguo, permiso de columna, GUC falso, vistas indirectas y salida sin capacidad reutilizable. Datos/filas historicas se comparan antes/despues de instalar y tras rechazos/rollback. Evidencia detallada en outputs/EVOLUTION_2B3_LOCAL_RESULTS.json y outputs/EVOLUTION_2B4_LOCAL_RESULTS.json. La suite completa de la app y la reconciliacion SQL no se vuelven a ejecutar: esta entrega exige las pruebas afectadas.

## Resultado

**GO local para Evolution 2B.4. NO-GO para habilitar escrituras API con esta entrega.**

- **107/107 comprobaciones nativas de ambas migraciones juntas, exit 0**, PostgreSQL 17.6/PostGIS 3.3.7, contenedor sin red ni puertos. Incluye RLS manager/tracker/externo, roles por org, revocaciones/proyecciones, asignacion vigente/expirada/sin fechas, mapa contaminado oculto, vistas directas/indirectas, grants de columna, llamadas helper y definer antiguo, tenant distinto del org, guard final ante redireccion de un trigger, scope no reutilizable, cuotas y revocaciones en dos sesiones reales, parada y retirada fisica bloqueada.
- **95/95 comprobaciones originales 2B.3, exit 0**, ejecutadas de nuevo sin modificar sus pruebas ni migracion.
- **95/95 pruebas HTTP afectadas, 2 archivos, exit 0** (15.86 s): src/test/geofence-authorization.evolution2b2.test.js y src/lib/geofences-handler.test.js. Confirman bloqueo administrativo y ninguna escritura de transporte.
- **npm run build: exit 0**, 24.33 s. Warnings preexistentes de oxc/esbuild, Browserslist, chunks y tiempos de plugins; sin error de compilacion.
- Instalacion, fallos, post-retorno y rollback conservan filas e historial segun huellas locales. No queda ningun scope despues de las llamadas. Contenedores de los runners eliminados al terminar.

Rama preview, HEAD 7d83a714 conservado; no commit/push/deploy. Se mantienen los cambios previos de 2B.2/2B.3. No SQL remoto ni declaracion de Android/Produccion. La comparacion futura con metadatos actuales y una instalacion autorizada son gates separados; no se ha validado este paquete contra filas reales nuevas.

Migracion 2B.3 sin cambios, SHA-256: `0baf687da3a7a1bc533a93a5515a5d416b3769a56a41cc77891d0cfb4ce04633`.

Migracion 2B.4 SHA-256: `9db5858b20096dba83029e14f6523fc6ae842c249b1276506d80f24bf1315810`.

Siguiente paso: revisar/aplicar el paquete conjunto solamente cuando se autorice expresamente en Preview y verificarlo antes de integrar escrituras API. No restablecer rutas directas ni reparar datos para superar un rechazo.
