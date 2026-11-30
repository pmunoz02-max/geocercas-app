# Fase 4C — interfaz web de jornadas

Fecha local 2026-11-29. Preview exclusivamente. Requiere 4A/4B ya aplicadas. No hay SQL adicional, nuevas tablas remotas, permisos ni APK. Sin cambios en Producción, GPS, asistencia antigua ni facturación.

## Interfaz y datos

Ruta /jornadas, pestaña Jornadas ES / Shifts EN / Journées FR. Solo owner/admin en navegador web Preview; tracker/viewer y puentes Android rechazados antes de montar el panel. El backend 4B sigue siendo autoridad de identidad, organización y permisos. No se usa metadata editable para ampliar roles ni se añade fallback nativo.

Catálogos vigentes de personas y órdenes desde el API existente de Operations, con páginas completas y límite explícito de 2000 filas/catálogo. El org_id se impone en el transporte y se envía x-operations-user/x-shifts-user esperado. Lista de jornadas en páginas de 100, botón para cargar más, sin prometer una fotografía analítica consistente entre páginas. El subconjunto cargado se ordena por actualización descendente. Historial completo de la jornada hasta 2000 eventos; verifica secuencia de versiones y correspondencia con la versión del detalle. Si cambia durante la consulta, solicita actualizar en lugar de mezclar versiones. Muestra primero lo más reciente, con 50 entradas visibles y expansión progresiva.

Permite nuevo borrador, edición completa con motivo y versión, publicación con revisión explícita del horario, y cancelación con motivo. Persona no editable dentro de la misma jornada. Publicadas/canceladas no presentan edición. Cancelar conserva publicación e historial. El detalle muestra nombre/contexto histórico publicado, orden, zona, inicio/fin, descansos/tolerancia, minutos planificados netos y tiempos de servidor. No calcula presencia, ausencias, retrasos, asistencia validada ni horas efectivamente trabajadas.

Horas ingresadas en la zona explícita del plan (predeterminada desde Operations). Conversión independiente de la zona del navegador, con vista UTC/offset. Para cambios de horario, una hora inexistente se rechaza y una hora repetida requiere escoger el instante UTC. Edición conserva milisegundos de los instantes del API. Zona IANA completa o UTC; sin inferir abreviaturas. Se validan campos requeridos, duración 1 min–36 h y límites de descanso/tolerancia. Mensajes rojos asociados a campos; errores de API específicos ES/EN/FR para superposición, versión, vigencia, participante, módulo y sesión.

## Solicitudes sin confirmar

IndexedDB independiente geofield-shifts-web-v1. Guarda únicamente solicitud/UUID/organización/usuario/fecha local; nunca tokens ni credenciales. Reserva atómica por identidad+organización antes de POST evita que dos pestañas sobrescriban una solicitud pendiente. Si el registro durable falla, no inicia el envío. Sin red no inicia nuevas escrituras; esta entrega es planificación web con conexión, no fichajes offline.

Una respuesta perdida/timeout conserva el cuerpo y el operation_id original. Al recargar permanece visible; no hay sincronización automática. Bloquea nuevos comandos hasta confirmar o archivar. Reintentar envía exactamente el mismo cuerpo, permitiendo replay idempotente 4B. Una respuesta histórica confirmada se vuelve a consultar para mostrar estado actual. Un rechazo definitivo 4xx de la primera petición libera el comando para corregir el borrador; un rechazo de una petición ya incierta conserva el original, pues pudo haberse aplicado antes de una revocación. operation_conflict nunca se descarta automáticamente.

Exportar descarga JSON local sin credenciales. Archivar mueve la solicitud a otro store en la misma transacción, conservándola exportable; no elimina ni cancela ninguna jornada del servidor. Cada alcance solo ve sus propios pendientes/archivos. No se borran registros al cambiar de organización/cuenta. Respuestas tardías se ignoran y la vista se limpia al cambiar de identidad. Los requests leen/escriben con timeout; la pérdida de red no se muestra como guardado confirmado.

## Validación

Pruebas focalizadas de horario nocturno, DST repetido/inexistente, zona con cuarto de hora, milisegundos, errores rojos, publicación en dos pasos, motivo de edición/cancelación, versión obsoleta, cambios de organización, permisos, límites de catálogo, IndexedDB concurrente, reintento exacto, aislamiento/archivo y almacenamiento fallido.

Seis casos Chrome headless aislado (ES/EN/FR, escritorio/móvil) usan frontend e IndexedDB reales con API/Auth simulados: crean un borrador, simulan commit con respuesta perdida, recargan, reintentan el mismo UUID sin duplicar evento, editan, publican y cancelan conservando contexto. Sin desbordamiento horizontal ni errores JavaScript. Los fixtures temporales fueron retirados y el servidor local cerrado. No equivalen a una sesión autenticada real.

Compilación Preview configurada aprobada. Regresión completa: ver GEOFIELD_SHIFTS_STAGE4C_RESULT.json. No se modifica el contrato SQL ni se vuelven a sumar suites solapadas.

## Piloto real de sesión web

Usar cuenta owner/admin ya existente en Test Limite Org, Preview. Crear una jornada claramente titulada PILOTO 4C WEB - PRUEBA, sin orden, para P M; zona America/Guayaquil y horario nocturno. Editar con motivo, publicar, comprobar contexto/historial y cancelarla al cerrar la prueba. Opcionalmente una segunda jornada superpuesta debe mostrar error rojo de superposición; cancelar también ese borrador. Conservar los registros y su auditoría, no borrar historia. No alterar membresías, sesiones Auth, asignaciones ni GPS para este piloto.

La implementación web y el piloto autenticado se registran por separado. Capturas manuales de asistencia, jornadas offline, integración Android y clasificación de movimientos siguen fuera del alcance de esta entrega web.

Cierre previo al piloto: 749/749 pruebas completas aprobadas (incluyen las 33 focalizadas); build correcto y seis casos visuales/recuperación simulados aprobados.

2026-11-29 — 4C web publicada y piloto autenticado completado en Chrome con owner existente de Test Limite Org. Implementación b62cd1b; ajuste db85c2f corrige captura inmediata de input de fechas para que campo, UTC visible y persistencia coincidan. 34 pruebas focalizadas y 750/750 finales aprobadas; build final correcto. Seis casos visuales/recuperación simulados ya aprobados. Piloto real: formulario inválido, creación, edición motivada/nocturna, publicación, snapshot, rechazo rojo de solapamiento, motivo obligatorio de cancelación, historial antes/después y persistencia tras recarga. Conciliación remota: 2 jornadas canceladas (versiones4/2), 6 operaciones, 6 eventos; último after_state igual a cada jornada; cero publicadas y cero pendientes/alertas al final en UI. Pruebas conservadas, sin borrado histórico. Posiciones26.644 y asistencias/attendances en cero conservadas. Sin nuevos SQL, usuarios/sesiones Auth, permisos, APK ni Producción. Alcance validado: planificación web con sesión; fichajes, jornadas offline/Android y clasificación no incluidos. Evidencia GEOFIELD_SHIFTS_STAGE4C_WEB_PILOT_RESULT.json.

Los registros piloto ahora forman parte del historial conservado; las reversiones EMPTY_ONLY de 4A/4B deben rechazarlos. No intentar limpiar automáticamente esta historia. La recuperación tras respuesta perdida se validó en navegador aislado con API simulada; el piloto autenticado real validó las acciones y conciliación descritas, sin simular pérdida de red en la sesión del usuario.
