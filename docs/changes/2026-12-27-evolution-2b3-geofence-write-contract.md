# Evolution 2B.3 - Contrato transaccional de escritura de geocercas

## Resultado y alcance

**GO local para el contrato nuevo; NO-GO para habilitar la API o declarar cerrado el endurecimiento global.** Preparado y ejecutado exclusivamente en un contenedor Docker nuevo, sin red ni puertos publicados, con PostgreSQL 17.6 y PostGIS 3.3.7. Datos inventados. No se consulto ni aplico SQL remoto ni se repararon correspondencias; no se hizo commit/push/deploy. Produccion fuera de alcance.

Se conservan los cambios locales de 2B.2 sin alterarlos. Ambas API siguen bloqueando todas sus mutaciones administrativas con HTTP 503/geofence_write_contract_unavailable. Instalar este SQL no elimina ese bloqueo. Las politicas y helpers antiguos, asi como las escrituras directas ajenas al contrato, permanecen pendientes de 2B.4.

## Archivos

- Migracion aditiva: supabase/migrations/20261227204019_evolution_2b3_geofence_write_preview.sql, creada mediante supabase migration new.
- Verificacion de solo lectura: supabase/verification/evolution_2b3_verify.sql.
- Parada y rollback logico: evolution_2b3_stop.sql y evolution_2b3_rollback.sql.
- Retirada fisica opcional, condicionada: evolution_2b3_remove_reviewed.sql.
- Laboratorio: evolution_2b3_local.py, evolution_2b3_fixture.sql y evolution_2b3_abuse_guard_fixture.sql.
- Evidencia detallada local: outputs/EVOLUTION_2B3_LOCAL_RESULTS.json.
- Procedimiento: docs/EVOLUTION_GEOFENCE_WRITE_INSTALL_ROLLBACK.md.

## Contrato

public.write_geofence_authorized(p_org uuid,p_actor uuid,p_model text,p_action text,p_id uuid,p_data jsonb) retorna geofence_write_result version 1. Modelos geofences/geocercas; acciones create/update/delete. No upsert ciego. Create conserva el UUID suministrado, o genera uno si falta; update/delete exigen UUID. No es un contrato de idempotencia ni autoriza reenvios automaticos. La respuesta SQL se convierte en persistencia solo al confirmar la transaccion; no se agrega ninguna confirmacion automatica al frontend.

EXECUTE exclusivo de postgres y service_role, sin PUBLIC/anon/authenticated. SECURITY DEFINER propietario postgres, search_path vacio, tiempos acotados. La credencial de backend puede declarar el actor, pero la futura API debe obtenerlo del contexto autenticado, nunca del body. La RPC comprueba la identidad del canal y no admite que un usuario autenticado o runtime elija p_actor para elevar permisos. El guard privado no es ejecutable ni accesible por service_role directamente.

Dentro de la misma transaccion: organizacion y actor obligatorios; READ COMMITTED obligatorio; bloqueo organizacional, despues filas memberships y org_members para el actor/org; lectura de vigencia y roles tras los bloqueos. Exige organizacion activa/no suspendida, una proyeccion activa de rol coherente con el rol canonico unico owner/admin. La pertenencia de otra org no concede permisos. La estructura y el rol se comprueban antes de procesar campos de negocio.

El orden de filas sigue memberships -> org_members para coordinarse con el puente existente. Revocacion primero: escritor espera y luego rechaza; escritor autorizado primero: revocacion espera su finalizacion y las escrituras posteriores se rechazan. La promesa es transaccional para esta RPC, no para los caminos antiguos aun abiertos. Deadlock/timeout debe fallar, nunca activar un fallback o reintento automatico. Las llamadas de una org se serializan sobre su fila para no sobrepasar el cupo entre concurrentes del contrato.

## Campos, geometria y referencias

Lista explicita de campos por modelo. Campos de identidad, tenant, actor/auditoria, timestamps y bbox no son controlables mediante p_data. El guard protege tambien description, is_default, visible y arrays que no generan una nueva version geometrica. Validacion de tipo JSON, payload maximo 1 MiB y arrays de referencias maximo 1000. Las referencias a personal/asignaciones se bloquean y verifican dentro de la org. Fuente legacy canonica inmutable desde el contrato: no se puede agregar un source_geocerca_id para eludir cuotas o adoptar otra entidad.

Se conservan conversiones y triggers existentes. Polygon/MultiPolygon, huecos y versiones previas comprobados. El JSON geometrico nuevo canonico mantiene coherencia con su otra representacion; los circulos conservan centro/radio y derivan poligono, rechazando coordenadas fuera de rango. Cambiar solo radio en un registro con centro requiere explicitar el centro o geometria para no inferir un tipo historico ambiguo. No se normalizan en masa filas anteriores.

Legacy: mantiene la sincronia por sus triggers originales. Se rechaza adopcion por nombre; update de legacy sin espejo verificable o con discrepancia previa de estado requiere revision y no la corrige automaticamente. No se rellena el mapa auxiliar. Delete es conservador: desactivacion del canonico, o soft-delete del legacy con espejo desactivado. No se borran UUID, asignaciones, mapas o versiones, ni se permite CASCADE desde esta RPC.

Se preservan funciones/ACL anteriores, triggers y RLS; se activan sus controles de cuota originales y se verifica que esten presentes antes de instalar. La reactivacion comprueba tambien capacidad disponible. Los historiales existentes siguen decidiendo actor conocido/desconocido segun su contrato: el nuevo resultado con p_actor no reescribe las versiones ni finge que un JWT service sea un JWT del usuario.

## Pruebas y limites

- **95/95 comprobaciones PostgreSQL nativas, exit 0.** Dos sesiones reales para revocacion en ambos ordenes, revocacion canonica concurrente y ultimo cupo concurrente. Rechazos de actor externo/tracker, org ajena, roles contradictorios, campos administrativos, referencias ajenas, identidad/fuente inmutables, geometrias invalidas, cuotas/rate guard; atomicidad, historia, rollback, consumidores PL/pgSQL/vistas y reinstalacion.
- **95/95 pruebas HTTP afectadas, dos archivos, exit 0**, 8.25 s: frontera 2B.2, lecturas y escrituras aun bloqueadas. Son pruebas distintas a las 95 SQL; no se presentan como suite completa.
- **npm run build: exit 0**, 12.98 s. Warnings de Browserslist/chunks/oxc existentes; sin error de compilacion.
- Primer intento de arranque bloqueado por Docker en starting. Reinicio normal fallo; cierre/reapertura de procesos de Docker Desktop recupero Running, sin borrar contenedores/volumenes anteriores. Todos los contenedores propios de los tests se eliminaron al terminar; sin red ni conexion a Preview.

El laboratorio reutiliza los cuerpos de conversion/captura/versiones existentes de 3D-A/3D-B/3H-A, el core de cuotas de la migracion existente y la definicion del guard de abuso inspeccionada en 2A. Los esquemas de identidad y callbacks/configuracion/log de cuotas son sinteticos, no una copia completa de billing ni un piloto remoto. Las huellas locales verifican que esta migracion no cambia definiciones, ACL ni triggers antiguos. No se ejecuta la suite SQL de reconciliacion ni se afirma validacion Android.

## Siguiente paso

Preparar 2B.4: cerrar RLS y permisos de helpers antiguos junto con consumidores. Validar el contrato contra la estructura real antes de cualquier instalacion autorizada. Esta entrega no habilita API, automatizacion permanente ni escrituras directas seguras a nivel global. Mantener el rollback preferido como revocacion de EXECUTE; no restaurar permisos amplios anteriores.


Migracion final SHA-256: 0baf687da3a7a1bc533a93a5515a5d416b3769a56a41cc77891d0cfb4ce04633. La evidencia corresponde exactamente a este archivo.
