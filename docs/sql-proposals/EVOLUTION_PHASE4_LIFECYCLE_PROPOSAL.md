## Separación obligatoria de privacidad

Rige [GPS_PRIVACY_PERSONS_FLEETS.md](../GPS_PRIVACY_PERSONS_FLEETS.md). Este SQL es de lectura/conservación,diferente del guard de captura. No habilita full_route,clasifica personas como flotas ni otorga autorización exterior. 3B debe seguir apagada. La captura exterior del piloto se conserva sin regularizarla retrospectivamente.

SQL definitivo local:20261229204848_evolution_4b_lifecycle_preview.sql;verificación/rollback en supabase/verification/evolution_4b_*.sql. Incluye RPC de lectura administrativa solo service_role con actor autenticado por el servidor,doble membresía y org activa;cursor por usuario,índice compuesto,políticas y manifiestos privados vacíos. No hay RPC de ejecución/archivo/borrado. Estos archivos se presentan localmente,sin instalación ni integración en4A.

# Evolution Fase 4 — Propuesta de conservación, archivo y lectura eficiente

## Estado y decisión solicitada
Propuesta local de estructura e impacto, presentada **antes de implementar SQL**. No hay migración nueva, consulta remota, política instalada, archivo, extracción, purga ni servicio contratado. 3B permanece apagada. Las mejoras locales de consultas se describen en el [informe 4A](../changes/2026-12-29-evolution-phase4a-local.md).

Se propone un único bloque: lecturas operativas acotadas + política de conservación versionada por plan + manifiestos de archivo verificables, reutilizando Postgres, autorización y Storage privados existentes. La fase inicial funciona en diagnóstico/dry-run: no mueve ni elimina registros.

## Fuentes y dependencias conocidas
| Fuente | Función vigente | Restricción material |
|---|---|---|
| tracker_positions | Originales del receptor Android 3A/3B; índice org/recorded_at e identidad client_position_id | No sustituir por positions ni truncar sus tiempos/UUID. Últimos500/1000 registros de una org no garantizan la última posición de cada tracker si uno genera más muestras. |
| gps_ingestion_private.receipts | Request_key, payload original JSONB, respuesta, posición y ámbito | FK position_id a tracker_positions; replay necesita la misma identidad y comparación del payload. No expirar este registro por el plazo comercial de visualización. |
| tracker_geofence_events | Eventos derivados; gps_receipt_id/gps_position_id, contexto y hora de captura | No archivar posiciones aisladas de estos enlaces ni deducir que todo evento viejo tenga recibo3B; columnas nuevas son null en eventos anteriores. |
| cursor_state/fence_state | Estado operacional y continuidad de evaluación | No clasificarlos como historia prescindible ni reiniciar baseline por una política de antigüedad. |
| positions/tracker_logs/tracker_latest | Representaciones alternativas históricas | Consumidores y equivalencia no demostrados para todo el sistema. No duplicar ingesta, borrar o consolidar por nombre. tracker_latest no es una proyección certificada de3B. |
| Lectores de cobertura | RPC con ventanas/cursor/contexto, topes y análisis | Se reutilizan contratos existentes; no debilitarlos para admitir una consulta de historia ilimitada. |
| Medición de uso/Storage | Contratos existentes de uso por org y archivos gestionados | El stock de archivos gestionados no es tamaño de tablas/índices ni costo de GPS. No presentar estimaciones de ahorro como facturación medida. |

La política histórica TRACKING_DATA_RETENTION_POLICY.md usa positions y ejemplos Basic/Professional/Enterprise,30/90/365 días. Son antecedentes, no valores vigentes ni instrucciones de eliminación. La Fase3 certificó tracker_positions y la configuración comercial actual usa otros nombres/códigos.

## 1. Lectura operacional primero
Implementado localmente: compartir solo solicitudes simultáneas con igual sesión, org, límite y filtros. Sin caché completada, TTL o almacenamiento persistente. Resultado nuevo para cada lectura posterior y copias independientes para consumidores. Mantener RLS, org explícita y selección de campos; no service_role en navegador.

Propuesta SQL de lectura, aún sin implementar:
- Contrato `read_tracking_latest_preview`: organización/actor autorizado y usuarios permitidos; devuelve como máximo una posición por tracker autorizado, preservando la hora original. Usar la autoridad de lecturas/RLS existente, nunca una lista de actores suministrada por el cliente como autorización.
- Consulta por usuario autorizado ordenada por recorded_at DESC con desempate de presentación estable (no inferencia de tiempo físico), usando LIMIT1 por usuario o DISTINCT ON según cardinalidad real. No reutilizar tracker_latest hasta demostrar que representa el escritor canónico.
- Índice candidato (solo si la inspección posterior demuestra que falta): `(org_id,user_id,recorded_at DESC,id DESC)` sobre tracker_positions. Reutilizar los índices ya existentes de org/tiempo y user/tiempo antes de añadir coste de escritura. Comparar planes locales representativos, no crear índices duplicados a ciegas.
- No sustituir silenciosamente el catálogo de trackers por los actores encontrados en las últimas1000 muestras. La mejora local actual no afirma resolver esa limitación; requiere este contrato SQL para hacerlo bien sin N consultas de historial por tracker.
- Históricos: mantener ventanas y paginación por tiempo/UUID/contexto de los lectores ya existentes. No cambiar completeness ni convertir un corte de página en historia completa.

## 2. Política por plan, sin cambiar tarifas o límites
Resolver el plan desde la autoridad de Facturación ya existente; no confiar en parámetros de navegador ni introducir un segundo catálogo de suscripciones.

| Plan visible | Código contractual existente | Política en esta entrega |
|---|---|---|
| Gratis | free | Sin plazo nuevo configurado; conservar. |
| Equipo | pro | Sin plazo nuevo configurado; conservar. |
| Operaciones | enterprise | Sin plazo nuevo configurado; conservar. |
| Enterprise100 | enterprise_100 | Sin plazo nuevo configurado; conservar. |

La arquitectura admite políticas distintas, pero no propone aquí días como si estuvieran aprobados. Un plan desconocido o una política ausente no se interpreta como plazo cero ni permiso para eliminar. `null` significa sin configuración, no una promesa comercial de conservación infinita. Los ejemplos antiguos no pasan automáticamente al catálogo actual.

Estructura aditiva propuesta, reutilizando el esquema privado `gps_ingestion_private` de3B y sus restricciones de acceso:
- `policy_versions`: UUID, plan_code, versión, hot_days/warm_days/archive_after_days/event_days opcionales, actor aprobador/fecha UTC y estado draft/approved/retired. CHECK de plazos positivos y coherencia entre niveles cuando estén configurados. UNIQUE(plan_code,version). Inmutable al aprobar; editar crea versión nueva.
- Reutilizar `org_policy` con referencia opcional a policy_versions y modo de ciclo de vida disabled/preview, independiente de enabled/capture_mode GPS. No alterar esos controles de3B ni añadir otro catálogo de organizaciones. Sin ejecución en la primera instalación; no campos de precio, cobro o cuota.
- `archive_manifests`: UUID, org_id, versión de formato/política, corte UTC, intervalo de ingreso, cantidades exactas por tipo, digest de contenido, ubicación privada opcional y estado planned/copied/verified/cancelled. Verificación nunca equivale a permiso de borrar. Comandos con operation_id y revisión para idempotencia/conflictos.
- La lista exacta de miembros por tipo/UUID y sus huellas pertenece al manifiesto privado versionado; no crear inicialmente una segunda fila SQL por cada posición. Reutilizar los IDs/recibos existentes durante planificación. Si una recuperación futura exige un índice de ubicación por identidad, presentarlo junto al contrato de retirada física, no duplicar ahora toda la historia en un índice auxiliar.

RLS forzada, sin grants directos a anon/authenticated/service_role sobre tablas privadas. RPCs con identidad y org verificadas reutilizan el contrato autorizado existente; SECURITY DEFINER con search_path vacío si resultan necesarias. Operación de copia separada de la API de lectura; no ejecución desatendida ni acceso Storage de terceros. Un cambio de plan no reescribe historia ni activa un archivo retroactivo.

## 3. Unidad de archivo y recuperación
Primero planificar/copiar, sin retirar originales. El paquete incluye posiciones, recibos con raw_payload/respuesta originales, eventos vinculados y referencias/versiones necesarias. Preservar registros legacy sin inventar recibos/campos ausentes. No incluir credenciales runtime, hashes de acceso o refresh tokens.

Formato versionado y manifiesto, tiempos UTC/textos originales, UUID y tipos exactos; lectura reversible sin pérdida numérica. Huella sobre representación persistida definida, no sobre una reconstrucción desde objetos JavaScript que pueda cambiar números. JSONB conservado no permite prometer recuperación de lexemas HTTP originales que nunca fueron almacenados. No descargar fotos u objetos de otros módulos para archivar GPS.

Clasificar antigüedad de ingreso con created_at y corte aprobado para evitar que un reloj de captura atrasado vuelva elegible una muestra recién recibida. Conservar recorded_at para consultas de adquisición. Filas sin evidencia suficiente o dependencias completas quedan bloqueadas para archivo, no desaparecen del conjunto.

Un almacén privado existente se reutilizará solo si sus reglas, prefijos por org y retención son compatibles. No mezclar archivos GPS con artefactos de informes ni cambiar buckets/políticas sin propuesta específica. No contratar un destino externo. Evitar copiar todas las tablas a tablas paralelas que dupliquen indefinidamente el coste.

## 4. Reducción física: decisión posterior, no parte de la primera ejecución
Una copia verificada NO libera espacio en Postgres y puede aumentar el coste de Storage. La optimización local reduce consultas redundantes, no demuestra ahorro monetario ni reducción de bytes persistidos.

La FK receipts.position_id y las referencias de eventos impiden retirar posiciones aisladas. Para liberar espacio hará falta aprobar un contrato adicional que mantenga identidad/idempotencia y recuperación de evidencia durante todo el tiempo en que sean posibles reintentos: registro permanente de identidad + ubicación de evidencia/recibo y lectores compatibles, o un esquema físico que conserve el contrato lógico. No basta guardar solo un hash para comparar cualquier payload histórico ni borrar una clave idempotente por edad.

No se propone ahora particionamiento masivo, compresión destructiva, simplificar coordenadas, eliminar raw_payload o reducir el muestreo. Requieren impacto probado y una decisión explícita. No se habilita delete automático ni un cron de purga.

## Impacto y recuperación
| Cambio propuesto | Impacto | Recuperación segura |
|---|---|---|
| Coordinación local de lecturas | Menos consultas idénticas concurrentes; misma fuente/tiempo/límites. No resultados antiguos en caché. | Retirar el consumidor compartido y volver a lectura directa. No datos que restaurar. |
| RPC/índice de última posición | Mejora equidad y acceso temporal; índice añade almacenamiento y coste de escrituras. | Desactivar consumidor, conservar tablas/filas; retirar índice/función solo si no hay dependencias. Sin DROP CASCADE. |
| Política y manifiestos privados | Control adicional, sin movimiento automático. | disabled por defecto; conservar decisiones/manifiestos si se usaron. Retirada física solo antes de uso y con dependencias verificadas. |
| Copia futura a archivo | Puede aumentar almacenamiento hasta aprobar retirada de origen. | Marcar cancelado, conservar originales y evidencia. No borrar objetos como rollback automático. |

La eventual migración debe ser aditiva, incluir precondiciones/ACL y verificación local conjunta con3B. Antes de cualquier archivo real: validar recuperación autorizada, huellas, referencias e idempotencia sin alterar la historia. Estas son condiciones de una implementación futura, no pruebas repetidas ejecutadas ahora.

## Siguiente decisión
GO para la mejora local de lecturas si sus pruebas/build pasan. Presentar esta propuesta antes de preparar SQL implementable. No hay autorización inferida de instalación, política temporal comercial, archivo ni retirada física. El coste real y los planes de ejecución de Preview siguen sin medirse en esta tarea, por prohibición de SQL remoto.
