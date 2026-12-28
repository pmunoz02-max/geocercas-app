# Evolution 2B.5B - Comprobaciones previas reales; activacion detenida

## Decision

**NO-GO para continuar el despliegue/instalacion/activacion completa y el piloto.** Preflight de solo lectura completado parcialmente; se detiene antes del primer commit/push/despliegue o SQL DDL. No se omite el gate de disponibilidad ni se instala SQL fuera de la autorizacion mas reciente.

Dos bloqueos concretos:

1. El usuario autoriza instalar **exclusivamente 2B.3 y 2B.4**. El runbook aprobado, seccion 2 paso 3, exige tambien `20261228012948_evolution_2b5a_geofence_contract_preview.sql`, SHA-256 `695826c220950f7ed36abf4fea23fb8741c641477f05b54fc1038346f0e6e3e4`. Es la funcion de disponibilidad read_geofence_write_contract que consume el codigo nuevo. No existe en Preview. Con solo 2B.3/2B.4, la API nueva responde 503 y no permite el piloto de escritura. Se requiere ampliar expresamente el alcance a ese archivo, no retirar la comprobacion ni inventar un ready.
2. La sesion Vercel CLI disponible devuelve HTTP 403. Se utilizo la sesion ya iniciada de Chrome como alternativa; Vercel solicita verificacion de identidad para revelar SUPABASE_URL de Preview. La ventana de verificacion queda abierta para el usuario. No se intento eludirla ni se revelaron claves. No se verificaron los valores de credenciales backend y host de entorno, por lo que no se considera superado el paso 0 del runbook.

No hay rollback que aplicar: no se instalo ninguna migracion ni se activo el contrato. Los controles/defaults locales siguen preparados; no se afirma que un deployment antiguo conozca el gate nuevo o que se haya deshabilitado su operacion remota.

## Verificaciones realizadas

- Worktree C:/dev/geofield-evolution-preview; rama `preview`, HEAD `7d83a7144b2c19458d6680754da22560faaa47f1`.
- Remoto origin https://github.com/pmunoz02-max/geocercas-app.git. Fetch exclusivamente de preview y divergencia HEAD/origin/preview **0/0**. Ninguna operacion sobre main.
- Conector Supabase get_project confirma ID/ref exactos `mujwsfhkocsuuahlrssn`, nombre pruebatugeo, ACTIVE_HEALTHY, PostgreSQL 17.6.1.063, host db.mujwsfhkocsuuahlrssn.supabase.co. No se consulto ningun proyecto de Produccion.
- Consultas explicitas `BEGIN READ ONLY`/`ROLLBACK`; transaction_read_only=on. No se invoco ninguna RPC mutadora ni apply_migration.
- Writer write_geofence_authorized ausente; tabla privada write_scope ausente; read_geofence_write_contract ausente. postgres conserva BYPASSRLS. Los triggers de puente, tenant, cuotas, abuso e historia listados en las precondiciones estan habilitados.
- Los tres helpers fijados por huella en 2B.4 coinciden: sync_geocerca_to_geofence, ensure_default_geofence_for_org y tg_geofences_after_ensure_default. Las huellas de los tres archivos locales coinciden con el runbook; no se modificaron las migraciones.
- Vercel UI corresponde a Pietro's projects / geocercas-app-v3, sesion pmunoz02-max. Se filtro **Preview** y se confirmo existencia de nombres SUPABASE_URL, SUPABASE_ANON_KEY y SUPABASE_SERVICE_ROLE_KEY, sin revelar valores. Busqueda exacta de GEOFIELD_GEOFENCE_WRITES_ENABLED entre variables del proyecto Preview: No Results Found. No se modificaron variables, secretos, permisos ni deployments. Esto no sustituye verificar valores y posibles variables compartidas antes de desplegar.

## Contadores iniciales - Test Limite Org exclusivamente

Organizacion 5500b0ab-fa37-4232-89ae-31d70ccc56a9: activa, no suspendida.

| Comprobacion | Resultado |
| --- | ---: |
| Geocercas canonicas | 2 |
| Canonicas activas | 1 |
| Legacy | 0 |
| Filas del mapa legacy/canonico | 0 |
| Asignaciones tracker | 0 |
| Versiones geometricas | 2 |
| Versiones de referencias | 2 |
| Geometrias invalidas/vacias/SRID incorrecto | 0 |
| JSON/geom canonica discrepantes | 0 |
| Fuentes legacy no verificables en la org | 0 |
| Extremos del mapa no verificables | 0 |
| Flags legacy contradictorios | 0 |

Huellas iniciales de filas, para comparar tras una futura instalacion autorizada:

- Canonicas: 14ea1893a6fe80821469fa128c939f9c.
- Legacy y mapa vacios: d41d8cd98f00b204e9800998ecf8427e.
- Historial geometrico: 2c1858f5148cb42da4ef0dab4999b32d.
- Historial de referencias: 7b7762d183ff38ea6c92b45aa06fa6d8.

No se consultaron filas de DEMO ni se extrajeron geometrias, posiciones, fotos o identidades personales. Solo metadatos y contadores/huellas de la org del piloto. No se repararon correspondencias, flags ni estados.

## Estado de las etapas

- 0: rama/proyecto/integridad/huellas verificados; falta terminar verificacion Vercel y aclarar alcance SQL.
- 1: no commit/push ni despliegue. No se acredita Vercel Ready ni nuevo SHA desplegado.
- 2: ninguna migracion instalada; no se adelanta SQL antes del despliegue seguro OFF requerido por el runbook.
- 3: no verificaciones postinstalacion, porque no hubo instalacion.
- 4: ninguna activacion.
- 5: piloto no iniciado; no se crearon geocercas ni asignaciones de prueba.
- 6: recuperacion no necesaria al no haberse alterado el servidor.

Evidencia local: outputs/EVOLUTION_2B5B_PREFLIGHT_RESULTS.json. Se reutilizan 7184/7184 pruebas y build exit 0 acreditados en 2B.5A; no se repiten ni se presentan como nuevas pruebas remotas.

## Continuacion necesaria

Autorizar el archivo exacto de disponibilidad 2B.5A ademas de las dos migraciones ya autorizadas, y completar la verificacion de identidad de Vercel. Reanudar despues desde las comprobaciones pendientes del paso 0; mantener el orden codigo seguro OFF -> SQL -> verificaciones -> activacion -> piloto. No promover a Produccion, no tocar main ni DEMO. No se cambia el contrato para esquivar la falta de autorizacion.
