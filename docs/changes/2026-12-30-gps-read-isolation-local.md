> Actualizacion: validacion nativa resuelta con PostgreSQL 17.12/PostGIS en WSL, 9/9 comprobaciones, sin repetir las 80 anteriores. [Evidencias](2026-12-30-gps-read-isolation-native.md). Se sustituye el bloqueo nativo indicado abajo; la instalacion remota sigue sin ejecutarse.

# P5-TRACKER-01 - aislamiento de lectura GPS, correccion local

## Resultado

Correccion SQL preparada y validada en PostgreSQL 17.5 embebido (PGlite): 52/52 comprobaciones, exit 0. Compatibilidad de lector/API: 28/28 Vitest, exit 0. NO instalada ni publicada. SQL remoto, cambios de datos, commit, push, deploy, Produccion/main/DEMO: ninguno. No se consultaron coordenadas ajenas.

La ejecucion nativa en Docker sigue pendiente: tras los avisos del usuario se reintento el contenedor aislado; docker run agoto 25 segundos y su retirada agoto 15 segundos. No se declara PostgreSQL 17.6 nativo aprobado. El motor embebido ejecuta SQL/roles/RLS reales, no un modelo JavaScript de permisos, pero no sustituye la comprobacion nativa/PostgREST requerida antes de instalar. Dependencia temporal @electric-sql/pglite@0.3.14 bajo outputs, sin cambiar package.json/lock de la app.

## Causa identificada y limites de inspeccion

La copia local structure-only de Preview, recogida el 2026-12-19 en GEOFIELD_REAL_SCHEMA_LAB, contiene en tracker_positions:

- RLS activa y SELECT para authenticated.
- tp_select_own, PERMISSIVE, auth.uid() = user_id.
- tp_select_org_members, PERMISSIVE, EXISTS memberships m WHERE m.user_id=auth.uid() AND m.org_id=tracker_positions.org_id.

Las politicas permisivas se combinan con OR. La segunda permite leer todos los actores de la org por una membresia, sin rol administrativo, revocacion ni comprobacion de org activa. La primera no funciona como restriccion. Ese contrato reproduce exactamente el acceso ajeno observado en Chrome y fue reproducido antes de corregirlo en el laboratorio.

No se ejecuta SQL remoto por instruccion del usuario. Por tanto, se identifica la causa SQL en la estructura disponible y el defecto efectivo probado, pero no se afirma que el nombre/definicion desplegados hoy hayan sido releidos. gps_read_isolation_preflight.sql recoge solo metadatos y queda preparado, no ejecutado. Su contraste es obligatorio antes de instalar; si difiere, detener y adaptar el paquete, nunca instalar a ciegas.

## Inventario real reutilizado

Ocho fuentes: tracker_positions, positions, tracker_latest, tracker_logs, tracker_locations, tracker_positions_legacy, tracker_geofence_events y hardware_observations. Se conservan columnas, UUID, geometria, datos y timestamps. Logs tiene org_id/tenant_id y user_id text; locations identifica al actor mediante tracker_id; legacy carece de org_id pero tiene FK geocerca_id -> geofences(id). No se infieren organizaciones por nombre, geometria o coincidencia de usuario. FK legacy nula no permite autorizar una org inventada.

El snapshot incluye vistas v_tracker_dashboard, v_tracking_coverage_preview, v_tracking_live_health y dependientes de costos/benchmarking. La migracion recorre dependencias reales de vistas, incluidas anidadas, y aplica security_invoker para que el propietario de una vista no eluda RLS. Ante una vista materializada o dependencia DEMO aborta, sin modificarla. Otras tablas de joins conservan su propia autorizacion; no se les conceden permisos adicionales para hacer funcionar un join.

Lectores get_tracker_route_positions_preview, hardware_latest_preview y calculos de costos son invoker en el inventario: heredan las restricciones. read_gps_observed_attribution/read_gps_attribution_page y el lector 4B son definer con contrato administrativo y EXECUTE solo postgres/service_role; se conservan sus contratos. La instalacion aborta ante un lector definer expuesto de las familias read/get/calculate/hardware_latest/rpc_read que referencie las fuentes GPS. No se convierten automaticamente RPC privilegiadas a invoker ni se revocan helpers de triggers indiscriminadamente.

Los helpers mutadores/trigger no equivalen a lectores publicos de posiciones: no se cambian sus cuerpos ni el flujo de ingesta. No se modifican funciones DEMO. Las dependencias indirectas PL/pgSQL o SQL dinamico no son totalmente demostrables por coincidencia textual/catalogo: el preflight de metadatos y el inventario de consumidores son condiciones de instalacion, no una promesa de deteccion universal.

## SQL definitivo local

[Instalacion](../../supabase/migrations/20261230131000_gps_read_isolation_preview.sql), [preflight de metadatos](../../supabase/verification/gps_read_isolation_preflight.sql), [parada/rollback seguro](../../supabase/verification/gps_read_isolation_stop.sql).

1. Operador postgres, proyecto exacto mujwsfhkocsuuahlrssn y GUC geofield.preview_project_ref. Exige 3B/lifecycle deshabilitados y namespace limpio. No cambia su estado.
2. Helpers privados STABLE SECURITY DEFINER con search_path vacio, owner postgres. auth.uid() es la identidad, nunca un actor del cuerpo. Organizacion active=true/suspended=false y doble membresia vigente/coherente en memberships y org_members.
3. Tracker: solo su UUID en org autorizada. Admin/owner: filas de esa organizacion autorizada. Ser admin en una org no convierte el rol tracker de otra en administrador. Roles desconocidos, revocados y ambiguedad: denegar.
4. Politica SELECT AS RESTRICTIVE TO PUBLIC en las ocho fuentes: barrera AND que ninguna politica permisiva existente/futura puede ampliar. Politica permisiva adicional limitada al mismo predicado conserva lectura propia/administrativa cuando el grant ya existe. Sin nuevos grants de tabla a clientes.
5. RLS activa/forzada, SELECT de anon/PUBLIC retirado. Service_role conserva el acceso interno confiable: las API deben seguir derivando actor del token y las RPC privilegiadas comprobarlo. No se afirma que RLS limite un service_role BYPASSRLS o a postgres malicioso.
6. Logs admite tenant_id cuando org_id esta ausente, pero rechaza alias contradictorios. UUID text se compara por tipo PostgreSQL. Legacy usa exclusivamente su FK explicita, sin filtrar por geocerca actualmente activa y perder historia. Hardware sin propietario humano verificable permanece administrativo; no se equipara tracker_id de un activo a auth.uid().

## Impacto y rollback

Sin UPDATE/DELETE de posiciones, recibos, historia, marcas antirreintentos o asignaciones. No modifica funciones de escritura, consentimiento, privacidad de insercion, 3B, retencion, archivo, tarifas, Dodo o Paddle. Las lecturas propias fuera de una organizacion vigente autorizada dejan de estar disponibles; es revocacion de acceso, no perdida de historia. Vistas invoker pueden revelar grants insuficientes en otros joins: fallar seguro y ajustar solo un consumidor legitimo demostrado, no restaurar el bypass.

La transaccion de instalacion revierte entera ante una precondicion/error; no usar DROP CASCADE. Despues de instalar, el rollback operativo revoca SELECT de tablas y columnas de clientes sobre las fuentes protegidas y mantiene la barrera RLS. Las vistas invoker quedan igualmente detenidas; el lector administrativo 4B por servicio conserva su contrato. Puede reducir disponibilidad de mapas legacy durante recuperacion. No restablece tp_select_org_members como autoridad unica, no desactiva RLS ni toca datos.

No se ofrece una desinstalacion que reabra la exposicion. Si se requiere retirar fisicamente helpers/namespace, hace falta una politica sustituta igualmente segura y revisar consumidores antes de DROP RESTRICT.

## Pruebas y reproduccion

Resultado saneado: [52 comprobaciones SQL](../verification/GPS_READ_ISOLATION_LOCAL_RESULTS.json); [inventario de metadatos](../verification/GPS_READ_ISOLATION_INVENTORY.json). Datos sinteticos sin coordenadas reales. Incluye reproduccion del fallo, ocho stores, anon/tracker/admin, roles multiples por org, revocacion de ambas membresias, org suspendida/inactiva, roles contradictorios/desconocidos, UUID text, tenant-only/contradictorio, vistas anidadas, RPC invoker y el cuerpo original de read_tracking_latest_preview. Comprueba 4B administrativo, rechazo de tracker/otra org, originales intactos, bloqueo de definer inseguro y parada segura incluso con grants de columna.

Comando nativo preparado: python supabase/verification/gps_read_isolation_local.py (imagen local public.ecr.aws/supabase/postgres:17.6.1.063, red none, sin puertos, datos tmpfs). Fue bloqueado por Docker; no se cuenta como aprobado. Alternativa realmente ejecutada: npm install --prefix outputs/gps-read-pglite --no-save --package-lock=false @electric-sql/pglite@0.3.14; python supabase/verification/gps_read_isolation_local.py --pglite.

Vitest focalizado: src/test/phase5-local.test.js y src/test/gps-lifecycle-latest-reader.test.js, 28/28. No se repite build de frontend sin cambios de codigo de producto: se conserva el build exit 0 del bloque publicado.

## Decision

GO de preparacion y validacion SQL embebida local. NO-GO de instalacion/cierre remoto hasta completar prueba nativa y contrastar metadatos actuales por el preflight autorizado. La exposicion real sigue sin corregir en Preview porque esta tarea prohibe SQL remoto; el primer bloque de Fase 5 permanece sin certificacion integral. No es necesario repetir las verificaciones administrativas previas.
