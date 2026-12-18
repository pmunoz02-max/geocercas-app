# Automatización desatendida: motor preparado para Preview

Implementación local; SQL remoto, publicación e instalación periódica pendientes. Exclusivamente proyecto Preview mujwsfhkocsuuahlrssn. No se ha activado ninguna organización ni generado informes remotos.

## Comportamiento implementado

Un despertar de servidor selecciona una programación pendiente vencida de la organización, del delegado y de las plantillas autorizadas. Reserva durable y despacho 7I-B se confirman en la misma transacción. El generador CSV/XLSX y la confirmación privada son los existentes en 7D. No depende de una sesión personal guardada ni de una pestaña abierta.

Política por organización con versión esperada, operación idempotente, delegado derivado del administrador autenticado, 1–20 solicitudes de plantilla propias permitidas y vencimiento de hasta 24 horas. Instalación vacía: ninguna política está habilitada. Cambiar la política invalida las reservas anteriores y las conserva como atención; no reinicia trabajos silenciosamente. Un administrador vigente puede deshabilitar la política sin tener que ser el delegado original.

Una reserva activa por organización; vence a los cinco minutos o al vencer la delegación, lo que suceda primero. Un máximo de tres reservas/intentos por trabajo. La recuperación conserva programación y solicitud, cambia la cerca de reserva y primero busca un artefacto confirmado. Si existe, verifica sus bytes y cierra el registro sin generar otro archivo. Agotamiento o rechazo definitivo de fuente conserva un elemento de atención; no repite indefinidamente la misma candidata.

El ejecutor necesita un UUID estable por despertar. Tras una respuesta perdida se repite ese UUID. Si ya caducó su reserva, devuelve stale; un despertar nuevo puede recuperar el trabajo con una nueva cerca y dentro de sus límites. Nunca se inventa un segundo trabajo para resolver una respuesta incierta.

## Límites

- 1–10 trabajos distintos admitidos por día UTC y organización, contando recuperaciones que entran en un día nuevo.
- Presupuesto diario de reserva de salida de 2–60 MiB. Cada intento reserva 2 MiB completos antes de empezar; no se reembolsa tras fallo o cancelación. Las recuperaciones consumen presupuesto y no duplican el número de trabajos del mismo día.
- Cada artefacto conserva el límite existente de 2 MiB. El presupuesto limita admisión de intentos/salida; no mide consumo facturado ni todo el tráfico de lectura/verificación.
- El ejecutor admite como máximo cinco trabajos por llamada y 45 segundos en total. El lanzador entregado ejecuta uno. No hay bucle que vacíe la cola ni reintentos internos de escrituras.
- Al cambiar el día UTC, la reserva anterior no permite comenzar otro paso de trabajo sin presupuesto del nuevo día; podrá recuperarse tras caducar. Una transferencia ya iniciada puede terminar después de un corte o cambio de día, pero la siguiente confirmación vuelve a comprobar la autorización.

Cada RPC del trabajador pasa por un envoltorio que comprueba política, permisos actuales, versión y cerca en la MISMA transacción que la llamada existente. La cuenta, organización y trabajo se derivan del registro durable. Las subidas/descargas pasan además por una puerta previa de autorización y un ámbito de ruta cerrado. Corte o revocación impiden el siguiente paso; no deshacen transacciones confirmadas ni prometen cancelar de inmediato una subida en curso.

## Entrega agrupada

SQL aditivo: cinco tablas privadas con RLS y sin privilegios directos de clientes/servicio, auditoría y presupuesto inmutables; cuatro RPC solo service_role para configurar, consultar, reservar y ejecutar pasos acotados. No reemplaza funciones del sistema existente. Reversión solo de instalación vacía; con historia se rechaza.

`/api/automation-unattended`: GET de estado redac­tado y últimas 20 reservas; POST de configuración con sesión web administrativa, versión y operación estables. No acepta ejecutar trabajos desde ese endpoint ni permite escoger otro actor. El lector no devuelve credenciales de reserva. No hay interfaz gráfica nueva en esta entrega.

`scripts/automation-unattended.mjs`: lanzador de un despertar, inicialmente bloqueado por configuración. Exige VERCEL_ENV=preview, URL exacta del proyecto, GEOFIELD_UNATTENDED_ENABLED=true, credencial de servidor, organización y UUID de despertar explícitos. No crea cron, servicio, secretos ni sesiones persistentes. El operador debe conservar el UUID del despertar en su disparador durable y usar uno nuevo para el siguiente despertar, no uno nuevo para reintentar una respuesta perdida. Los registros impresos no incluyen claves ni tokens de reserva.

La instalación de un proceso periódico en un host independiente y su observador persistente quedan pendientes de despliegue operativo; este commit entrega el motor invocable sin navegador, no un servicio que ya esté corriendo. El disparador 7L-F conserva su alcance de materialización y su estado previo. No hay envío automático de correos, webhooks ni asignaciones/acuse en la bandeja interna: los artefactos quedan privados en el historial existente. No se modifica Android, GPS, Paddle, planes ni Producción.

## Evidencia dirigida y límites de la prueba

Pruebas JavaScript del nuevo motor/API: recuperación sin regenerar, interrupción/deadline, ámbitos, configuración exacta de Preview, estados de cupo/corte y permisos. Regresión del generador existente: 49 casos aprobados. PostgreSQL 17 nativo: 28 controles de instalación/reversión, transacción de despacho, replay, concurrencia de recuperación, permisos, revocación, presupuesto sin reembolso, rechazo de fuente y auditoría. Se usa una base sintética aislada y las migraciones reales 7A–7D/7I; la madurez de la programación se prepara como fixture, no como espera de tiempo real. No se realizó una transferencia real a Storage en esta prueba SQL ni una prueba remota.

Evidencia privada en outputs/GEOFIELD_AUTOMATION_UNATTENDED_FINAL_TESTS.json, GEOFIELD_AUTOMATION_UNATTENDED_TESTS.json (regresión previa), GEOFIELD_AUTOMATION_UNATTENDED_NATIVE.json y GEOFIELD_AUTOMATION_UNATTENDED_BUILD.log. Una compilación del paquete de entrega y equivalencia de los archivos copiados completan la revisión. No se repiten las suites generales ni los pilotos históricos.

Siguiente acción revisable: aplicar el SQL exacto y publicar el commit de entrega exclusivamente en Preview, manteniendo apagadas las políticas y sin instalar periodicidad. Un piloto posterior de generación requiere una ventana concreta, una programación propia, un informe como máximo y cierre explícito; no está ejecutado ni implícitamente autorizado por la instalación.
