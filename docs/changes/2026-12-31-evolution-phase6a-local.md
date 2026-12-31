Actualizacion de estado: 6A publicada y piloto Preview web GO. Ver [evidencia real](2026-12-31-evolution-phase6a-preview-rollout.md). El informe siguiente conserva la evidencia de preparacion local; su pendiente de publicacion queda resuelto. No certifica Android fisico.

# Evolution Fase 6A - observabilidad y salud de trackers, bloque local

## Estado

GO local para el primer bloque compatible de Fase 6. Base 6996fe2839a18ad45e872ebd18f1f72110cc689b, rama preview. Sin SQL remoto, commit, push, deploy, compras, Produccion/main/DEMO o cambios de configuracion. No es cierre de toda Fase 6 ni certificacion de Android o de un despliegue remoto.

Se reutilizan los contratos HTTP/autorizacion existentes, la fuente canonica GPS, el estado de sesiones runtime, los formateadores de fecha y la infraestructura de diagnostico manual ya usada por automatizacion. No se inicia otro observador, worker o sondeo permanente. No se repiten las 91 pruebas de Fase 5 ni auditorias anteriores.

## Hallazgos materiales y decisiones

1. El mapa trataba la antiguedad GPS como online/stale/offline de la persona. En Preview las etiquetas y leyenda pasan a indicar antiguedad de capturas guardadas; los estados derivados de tracker_health no se presentan como prueba independiente del servicio. No se alteran filtros GPS, posiciones, geometria, recibos ni historial.
2. El snapshot estructural local muestra que refresh_tracker_health_row asigna tracker_latest.ts tanto a last_position_at como a last_seen_at. Ademas service_running tiene default true. Esas senales no acreditan por si solas comunicacion independiente o servicio ejecutandose. No se llama a la funcion de refresco, no se modifica la proyeccion y no se usa su estado como confirmacion de salud.
3. El receptor api/send-position.js YA registra tracker_runtime_sessions.last_seen_at durante una comunicacion autenticada, antes del resultado espacial/persistencia. Esa fuente permite distinguir contacto del tracker y GPS guardado, sin recoger coordenadas adicionales. No mide todos los canales ni garantiza que el servicio continue ejecutandose al leer.
4. Existian logs de filas GPS completas y coordenadas en org_metrics_events.meta del ping cliente. Se retiran esos datos de los nuevos diagnosticos y de los nuevos pings, tambien los detalles de errores SQL que podrian contener una fila rechazada. Los registros historicos no se borran ni reparan en este bloque.
5. El puente Android actual acepta orden de inicio, pero no devuelve una atestacion independiente del servicio o de la cola GPS. Se muestra Inicio solicitado; ejecucion sin confirmar y sincronizacion sin evidencia, no Servicio activo ni cero pendientes inferidos.

## Modelo de evidencia

| Senal | Fuente disponible | Resultado permitido | Lo que no demuestra |
| --- | --- | --- | --- |
| Servicio | Orden al puente nativo existente | Inicio solicitado, sin confirmar; en servidor unknown | No demuestra proceso activo, comunicacion, persistencia ni cola vacia. |
| Comunicacion | Ultimo last_seen_at registrado para org/tracker en tracker_runtime_sessions | observed con fecha original; no_evidence si no hay fecha/registro; unavailable si la fuente falla | No implica GPS guardado, servicio actualmente activo ni jornada laboral. |
| Persistencia GPS | Ultima fila autorizada de tracker_positions, solo recorded_at/created_at | observed con fecha de captura y recepcion registrada si existe | No implica comunicacion actual ni sincronizacion completa. Una fecha antigua sigue siendo evidencia historica, no una averia. |
| Sincronizacion | Sin contador GPS nativo verificable en el contrato actual | unknown, pending=null | No se considera cero ni se usa el contador de otra cola o dispositivo. |
| Evaluacion/eventos | Sin metricas independientes en las fuentes del bloque | unknown | Sin ENTER/EXIT puede significar que no hubo transicion; no es un incidente por defecto. |

No se introducen umbrales universales de fallo o inactividad. Los rangos de colores heredados del mapa solo describen antiguedad GPS y llevan una aclaracion visible; no filtran ni eliminan observaciones. La ausencia de una posicion puede deberse a privacidad territorial, asignacion, falta de medicion o sincronizacion pendiente. No se calcula productividad, asistencia o actividad laboral desde estas senales.

## Lectura HTTP reutilizando estructura existente

Nueva ruta local GET /api/auth?route=tracking-health&org_id=...&tracker_user_id=... dentro del router actual. Exclusiva VERCEL_ENV=preview y Supabase https://mujwsfhkocsuuahlrssn.supabase.co mediante operationsPreview. Identidad via identifyOperationsActor (Auth/runtime y membresias existentes). Header x-health-user ligado al actor autenticado. Tracker y runtime solo pueden consultar su identidad; owner/admin solo sujetos de la organizacion autorizada. Se verifica nuevamente identidad/rol antes de entregar resultados. Esto detecta revocacion observada durante la lectura, sin afirmar snapshot transaccional de ambas consultas o una garantia SQL nueva.

Dos SELECT acotados, limit 1, con org y sujeto exactos:

- tracker_runtime_sessions: org_id, tracker_user_id, last_seen_at, orden ultimo contacto.
- tracker_positions: org_id, user_id, recorded_at, created_at, orden ultima captura.

No SELECT *, coordenadas, tokens/hashes, payloads, nombres, contactos o Storage. No se invocan RPC de refresco ni escritura, ni se toca last_seen_at por consultar salud. Las fuentes se leen independientemente: la consulta no es un snapshot atomico entre tablas y no sirve para reconciliar operaciones o autorizar reenvios.

Respuestas versionadas tracker_health: actor/org/sujeto/fecha, cuatro senales y limites del pipeline. Contrato estricto en servidor y cliente; fechas validadas mediante instant sin normalizar sus textos. Datos de otra identidad, campos extra y confirmaciones de servicio o cola no respaldadas se rechazan. Denegacion 403 sin fallback; fuente ausente/error no se convierte en falsa ausencia de datos. Errores publicos genericos, sin contexto SQL. Cache-Control no-store/private. Plazo servidor 12 s, cliente 15 s; solicitudes manuales y una sola por panel a la vez.

## Integracion local

- TrackerDashboard: seleccionar un tracker en el selector existente y consultar Salud del tracker. El panel esta separado del mapa; no hace consultas automaticas ni agrega polling. Los colores de mapa, filtros, badges y tabla explicitan que describen capturas guardadas, no conectividad del proceso.
- TrackerGpsPage: panel propio con identidad runtime exacta; el arranque se presenta de forma neutra como solicitud, aunque el metodo puente no lance excepcion. No se cambian permisos nativos, frecuencia, sincronizacion ni el mecanismo que inicia el seguimiento.
- Cambio de actor/org/rol/token/sujeto descarta resultados y aborta lecturas. Una respuesta tardia no restaura el estado previo. No se persisten diagnosticos ni se manipula IndexedDB o las colas.
- Automatizacion conserva su infraestructura existente y lectura manual de salud; no se reejecuta ni se simula un ciclo para obtener metricas.

## Privacidad y compatibilidad

El endpoint solo selecciona metadatos. El ping tracker_active_ping conserva su tipo para compatibilidad pero su meta ya no incluye lat/lng; distingue explicit_receipt de legacy_ack y no constituye nueva prueba de servicio. stored:false no emite ping. Se conservan UUID, timestamps originales y cuerpo GPS en el transporte legitimo; el guard territorial permanece obligatorio. No se almacenan coordenadas exteriores en una nueva tabla, metrica o diagnostico.

Los logs del mapa dejan de imprimir filas y coordenadas. El receptor conserva estatus/etiquetas seguras de fallos; no imprime cuerpo SQL, excepciones completas o prefijos derivados del token. No se cambian respuestas, idempotencia, recibos, reglas de reintento, cuotas ni precios. Dodo/Paddle y suscripciones intactos.

3B, retencion y archivo mantienen OFF previamente acreditado. Sin cambios de flags, jobs, politicas, manifiestos, datos historicos o automatizacion permanente.

## Dependencias SQL

No requiere SQL nuevo para este bloque: columnas existentes contrastadas con snapshot estructural local preparado y con api/send-position.js, sin inspeccion remota. Se reutilizan permisos del backend existente, sin nuevos grants, tablas, funciones o politicas. Una incompatibilidad o denegacion de la fuente devuelve unavailable/403; nunca un fallback mas privilegiado o una confirmacion inventada. La compatibilidad desplegada se comprobara solo en un futuro piloto autorizado.

Por tanto no hay migracion ni rollback SQL que instalar. Recuperacion local: retirar la ruta/panel nuevos y los cambios locales de presentacion, manteniendo las protecciones de privacidad de logs; no desactivar guard GPS ni restaurar payloads en diagnosticos. Una futura migracion de instrumentacion requeriria propuesta separada de estructura, impacto y rollback antes de implementarla.

## Pruebas y build

- 9 archivos focalizados: 147/147 pruebas, exit 0, 17.97 s.
- Una regresion adicional del receptor: 1/1, exit 0, ejecutada por nombre para no repetir las otras 37 ya aprobadas del archivo.
- Total distinto acreditado: 148 pruebas aprobadas. Se conservaron las expectativas anteriores.
- npm run build final: exit 0, 10.69 s, 2840 modulos; incluye tambien la aclaracion de salud en tooltips del mapa.
- git diff --check: sin errores.

La primera ejecucion de los nuevos fixtures de privacidad detecto un token sintetico demasiado corto y una ruta de lectura de archivo incompatible con el entorno de test; se corrigieron los fixtures. No se modificaron umbrales ni pruebas previas para forzar un resultado.

Comandos reproducibles:

```powershell
npm test -- src/test/phase6-tracker-health.test.js src/test/phase6-health-client.test.js src/test/phase6-health-panel.test.jsx src/test/phase6-health-privacy.test.js src/pages/TrackerGpsPage.test.jsx src/test/gps-evolution-client.test.js src/test/send-position-telemetry.test.js src/test/gps-privacy-boundary.test.js src/test/auth-router-boundary.fix02g4c5c1.test.js
npm test -- src/test/send-position-telemetry.test.js -t "does not log rejected row coordinates"
npm run build
```

Cobertura: senales independientes, ausencia frente a indisponibilidad, antiguedad sin fallo inferido, fechas invalidas, cuatro dimensiones sin falsos positivos, actor/org/runtime/sujeto, revocacion durante lectura, respuesta corrupta, cambios de contexto y llamadas duplicadas, ES/EN/FR, neutralidad del arranque, cuerpos/UUID GPS conservados y errores con coordenadas sinteticas que no llegan a logs. Ningun test usa usuarios, coordenadas o SQL reales.

Avisos no bloqueantes existentes: opciones esbuild/oxc, Browserslist antiguo y chunk principal grande. No se cambian dependencias para resolverlos.

## Pendientes materiales acotados

1. Acreditacion nativa independiente del servicio y contador de cola GPS, vinculados a la misma identidad/dispositivo/sesion y con fecha. Requiere instrumentar el productor/puente Android; no se puede deducir de startTracking, navigator.onLine o de colas web globales/legacy. No se inventa aqui un contrato nativo aun no implementado.
2. Metricas verificables de evaluacion/eventos si las fuentes actuales no las proporcionan. Separar errores confirmados de falta de transiciones y de exclusion territorial; primero propuesta SQL solo si resulta imprescindible. No activar 3B/archivo/retencion para producir muestras.
3. Publicacion y piloto breve de lectura, cuando se autoricen. Este trabajo termina local; no se declara validacion Android fisica ni disponibilidad del nuevo endpoint en Preview remoto.

GO local de 6A; Fase 6 permanece abierta para esos pendientes, sin ampliar el plan maestro.
