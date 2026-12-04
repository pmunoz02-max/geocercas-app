# Siguiente entrega — Observabilidad operativa del disparador

4 de diciembre de2026. Diseño para revisión/implementación posterior. No cambia SQL remoto, no activa cron ni añade vigilancia periódica por esta preparación. Punto de partida: cierre GEOFIELD_AUTOMATION_STAGE7LF_CLOSEOUT.md, política31/control16/admisión14 apagados.

## Resultado propuesto

Un diagnóstico de solo lectura, con instante de consulta explícito, que concilie instalación/configuración, autorización efectiva, cron de infraestructura y journal funcional. Debe funcionar aunque una sentencia falle sin alcanzar a escribir un tick. El panel actual de estado/historial sigue siendo la base; no se anuncian alertas continuas hasta implementar y verificar un observador independiente.

La siguiente entrega podrá preparar consulta/RPC autenticada y API/panel solo GET, con owner/admin vigente y contexto de organización actual. Si necesita SQL nuevo, se entrega revisado, con pruebas locales y autorización exacta antes de aplicarlo. No se concederá acceso directo a cron ni a tablas privadas a clientes; no se devolverán SQL de comandos, lease_token, secretos o mensajes crudos con datos sensibles.

## Señales mínimas y contexto

| Señal | Condición | Tratamiento propuesto |
|---|---|---|
| Inactivo esperado | Cron inactivo y puertas apagadas | Estado normal del cierre; no alertar por ticks antiguos |
| Metadatos incompatibles | Principal ausente, duplicado o comando/configuración no válidos | Revisión requerida; no corregir ni instalar automáticamente |
| Falta de actividad | Más de tres intervalos sin tick con cron activo, puertas/delegación vigentes, organización elegible y presupuesto disponible | Aviso con última ejecución de infraestructura y último tick; no inferir fracaso solo por una ausencia inmediata |
| Error de infraestructura | cron.job_run_details fallido/inconcluso o cancelado en la ventana examinada | Señal independiente de journal; distinguir error histórico de fallo actual |
| Atención funcional | needs_attention, organización bloqueada o fallos consecutivos | Mostrar diagnóstico y recibo recuperable; no desbloquear ni cambiar de actor |
| Discrepancia | Tick completed sin ciclo/vínculo/recibos coincidentes, o conteo de efectos distinto | Revisión y conciliación; no repetir un comando incierto |
| Caducidad con job aún activo | Ventana funcional vencida y cron activo más allá del margen operativo definido | Señalar actividad residual sin afirmar que hay autorización efectiva; procedimiento manual de parada |
| Presupuesto/intervalo/corte | Limitación legítima vigente | Mostrar razón; no presentarla como fallo técnico ni elevar cuotas |

Los umbrales finales, ventanas y paginación se fijarán en la implementación revisable. Un ejemplo diario de consulta manual no demuestra vigilancia continua. En este diseño no hay correo, webhook ni destinatario externo; cualquier canal futuro requiere su propio alcance y autorización.

## Pruebas de aceptación previstas

- Estado cerrado actual sin falsas alarmas por ausencia de ticks; separación de instalado, activo y autorizado.
- Job activo sin permisos efectivos identificado como tal, sin asumir trabajo autorizado.
- Error cron sin tick de dominio visible y recuperable; no basta probar retry_later con journal.
- Conciliación de completed, skipped y retry_later; datos sintéticos divergentes se rechazan o señalan.
- Cambio de organización/actor, revocación y roles no autorizados sin filtración de datos ajenos.
- Límites de historial explícitos, hora local con ISO UTC conservado en datos, estados conocidos al consultar.
- No POST de ejecución, reintento, corte, desbloqueo ni limpieza disparado al leer o reabrir la página.
- Cobertura local primero; cualquier fallo/probe activo remoto exige autorización específica y cierre.

## Operación y separación de tareas

Antes de activar una ventana futura: comprobar estado actual, cuota, delegado y vencimiento; capturar baseline; activar solo scripts autorizados; observar cron y journal; conciliar efectos y cerrar todas las puertas. Una respuesta perdida se resuelve por lectura durable. La reactivación tras corte requiere otra acción explícita.

Retención, archivo, pruebas de cancelación total por timeout y activación sostenida son entregas separadas. No se debilitan inmutabilidad, permisos, intervalos, límites ni expiraciones para facilitar monitorización. Mantener Preview/Production separados y el mantenimiento hardware ajeno al alcance.
