# 7L-F-D — Instalación inicialmente inactiva

2026-12-03, America/Guayaquil. SQL exacto autorizado y aplicado exclusivamente en Supabase Preview `mujwsfhkocsuuahlrssn`, migración20261203223925. Programador instalado inactivo y piloto autenticado de lectura aprobado. No concede delegación, habilita controles, activa trabajos ni materializa programaciones en Preview.

## Cambio concreto

Crear el único trabajo reservado `geofield-preview-materialize-v1` mediante `cron.schedule_in_database`, con `active=false` desde su creación y dentro de una transacción serializable. El parámetro username es NULL para usar el instalador actual postgres; pasar explícitamente otro usuario exige superusuario en pg_cron, incluso si el nombre coincide. Se comprueba que el trabajo resultante pertenece a postgres y a la base postgres.

Comando fijo por minuto, sin HTTP ni secretos:

```sql
SET statement_timeout='15s'; SET lock_timeout='2s'; SET geofield.project_ref='mujwsfhkocsuuahlrssn'; SELECT operation_automation_trigger_private.run_tick();
```

No se ejecuta ese comando durante la instalación. La programación queda inactiva y los controles globales/de organización continúan apagados. No se inicializan registros de control ni se cambian las delegaciones existentes. No se altera el trabajo `hardware-pilot-retention-preview` ni ningún otro job.

La instalación rechaza dependencias con huellas distintas, controles activos, ciclos running, un job de ese nombre con configuración distinta, un job activo o historial de ejecución previo. Una repetición exacta e inactiva conserva el identificador y no hace upsert. La transacción serializable detecta un escritor concurrente de infraestructura; no se usa un bloqueo de escritura sobre cron.job porque el rol postgres de Supabase solo tiene SELECT directo.

## Lectura y permisos

Se sustituye únicamente el helper privado `scheduler_state()`. Conserva su contrato de tres booleanos y todos sus permisos. Verifica además host localhost, puerto de esta instancia, base de metadatos, transporte libpq, log_run y versión pg_cron1.6.4. Los recibos históricos permanecen intactos. No añade RPC, permisos, roles ni rutas web. La interfaz 7L-F-C ya distingue instalado/activo/configuración válida/autorizado.

Antes de aplicar, confirmar proyecto Preview y SHA256 del archivo exacto. Después: script de verificación solo lectura, comparación de jobs ajenos y datos de dominio, asesores de seguridad y piloto autenticado de estado. Resultado esperado: instalado Sí, activo No, configuración válida Sí, autorización No, historial vacío. La instalación se detiene si cambian la extensión o las condiciones revisadas; no las actualiza automáticamente.

## Reversión

`rollback.sql` es un archivo separado y requiere su propia autorización. Solo elimina el job reservado mediante cron.unschedule después de comprobar configuración exacta, inactividad, controles apagados y ausencia de ejecuciones. Restaura exactamente el helper de C. Conserva datos, auditoría y jobs ajenos. Si hubo una ejecución real, rechaza la reversión automática para revisar primero su historia; no borra cron.job_run_details.

## Evidencia y límites

El arnés local usa pg_cron1.6.4 real y PostgreSQL17.6 de la imagen Supabase ya disponible, con red none y sin puertos publicados. Usa datos sintéticos y prueba instalación/repetición, conflictos, concurrencia con un escritor independiente, permisos API, rol postgres limitado, reversión, lectura compatible, identidad real local y cancelación por timeout. Los probes activos y el despertar del runner se ejecutan SOLO en ese contenedor y no forman parte del SQL autorizado. El contenedor se detiene al terminar.

Un job inactivo permite verificar su configuración, pero no prueba una sesión del scheduler en Preview. La identidad efectiva, los timeouts y el resultado de una ejecución real de Preview siguen pendientes de un piloto autorizado por separado. No presentar la evidencia local como certificación remota.

Siguiente puerta tras instalar y revisar: autorización específica de activación temporal, controles y delegación acotada. Primero página vacía; después candidata, fallo/recuperación y corte. Mantener máximo30 minutos, dos ciclos y una materialización total; el despacho y la generación de informes siguen separados.

## Fuentes revisadas

- [Supabase Cron quickstart](https://supabase.com/docs/guides/cron/quickstart): APIs de instalación, activación separada e historial persistente.
- [pg_cron](https://github.com/citusdata/pg_cron): schedule_in_database admite active=false en la creación.
- [Implementación oficial de pg_cron](https://github.com/citusdata/pg_cron/blob/main/src/job_metadata.c): autorización de username y upsert por nombre/usuario.
- [PostgreSQL17 statement_timeout](https://www.postgresql.org/docs/17/runtime-config-client.html): el límite se aplica a cada sentencia del mensaje simple.
- [Changelog Supabase](https://supabase.com/changelog.md): revisado; sin actualización de extensión/SDK/CLI en esta entrega. El acceso directo de escritura a cron.job está restringido; se usan las funciones de la extensión.

## Resultado local final

57 controles SQL aprobados, cero fallos. Contratos compartidos status/history/policy aprobados con Node24.12.0. pg_cron real produjo un despertar del comando exacto por minuto, con controles apagados y cero ticks/ciclos de dominio. Probe de identidad postgres y límites15000ms/2000ms; probe pg_sleep cancelado por statement_timeout y escritura revertida. Es evidencia local sin red, no ejecución en Preview.

SHA256 del archivo exacto: dcacd2232750c96df50d69cee4dd1ed8c78461e2c5bdaeae235af5c227eaa647. Evidencia y SQL revisable en outputs/GEOFIELD_AUTOMATION_STAGE7LFD_REVIEW.sql, _SQL_TESTS.json, _LOCAL_RUNTIME.json y _REVIEW.json del workspace.

Lectura remota22:35:31Z: reservado ausente; cinco tablas privadas vacías; política14 apagada sin delegado; cero running. Se conserva el trabajo hardware-pilot-retention-preview id1 activo con command_md5 efb076724e735bc5c85fd91f04326e89. No se ejecutaron escrituras remotas.

## Aplicación remota y cierre

El3 de diciembre de2026 se aplicó el archivo exacto autorizado, SHA256 dcacd2232750c96df50d69cee4dd1ed8c78461e2c5bdaeae235af5c227eaa647, con migración20261203223925_automation_stage7lfd_preview. Job reservado id2, cada minuto, usuario/base postgres, localhost5432, active=false. Cero entradas cron.job_run_details y cero ticks de dominio. Los controles siguen sin inicializarse y la política14 deshabilitada sin delegado.

Verificación SQL posterior aprobada; nueve intentos reales de acceso API a helper/runner/alter_job denegados, dentro de transacción read-only revertida. Sin nuevos avisos de seguridad. Las once tablas de dominio/control verificadas conservan recuentos y hashes exactos, así como las funciones ajenas al único helper sustituido (digest243dcc48cad9912a751301dfbe532b8e). El job de mantenimiento id1 sigue intacto.

Chrome con sesión propietaria en Test Limite Org: lectura17:42:12 y corte de historial17:42:20 America/Guayaquil. Programador instalado Sí, activo No, configuración válida Sí; permiso global/admisión/delegación/presupuesto/entrada No. Historial vacío. No se ejecutó trabajo ni se otorgó delegación. Evidencia detallada: outputs/GEOFIELD_AUTOMATION_STAGE7LFD_APPLIED.json del workspace.

7L-F-D cierra instalación inactiva y verificación de metadatos. Sigue pendiente demostrar identidad y tiempos de una sesión real del scheduler EN PREVIEW, lo que exige activación temporal separadamente autorizada. La prueba local no la sustituye. Siguiente: preparar un piloto acotado empezando por página vacía; conservar las puertas del plan, sin despacho ni informes.

2026-12-03 — Piloto real de infraestructura autorizado/completado: cron2 succeeded una vez17:54:00 America/Guayaquil,27.384ms; cierre automático job3 a17:54:02, ambos inactivos. Precondiciones de identidad/contexto/límites aceptadas por runner intacto; sin prueba de cancelación por timeout en Preview ni ejecución del coordinador de negocio. Cero ticks/delegación/admisiones/controles; hashes de13 tablas y funciones conservados, sin avisos nuevos. Piloto web owner confirma estado cerrado e historial vacío. Evidencia GEOFIELD_AUTOMATION_STAGE7LF_PILOT_INFRA_COMPLETED.json. Siguiente puerta: preparar página vacía del coordinador con delegación temporal específicamente autorizada.
