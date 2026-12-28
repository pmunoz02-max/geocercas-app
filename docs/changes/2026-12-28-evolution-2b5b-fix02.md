# Evolution 2B.5B-FIX02 - Clasificacion de rechazos SQL y mensajes de cuota

## Resultado

**GO LOCAL para preparar la siguiente publicacion con escrituras OFF. NO autoriza recuperar ni activar escrituras.** No SQL remoto, migraciones nuevas, commit, push, deploy, cambios de plan/cuota, filas, historicos o correspondencias. Produccion intacta. Rama preview; HEAD conservado b2f673a7830bfbe2612813946b5033b7c9a55701.

Se leyo el informe real de rollout FIX01. El unico POST previo fue rechazado por P0001 'Plan limit exceeded for geofences (next=2 > limit=1)'; la API lo habia presentado como 500/unknown. Esa evidencia historica y la parada permanecen intactas: esta entrega no reconstruye recibos ni reenvia el UUID fallido.

## Cambio compartido en ambas API

server/api-lib/geofence-write.js sigue siendo la unica frontera de escritura para api/geofences.js y api/geocercas.js. Reconoce el mensaje real mediante patron completo, acotado a geofences, SQLSTATE P0001 y longitud maxima 512. Conserva quota_exceeded y el prefijo legacy plan_limit_exceeded. No toma detalles/hints, texto de trackers, prefijos/sufijos arbitrarios o P0001 solo como prueba de cuota. No publica SQL, contexto, stack ni contadores internos.

| Caso | HTTP/codigo publico | outcome | Reintento automatico |
| --- | --- | --- | --- |
| Cuota geocercas confirmada por respuesta RPC | 409 plan_limit_exceeded, code P0001 | rejected, business | false |
| Conflicto, referencias, validacion o forbidden devueltos por RPC | 409/400/403, codigos compatibles | rejected, business | false |
| Rate/abuse guard reconocido | 429 geofence_rate_limit | rejected, business | false |
| Aborto SQL tecnico reconocido (P0001 desconocido, XX000, cancelacion, serializacion, deadlock, lock/recursos) | 500/503 geofence_write_failed, SQLSTATE conservado | rejected, technical | false |
| Objeto/funcion/permiso del writer no disponible, error SQL explicito | 503 geofence_write_contract_unavailable | rejected, technical | false |
| Gate apagado, readiness ausente/invalida o RPC no encontrada por PostgREST | 503 geofence_write_contract_unavailable | not_attempted | false |
| Promesa perdida, conexion, shutdown o protocolo no reconocido | 503/500 geofence_write_failed | unknown | false |
| Recibo invalido tras llamada | 502 geofence_write_result_invalid | unknown | false |

rejected acredita que la llamada atomica devolvio un error y no un recibo de confirmacion; error_category diferencia rechazo de negocio de fallo tecnico. No significa que un error tecnico sea reparado ni que deba reintentarse. unknown se conserva cuando no hay evidencia suficiente del resultado. not_attempted solo acredita que no se envio la llamada de escritura. Se preservan status/codigos publicos existentes y los envelopes de exito; se anade metadata, sin alterar validacion de recibos, UUID, cuerpo ni reglas de idempotencia. La causa exacta observada cambia de 500 a 409, que es el comportamiento corregido.

## Clientes e interfaz ES/EN/FR

geofencesApi.js y geocercasApi.js conservan status, message/codigo publico, payload original de error y code SQLSTATE cuando existe; propagan outcome y automatic_retry=false. No agregan bucles, reenvios o fallback.

geofenceErrors.js centraliza mensajes ES/EN/FR, con soporte de variantes regionales. La interfaz real NuevaGeocerca muestra el limite de geocercas activas, que la solicitud no se guardo, ausencia de reintento automatico y necesidad de revisar uso/capacidad. No recomienda PRO a organizaciones Enterprise ni desactiva geocercas. Se sustituyen tres avisos de limite y se elimina la heuristica que consideraba cualquier P0001/límite/hint como cuota. Mantiene los controles de capacidad existentes y no cambia sus limites.

## Pruebas y alcance real

**307/307 pruebas afectadas, 8 archivos, exit 0**: 297/297 en siete suites y 10/10 de clientes en suite independiente. Se conservaron las expectativas previas. La nueva fixture del router requirio inicializar el entorno sintetico antes de importar la API canonica; la fixture del cliente omite undefined como JSON real. No se debilitaron guards o expectativas para pasar.

Cobertura:
- Ambas API y acciones create/update (incluida la clasificacion aplicable a reactivacion) para free/Gratis 1, pro/Equipo 25, enterprise/Operaciones 250 y enterprise_100 250.
- Cuotas cero, personalizadas, valores bigint, formatos legacy, desconocidos, parciales y con contexto inyectado. El plan no se decide en frontend ni se infieren nuevos limites.
- Recibos validos, escenarios sinteticos bajo capacidad y sin limite, error tecnico, HTTP/permisos, readiness/gate OFF, errores de red, promesa rechazada, recibo incompleto; una llamada al writer como maximo, ningun replay o DML alternativo.
- Pruebas de componente con el editor real: aviso visible ES/EN/FR, una sola solicitud, mismo UUID, ausencia de exito falso, eliminacion o cambio automatico de activacion.
- Ambos clientes conservan 409/429/503 y metadata sin repetir fetch.

Son pruebas locales del clasificador/contratos y UI con respuestas RPC sinteticas y catalogo de planes local; NO acreditan calculo de billing o nuevo enforcement PostgreSQL para cada plan ni un POST remoto exitoso. Se reutiliza el contrato SQL auditado; no es necesario cambiarlo para esta correccion.

npm run build **exit 0**, 2824 modulos, 10.97s en ejecucion final. Avisos no bloqueantes de Browserslist/chunks/plugin timings; sin cambios de dependencias. git diff --check exit 0. Sin suite completa nueva ni piloto remoto: solo comprobaciones afectadas solicitadas. Evidencia consolidada ignorada: outputs/EVOLUTION_2B5B_FIX02_LOCAL_RESULTS.json.

## Siguiente fase

Publicar solo tras autorizacion, con gate false y writer/readiness todavia revocados. Verificar Ready/SHA y lecturas/errores antes de considerar recuperacion 2B.5A. No reejecutar las cuatro migraciones instaladas. El piloto debe respetar la capacidad disponible; no aumentar limites, cambiar plan, desactivar historicos ni crear una fila inactiva como maniobra para ocultar el rechazo anterior. Si no hay capacidad para una creacion autorizada, acreditar el rechazo esperado 409 y delimitar por separado un piloto positivo viable. Toda recuperacion/activacion y nuevo registro real quedan pendientes.
