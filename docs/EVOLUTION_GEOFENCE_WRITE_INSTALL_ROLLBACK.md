# Evolution 2B.3 - Instalacion y recuperacion (preparado; NO ejecutado remotamente)

> Actualizacion 2B.4: el procedimiento conjunto y las nuevas restricciones se describen en [RLS e instalacion/parada](EVOLUTION_GEOFENCE_RLS_INSTALL_ROLLBACK.md). Tras instalar 2B.4 no retirar objetos 2B.3 ni restaurar permisos antiguos; usar parada logica. Este documento conserva el hito original.

## Condiciones

Destino unico futuro: Supabase Preview mujwsfhkocsuuahlrssn. La identidad del proyecto se verifica mediante el conector/host antes de usar SQL; current_database() no acredita el proyecto. No usar un GUC de cliente como prueba de identidad del servidor. Esta preparacion no autoriza la instalacion. API debe permanecer bloqueada en 2B.2; no hay variable que habilite el writer.

## Antes de instalar

1. Verificar proyecto exacto y autorizacion para el archivo concreto. Contrastar metadatos de 2A con los actuales; abortar ante divergencias no revisadas de geometria, cuotas, puentes o historia.
2. Verificar migracion, firmas, roles y SHA-256 publicado en el informe. No ejecutar fixture.sql, abuse_guard_fixture.sql o el runner en un servidor remoto.
3. Acreditar que ambos triggers historicos y los guards de cuotas/abuso estan habilitados. La migracion agrega schema privado y dos funciones; no modifica tablas, RLS o helpers existentes ni ejecuta escrituras sobre geocercas.

## Instalacion futura

Aplicar unicamente supabase/migrations/20261227204019_evolution_2b3_geofence_write_preview.sql en una transaccion. Si falla, no continuar con otros scripts ni intentar reparar filas. Verificar con evolution_2b3_verify.sql (READ ONLY). Confirmar fuente/ACL/configuracion de los objetos nuevos y que funciones, permisos y triggers previos permanezcan iguales. No activar las API ni llamar al writer sobre registros reales para comprobar la instalacion sin un piloto autorizado.

## Recuperacion preferida

Ejecutar evolution_2b3_rollback.sql, equivalente a la parada evolution_2b3_stop.sql: revoca ejecucion del entrypoint a service_role y a roles publicos, conserva objetos, datos e historia. No reabre las politicas antiguas ni detiene las consultas autorizadas existentes. Una llamada ya iniciada no se cancela por revocar EXECUTE; coordinar la parada y esperar su finalizacion antes de considerar retirada fisica.

## Retirada fisica opcional

Solo tras inventariar consumidores SQL, PL/pgSQL, vistas, jobs y clientes externos, sin llamadas activas y con API detenida. evolution_2b3_remove_reviewed.sql exige la declaracion administrativa SET geofield.rollback_inventory_verified='yes' en esa conexion; es un reconocimiento operativo, no una comprobacion automatica de seguridad. Sin inventario completo, NO-GO: usar la parada preferida.

El script busca dependencias declaradas y referencias textuales en rutinas y aborta ante consumidores/objetos desconocidos. Usa DROP RESTRICT y una transaccion, nunca CASCADE. No puede detectar con certeza nombres construidos por SQL dinamico, consumidores externos o creaciones concurrentes posteriores a la inspeccion. Mantener esos cambios suspendidos durante la retirada; ante duda no retirar objetos. La reinstalacion posterior se probo localmente sin cambiar datos.

## Reproduccion local

Con Docker Running y la imagen instalada public.ecr.aws/supabase/postgres:17.6.1.063: ejecutar python supabase/verification/evolution_2b3_local.py. Crea un contenedor nuevo sin red/puertos, usa datos inventados y lo elimina al terminar. No acepta URL remota ni credenciales. Resultados: outputs/EVOLUTION_2B3_LOCAL_RESULTS.json. La API se comprueba aparte con las dos suites de autorizacion 2B.2 y build.
