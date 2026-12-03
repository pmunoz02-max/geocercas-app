# Piloto 7L-F — Primer despertar real, sin trabajo de negocio

2026-12-03, America/Guayaquil. EJECUTADO Y CERRADO AUTOMÁTICAMENTE EN PREVIEW. Proyecto exclusivo mujwsfhkocsuuahlrssn. La instalación inactiva7L-F-D ya está aplicada; esta autorización será independiente de su instalación.

## Alcance de esta primera puerta

Activar temporalmente el trabajo reservado `geofield-preview-materialize-v1` con el comando exacto instalado. Mantener sin filas el control global y las admisiones; mantener políticas apagadas y sin delegado. No modificar reglas, programaciones, informes, destinatarios ni permisos. Un resultado correcto de esta puerta es una ejecución de infraestructura y cero ticks/ciclos de dominio. No equivale a completar una página vacía del coordinador.

El runner revisado exige current_user y session_user postgres, contexto del proyecto y límites de entrada no nulos de hasta15s/2s antes de la salida por control deshabilitado. Su comando fijo los establece en15s/2s. Un resultado succeeded, con la misma huella de función y controles vacíos, acredita que esas precondiciones fueron aceptadas por una sesión real de pg_cron. No demuestra carga máxima ni cancelación real por timeout en Preview; esa cancelación solo está probada localmente. cron.job_run_details informa el éxito SQL, no el JSON devuelto por SELECT ni éxito funcional del coordinador.

## Inicio y cierre

`activate-infrastructure.sql` usa transacción serializable y verifica instalación exacta/inactiva, cero historial previo del reservado, control/admisiones/ticks vacíos, políticas sin habilitación ni delegado y ningún ciclo running. Rechaza cualquier job previo con el nombre del cierre. No hace upsert sobre trabajos ajenos. No añade funciones, tablas, roles o grants.

Crea un job auxiliar `geofield-preview-materialize-pilot-stop-v1`, inicialmente inactivo, con comprobación cada5 segundos. Guarda en su comando durable la fecha de inicio y un plazo de tres minutos calculados por PostgreSQL. Activa ambos trabajos en la misma transacción. El auxiliar pone ambos inactive al detectar cualquier intento finalizado del reservado, incluido un fallo, o al alcanzar el plazo. No cambia el comando ni la frecuencia por minuto del reservado.

El cierre por plazo requiere que el scheduler siga disponible y ejecute su comprobación: no es una garantía de tiempo de pared durante una caída de infraestructura. La protección de negocio es independiente y permanece cerrada por control global ausente y delegaciones apagadas. Durante el piloto se supervisa el historial; cualquier fallo de cierre requiere el script de parada. No dejar el piloto sin seguimiento.

`stop-infrastructure.sql` pone inactive únicamente los dos nombres reservados, con usuario/base postgres. Es repetible y no borra historia. Los dos jobs quedan instalados e inactivos para conservar evidencia; retirarlos requiere otra decisión. No se programa limpieza de auditoría.

Ante respuesta perdida del inicio, ejecutar `observe-infrastructure.sql`, no repetir la activación. La existencia del auxiliar o un historial previo obligan a recuperación. Observar cada pocos segundos con llamadas acotadas; al terminar verificar ambos inactive y ausencia de sesiones/ejecuciones en curso. Conservar entradas de cron y el estado final.

## Criterios de aceptación

- Proyecto y huellas exactos; configuración válida; ninguna delegación o habilitación funcional.
- Un despertar real del reservado con el comando sin modificar; estado succeeded y duración medida.
- Cierre automático tras el resultado, o cierre por plazo si no hubo resultado; ante fallo, conservar diagnóstico y parar.
- Ambos jobs inactivos al terminar. Jobs ajenos, once tablas/control y funciones de dominio conservan sus hashes.
- Cero ticks/ciclos nuevos, programaciones, despachos o informes. Piloto web de estado/historial de dominio sigue vacío.

La primera entrega no incluye activar delegación ni materializar. Después de esta evidencia se prepara la puerta de página vacía del coordinador en Test Limite Org, con autorización específica de actor/ventana/presupuesto. Se mantienen los topes generales de hasta30 minutos, dos ciclos y una materialización para el piloto de negocio posterior.

## Pruebas y fuentes

Pruebas locales con pg_cron1.6.4 real y PostgreSQL17.6, red none y postgres no superusuario. Incluyen denegaciones API, control inesperado, colisión de nombre, recuperación de respuesta perdida, comando exacto por minuto, cierre tras éxito, vencimiento sin resultado, cierre tras error, parada repetida y preservación de datos/jobs ajenos. Las variantes de vencimiento y error se inyectan SOLO localmente, nunca en el SQL revisable ni en Preview.

Fuentes verificadas: [Supabase Cron quickstart](https://supabase.com/docs/guides/cron/quickstart) para alter_job, frecuencias por segundos e historial; [pg_cron](https://github.com/citusdata/pg_cron) para ejecución y active=false al crear; [changelog](https://supabase.com/changelog.md) revisado sin actualizar dependencias.

## Resultado de preparación

27 controles aprobados, cero fallos. Todos los jobs del piloto local quedaron inactivos; cero ticks, controles/admisiones/delegaciones y ciclos running. Evidencia GEOFIELD_AUTOMATION_STAGE7LF_PILOT_INFRA_TESTS.json y _LOCAL_FINAL.json en outputs del workspace. No se ejecutó esta activación en Preview.

GEOFIELD_AUTOMATION_STAGE7LF_PILOT_INFRA_ACTIVATE_REVIEW.sql — SHA256 6617d23eb03a78cccb351eaa2d71a627f90122933c9a02394d87914bf0fa570d

GEOFIELD_AUTOMATION_STAGE7LF_PILOT_INFRA_STOP_REVIEW.sql — SHA256 2768c3a389ebcff196593437771cb75c925aea02c76ab2914992e7aa779df033

## Piloto remoto autorizado y completado

El3 de diciembre de2026 se ejecutó el archivo exacto de activación autorizado en mujwsfhkocsuuahlrssn. Ventana durable17:53:41.150446–17:56:41.150446 America/Guayaquil. El cron principal id2 ejecutó una sola vez el comando intacto: runid6420,17:54:00.043808–17:54:00.071192, succeeded,27.384ms. Usuario/base de cron postgres; comando MD5 039d963341e321b6ac1037c1177ad6d6. El helper de cierre id3 terminó17:54:02.114942 dejando ambos jobs inactivos, aproximadamente2.044s después del fin del principal. No fue necesaria la parada manual ni se borró historial.

Las precondiciones del runner sin modificaciones (current/session postgres, contexto Preview y límites de entrada) fueron aceptadas por la sesión real del scheduler. El comando intacto establece15s/2s. Esta ejecución corta no prueba cancelación por timeout en Preview; esa cancelación permanece acreditada solo localmente. Tampoco ejecuta una página vacía del coordinador: por control global ausente, el camino de negocio no se abrió.

Cero ticks, admisiones, controles globales, delegados y políticas habilitadas; cero running. Las trece tablas verificadas y todas las funciones de dominio conservan hashes exactos, así como la configuración de los jobs principal y de mantenimiento. Ningún aviso nuevo de seguridad. Cero ejecuciones pendientes de finalizar de los jobs2/3. Los dos jobs del piloto permanecen instalados e inactivos.

Chrome autenticado owner en Test Limite Org: lectura17:56:02 y corte17:56:07 America/Guayaquil. Programador instalado y válido, inactivo; autorización No e historial de dominio vacío. Evidencia completa en outputs/GEOFIELD_AUTOMATION_STAGE7LF_PILOT_INFRA_COMPLETED.json del workspace.

Puerta de infraestructura completada. Siguiente: preparar el piloto de página vacía del coordinador en Test Limite Org con autorización específica de delegación, admisión, ventana y presupuesto; después candidata/fallo/recuperación. No se autorizaron esos efectos en este piloto de infraestructura. Producción sin cambios.
