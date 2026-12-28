# Evolution 2B.4 - Procedimiento preparado; no ejecutado remotamente

Destino permitido futuro: exclusivamente Preview mujwsfhkocsuuahlrssn, con autorizacion nueva para los archivos concretos. No ejecutar ahora. Un GUC/current_database() no acredita la identidad del proyecto; verificar host y proyecto conectado antes de cualquier sesion remota. Produccion intocable.

## Instalacion futura

1. Mantener las escrituras API bloqueadas y sin otras mutaciones/DDL concurrentes durante la instalacion. Revisar inventario de helpers, triggers, vistas y grants contra la estructura actual, incluidos consumidores directos antiguos que quedaran cerrados. Acreditar tenant y permisos base de las vistas. No reparar datos ni correspondencias como parte de este paso.
2. Verificar SHA-256 de ambas migraciones contra los informes. Si 2B.3 aun no esta instalado, aplicar solo su archivo revisado 20261227204019_evolution_2b3_geofence_write_preview.sql; verificar con evolution_2b3_verify.sql. No ejecutar fixtures ni runners en remoto.
3. Aplicar 20261228010813_evolution_2b4_geofence_authorization_preview.sql como una sola transaccion. Las precondiciones comparan las definiciones revisadas y triggers; un timeout o divergencia aborta, sin quitar comprobaciones ni restaurar rutas antiguas. La migracion toma locks exclusivos breves sobre las tres tablas, no actualiza registros de negocio.
4. Ejecutar evolution_2b3_verify.sql y evolution_2b4_verify.sql (READ ONLY). Acreditar que solo quedan las tres politicas de lectura nuevas, sin grants de escritura de tabla/columna, helpers privados no invocables y ningun scope persistente.
5. Contrastar huellas de geometrias, UUID, mapas e historia con el estado anterior. No llamar al writer sobre datos reales para validar una instalacion sin piloto autorizado. No activar API hasta su integracion y gate independientes.

## Rollback seguro

Usar supabase/verification/evolution_2b4_rollback.sql: solo revoca ejecucion del writer, preserva RLS/guards y lectura autorizada. Esperar llamadas ya iniciadas y verificar ausencia de scopes persistentes; no afirmar cancelacion de transacciones ya en marcha. Ejecutar evolution_2b4_verify.sql, que admite el writer detenido. Confirmar ademas que service_role ya no tiene EXECUTE del writer. Ante fallo de instalacion, la transaccion revierte integramente; si 2B.3 se instalo en el paso anterior, detenerlo tambien con su rollback logico.

No restaurar las politicas permisivas ni los permisos antiguos. No retirar automaticamente esquema privado ni triggers; la retirada fisica 2B.3 detecta estos consumidores y aborta. Si se requiere deshacer estructura, preparar antes un contrato de seguridad sustituto y revisar clientes, SQL dinamico y consumidores externos; no es parte de este rollback. No DROP CASCADE. La reinstalacion de 2B.4 aborta si ya existe: no sirve como reactivacion accidental tras una parada.

## Laboratorio

python supabase/verification/evolution_2b3_local.py

python supabase/verification/evolution_2b4_local.py

Solo Docker local con imagen previamente disponible. Ambos crean contenedores propios sin red ni puertos y los eliminan al finalizar. Resultados y hashes en outputs/EVOLUTION_2B3_LOCAL_RESULTS.json y outputs/EVOLUTION_2B4_LOCAL_RESULTS.json. No contiene credenciales ni admite un destino externo.
