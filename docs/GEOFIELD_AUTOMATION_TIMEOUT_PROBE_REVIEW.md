# Prueba acotada de cancelación por timeout

4 de diciembre de 2026. Piloto exacto autorizado y completado en Preview `mujwsfhkocsuuahlrssn`. Las instrucciones de preparación siguientes se conservan como diseño histórico y no autorizan repetir el START.

## Resultado real y cierre

Inicio a las 08:18:57.542782 America/Guayaquil, slot 08:19:00 y plazo 08:21:57. Probe job9/run6523: failed por statement_timeout, desde 08:19:00.028557 hasta 08:19:15.032344, duración 15.003,787 ms. La espera prevista de 20s fue cancelada y el marcador transaccional permanece vacío. El auxiliar job10 cerró ambos jobs a las 08:19:18.140503; no se necesitó STOP manual. Programador de negocio válido/inactivo, seis ticks y cero ciclos running.

Doce comprobaciones de cierre satisfactorias: hashes/conteos de trece tablas de negocio, definiciones de funciones y metadatos de todos los jobs anteriores intactos; comandos de prueba coincidentes; RLS y ausencia de acceso de clientes a las dos tablas nuevas. Advisors muestran dos INFO RLS sin políticas para estas tablas privadas, esperado por diseño con permisos revocados; no se afirma ausencia global de avisos del proyecto. [Explicación del advisor](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy).

Evidencia local: `outputs/GEOFIELD_AUTOMATION_TIMEOUT_PROBE_COMPLETED.json`, con baseline, resultado y doce comprobaciones. START SHA256 `ffd6eb42e1d852f7e4d0c3e820f4699558db17c95428e18388f5358aea22769d`; STOP `90bb3bbc3c46303563f34f8c6568103c94b53541ef7806ccb16223fcaf8ca21b`. Config, marcador vacío, ambos jobs inactivos y su historial se conservan. Production sin cambios; no despacho, informes ni delegación.

Queda acreditada la cancelación de una sentencia de infraestructura real bajo la configuración ensayada. No se ejercitó `run_tick` ni todas sus rutas de cancelación. El corte concurrente y la activación sostenida siguen siendo alcances separados.

## Alcance revisable

`supabase/preview-releases/automation-timeout-probe/start.sql` crea dos tablas privadas nuevas (`timeout_probe_config`, `timeout_probe_marker`) dentro del esquema existente del disparador, con RLS y sin acceso para anon/authenticated/service_role. Registra una ventana y dos nuevos jobs, nunca el job principal. No añade RPC, permisos de ejecución, delegación o funciones SECURITY DEFINER. No requiere aumentar privilegios del rol postgres.

El inicio exige identidad postgres y base postgres, scheduler de negocio instalado/válido/inactivo, controles/admisiones/políticas cerrados, sin delegado y sin ciclo running. Rechaza replay o colisiones en lugar de reutilizar un piloto viejo. Ventana máxima de tres minutos; todas las creaciones y activaciones se confirman en la misma transacción o se revierten.

- `geofield-preview-timeout-probe-v1`: cron por minuto con statement_timeout=15s y lock_timeout=2s. Solo una franja elegible, el siguiente minuto de servidor y comienzo antes de sus primeros 25 segundos. Inserta un marcador sintético y espera 20s. La cancelación debe revertir el marcador. Un inicio demasiado tardío omite la espera: no se interpreta como prueba aprobada.
- `geofield-preview-timeout-stop-v1`: comprueba cada cinco segundos un intento finalizado o el plazo máximo y desactiva ambos jobs de prueba. No termina sesiones ajenas ni cambia el programador de negocio.

La ventana evita nuevas esperas después del minuto objetivo aunque falle la parada auxiliar; un job residual puede seguir despertando sin la espera hasta desactivarlo manualmente. La parada auxiliar depende del mismo pg_cron: no se promete cierre independiente ante caída de la base o del scheduler. La supervisión debe confirmar ambos jobs inactivos y usar el STOP de recuperación si hace falta.

`stop.sql` desactiva únicamente los IDs registrados que coinciden con nombres, rol, base y huellas de comando. Es repetible; falla ante metadatos divergentes. No borra jobs, historial ni tablas. Conserva config y marcador vacío como evidencia. Una parada no garantiza cancelar una sentencia ya en curso; el timeout de la sesión sigue siendo la barrera temporal del probe.

`observe.sql` es de solo lectura: muestra estado, ventana, número de marcadores, intentos y clasificación de timeout, sin mensajes crudos. El criterio positivo es un único intento failed con mensaje clasificado statement_timeout, tiempo cercano a 15s, cero marcadores y ambos jobs inactivos. Cotejar además baseline de controles, ticks, ciclos y job principal antes/después. Otros fallos o demora fuera del rango se registran como inconclusos, sin reinicio automático.

## Límites

La prueba valida cancelación de una sentencia de infraestructura independiente y rollback transaccional de su marcador; no estresa ni ejecuta `run_tick`, no demuestra todas las rutas de timeout del coordinador, no certifica corte concurrente y no habilita operación sostenida. El diagnóstico web solo recoge el job principal, por lo que no mostrará este fallo esperado del job separado como fallo funcional de la organización.

No se tocan journal inmutable, posiciones, fuentes, materializaciones, archivos, políticas ni otras organizaciones. El archivo de candidatos anterior quedó confirmado como lote vacío y no autoriza purga; su evidencia sensible permanece únicamente en outputs y no acompaña esta revisión de código.

## Validación y ejecución futura

Prueba local de pg_cron real en contenedor network=none: instalación transaccional, acceso denegado a tres roles, replay rechazado, ejecución/cancelación a 15s, rollback del marcador, parada automática y recuperación manual repetida. Baseline de ticks, ciclos, settings, control y metadatos del principal debe permanecer idéntico. Resultado exacto y duración en `outputs/GEOFIELD_AUTOMATION_TIMEOUT_PROBE_LOCAL.json`. Es evidencia local, no Preview.

Lectura previa de Preview 08:15:13 America/Guayaquil (13:15:13 UTC): job principal válido/inactivo, control16 apagado, sin admisiones/delegación/ciclos running; los dos jobs y tablas del probe todavía no existen. Repetir preflight antes de ejecutar, porque el estado puede cambiar.

Para el piloto real se requiere autorización específica del START exacto y STOP de recuperación únicamente en Preview `mujwsfhkocsuuahlrssn`, con creación de dos tablas privadas y activación temporal de dos jobs. Observar hasta cierre o plazo, recuperar parada si hace falta, preservar evidencia y verificar cero cambios de negocio. No ejecutar ni activar nada en Production.

Fuente de referencia: [Supabase, timeouts](https://supabase.com/docs/guides/database/postgres/timeouts). Changelog revisado sin actualización de SDK, CLI o extensiones en esta entrega.
