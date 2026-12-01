# GeoField Operations: documento maestro

Fecha: 2026-11-27. Entorno autorizado: rama preview, Supabase mujwsfhkocsuuahlrssn.
Estado actualizado 2026-11-30: Operations 1D/1E y formularios 2B–2C-C validados dentro del alcance registrado; 3A/3B/3C y 4A/4B/4C web verificadas. 4D v2 experimental publicada y consulta web validada; prueba física diferida por el usuario. Fase4 parcial: fichajes y jornadas offline/Android pendientes. 5A aplicada y verificada (catálogos universales cerrados de Incidencias); 5B SQL/RPC aplicadas y verificadas; 5C editor y piloto web autenticado validados; base 5D-A aplicada/verificada; 5D-B aplicada y 5D-C selector/piloto web validados; 5E catálogo histórico en filtros, mapa y CSV publicado en Preview y validado localmente; piloto autenticado 5E validado. 5F-A prioridad/responsable aplicada y verificada en Preview; 87 pruebas locales, datos legacy intactos y sin advertencias nuevas; 5F-B API publicada en Preview y verificada con 238 pruebas y rechazos HTTP; 5F-C interfaz y piloto web autenticado validados con 117 pruebas y seis vistas simuladas; prioridad/responsable web operativos. 5F-D-A lectura por lotes aplicada y verificada en Preview con 37 pruebas locales y datos intactos; 5F-D-B API, mapa, filtros y CSV publicados y piloto autenticado de solo lectura validado; 237 pruebas y seis vistas simuladas aprobadas. 5G-A acciones correctivas aplicada/verificada en Preview,106 pruebas locales y36 denegaciones remotas aprobadas; 5G-B RPC/API aplicada/verificada con55 pruebas SQL locales,270 API/regresión y18 comprobaciones RPC remotas; 5G-C interfaz y piloto web autenticado validados:294 pruebas,18 focalizadas finales, seis vistas simuladas y dos acciones conservadas con auditoría. 5H concentración por cuadrícula y CSV publicada/verificada en Preview:83 pruebas, seis vistas simuladas y piloto autenticado de solo lectura con CSV real. Fase5 parcial. Producción sin cambios.

## Objetivo y alcance

Evolucionar GeoField GPS a gestión y productividad universal de operaciones de campo.
Agricultura, seguridad, construcción, mantenimiento, servicios técnicos, logística, flotas de vehículos y activos
son configuraciones del producto, no aplicaciones ni esquemas independientes.
La primera oportunidad es registrar avances del personal sin maquinaria, complementando
Wialon/Hecterra sin exigir que el cliente reemplace esos sistemas.

La instrucción «Avancemos» autoriza preparar la primera entrega. La autorización del SQL
concreto sigue siendo una puerta independiente antes de ejecutar una migración.
No autoriza Producción, main, cambios de planes, checkout ni suscripciones.

## Evidencia y límites

- Repositorio inspeccionado: C:/dev/geocercas-app-starter/geocercas-app.
- Rama confirmada por HEAD y git status: preview.
- Git tiene cambios previos en Landing.jsx, TrackerDashboard.jsx y documentación, además
  de archivos no rastreados. No se incorporan ni revierten como parte de Operations.
- Supabase Preview confirmado mediante get_project: pruebatugeo, ACTIVE_HEALTHY, Postgres 17.
- Metadatos vivos de tablas, columnas, PK/FK, índices, constraints, triggers, funciones,
  grants, default ACL y políticas revisados mediante herramientas y consulta READ ONLY.
- No se hicieron escrituras en Supabase ni se inspeccionó Producción.
- No se certifican deployment actual de Vercel, versión instalada de Android ni rendimiento.
- PDF de referencia: C:/dev/Documentacion/Rivales/Agrotracks_Funcionalidades_y_Reportes_2026-11_con_Sanidad_v2.pdf,
  11 páginas inspeccionadas. Sus afirmaciones comerciales no certifican su arquitectura.

## Correcciones y hallazgos de la auditoría viva

1. personal tiene registros; org_people está vacío. Reutilizar personal.id para participantes.
2. activities y planning_items existen. No crear un segundo catálogo de labores ni otra
   tabla con el mismo propósito de planificación.
3. geofences tiene UNIQUE(org_id,id), reutilizable para referencias compuestas.
4. activities, personal, asignaciones y planning_items necesitan claves únicas compuestas
   si los nuevos vínculos deben impedir referencias y movimientos entre organizaciones.
5. No hay triggers de usuario en tracker_positions en la consulta realizada. El handler
   Vercel no escribe directamente latest/eventos; la existencia de funciones de sincronización
   por sí sola no acredita ejecución automática. No cambiar este pipeline en Fase 1A.
6. El Android Preview local contiene SQLite y confirma solo stored=true. El backend puede
   responder stored=false por geocerca. Es una incompatibilidad contractual que requiere
   prueba específica; no se ha reproducido en teléfono en esta etapa.
7. recorded_at en el servicio local se construye al procesar el callback. No representa
   necesariamente la hora original de Location. No usarlo para prometer precisión temporal fina.
8. Los metadatos vivos de asistencias no incluyen org_id, pese a que un helper local lo usa.
   No reutilizar ese helper como base de la ejecución Operations sin resolver su contrato.
9. activities admite hourly_rate NULL en el esquema, aunque su API exige tarifa positiva.
   El piloto usará actividades existentes; permitir costo desconocido sería un cambio separado.
10. org_members y memberships no son intercambiables: org_members solo admite owner/admin/tracker;
    memberships incluye viewer. Definir autorización de Operations a partir de org_members activo,
    sin convertir perfiles o el cuerpo HTTP en autoridad.

## Seguridad existente: hallazgos fuera del cambio

El Security Advisor no está limpio. Se observaron 33 avisos INFO de RLS sin políticas,
85 avisos de search_path mutable, 3 de extensiones en public, 286 sobre funciones
SECURITY DEFINER ejecutables por anon, 293 por authenticated y 1 de protección de
contraseñas filtradas desactivada. Los conteos corresponden a hallazgos, no a vulnerabilidades
explotadas ni a objetos únicos. Requieren análisis por función y permisos efectivos.

En particular, activities_write_by_membership es una política PERMISSIVE ALL más amplia
que las políticas administrativas. Una política DELETE false no la anula. Se registra para
una revisión separada; no se corrige silenciosamente ni se copian esas políticas a Operations.

Referencias oficiales:
- https://supabase.com/docs/guides/database/database-linter?lint=0011_function_search_path_mutable
- https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable
- https://supabase.com/docs/guides/database/postgres/row-level-security

## Comparación funcional con Agrotracks

| Referencia | Base GeoField | Brecha | Prioridad |
|---|---|---|---|
| Recorridos personales, p2 | TrackerDashboard y RPC de rutas | Atribución a labor, calidad, datos excluidos | P2 |
| Cobertura por equipo/labor/periodo, p3 | Geocercas, mapas, PostGIS | Cuadrillas y cobertura espacial verificable | P2 |
| Novedades sanitarias y mapas, p4 | Incidencias, fotos, GPS, estados | Categorías universales y mapas de concentración | P1-P2 |
| App offline e inicio de labores, p5 | SQLite e IndexedDB por módulo | Ejecución y avances offline | P1 |
| Clasificación de movimientos, p6 | Speed/heading opcionales | Clasificador validado y confianza | P3 |
| Asistencia y horas por labor, p7 | Asignaciones y reportes | Jornadas, excepciones y validación | P2 |
| Polinización e histórico, p8 | Actividades y gráficos | Formularios y cantidades universales | P2 |
| Producción y báscula, p9 | Infraestructura analítica | Datos productivos y adaptador externo | P2-P3 |
| Formularios configurables, p10 | Controles, fotos, colas | Definición/versiones/respuestas | P2 |
| Reportes y distribución, p11 | Reportes fijos y CSV | Plantillas, Excel/PDF, automatización | P2-P3 |

El PDF no permite atribuir garantías de idempotencia, precisión, seguridad, escalabilidad,
aprobación de avances o versionado al competidor. Precios del competidor: aportados por el usuario.

## Arquitectura propuesta

Catálogo activities -> planificación planning_items -> órdenes -> participantes -> sesiones
y avances -> validación -> agregados/reportes. GPS, visitas e incidencias son fuentes vinculadas,
no sustitutos del avance declarado ni de su aprobación.

Fase 1A añade únicamente org_operations_settings, operation_units, work_orders y
work_order_participants. No incluye RPC, interfaz, progresos, sesiones, fotos ni activaciones.
Todas las tablas nuevas tendrán RLS y cero privilegios para PUBLIC/anon/authenticated/service_role.
La ausencia de políticas es intencional en esta etapa cerrada, como en el núcleo inicial de Incidencias.

Fase 1B debe añadir un contrato transaccional revisado, con actor derivado del servidor,
permisos RPC mínimos, comprobación de org_members activo y datos del mismo org_id.
No conceder permisos directos genéricos para evitar errores de acceso.

## Decisiones de diseño

- Reutilizar actividades y personas; asignaciones GPS permanecen independientes.
- Una orden puede referenciar planificación, pero no modifica planning_items automáticamente.
- Ubicación geofence opcional en el esquema para usos multisectoriales. El piloto puede exigirla
  según política de organización y autorización, sin inventar parcelas para trabajos no territoriales.
- Participantes referencian personal; assignment_id es opcional. La pertenencia a la misma
  organización se impone por FK compuesta. La coherencia persona/actividad/geocerca de una
  asignación requiere validación en la futura RPC; Fase 1A no ofrece escritor alguno.
- Unidades por organización con dimensión y precisión; no hay conversiones implícitas.
- Usar decimal para cantidades. Rechazar NaN, cantidades no positivas y rangos excesivos.
- Los futuros avances serán incrementales y auditables; total declarado y total aprobado separados.
- Idempotencia futura: operation_id estable + hash del cuerpo + respuesta persistida atómicamente.
- Inicio/pausa/reanudación/cierre no equivalen a nómina ni asistencia validada.
- Unidades y metas no se editan retroactivamente después de avances sin un flujo de revisión.
- Offline transversal: preservar identidad original, versión de formulario, operaciones y fotos
  hasta confirmación; cuarentena y resolución explícita de conflictos; no sobrescritura silenciosa.
- Mantener ES/EN/FR y patrón visual REPORTES.

## Fases, dependencias y estado

| Etapa | Entrega | Puerta | Estado |
|---|---|---|---|
| 0 | Auditoría documental, estática y de metadatos | Evidencia y discrepancias registradas | Parcial; Vercel/Android vivo pendientes |
| 1A | Fundación cerrada, cuatro tablas y referencias | SQL revisado, prueba aislada, autorización exacta | Aplicada/verificada en Preview; 20261127230339 |
| 1B | RPC/API de unidades y órdenes | Autenticación, roles, concurrencia, denegaciones | Validada: correctivo 20261127234748 y 17 comprobaciones HTTP aprobadas |
| 1C | Ejecución individual, avances y validación | Idempotencia y estados auditables | Aplicada 20261128034255; 34 comprobaciones HTTP aprobadas y fixtures retirados |
| 1D | UI, offline, fotos y Android Preview | Prueba física, i18n y regresión GPS | Pilotos físicos online/offline, fotos, persistencia y sincronización validados dentro del alcance registrado |
| 1E | Cuadrillas e informe piloto | No doble conteo, validación del cliente | Piloto validado en Preview: vínculo, CSV, renombrado y cierre de pertenencia |
| 2 | Formularios versionados | Respuestas offline y condiciones | 2A/2B/2C aplicadas; editor, versiones, respuestas, fotos, offline y piloto Android v24 validados en el alcance registrado |
| 3 | Cobertura geográfica | Calidad GPS, huecos y desconocidos | 3A aplicada; pilotos 3B/3C confirmados; contexto histórico y dimensiones futuras pendientes |
| 4 | Jornadas y clasificación | Evidencia de campo y confianza | Parcial: 4C web y 4D v2 experimental verificadas; piloto físico diferido, fichajes/offline/Android pendientes |
| 5 | Incidencias universales | Historial compatible y permisos | 5A/5B aplicadas; RPC verificadas y API publicada; 5C editor y piloto web autenticado validados; base 5D-A aplicada/verificada; 5D-B aplicada y 5D-C selector/piloto web validados; Fase5 parcial |
| 6 | Productividad y reportes | Fuente, unidades y exportación íntegra | 6A–6C verificadas en Preview;6D CSV/XLSX y flujo PDF validados, PDF confirmado por el usuario |
| 7 | Automatización/integraciones | Trabajos idempotentes y conciliación | 7A–7D aplicadas/verificadas en Preview; trabajador manual y artefactos privados con piloto real CSV/XLSX aprobados. 7E–7H y7I-A–C verificadas; programaciones únicas con despacho manual, recuperación y auditoría probadas en sesión autenticada.7I-D-A aplicada/verificada;7I-D-B API de selección y despacho supervisado publicada. 7I-D-C interfaz publicada y piloto autenticado de lotes/replay/recuperación aprobados; conflicto remoto de un elemento cancelado verificado con autorización específica. Tareas periódicas, entregas y retención automáticas pendientes |
| 8 | Monetización | Costos y adopción medidos | Pendiente |

Adelantar configuración universal básica de Incidencias cuando el piloto lo requiera.
No iniciar la etapa siguiente antes de validar la anterior. Push/deploy Preview después
de una entrega validada; jamás promover a Producción por esta autorización.

## Criterios de aceptación y pruebas

Fase 1A: compilación PostgreSQL 17; cero organizaciones activadas; cuatro tablas cerradas;
denegaciones de acceso y referencias cruzadas; preservación de identidad histórica;
cantidades/fechas/estados válidos; unicidad de participantes; reversión ensayada.
Las pruebas locales usan dependencias mínimas verificadas y no reproducen todos los triggers
existentes. La prueba local no certifica integración remota ni Android.

Fases 1B-1E: sesión web/runtime; tracker no hereda privilegios de admin; revocación inmediata;
conflicto entre versiones; mismo UUID con cuerpo alterado; carreras de doble inicio y aprobación;
tiempos nocturnos y zona de organización; fotos parciales; reinicio offline y reconexión;
cambio de usuario; CSV íntegro; validación física Android; compatibilidad de clientes antiguos;
comparación GPS antes/después. No usar un build correcto como prueba end-to-end.

## Costos y monetización

Supuesto de dimensionamiento: 8h/día, 22 días/mes. A un minuto, 100 trackers generan
1.056.000 puntos/mes; 1.000 generan 10.560.000. A cinco minutos, dividir por cinco.
No multiplicar almacenamiento por retención sin considerar cuotas, índices y agregados.
Medir fotos, consultas y transferencia; no prometer costos por trabajador sin piloto.

Planes del código: Free 0/2 trackers; Pro 29/10; Enterprise 99/50; Enterprise100 169/100.
El último ya existe en código y documentación, aunque no se verificó comercialmente en vivo.
Operations 59/249/449 son hipótesis. Definir si son precios totales o adicionales.
No modificar planes, Dodo, Paddle, Google Play ni facturación en estas etapas.

## Reversión

Antes de aplicar: revisión del proyecto destino, conteos y objetos, y transacción atómica.
Si lock_timeout falla, abortar; no reintentar con bloqueo indefinido.
Mientras no existan datos Operations ni dependencias nuevas, puede retirarse solo esta
fundación con el script de reversión revisado y sin CASCADE. Con datos, detener y diseñar
una reversión que conserve historia; no borrar avances o evidencias automáticamente.
La migración no borra ni altera filas existentes, pero sus FKs restringen futuros borrados
y cambios de organización de referencias históricas: impacto que requiere autorización.

## Decisiones e historial

2026-11-27: usuario pide avanzar; se revisa Preview vivo y se preservan cambios previos.
Se elige personal sobre org_people vacío. Se prepara Fase 1A cerrada para revisión SQL.
El usuario autoriza expresamente el SQL concreto únicamente en mujwsfhkocsuuahlrssn.
Se aplica como operations_foundation_stage1a_preview, versión 20261127230339.
SHA256 del archivo aprobado: C09F29E074A9C5E0330AA8D49B0F00E21A0E533B6F9A9EF7BDDE953F0CF7127A.
Verificación remota: cuatro tablas con RLS; cero filas y organizaciones activadas;
cero privilegios directos para anon/authenticated/service_role; siete índices operativos;
cuatro constraints únicos nuevos y referencias compuestas presentes. Producción no consultada.
Advisor: RLS sin políticas pasa de 33 a 37 hallazgos INFO (cuatro tablas cerradas intencionalmente);
los otros cinco tipos de aviso conservan sus conteos anteriores. No se corrigieron hallazgos ajenos.
Sin pruebas de escritura remotas, activaciones, nueva API ni interfaz. Estado de pruebas: ver
GEOFIELD_OPERATIONS_STAGE1A_VALIDATION.md, que registra resultados reales sin equipararlos a remoto.

2026-11-27: usuario valida 1A y pide continuar. Se prepara la API /api/operations en la
misma rama preview. Propuesta de dos tablas de idempotencia/auditoría y cuatro funciones
con EXECUTE limitado. Pruebas locales SQL, concurrencia y API aprobadas; sin SQL remoto.
Contrato y límites: GEOFIELD_OPERATIONS_STAGE1B.md. No se declara 1B completada hasta
autorización, instalación y validación de integración en Preview.

2026-11-27: el usuario autoriza expresamente el SQL 1B, SHA256
07415BC6C1C63EE75B867529AE4CC815546D30DB619C875A51550B199C4CDB2C.
Se aplica operations_core_stage1b_preview (20261127232645) solo en Preview.
Dos tablas nuevas con RLS; cuatro funciones con permisos mínimos y search_path vacío;
seis tablas sin acceso directo para roles de aplicación. Lectura RPC y rechazos de identidad
comprobados con ROLLBACK. Cero datos/activaciones; dos avisos INFO esperados nuevos.
No se valida todavía escritura autenticada mediante API ni se inicia 1C.

2026-11-27: prueba HTTP aislada confirma autenticación, permisos, creación y replay sin
duplicados; detecta timeout repetible en conflictos de negocio SQLSTATE 40001. No se aprueba
1B. Fixtures completamente retirados y verificados. Se prepara cambio acotado a PT409 en
save_operations_core, probado con PostgreSQL 17 y PostgREST 14.1 locales. Archivo concreto
pendiente de aprobación; no se modificó SQL remoto ni se inició 1C. Ver
GEOFIELD_OPERATIONS_STAGE1B_HTTP_VALIDATION.md.

2026-11-27: correctivo PT409 autorizado y aplicado como 20261127234748 en Preview.
Cuatro reemplazos verificados, firma y permisos conservados. Repetición HTTP completa:
17 comprobaciones aprobadas, incluidas publicación, auditoría, reintentos y conflictos 409.
Reconciliación y limpieza completas de organización y usuarios sintéticos. 1B validada
para su alcance API; 1C, interfaz y Android siguen pendientes. Producción sin cambios.

2026-11-27: usuario pide ejecución y registro de avances 1C. Se prepara API/RPC de
inicio/pausa/reanudación/cierre, avances incrementales y revisión administrativa separada.
Pruebas: 52 PostgreSQL + 7 HTTP local + 9 adicionales, rollback vacío/reaplicación y
367 pruebas Node aprobadas; build correcto. No se ejecutó SQL 1C remoto. Detalles en
GEOFIELD_OPERATIONS_STAGE1C.md y registro en GEOFIELD_OPERATIONS_PROGRESS.md.

2026-11-27: usuario autoriza el SQL concreto 1C solo en Preview. Archivo aprobado verificado
y aplicado como operations_execution_stage1c_preview, versión 20261128034255. RLS/grants
verificados; 34 comprobaciones HTTP web/runtime y conciliación aprobadas. Fixture completo
retirado, incluido Auth y runtime; cero activaciones. 1C validada para API/persistencia.
1D (interfaz, offline, fotos y Android físico) sigue pendiente. Ver documento y registro 1C.

2026-11-27: preparación 1D autorizada. Interfaz ES/EN/FR, cola offline con UUID/identidad y
conservación de fotos; tiempos declarados sin validación frente a recepción servidor.
Dos tablas y bucket privado propuestos, sin SQL remoto. Android Preview aislado compila
y pasa 74 pruebas; no se altera el proyecto original. Usuario sin dispositivo disponible.
La revisión visual y el transporte Storage real siguen pendientes. No iniciar 1E ni
declarar 1D completada hasta las validaciones y autorización pendientes.

2026-11-27: SQL 1D expresamente autorizado y aplicado solo en mujwsfhkocsuuahlrssn,
versión 20261128043707. Bucket/permisos verificados; 47 comprobaciones HTTP Storage/API
aprobadas y limpieza íntegra de fixtures. Revisión visual autenticada y prueba física
Android/GPS pendientes. La fase 1D no se declara completa ni se inicia 1E.


## Actualización 2026-11-29 — transición a Fase 3

Usuario confirma piloto físico Android v24 de formularios: captura online y offline, persistencia tras cerrar/reabrir sin red, sincronización y foto privada. Las confirmaciones y CSV muestran hora local con zona y conservan timestamps originales; la lista se ordena por recepción descendente. El detalle de evidencias y límites está en el registro de avances, sin declarar que cada requisito futuro de Incidencias/reportes ya esté implementado.

3A prepara una RPC de lectura service-role-only, SECURITY INVOKER, que reutiliza la fuente espacial existente con paginación, corte de recepción y digest de contexto, y un analizador backend de calidad/tramos. SQL no aplicado; no hay API/mapa nuevo habilitado. Ver GEOFIELD_COVERAGE_STAGE3A_REVIEW.md para criterios, pruebas, permisos y reversión.

3B: después de verificar la base autorizada, API de gestor y mapa Leaflet con filtros, muestra completa por ventana, exclusiones y discontinuidades visibles. Mantener GPS, asistencia, avance declarado y avance aprobado como fuentes distintas. 3C: estudiar cuadrícula/huella GPS y contexto espacial histórico; ninguna superficie GPS se convierte en superficie trabajada. Las dimensiones cuadrilla/labor requieren atribución histórica, sin reclasificar registros por la pertenencia actual.

2026-11-29 — SQL exacto 3A autorizado y aplicado solo en Preview: gps_coverage_read_foundation_stage3a_preview / 20261129213546. Función invoker solo service_role; seis rechazos de acceso/contrato comprobados y lectura de 390 puntos únicos en dos páginas contrastada con la fuente. Conteos GPS/geocercas/asignaciones y RPC anterior sin cambios. 3A validada; API/mapa de 3B todavía no habilitados. Ver GEOFIELD_COVERAGE_STAGE3A_APPLIED.json.

2026-11-29 — 3B implementada: API de lectura owner/admin y mapa GPS con filtros de ventana/persona/geocerca/calidad, geometría canónica y muestra completa. 646 pruebas aprobadas, build Preview correcto y seis revisiones visuales sintéticas. Sin SQL/APK/Producción. Publicación y piloto autenticado pendientes al preparar este registro; ver GEOFIELD_COVERAGE_STAGE3B_REVIEW.md. No iniciar 3C.

2026-11-29 — 3B publicada en Preview, commit c42cf00bc66dde82769f3dcc95a6fe615c208f00, Vercel success. Página HTTP 200; API rechaza anónimo 401, runtime 403, token inválido 403 y POST 405. Cinco comprobaciones remotas aprobadas, sin escritura. Piloto owner/admin autenticado pendiente.

2026-11-29 — Usuario confirma piloto 3B y solicita 3C. Implementada cuadrícula fija y huella de celdas ocupadas (50/100/250 m nominales), solo sobre puntos aceptados de 3B. Conteos sin interpolación, sin recorte a geocerca ni cálculo de superficie trabajada. No requiere SQL/APK; sin cambios Producción. Build Preview correcto y seis casos visuales sintéticos aprobados. Regresión completa: 652/653 aprobadas, una espera de carga en formulario offline; repetición aislada de ese archivo y UI cobertura: 16/16 aprobadas. Publicación/piloto 3C pendientes al preparar este registro. Ver GEOFIELD_COVERAGE_STAGE3C_REVIEW.md.

2026-11-29 — Usuario confirma 3C y solicita continuar. Preparada 4A: base cerrada de jornadas planificadas por organización/persona y orden opcional, zona horaria e instantes separados, sin migrar asistencia antigua ni interpretar GPS como trabajo. Hallada incompatibilidad org_id/created_at en helpers de asistencias; archivos preservados. SQL no aplicado, SHA256 6AFD029A84FC7BB16866E12578FCE616E7F4C2584863B3F6B9C9D7D7AE5B0D5F. 42 pruebas SQL locales y 36 de contrato/regresión aprobadas; build correcto. Tabla nueva aún ausente y cuatro fuentes antiguas conservan cero filas. API, UI, fichajes/revisión y clasificación pendientes de 4B–4D. Ver GEOFIELD_SHIFTS_STAGE4A_REVIEW.md.

2026-11-29 — SQL 4A exacto autorizado y aplicado exclusivamente en Supabase Preview mujwsfhkocsuuahlrssn: operations_shifts_foundation_stage4a_preview / 20261130014021. Hash 6AFD029A84FC7BB16866E12578FCE616E7F4C2584863B3F6B9C9D7D7AE5B0D5F. Tabla vacía, RLS activo/cero políticas, cliente y service_role sin privilegios; tres lecturas reales rechazadas con 42501. Trigger invoker privado con search_path vacío, restricciones e índices verificados. Conteos conservados: cuatro fuentes asistencia/eventos en cero y posiciones GPS 26.644. Asesores WARN sin cambios; INFO RLS sin políticas 51→52 por la nueva tabla cerrada intencionalmente. Sin UI/API nueva, APK ni Producción. 4A validada para fundación; siguiente 4B, no iniciada en este cierre. Evidencia GEOFIELD_SHIFTS_STAGE4A_APPLIED.json.

2026-11-29 — 4B preparada: API /api/shifts de jornadas (borrador/edición/publicación/cancelación), snapshots, auditoría atómica, versiones e idempotencia SHA256; publicación sin solapamientos por bloqueo transaccional de persona. SQL adicional NO aplicado, SHA256 B4599EBAD4DED73CC7AD8DDB6A117E318EFD991311669D3B9EF6B3A17A313874. 62 comprobaciones PostgreSQL17 locales con concurrencia, 63 de API/contrato incluidas en 716 de regresión completa; todas aprobadas. Build Preview correcto. Lectura remota: 4A vacía, 26.644 posiciones, RPC/tablas 4B ausentes. Sin UI, APK ni Producción. Hasta aplicar SQL exacto, API devuelve shifts_not_ready para solicitudes autorizadas. Ver GEOFIELD_SHIFTS_STAGE4B_REVIEW.md.

2026-11-29 — SQL 4B exacto autorizado y aplicado solo en Supabase Preview mujwsfhkocsuuahlrssn: operations_shifts_api_stage4b_preview / 20261130020143. SHA256 B4599EBAD4DED73CC7AD8DDB6A117E318EFD991311669D3B9EF6B3A17A313874. RLS y cierre de acceso directo en tres tablas, RPC EXECUTE solo service_role, funciones/search_path verificados. Pasaron 11 comprobaciones RPC en transacción revertida (creación/replay/edición/publicación/snapshot/solapamiento/versión/cancelación/auditoría/denegación) y tres rechazos reales 42501 por rol. Cero planes/eventos/journal tras ROLLBACK; posiciones 26.644 y fuentes asistencia/eventos en cero conservadas. WARN de asesores iguales; INFO RLS sin políticas 52→54 por dos tablas cerradas nuevas. Sin usuarios/sesiones Auth nuevos, UI, APK ni Producción. 4B validada para SQL/RPC; piloto de escritura por sesión web e interfaz corresponde a 4C, no iniciada por este cierre. Ver GEOFIELD_SHIFTS_STAGE4B_APPLIED.json.

2026-11-29 — 4C web preparada: pestaña/ruta Jornadas, borrador/edición/publicación/cancelación e historial con zona explícita. IndexedDB conserva operación incierta y UUID por cuenta/org, reserva atómica entre pestañas, reintento exacto y archivo sin borrar servidor. Horarios nocturnos, DST y mensajes rojos ES/EN/FR. 749 pruebas de regresión aprobadas (incluyen 33 focalizadas), build correcto y seis casos Chrome aislados con frontend/IndexedDB reales y API simulada; recarga tras respuesta perdida no duplica operación. Sin SQL/APK/Producción. Publicación y piloto autenticado pendientes al preparar este registro. Alcance 4C web, no fichajes ni jornadas offline/Android.

2026-11-29 — 4C web publicada y piloto autenticado completado en Chrome con owner existente de Test Limite Org. Implementación b62cd1b; ajuste db85c2f corrige captura inmediata de input de fechas para que campo, UTC visible y persistencia coincidan. 34 pruebas focalizadas y 750/750 finales aprobadas; build final correcto. Seis casos visuales/recuperación simulados ya aprobados. Piloto real: formulario inválido, creación, edición motivada/nocturna, publicación, snapshot, rechazo rojo de solapamiento, motivo obligatorio de cancelación, historial antes/después y persistencia tras recarga. Conciliación remota: 2 jornadas canceladas (versiones4/2), 6 operaciones, 6 eventos; último after_state igual a cada jornada; cero publicadas y cero pendientes/alertas al final en UI. Pruebas conservadas, sin borrado histórico. Posiciones26.644 y asistencias/attendances en cero conservadas. Sin nuevos SQL, usuarios/sesiones Auth, permisos, APK ni Producción. Alcance validado: planificación web con sesión; fichajes, jornadas offline/Android y clasificación no incluidos. Evidencia GEOFIELD_SHIFTS_STAGE4C_WEB_PILOT_RESULT.json.

2026-11-30 — 4D inicial experimental preparada: movimiento GPS neto por series en Cobertura GPS, reglas versionadas y motivos de insuficiencia. Misma fuente completa/snapshot 3A, sin nuevas lecturas ni SQL. No acredita actividad, asistencia ni horas trabajadas; validación física pendiente. Regresión: 773/774 iniciales; único fallo en selector de prueba corregido y repetición UI 14/14 aprobada. Build y seis vistas Chrome aisladas ES/EN/FR desktop/móvil aprobados. Prueba focalizada final y publicación/piloto web en curso. Ver GEOFIELD_MOVEMENT_STAGE4D_REVIEW.md.


Cierre 4D inicial 2026-11-30: 58/58 pruebas focalizadas finales aprobadas, incluyendo snapshot común y UI corregida; regresión amplia previa 773/774, único fallo del selector de prueba resuelto en repetición. Build y seis vistas simuladas aprobados. Commit runtime 371b338ed6094fc47b52e7bd4e1e37970e821b31 publicado en preview; Vercel success. Piloto autenticado de consulta pendiente: conexión de pestaña devolvió Debugger unattached y alternativa nativa detectó actividad manual, por lo que se detuvieron los clics. No se cambiaron datos remotos durante esta comprobación. Validación física sigue pendiente.


2026-11-30 — Ajuste 4D v2 publicado como 8e34641 (Vercel success) y consulta owner verificada en Preview. Misma ventana histórica:387 puntos,383 aceptados,4 excluidos, aviso383 sin estado de simulación conocido y cuadrícula119 conservados. Nuevas112 ventanas:19 sin desplazamiento neto detectable,2 lentas,38 rápidas,43 no clasificables,10 insuficientes; son etiquetas heurísticas no validadas físicamente. Detalle muestra ventana30,01 s y resto9,97 s, fechas locales descendentes; paginación100→112 sin truncar cálculo, botón final desaparece. 96 pruebas relevantes y build aprobados. Solo lectura; sin SQL/APK/Producción. Evidencia GEOFIELD_MOVEMENT_STAGE4D_V2_WEB_PILOT_RESULT.json. Siguiente: contraste físico documentado con reposo y caminata conocidos; no inferir trabajo/asistencia.


2026-11-30 — Usuario difiere prueba física4D y pide continuar plan maestro. Se mantiene Fase4 parcial y se prepara5A: dos catálogos cerrados de categorías/subcategorías universales por organización, adecuados también para flotas. Auditoría viva metadata/RLS/grants/constraints/índices/triggers/RPC, sin contenido personal. Cero cambios a incidencias/RPC/historial existentes; tablas nuevas aún ausentes. 52 comprobaciones SQL locales PostgreSQL17 y 33 pruebas de regresión aprobadas. SQL exacto pendiente de autorización, SHA256 DEA7BCF6CF70E942C9E131F7A576C4199415232C711A93209D81FD6265E6B059. Sin SQL remoto, UI, APK, facturación ni Producción. Detalle GEOFIELD_INCIDENTS_STAGE5A_REVIEW.md.


2026-11-30 — Usuario autoriza SQL5A exacto únicamente en Preview mujwsfhkocsuuahlrssn. Hash DEA7BCF6CF70E942C9E131F7A576C4199415232C711A93209D81FD6265E6B059 comprobado; aplicada incidents_catalog_foundation_stage5a_preview /20261130095932. Dos tablas vacías, RLS activo, cero políticas y privilegios exclusivos postgres. Pasaron24 denegaciones reales SELECT/INSERT/UPDATE/DELETE para anon/authenticated/service_role en ambas tablas, en transacción revertida. Se preservan hashes de las6 funciones y constraints de incidents; conteos1 incidencia,1 evento y26.644 posiciones. Asesores WARN sin cambios; INFO RLS sin políticas54→56, esperado por las2 tablas cerradas. Sin seed, activación, API/escritores nuevos, UI, APK o Producción. 5A aplicada/verificada; siguiente5B API con auditoría/idempotencia antes de habilitar catálogos. Ver GEOFIELD_INCIDENTS_STAGE5A_APPLIED.json.


2026-11-30 — 5B preparada por solicitud del usuario: API /api/incident-catalog con contrato cerrado, actor verificado y revalidación SQL, read tracker activo y administración owner/admin. RPC nuevas propuestas, journal SHA256/replay y auditoría atómica before/after. Versiones/motivos obligatorios; código/padre inmutables; coherencia padre/hijo por bloqueo organizacional. 77 comprobaciones SQL locales incluidas carreras reales y rollback protegido,73 pruebas Node/API/regresión y build aprobados. SQL NO aplicado: SHA256 D415A429D77A73E3C68EEE8BA00152AF963AF138F37D8C8F99DCE90BEC33D64F. Tablas5A vacías,1 incidencia,1 evento antiguo,26.644 posiciones conservadas. Sin editor, APK, nuevas sesiones/usuarios, facturación o Producción. Endpoint devuelve catalog_not_ready hasta aprobación/aplicación. Ver GEOFIELD_INCIDENTS_STAGE5B_REVIEW.md.


2026-11-30 — SQL5B exacto autorizado y aplicado solo en Preview mujwsfhkocsuuahlrssn: incidents_catalog_api_stage5b_preview /20261130102441. SHA256 D415A429D77A73E3C68EEE8BA00152AF963AF138F37D8C8F99DCE90BEC33D64F. Cuatro tablas de catálogo/journal/eventos con RLS y sin acceso directo cliente/service_role; dos RPC EXECUTE solo service_role y helper invoker privado con search_path cerrado. Pasaron42 comprobaciones RPC/permisos reales dentro de transacción revertida: creación, replay idéntico, conflictos de payload/versión, coherencia padre/hijo, paginación y snapshots de auditoría, actor inválido,24 denegaciones de tabla y4 denegaciones RPC cliente. Catálogos/journal/auditoría finales en cero;1 incidencia,1 evento antiguo y26.644 posiciones conservados; hashes de6 funciones antiguas, settings y contenido de incidents iguales antes/después. Asesores WARN idénticos; INFO RLS sin políticas56→58 por las dos tablas cerradas nuevas, sin ampliar grants. Sin nuevas cuentas/sesiones Auth, seed, UI, APK ni Producción. Validado alcance SQL/RPC; API publicada498040c con73 pruebas locales y build, piloto HTTP autenticado/interfaz pendiente de5C. Evidencia GEOFIELD_INCIDENTS_STAGE5B_APPLIED.json.


2026-11-30 — 5C preparada: editor web owner/admin de categorías/subcategorías dentro de Incidencias, nombres ES/EN/FR, estado con motivo, versiones e historial antes/después. Reutiliza RPC5B, sin SQL nuevo ni sustitución del formulario/historial antiguo. Journal durable por cuenta/org para respuesta incierta, retry exacto tras recarga, exportación/archivo conservando; motor común extraído manteniendo DB/API de Jornadas. Pasaron99 pruebas relevantes y7 de repetición UI final, build y6 casos Chrome aislados con HTTP simulado/IndexedDB real; sin errores ni desbordes. Publicación/piloto autenticado pendientes de este registro. Sin APK, Auth nuevo, facturación ni Producción. Ver GEOFIELD_INCIDENTS_STAGE5C_REVIEW.md.


2026-11-30 — 5C publicada en Preview, runtime 4548e146b3fb8fefce8dd26e85a014fd121db8a7 y Vercel confirmado correcto. Piloto con sesión owner web existente de Test Limite Org: crear categoría/subcategoría PILOTO 5C de flotas, editar con motivo, errores rojos de requeridos/motivo y bloqueo del padre con hijo activo, desactivar hijo/padre y verificar persistencia tras recarga. Conciliación SQL de solo lectura: cinco operaciones y cinco eventos; categoría inactiva v3 y subcategoría inactiva v2, últimos after_state iguales a filas actuales. Hashes de incidencia/configuración iguales; una incidencia y un evento antiguo. Posiciones aumentaron de 26.644 a 30.411 durante el trabajo: no se afirma invariancia ni causa; el piloto no escribió GPS. Las filas de prueba se conservan inactivas con auditoría. 99 pruebas relevantes, repetición final UI 7/7 y seis casos visuales simulados aprobados; replay por respuesta perdida validado con HTTP simulado, distinto del piloto autenticado normal. Sin SQL nuevo, APK, usuarios/sesiones Auth nuevos ni Producción. Catálogos aún no vinculados a captura de incidencias nuevas. Evidencia GEOFIELD_INCIDENTS_STAGE5C_WEB_PILOT_RESULT.json.

2026-11-30 — Continuación solicitada tras 5C: preparada 5D-A, base cerrada de selección de catálogo por incidencia y snapshots de servidor. Tabla adicional sin modificar incidents/RPC/filas antiguas; trigger invoker privado, FK compuestas, versión/estado/padre validados, bloqueo compartido con editor 5B e inmutabilidad del historial. 36 comprobaciones PostgreSQL17 locales incluidas carrera real y rollback protegido, más 54 pruebas de regresión aprobadas. SQL NO aplicado: SHA256 17C1A22A92B8DF70B7C097B8AF27444717D2FB26C088727DD60D50B2AB458939. Tabla remota aún ausente; una incidencia/un evento antiguo y hashes incidents/settings preservados en baseline. Sin API/UI de captura nuevas, APK, Auth nuevo o Producción. Preparación para autorización concreta de SQL; siguientes API compatible/idempotente y selector/offline/piloto. Ver GEOFIELD_INCIDENTS_STAGE5DA_REVIEW.md.

2026-11-30 — SQL exacto 5D-A autorizado y aplicado solo en Preview mujwsfhkocsuuahlrssn como incidents_catalog_selection_stage5da_preview /20261130145908. SHA256 17C1A22A92B8DF70B7C097B8AF27444717D2FB26C088727DD60D50B2AB458939 verificado. Tabla vacía, RLS/cero políticas, tres FK compuestas e índices; trigger privado invoker, search_path cerrado y EXECUTE exclusivo postgres. Pasaron15 denegaciones reales de SELECT/INSERT/UPDATE/DELETE y función para anon/authenticated/service_role, en transacción revertida. Hashes de cuatro RPC existentes, contenido incidents y settings idénticos antes/después; una incidencia y un evento antiguo. Avisos WARN de seguridad iguales; INFO RLS sin políticas58→59 esperado por tabla cerrada. Se mantienen36 comprobaciones SQL locales y54 regresiones previas; no se afirma piloto HTTP5D. Sin seed/backfill, API/selector nuevo, APK, Auth nuevo ni Producción. Base5D-A aplicada/verificada; siguiente5D-B API compatible e idempotente antes de habilitar captura. Evidencia GEOFIELD_INCIDENTS_STAGE5DA_APPLIED.json.

2026-11-30 — Solicitada5D-B: API compatible de captura con catálogo preparada. POST create con catalog_selection y GET catalog=1 usan RPC nuevas; camino legacy intacto. Actor verificado, membresías/módulo, reutilización de validación GPS/geocerca/asignación, core+selección+journal atómicos y replay antes de consultar catálogo vigente. Snapshots históricos en lista/detalle/datos de informe; no selector ni CSV/UI nuevos. Paginación nueva recepción/ID descendentes corrige empates sin modificar lector antiguo. 52 controles PostgreSQL17 locales con fixtures sintéticos y carreras,92 pruebas API/cola/transporte y build aprobados. SQL NO aplicado: SHA256 6C38C6C643E540869B0477B8BB9B3145581E4147C2C5F861BC35C8654D9AF4B8. Cero selecciones remotas, una incidencia y hashes incidents/settings conservados; RPC5D-B ausentes en baseline. Publicación API preparada para devolver503 not_ready hasta instalación autorizada; piloto HTTP autenticado pendiente. Sin Auth nuevo, APK, GPS, facturación ni Producción. Ver GEOFIELD_INCIDENTS_STAGE5DB_REVIEW.md.

Cierre de preparación5D-B: runtime9a332184dd0956e766d334f3ed5679321d64d253 desplegado en Preview con Vercel success. HTTP real sin credenciales devuelve401 authentication_required, sin acceso a datos; no equivale a piloto autenticado. Prueba adicional real de concurrencia local entre configure legacy y captura valida orden de bloqueos y rechazo module_disabled después de esperar, sin deadlock. Total final52 controles SQL y92 pruebas Node/API/cola/transporte; build correcto. SQL definitivo NO aplicado, SHA2566C38C6C643E540869B0477B8BB9B3145581E4147C2C5F861BC35C8654D9AF4B8. Instalación pendiente de autorización exacta; no habilitar selector antes de verificar RPC remotas.

2026-11-30 — SQL5D-B exacto autorizado y aplicado exclusivamente en Supabase Preview mujwsfhkocsuuahlrssn: incidents_catalog_capture_stage5db_preview /20261130151634. SHA2566C38C6C643E540869B0477B8BB9B3145581E4147C2C5F861BC35C8654D9AF4B8 confirmado. Dos RPC públicas EXECUTE solo service_role; helper privado invoker, search_path cerrado; tabla5D-A sigue RLS/cero políticas/sin grants directos. Pasaron27 comprobaciones reales RPC/permisos en transacción revertida: creación atómica con selección, replay idéntico, conflicto de payload, renombrado/desactivación sin cambiar respuesta histórica, detalle, rechazo de categoría inactiva sin incidencia parcial, una selección/journal, cuatro denegaciones RPC cliente y quince denegaciones de tabla/helper. Fixtures sintéticos con manager/geocerca existentes, sin crear Auth; no quedaron filas nuevas. Una incidencia/un evento antiguo/cero selecciones finales; hashes incidents/settings y cuatro RPC antiguas intactos. Asesores seguridad idénticos antes/después. Conservadas52 pruebas SQL locales y92 API/cola/transporte previas; no se confunde RPC SQL con piloto HTTP autenticado ni prueba GPS física. API Preview ya publicada; SQL5D-B aplicado/verificado. Siguiente5D-C selector y piloto autenticado, no iniciado en este cierre. Sin APK ni Producción. Evidencia GEOFIELD_INCIDENTS_STAGE5DB_APPLIED.json.

2026-11-30 — Solicitada5D-C: selector web Preview de categorías/subcategorías activas, idiomas/fallback, paginación explícita y snapshots históricos en lista/detalle. Caches por cuenta/org/padre; cola conserva selección/versiones originales, errores definitivos pausados con reintento/exportación/archivo sin borrar datos. Clientes nativos/legacy conservan flujo previo. 131 pruebas relevantes y seis casos visuales aislados aprobados; build correcto. Sin SQL nuevo ni APK. Piloto autenticado pendiente: sesión GeoField localizada, herramienta detuvo clics por actividad manual. No confundir simulación con piloto real. Ver GEOFIELD_INCIDENTS_STAGE5DC_REVIEW.md.

2026-11-30 — 5D-C publicada en Preview, runtime d20d515b30a7767fa78549c4cb6c7c550b745b0f; Vercel success. Piloto con sesión owner existente de Test Limite Org y autorización expresa de ubicación del navegador: categoría/subcategoría PILOTO creadas vía UI, selección de ambas, captura única, pendiente local y confirmación, detalle persistido, cierre con motivo, renombrado auditado y desactivación hijo/padre. Conciliación final de solo lectura: dos incidencias totales (una legacy intacta y una piloto cerrada v2), tres eventos totales, una selección con categoría/hijo originales v1/v1, una observación piloto. Catálogo: diez operaciones/diez eventos totales (incremento5), raíz inactiva v3 y subcategoría inactiva v2. Hash de incidencia legacy ba2b5930c475fb16d17c9a630872a47f y settings4414ebbf42467ec9e970265d52e75261 conservados. No se exportan coordenadas al informe. La lectura final opcional de Chrome no se ejecutó por límite de revisión automática; estado final comprobado en Supabase. 131 pruebas relevantes,12 de repetición final del selector, seis vistas simuladas y build correctos. Sin SQL nuevo, APK, Auth nuevo ni Producción. Validado alcance selector/captura web; CSV/mapa/estadísticas universales y Android siguen fuera de esta entrega. Evidencia GEOFIELD_INCIDENTS_STAGE5DC_WEB_PILOT_RESULT.json.

2026-11-30 - Preparada5I-A base cerrada de formularios por tipo de incidencia: vinculos categoria/subcategoria a versiones existentes publicadas, identidad/hash inmutables, revision, integridad entre organizaciones y padres, unicidad por ambito, RLS sin acceso directo y rollback que conserva historial.54 comprobaciones PostgreSQL17 aisladas sin red aprobadas. Preview inspeccionado solo lectura: tabla ausente,2 incidencias y8 respuestas con hashes intactos. SQL NO aplicado; requiere autorizacion exacta. SHA256 809CBD83539A0C9E0E43370D4209AEE8F41351362750B855BEAE3BE71A2371C0. API/auditoria/idempotencia/captura/interfaz pendientes; sin APK ni Produccion. Ver GEOFIELD_INCIDENTS_STAGE5IA_REVIEW.md.

2026-11-30 - SQL5I-A exacto autorizado y aplicado exclusivamente en Preview mujwsfhkocsuuahlrssn, migracion20261130184353. SHA256 809cbd83539a0c9e0e43370d4209aee8f41351362750b855beae3be71a2371c0. Tabla nueva vacia con RLS/cero politicas, siete indices y trigger invoker privado; cero privilegios directos o acceso al esquema/funcion para anon/authenticated/service_role. Dos incidencias y ocho respuestas conservadas por hash, funciones publicas sin cambios. Asesores: seis grupos antes/despues, cero WARN/ERROR nuevos; INFO esperado RLS sin politicas para tabla cerrada.54 pruebas SQL locales previas aprobadas. API/interfaz/captura pendientes5I-B; sin APK ni Produccion. Evidencia GEOFIELD_INCIDENTS_STAGE5IA_APPLIED.json.

2026-11-30 - Preparada5I-B API de configuracion de formularios de incidencias, runtimee2df61bf8d23b91a10cc13db8a1d777ec459365b publicado exclusivamente en Preview con Vercel success. Gestores web verificados; comandos con revision esperada, motivo, auditoria antes/despues y journal idempotente; tablas cerradas/RPC service-only.55 comprobaciones PostgreSQL17 sin red y372 pruebas API/regresion aprobadas, build2592 correcto. HTTP real GET/POST401 y DELETE405 sin credenciales. SQL exacto NO aplicado, SHA256 5be06b6af0fc574b493803e792c1ac9781aa06220d5d221f79584d7ea5be3701; nuevas tablas/RPC ausentes, vinculos0, dos incidencias y ocho respuestas con hashes intactos. Piloto autenticado/interfaz pendientes5I-C; sin APK ni Produccion. Ver GEOFIELD_INCIDENTS_STAGE5IB_REVIEW.md.

2026-11-30 - SQL5I-B exacto autorizado y aplicado exclusivamente en Preview mujwsfhkocsuuahlrssn, migracion20261130190241. SHA256 5be06b6af0fc574b493803e792c1ac9781aa06220d5d221f79584d7ea5be3701. Dos tablas RLS cerradas y dos RPC service-only verificadas. Prueba RPC real en transaccion revertida: creacion, replay, conflictos de operacion/revision, no-op, lectura/listado, auditoria antes/despues, actor no autorizado e inmutabilidad aprobados; vinculos/eventos/operaciones cero al finalizar. Dos incidencias y ocho respuestas con hashes intactos; funciones publicas anteriores sin cambios. Cero advertencias nuevas de seguridad, solo dos INFO esperados por RLS sin politicas en tablas cerradas.55 pruebas SQL locales y372 API/regresion previas conservadas. API Preview publicada; interfaz/piloto HTTP autenticado pendientes5I-C. Sin APK ni Produccion. Evidencia GEOFIELD_INCIDENTS_STAGE5IB_APPLIED.json.

2026-11-30 - 5I-C interfaz y piloto autenticado completados exclusivamente en Preview, runtime9f351ce872846908e647ead3e5c5ca4f2cda44c5 con Vercel success. Panel gestores web ES/EN/FR: categoria/subcategoria, formulario/version publicada, motivo rojo obligatorio, activacion/desactivacion, historial local y comando durable por cuenta/org con retry/export/archivo.147 pruebas y9 focalizadas finales aprobadas, seis vistas simuladas escritorio/movil sin errores ni desbordamientos, build2596 correcto. Piloto owner existente Test Limite Org: categoria nueva PILOTO5I-C conservada, vinculo c8bd1278-a449-4964-a1c5-c511989517c1 creado/desactivado/reactivado v3 sobre formulario version3; persistencia tras recarga, antes/despues/motivos/actor/hora local y cero pendientes finales. Conciliacion1 vinculo/3 eventos/3 operaciones, auditoria y journal coherentes. Dos incidencias/ocho respuestas y hashes incidents/responses/triage/acciones intactos. Respuesta perdida validada solo en simulacion. Sin SQL nuevo/GPS/fotos/APK/Auth nuevo/Produccion. Captura de respuestas por incidencia pendiente, Fase5 parcial. Ver GEOFIELD_INCIDENTS_STAGE5IC_WEB_PILOT_RESULT.json.

2026-11-30 - Preparada5I-D-A base cerrada de respuestas versionadas por incidencia. Tabla aditiva con RLS/cero privilegios y trigger privado invoker; congela vinculo/revision/clasificacion original/version/hash, separa captura declarada y recepcion del servidor, impide UPDATE/DELETE y duplicar UUID de operacion por org/actor. Resolucion subcategoria exacta antes de categoria raiz; bloqueos compartidos con catalogo/configuracion, sin reclasificacion legacy.68 comprobaciones PostgreSQL17 aislado sin red aprobadas, incluidos cambio de version, inmutabilidad, unicidad concurrente y rollback guardado. Conciliacion Preview solo lectura: tabla ausente,2 incidencias/8 respuestas de orden/1 vinculo/3 eventos/3 operaciones y hashes previos intactos. SQL NO aplicado; SHA256 85832d578757d97993efa545e6eb694a90152d93da2e98ece84d9d80aa382257. Validacion de preguntas/permisos de captura/replay/API/interfaz pendientes5I-D-B y posteriores. Sin APK ni Produccion. Ver GEOFIELD_INCIDENTS_STAGE5IDA_REVIEW.md.

2026-11-30 - SQL5I-D-A exacto autorizado y aplicado exclusivamente en Preview mujwsfhkocsuuahlrssn, migracion20261130201130. SHA256 85832d578757d97993efa545e6eb694a90152d93da2e98ece84d9d80aa382257. Tabla de respuestas vacia con RLS/cero politicas, siete indices, cuatro FKs y trigger privado invoker/search_path vacio verificados.21 privilegios y ejecucion del trigger denegados; seis intentos reales de lectura/insercion anon/authenticated/service_role rechazados sin filas nuevas.2 incidencias/8 respuestas de orden/1 vinculo/3 eventos/3 operaciones y hashes incidents/order_responses/bindings/funciones publicas intactos. Cero advertencias nuevas; un INFO esperado de RLS sin politicas para tabla cerrada.68 comprobaciones locales previas conservadas. Captura aun no habilitada; siguiente5I-D-B API con validacion de preguntas/permisos/idempotencia. Sin APK ni Produccion. Evidencia GEOFIELD_INCIDENTS_STAGE5IDA_APPLIED.json.

2026-11-30 - Preparada5I-D-B API web de captura de formularios por incidencia, runtime4e2ac0ea15dbaf1735e86214df7dc26a3b70a57d publicado exclusivamente en Preview con Vercel success. Gestores o tracker autor de incidencia; contexto/version esperados, validacion compartida de preguntas/condiciones/unidades/fechas, replay antes de catalogo vigente, journal inmutable y transaccion respuesta+journal.53 pruebas PostgreSQL17 locales y281 API/regresion aprobadas, build2596 correcto. HTTP real GET/POST401 y DELETE405 sin credenciales. Respuestas incidencias0, journal/RPC nuevos ausentes, hashes incidents/order_responses/bindings/funciones previas intactos. SQL NO aplicado; SHA256 d7cab23265b2975a7ff375858c9540ba69d31c3bf7be8fed570c5f915d96f2b9. Fotos no respaldadas rechazadas, interfaz/piloto autenticado/offline/Android pendientes. Sin APK ni Produccion. Ver GEOFIELD_INCIDENTS_STAGE5IDB_REVIEW.md.

2026-11-30 - SQL5I-D-B exacto autorizado y aplicado exclusivamente en Preview mujwsfhkocsuuahlrssn, migracion20261130203113. SHA256 d7cab23265b2975a7ff375858c9540ba69d31c3bf7be8fed570c5f915d96f2b9. Journal RLS cerrado y cuatro RPC service-only con configuracion segura verificados; cero privilegios directos o ejecucion privada. Respuesta temporal validada con motor compartido y RPC reales como service_role para tracker autor: preparar/guardar/replay/conflicto/listado gestor/detalle/actor no autorizado/journal coherente/recuperacion tras cierre y desactivacion/inmutabilidad aprobados en transaccion revertida. Respuestas y operaciones0 al finalizar; incidencias2/respuestas de orden8/vinculos1 con hashes previos y funciones anteriores intactos. Cero advertencias nuevas; INFO esperado de RLS sin politicas en journal cerrado.53 pruebas SQL locales y281 API/regresion previas conservadas. API Preview publicada y base disponible; interfaz/piloto HTTP autenticado de captura pendientes5I-D-C. Fotos de formulario sin soporte de Storage aun rechazadas. Sin APK/Auth nuevo/GPS ni Produccion. Ver GEOFIELD_INCIDENTS_STAGE5IDB_APPLIED.json.


2026-11-30 — 5I-D-C implementado: captura web, validación por pregunta, historial original, hora local y journal idempotente. Sin SQL nuevo. Publicación/piloto autenticado en curso; fotos/offline/Android de incidencias aún pendientes.

2026-11-30 — 5I-D-C completado en Preview: Vercel success, piloto owner autenticado con ubicación Chrome autorizada, 3 errores obligatorios, una respuesta version1 con 0/false, histórico readonly persistente tras recarga y hora local. DB: una respuesta/una operación; incidencia piloto versión1, respuestas de órdenes8. 141 pruebas y seis simulaciones visuales aprobadas. Sin SQL nuevo/APK/Producción. Fotos/offline/Android de captura de formularios de incidencias pendientes. Evidencia GEOFIELD_INCIDENTS_STAGE5IDC_PILOT_RESULT.json.

2026-11-30 — Preparada 5I-E-A base cerrada de fotos de formularios de incidencias: tabla RLS sin políticas ni grants directos, manifiesto de respuesta original/autor, identidad inmutable, reserved→ready una vez, bucket privado JPG/PNG 2MiB sin políticas cliente y rollback solo vacío. 74 comprobaciones PostgreSQL17 local sin red aprobadas. Baseline Preview solo lectura: incidencias3/respuestas1/operaciones1/vínculos2/fotos órdenes6; tabla/bucket nuevos ausentes. SHA256 e220b7d5c54143c0e92477b0fd7d821bb43c707d8d2c57605582cb4558bdd6e5. SQL NO aplicado; autorización concreta pendiente. API/UI siguen rechazando fotos; bytes/hash, URLs, offline y Android pendientes. Sin Producción. Ver GEOFIELD_INCIDENTS_STAGE5IEA_REVIEW.md.

2026-11-30 — SQL5I-E-A exacto autorizado y aplicado en Supabase Preview mujwsfhkocsuuahlrssn, migración20261130210442; SHA256e220b7d5c54143c0e92477b0fd7d821bb43c707d8d2c57605582cb4558bdd6e5. Tabla de fotos RLS cerrada y bucket privado JPG/PNG2MiB verificados, cero políticas/grants directos y nueve accesos reales denegados. Tabla/bucket vacíos, hashes de incidencias/respuestas/vínculos/fotos órdenes/funciones públicas intactos; advisors sin novedades. 74 pruebas locales previas. Fotos aún no habilitadas; siguiente5I-E-B reserva/confirmación/API privada. Sin APK/Producción. Ver GEOFIELD_INCIDENTS_STAGE5IEA_APPLIED.json.

2026-11-30 — Preparada 5I-E-B API web privada de fotos: reserve/upload/confirm idempotentes, verificación tamaño/firma/SHA256 tras descarga, upsert=false, lectura autorizada y URL120s, límites/timeout y recuperación de reserva existente tras cierre/desactivación. Nueva tabla journal cerrada y tres RPC service-only en SQL revisable; capacidad photo activada solo al aplicar SQL. 61 comprobaciones PostgreSQL17 local sin red y205 API/regresiones aprobadas; build2600 correcto. SQL NO aplicado, SHA256 d02bb2c3e31e2ac5190d1db5c864872d1f74314817a2ab9dd7e6aae2fcb70f94. UI/piloto Storage real/offline/Android pendientes. Sin Producción. Ver GEOFIELD_INCIDENTS_STAGE5IEB_REVIEW.md.

2026-11-30 — 5I-E-B API publicada únicamente en Preview, runtime2fafef6b67dd185584b59327507ffda0c635ffe2, Vercel success. 205 pruebas API/regresión,61 SQL aisladas y build2600 aprobados. HTTP real GET/POST401 sin sesión, DELETE405. SQL NO aplicado; SHA256d02bb2c3e31e2ac5190d1db5c864872d1f74314817a2ab9dd7e6aae2fcb70f94. Sin subida real/GPS/APK/Producción. Autorización concreta del SQL pendiente; después5I-E-C interfaz/piloto. Evidencia GEOFIELD_INCIDENTS_STAGE5IEB_REVIEW_RESULT.json.

2026-11-30 — SQL5I-E-B exacto autorizado y aplicado exclusivamente en Supabase Preview mujwsfhkocsuuahlrssn, migración20261130212501. SHA256d02bb2c3e31e2ac5190d1db5c864872d1f74314817a2ab9dd7e6aae2fcb70f94. Journal RLS cerrado, tres RPC service-only2s/15s UTC y helpers privados cerrados; photos_supported=true.12 comprobaciones remotas en transacción revertida aprobadas, fotos/operaciones/objetos0 al terminar. Hashes incidencias/respuestas/vínculos/funciones públicas previas intactos; advisor sin novedades.61 SQL locales y205 API/regresión previas. API/base disponibles; siguiente5I-E-C interfaz y piloto autenticado de fotos. Sin subida real/GPS/APK/Producción. Evidencia GEOFIELD_INCIDENTS_STAGE5IEB_APPLIED.json.

2026-11-30 — 5I-E-C interfaz de fotos implementada: captura JPG/PNG2MiB, journal atómico con bytes/IDs estables, retry/export/archivo, aviso de respuesta confirmada con fotos pendientes, histórico y apertura privada bajo acción.208 pruebas y seis vistas simuladas aprobadas. Sin SQL nuevo; publicación y piloto autenticado real en curso. Offline/Android pendientes.

2026-11-30 — 5I-E-C completado en Preview, runtime ba08333 publicado con Vercel success. Piloto autenticado owner en Test Limite Org: formulario piloto_5iec_fotos_20261130 v1, foto requerida, error por ausencia verificado, PNG sintético 987 bytes confirmado y visible mediante URL privada también tras recarga. Conciliación: 2 respuestas/2 operaciones, 1 foto ready/1 operación/1 objeto privado, sin duplicados. Incidencias y respuesta histórica previas y fotos de órdenes conservan sus hashes. Vínculo anterior inactivo revisión2 y nuevo activo revisión1 con historial conservado.208 pruebas,6 vistas simuladas y build2602 aprobados. Sin SQL nuevo, GPS nuevo, APK ni Producción. Offline/Android pendientes; pérdida HTTP probada solo en simulación. Evidencia GEOFIELD_INCIDENTS_STAGE5IEC_PILOT_RESULT.json.

2026-11-30 — 5I-E-D-A base local implementada: preparación autenticada y caché aislada por org/usuario/incidencia con plazo7d; queueOffline conserva contexto, revisión, bytes/SHA256 e IDs estables sin red; reintento existente sin rebase, conflictos403/409 preservados. Corregida limpieza logout: mantiene pendientes/archivos de respuestas y retira preparaciones.229 pruebas aprobadas (226 regresión/base y3 limpieza real), build2603. Sin SQL ni cambios remotos/APK/Producción. No expuesto aún en interfaz; siguiente5I-E-D-B controles y shell de arranque offline, después piloto web y Android por separado. Ver GEOFIELD_INCIDENTS_STAGE5IEDA_REVIEW.md.

2026-11-30 — 5I-E-D-B interfaz web y página descargada /incident-responses-offline.html implementadas en Preview. Preparación autenticada después de verificar caché, identidad org/usuario, guardado local de foto+0/false, contador/exportación y reintento desde sesión web; cierre/cambio de cuenta despeja identidad. Worker v4 y manifiesto transitivo estático, sin cachear API/evidencias/URLs privadas.250 pruebas aprobadas, build2609 limpio y6 escenarios Chrome aislado ES/EN/FR escritorio/móvil,12 capturas revisadas: cierre/reapertura offline, un reinicio de navegador con servidor local apagado y reconexión sin duplicados con API sintética. Sin SQL/GPS/APK/Producción. Piloto web autenticado offline pendiente; no ejecutado. Ver GEOFIELD_INCIDENTS_STAGE5IEDB_REVIEW.md.

2026-11-30 — 5I-E-D-C piloto web autenticado completado en Preview: PNG sintético guardado Offline, mismo pendiente conservado tras cerrar/reabrir, un reintento confirmó respuesta y foto; imagen privada 256x144 abierta después de recarga. Conciliación: 3 respuestas/3 operaciones, 2 fotos/2 operaciones/2 objetos, una sola respuesta piloto; hashes de incidencias y primera respuesta intactos. Sin SQL/GPS/APK/Producción. Android pendiente. Alcance de reapertura detallado en GEOFIELD_INCIDENTS_STAGE5IEDC_REVIEW.md.

2026-11-30 — 5I-E-D-D-A API preparada para Android: runtime verificado por identidad/membresías existentes, pista de usuario, marcador estricto y rechazo de gestor runtime antes de RPC/Storage. 237 pruebas aprobadas. Sin SQL ni datos remotos nuevos. Clientes/UI Android continúan cerrados; puente, APK y piloto físico pendientes. Ver GEOFIELD_INCIDENTS_STAGE5IEDDA_REVIEW.md.

2026-11-30 — 5I-E-D-D-B candidata Android Preview v25 preparada: puente de respuestas/fotos con rutas fijas e identidad nativa, panel tracker y menú de apertura offline, journal/fotos/IDs originales y guardado por cuenta. 283 pruebas web y84 Android aprobadas; build2610 y APK firmada correctos, mismo certificado de v24. Sin SQL ni cambios GPS/Producción. No instalada: actualización conservando datos y piloto físico pendientes. Ver GEOFIELD_INCIDENTS_STAGE5IEDDB_REVIEW.md.

2026-11-30 — Instalada candidata5I-E-D-D-B en TECNO: Preview v24→v25 mediante adb install -r Success. Firma instalada/candidata idéntica, fecha primera instalación conservada. Dos bases quick_check ok; cero IDs GPS previos ausentes. 97 archivos WebView/preferencias conservados sin cambios;16 IndexedDB/Local Storage idénticos. No se abrió automáticamente la app. Piloto funcional de incidencias offline pendiente. Evidencia GEOFIELD_INCIDENTS_STAGE5IEDDB_DEVICE_RESULT.json.

2026-11-30 — Corrección de emparejamiento ante invalid_auth: TrackerInviteStart deja de escanear tokens sb-* de otros proyectos y usa la sesión del cliente Supabase configurado. Un 401 permite una sola renovación y reintento del mismo código; cambio de usuario, error de red y otros rechazos no se reenvían.58 pruebas aprobadas, build2611 correcto. Sin SQL/APK nuevo ni cambios de permisos. Reintento real del usuario pendiente tras publicación Preview.

2026-11-30 — Sesión tracker renovada mediante emparejamiento; comprobación de solo lectura con credencial nativa: GET Incidencias200, enabled=true, una incidencia propia. El historial apareció en Android, pero conservaba un aviso403 anterior. Corregido únicamente el refresco manual: limpia mensaje tras carga y detalle correctos; conserva error si falla.51 pruebas y build2611 aprobados. Sin SQL/APK nuevo ni nuevas incidencias. Piloto funcional offline pendiente.

2026-11-30 — Corregido selector de organización tracker en /incidencias: la selección local de sesión antes limitada a /formularios se admite también en Incidencias, solo para membresías tracker resueltas. Hidratación SDK conserva la selección válida. No persiste organización global ni cambia contexto GPS, permisos o SQL.40 pruebas aprobadas y build2611. Verificación física de selección por usuario pendiente tras despliegue Preview.

2026-11-30 — 5I-E-D-D-C piloto físico TECNO v25: usuario confirma guardado sin red con foto, un pendiente, reintento de la misma operación, foto privada y pendiente retirado. Reapertura fría desde menú nativo sin Wi-Fi/datos confirmada después de sincronizar, con0 pendientes. Conciliación Preview: una respuesta/operación, una foto ready/operación/objeto privado, sin duplicados. Primer intento requirió Wi-Fi y se mezcló Chrome/APK; no declarar aislado reinicio offline con pendiente aún sin enviar. Sin SQL nuevo/Producción. Ver GEOFIELD_INCIDENTS_STAGE5IEDDC_PILOT_REVIEW.md.

2026-11-30 — Fase6A preparada: contrato v1 y motor puro de productividad sobre informes completos/autorizados de órdenes. Cantidades exactas BigInt y salidas decimales, agrupación por orden/persona/cuadrilla histórica/actividad/geocerca y unidad; conciliación contra totales, período por recepción con microsegundos, metas solo por orden completa. Horas validadas/costos sin fuente permanecen null.110 pruebas y build2611 aprobados. Sin SQL/API/UI nueva, APK o Producción. Próximo6B: lectura autorizada y consistente con NUMERIC textual. Pendientes físicos/Fase4 conservados. Ver GEOFIELD_PRODUCTIVITY_STAGE6A_REVIEW.md.

2026-11-30 — Fase6B preparada: API GET /api/productivity de gestores con identidad verificada, una instantánea RPC acotada y cantidades/versiones textuales; cinco agrupaciones y período por recepción.149 pruebas API/regresión,28 controles SQL PostgreSQL17 local sin red, integración sintética SQL→API→motor y build2611 aprobados. SQL NO aplicado, SHA2568accf70bdb86439a4cc7ecc71034c15245d9d8b90c4a3e3cf08626c19a17afbf. Relectura Preview conserva6 órdenes/5 avances y hashes previos; RPC ausente. API preparada para productivity_not_ready hasta instalación autorizada. Reversión local verificada. Sin UI/APK/GPS/Producción. Ver GEOFIELD_PRODUCTIVITY_STAGE6B_REVIEW.md.

2026-11-30 — SQL6B exacto autorizado y aplicado solo en Preview mujwsfhkocsuuahlrssn, migración productivity_stage6b_preview /20261201034813. SHA2568accf70bdb86439a4cc7ecc71034c15245d9d8b90c4a3e3cf08626c19a17afbf verificado. RPC STABLE service-only, search_path vacío,15s/2s y UTC; anon/authenticated sin EXECUTE. Pasaron5 aserciones de lectura y7 denegaciones reales/validación en transacción revertida. Fuente real completa6 órdenes/5 avances procesada en las cinco agrupaciones mediante API en proceso con identidad inyectada; no es piloto HTTP autenticado. Hashes de órdenes/avances y asesores de seguridad idénticos antes/después. Conservadas149 pruebas API y28 SQL locales previas. Sin UI/APK/GPS/Producción. Siguiente6C interfaz y piloto autenticado. Evidencia outputs/GEOFIELD_PRODUCTIVITY_STAGE6B_APPLIED.json.

2026-11-30 — 6C interfaz /productividad preparada para gestores web Preview: selección explícita hasta50 órdenes, cinco agrupaciones por unidad, períodos de recepción y hora local, exactitud decimal, cancelación/aislamiento y errores en rojo.185 pruebas y build2615 aprobados. Sin SQL/APK/Producción. Publicación y piloto autenticado en curso. Ver GEOFIELD_PRODUCTIVITY_STAGE6C_REVIEW.md.

2026-11-30 — 6C completada en Preview: runtime b47de7c67cffc69fd156ef8a120f37f039edad45 con Vercel success. Piloto HTTP/UI autenticado owner existente en Test Limite Org. Orden móvil2 y cuadrillas1 aprobadas; persona suma3 (primer turno), cuadrilla original1 frente a2 sin atribución; actividad Caminar3, geocerca sin atribución3. Intervalo local28/11 00:00→29/11 00:00 devuelve2+1 sin metas/cumplimiento;29/11→30/11 vacío, sin tabla ni datos anteriores. Hora America/Guayaquil visible; ES/EN/FR comprobados. Error rojo sin selección verificado. Entrada temporal mediante teclado nativo tras dificultad de fill automatizado; soporte onInput añadido y probado.186 pruebas y build2615 aprobados.6 órdenes/5 avances, hashes93922c8f1f163bce621043652e507949 y9c75938eb945a82a6537748c476143b9 conservados. Sin SQL nuevo, captura, APK, GPS o Producción. Exportaciones avanzadas corresponden a6D; pendientes físicos/Fase4 intactos.

2026-11-30 — 6D exportaciones preparadas: CSV/Excel exactos y vista imprimir/guardarPDF, misma instantánea confirmada y contexto/versiones completos; sin nuevas consultas/escrituras ni dependencias.210 pruebas, build2617 y validación independiente de archivos ES/EN/FR aprobados. Publicación/piloto reales pendientes. Sin SQL/APK/Producción. Ver GEOFIELD_PRODUCTIVITY_STAGE6D_REVIEW.md.

2026-11-30 — 6D publicada en Preview, runtime fb024ec885e9e35e901578672f5a7e5856bdc67e, Vercel success. Piloto owner existente Test Limite Org: CSV real3511 bytes y Excel real16870 bytes descargados,2 filas/37 columnas CSV y3 hojas XLSX; aprobado2+1, versiones11/7 y generación2026-12-01T04:22:54.533269Z idénticos. Lectura independiente valida CRC, cantidades/versiones textuales y contexto America/Guayaquil. Vista imprimir/guardarPDF abierta; gate del navegador impide observar blob: y no se eludió. Guardado/QA PDF y vista nativa Excel pendientes, sin confundir renderizador que coerciona texto con archivo real.210 pruebas/build2617 aprobados.6 órdenes/5 avances y hashes previos idénticos; sin SQL/APK/GPS/Producción. Exportación CSV/XLSX verificada, flujo imprimible implementado con comprobación final manual pendiente. Evidencia GEOFIELD_PRODUCTIVITY_STAGE6D_PILOT_RESULT.json.

2026-11-30 — Usuario confirma «ok funciona» tras la indicación de Imprimir → Guardar como PDF. Verificación funcional manual PDF confirmada por el usuario; no se atribuye inspección automática al navegador.6D cerrada dentro del alcance CSV/XLSX y vista imprimir/guardarPDF. No implica completar otras funciones futuras de Fase6 ni pendientes físicos/Fase4.

2026-11-30 — 7A preparada: solicitudes inmutables de exportación CSV/XLSX, versiones originales de órdenes y auditoría requested atómica; tres tablas RLS cerradas, helpers invoker privados, sin RPC/cola ejecutable/cron/Storage/envíos.103 comprobaciones PostgreSQL17.11 sin red aprobadas, incluidas concurrencia/referencias/inmutabilidad/denegaciones/reversión; contenedor detenido. SQL NO aplicado, SHA2567c7b8409972ffd59d68e5c587902aaa7b73672ef8ff016cad18bae6f8032f808. Tablas/esquema remotos ausentes;6 órdenes/5 avances y hashes conservados. API/replay7B y worker posterior pendientes de sus puertas. Sin frontend nuevo/APK/GPS/Producción. Ver GEOFIELD_AUTOMATION_STAGE7A_REVIEW.md.

2026-12-01 — SQL7A exacto autorizado y aplicado exclusivamente en Supabase Preview mujwsfhkocsuuahlrssn, migración automation_stage7a_preview /20261201105031. SHA2567c7b8409972ffd59d68e5c587902aaa7b73672ef8ff016cad18bae6f8032f808 verificado. Tres tablas RLS/cero políticas/cero grants cliente o service_role; seis FKs y cuatro helpers invoker privados con search_path vacío/EXECUTE exclusivo postgres.7 aserciones remotas de integridad y69 denegaciones reales aprobadas en transacción revertida: creación solicitud/referencias/evento, hash, versiones, duplicación, tracker, fuente obsoleta, formato no soportado, destino externo, inmutabilidad, accesos de tres roles y helpers. Cero solicitudes/referencias/eventos al terminar;6 órdenes/5 avances y hashes93922c8f1f163bce621043652e507949 /9c75938eb945a82a6537748c476143b9 intactos. WARN de asesores idénticos; INFO RLS sin políticas72→75 esperado por las tres tablas cerradas. Se conservan103 pruebas SQL locales previas; no se afirma piloto HTTP ni cola ejecutable. Sin RPC pública, worker, cron, Storage, envíos, APK, GPS o Producción. Siguiente7B API de solicitudes/replay/conflictos con actor verificado. Evidencia GEOFIELD_AUTOMATION_STAGE7A_APPLIED.json.

2026-12-01 — 7B preparada: API Preview de solicitudes idempotentes, consulta paginada y conflictos; actor web verificado y permisos SQL actuales.79 comprobaciones PostgreSQL local sin red y99 pruebas API/regresión aprobadas; build2617 módulos aprobado. Reversión preserva filas7A. SQL NO aplicado, pendiente autorización exacta; SHA256590d5e5fc8b4ee6351b6c2143f5c30e9f7664755ad5b858e07e70dd38d575eae. Sin ejecución de exportaciones/worker/cron/envíos/APK/GPS/Producción. Ver GEOFIELD_AUTOMATION_STAGE7B_REVIEW.md.

2026-12-01 — SQL7B exacto autorizado y aplicado solo en Preview mujwsfhkocsuuahlrssn: automation_stage7b_preview /20261201111634, SHA256590d5e5fc8b4ee6351b6c2143f5c30e9f7664755ad5b858e07e70dd38d575eae. Verificados alta/replay/conflictos/lectura y49 denegaciones reales dentro de transacción revertida. RPC exclusivas service_role y helpers privados; tablas7A cerradas. Cero solicitudes al terminar;6 órdenes/5 avances y hashes intactos; asesores sin cambios. Código Preview f5cf713 y HTTP401/403/405 ya verificados. Sin piloto HTTP autenticado de escritura ni worker/cron/envíos/Producción. Siguiente7C: contrato de ejecución, claim/lease, fencing e intentos limitados. Evidencia GEOFIELD_AUTOMATION_STAGE7B_APPLIED.json.

2026-12-01 — 7C preparada: control de reservas cerrado (60s, máximo5min por intento), fence/token por ejecutor, máximo3 intentos, backoff30/120s, cancelación y conflictos de fuentes originales. Journal inmutable y recibos idempotentes; permisos actuales del solicitante antes de claim/renew. Lectura API de estado sin token, historial último50 con truncamiento explícito.94 comprobaciones PostgreSQL local sin red (incluidas carreras reales, atomicidad y reversión protegida),143 API/regresión y build2617 módulos aprobados. SQL NO aplicado; SHA256225c659d21021e8216416d9fbb94485097316227e44c72fb8520c1b609539797. Sin trabajador, cron, éxito de exportación, Storage, APK/GPS o Producción. Siguiente autorización exacta SQL7C, después controles remotos; ejecución real/artefactos requieren entrega posterior. Ver GEOFIELD_AUTOMATION_STAGE7C_REVIEW.md.

2026-12-01 — SQL7C exacto autorizado y aplicado exclusivamente en Supabase Preview mujwsfhkocsuuahlrssn: automation_stage7c_preview /20261201113514, SHA256225c659d21021e8216416d9fbb94485097316227e44c72fb8520c1b609539797. Reservas/replay/renovación/fence antiguo/vencimiento simulado/cancelación/máximo3/backoff30-120s verificados en transacción revertida;43 denegaciones reales y lectura service_role. Tablas RLS cerradas y RPC solo service_role; helpers invoker privados. Cero filas de prueba finales;6 órdenes/5 avances y hashes7AB/fuentes intactos. WARN idénticos; INFO RLS sin políticas75→77 esperado. Se conservan94 pruebas SQL locales y143 API previas. Sin trabajador real, éxito/artefacto, cron, APK/GPS o Producción. Siguiente trabajador controlado y artefactos privados verificables. Ver GEOFIELD_AUTOMATION_STAGE7C_APPLIED.json.

2026-12-01 — 7D preparada: trabajador por petición owner/admin para CSV/XLSX, captura inmutable6B, fuente SHA256, subida privada sin sobrescribir, descarga/readback/hash antes de éxito, reserva y fuente revalidadas al confirmar. Success/manifiesto/auditoría atómicos e idempotentes; descarga autenticada vuelve a verificar bytes. Preflight evita consumir intentos antes de instalar SQL7D.80 controles PostgreSQL local sin red,5 recorridos Node+RPC reales con Storage simulado y284 pruebas API/regresión aprobadas; build2618 módulos. SQL NO aplicado, SHA256a41654d9d8fcfce8fe49a325d1b1fe834dcf840798ab0701c2bc32ef2ba267e5. Bucket/tablas7D remotos ausentes;6 órdenes/5 avances intactos. Subida real/piloto autenticado pendientes tras autorización SQL. Sin cron/entregas externas/APK/GPS/Producción. Ver GEOFIELD_AUTOMATION_STAGE7D_REVIEW.md.

2026-12-01 — SQL7D exacto autorizado y aplicado solo en Preview mujwsfhkocsuuahlrssn: automation_stage7d_preview /20261201120652, SHA256a41654d9d8fcfce8fe49a325d1b1fe834dcf840798ab0701c2bc32ef2ba267e5. Bucket privado2MiB, política restrictiva, tablas cerradas y RPC solo service_role verificados. Captura/hash6B real, replay y rechazos de archivo ausente/huella/ruta/actor/reserva cancelada dentro de transacción revertida;42 denegaciones reales. Cero filas/objetos de prueba finales; hashes órdenes/avances intactos. WARN idénticos; INFO RLS77→79 esperado. Se mantienen80 SQL/284 API/5 recorridos locales de preparación. Piloto autenticado con subida real CSV/XLSX aún pendiente; no se afirma cerrar7D completo. Sin cron/envíos/APK/GPS/Producción. Evidencia GEOFIELD_AUTOMATION_STAGE7D_APPLIED.json.

2026-12-01 — Piloto7D real aprobado en sesión Chrome owner existente de Test Limite Org: CSV2041 bytes y XLSX15263 bytes subidos a Storage privado, descargados y SHA256 coincidente en SQL/trabajador/WebCrypto/archivos locales. Repetición conserva mismo artefacto, attempts1 y un evento complete por formato: total2 jobs/2 fuentes/2 artefactos/2 objetos. Jobs e01f924b-94db-4b30-8394-7600305a4e15 y e93c113b-900b-4fac-92d6-649902adf99b. Acceso anónimo API401/Storage público400. CSV37 columnas/una fila; XLSX3 hojas, CRC/XML válidos y cantidades textuales. Hashes órdenes/avances intactos; se conserva historial del piloto. Controles de prueba limitados a Preview + pilot7d=1 + organización de prueba;79 tests UI/API y build2619 aprobados, sin credenciales extraídas.7D cerrada en alcance trabajador manual autenticado/artefactos privados. Sin cron/entregas externas/APK/GPS/Producción. Evidencia GEOFIELD_AUTOMATION_STAGE7D_REAL_PILOT.json.

2026-12-01 — 7E completada en Preview: historial, estado real, hora local y descargas privadas CSV/XLSX con SHA256. Piloto owner sin crear nuevas solicitudes ni intentos;212 pruebas/build2625 aprobados. Sin SQL nuevo ni Producción. Ver GEOFIELD_AUTOMATION_STAGE7E_REVIEW.md.


2026-12-01 — 7F completada en Preview: solicitudes CSV/XLSX desde Productividad consultada, operación persistida en la pestaña antes del POST, replay sin duplicados y validación compartida.222 pruebas/build2628 aprobados. Piloto owner confirma CSV y repetición con mismo job42a0dfd8-455b-45d3-a17b-04dfdb6b8a41; historial3 solicitudes y estado Aún no ejecutada. Sin SQL nuevo ni ejecución automática. Siguiente interfaz general de ejecución manual/control del trabajador. Ver GEOFIELD_AUTOMATION_STAGE7F_REVIEW.md.

2026-12-01 — 7G completada en Preview: inicio manual desde historial y reconciliación de la misma operación; sin SQL nuevo. Piloto autenticado ejecuta solicitud7F, succeeded/1 intento, CSV2041 bytes descargado y SHA256 verificado.243 pruebas y build2630 aprobados. Nuevos intentos tras fallo conocido, cancelación, programación y limpieza siguen pendientes. Ver GEOFIELD_AUTOMATION_STAGE7G_REVIEW.md.


2026-12-01 — 7H publicada en Preview: API cancelación, confirmación de interfaz y nuevos intentos por número/reserva/espera.263 pruebas y build2632 aprobados. Cancelación/replay/rechazo de succeeded comprobados como service_role en transacción revertida, conteos3/3/3/3 conservados. Piloto autenticado pendiente: pestañas controladas en blanco; paquete público arranca en DOM local. Solicitada comprobación de Chrome del usuario. Sin SQL nuevo ni Producción. Ver GEOFIELD_AUTOMATION_STAGE7H_REVIEW.md.


2026-12-01 — Incidente de carga general tras7H confirmado por usuario. RETIRADA7H mediante revert d04d1a8e6fa93d8b0519879219aba0497266440b; runtime vuelve a7G (diff src/server/lib vacío contra f1c11ba). Despliegue success y navegación autenticada Productividad→Inicio comprobadas en Chrome.7H no se considera completada; causa exacta y corrección pendientes antes de republicar. Sin SQL nuevo/borrado ni Producción.


2026-12-01 — 7H restablecida con aislamiento de Productividad (lazy/Suspense/límite de errores), tras candidata aislada.266 pruebas y build2633 aprobados. Preview runtime dce614c364f288f5619ac389e7eb59f44cebf800: Inicio, navegación y recarga directa de Productividad con sesión owner verificados. Piloto cancela XLSX de prueba: cancelled/0 intentos/version1, una acción; total4 solicitudes/3 fuentes/3 artefactos/3 objetos. Sin SQL nuevo ni Producción. Causa exacta anterior no afirmada; recuperación real verificada. Nuevos intentos probados automáticamente, sin inducir fallo real. Ver GEOFIELD_AUTOMATION_STAGE7H_REVIEW.md.


2026-12-01 — 7I-A preparada: fundación cerrada para programaciones únicas de informes, plantillas inmutables7B, fecha UTC y ventana limitada, cupo100 pending por organización, transiciones/auditoría y vínculo a despacho único.64 controles PostgreSQL17 local sin red, carrera de último cupo y reversión vacía/con datos aprobados. SHA25623adb43c78e03053d9034541c43d9452eb6d2c7932920481734eeb44fbb4676f. SQL NO aplicado, pendiente autorización exacta. Preview sigue4 solicitudes/3 artefactos/3 objetos y tablas propuestas ausentes. Sin cambios frontend/API, despliegue, cron ni Producción. Siguiente autorización de fundación; después7I-B RPC/API idempotente y despacho controlado.


2026-12-01 — SQL7I-A exacto autorizado/aplicado exclusivamente Preview mujwsfhkocsuuahlrssn: automation_stage7ia_preview /20261201141315. SHA25623adb43c78e03053d9034541c43d9452eb6d2c7932920481734eeb44fbb4676f. RLS sin políticas/grants, funciones invoker privadas y33 denegaciones de tablas/helpers verificadas. Creación, huella, auditoría, cancelación y rechazos en transacción revertida. Nuevas tablas0/0;4 solicitudes/3 fuentes/3 artefactos/3 objetos y hashes órdenes/avances/funciones existentes intactos.64 pruebas SQL locales conservadas. No cron, programación activa, UI ni Producción. Siguiente7I-B RPC/API de programación idempotente y despacho controlado. Evidencia GEOFIELD_AUTOMATION_STAGE7IA_APPLIED.json.


2026-12-01 — 7I-B preparada: RPC/API de programaciones idempotentes y despacho atómico de una solicitud por llamada.68 controles PostgreSQL17 local sin red, carreras reales, reversión preservando7I-A y208 pruebas API/regresión aprobadas; build2633. Runtime aac79445c47358a46d3484f838afc0f7835d653c publicado Preview, HTTP anónimo401 y Productividad autenticada cargando. SQL adicional NO aplicado; pendiente autorización exacta. No cron, trabajador automático, interfaz de programación ni Producción. Ver GEOFIELD_AUTOMATION_STAGE7IB_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7IB_PREPARED.json.


2026-12-01 — APLICADA con autorización explícita exclusivamente en Preview mujwsfhkocsuuahlrssn: automation_stage7ib_preview /20261201144105. SHA256 3bc4007f6a5fd6bcb1a7fc6ca18c63bd964d7d47548dfc8e1c78ca71c729bbf7. Prueba remota en transacción revertida: creación, replay idéntico, rechazo de despacho anticipado, cancelación, recuperación del recibo histórico, detalle actual y dos recibos de auditoría. RLS activa/cero políticas; anon y authenticated sin acceso RPC; service_role con acceso RPC y sin grants directos a la tabla. Quince operaciones directas SELECT/INSERT/UPDATE/DELETE/TRUNCATE denegadas para los tres roles. Tras rollback: programaciones/eventos/recibos 0/0/0; solicitudes4/artefactos3. Despacho positivo y concurrencia cubiertos localmente; piloto HTTP autenticado y espera real remota pendientes. Sin cron, ejecución automática ni Producción. Siguiente 7I-C: interfaz y piloto autenticado.


2026-12-01 — 7I-C completada exclusivamente Preview: panel ES/EN/FR de programaciones con fechas locales, confirmación de operaciones, auditoría y recuperación idempotente en la pestaña.93 pruebas UI/API/regresión y build2637 aprobados. Corrección read-only autorizada /20261201145827: mismo control de acceso, sin FOR SHARE en lectura STABLE;72 controles PostgreSQL locales. Piloto owner Test Limite Org: una cancelada, una despachada a10:04:49 local dentro de ventana real; replay tras recarga sin duplicados y recuperación de recibo/detalle aprobados.5 solicitudes/3 fuentes/3 artefactos/3 objetos; nueva solicitud sin ejecución;0 programaciones pendientes. Sin cron ni Producción. Ver GEOFIELD_AUTOMATION_STAGE7IC_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7IC_PILOT.json.


2026-12-01 — 7I-D-A preparada: RPC STABLE de selección informativa con reloj de servidor,1–5 pendientes dentro de ventana, orden due_at/id, conteos y banderas de membresía/fuentes vigentes. Sin reservas, mutaciones, despachos ni cron.35 controles PostgreSQL17 local sin red aprobados; rollback con datos y hashes previos conservados. SQL NO aplicado, SHA256803558e8cac669b23ade3a27813b4f3612a04e65235374c385509714c0be9b4c. Preview mantiene2 programaciones terminales/0 pendientes/5 solicitudes/3 fuentes/3 artefactos/3 objetos. API/UI continúan7I-C. Ver GEOFIELD_AUTOMATION_STAGE7IDA_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7IDA_REVIEW.sql.


2026-12-01 — SQL exacto autorizado/aplicado exclusivamente Preview mujwsfhkocsuuahlrssn: automation_stage7ida_preview /20261201151626; SHA256803558e8cac669b23ade3a27813b4f3612a04e65235374c385509714c0be9b4c. Verificadas lectura real BEGIN READ ONLY con rol service_role y8 rechazos (anon/authenticated, tracker, organización ajena/inexistente, límites0/6/null y ausencia de JWT service_role). Prueba de programación futura excluida con next_due_at correcto en transacción revertida. RPC STABLE/SECURITY DEFINER con search_path vacío, UTC y límites15s/2s; EXECUTE solo service_role. Se conservan2 programaciones terminales/0 pendientes/5 solicitudes/3 fuentes/3 artefactos/3 objetos. Hash de programaciones8b20ef108f690d5bf796ed2f39a374ee y recibosf50deae9fe6ace58d800c981fe6f254f iguales antes/después.35 controles locales conservados; la selección con elementos vencidos/listos fue probada localmente, no con fixtures persistentes en Preview. Sin cron, despacho, cambios de UI/API ni Producción. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7IDA_APPLIED.json. Siguiente7I-D-B: API de selección e integración de despacho supervisado con operaciones conservadas y límites por lote.


2026-12-01 — 7I-D-B completada: GET/POST /api/automation-dispatch exclusivamente Preview, bearer gestor y sin runtime tracker; selección estricta1–5 y lote explícito con UUID/versión por elemento. Despachos secuenciales, recibos idempotentes7I-B, resultados parciales y detención ante incertidumbre/permisos. Deadline45s/12s por RPC, abort/desconexión y sin reintentos automáticos.203 pruebas API/regresión,13 escenarios API→PostgreSQL real local sin red y build2637 aprobados. Identidad inyectada/ventanas sintéticas en pruebas locales, no piloto HTTP autenticado. Runtimef504743 Vercel success; GET/POST anónimos401/no-store verificados. Sin SQL nuevo, UI, cron, trabajador ni Producción; Preview conserva2 programaciones terminales/0 pendientes/5 solicitudes/3 fuentes/3 artefactos/3 objetos. Siguiente7I-D-C interfaz y piloto autenticado de lotes. Ver GEOFIELD_AUTOMATION_STAGE7IDB_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7IDB_RESULT.json.

2026-12-01 — 7I-D-C publicada exclusivamente Preview, runtime3b27d967 /Vercel success: panel ES/EN/FR, selección hasta cinco, revisión/confirmación, plan persistente por cuenta/organización, Web Locks y recuperación/reintento con UUID originales.194 pruebas y build2641 aprobados. Piloto owner Test Limite Org con lotes1/3, cierre real de pestaña, replay sin duplicados y GET de recibos. Final6 programaciones terminales/0 pendientes/9 solicitudes/3 fuentes/3 artefactos/3 objetos;4 recibos nuevos/8 eventos/0 ejecuciones nuevas. Cancelación terminal de prueba rechazada por revisión automática: no ejecutada; conflicto parcial autenticado pendiente de autorización específica, cubierto localmente. Sin SQL nuevo, cron, trabajador ni Producción. Ver GEOFIELD_AUTOMATION_STAGE7IDC_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7IDC_PILOT.json.

2026-12-01 — 7I-D-C seguimiento autorizado: una programación creada, seleccionada como v1 y cancelada como v2 antes de enviar el lote; lote resuelto sin solicitud nueva y cierre explícito. Auditoría remota2 eventos/1 recibo de cancelación/0 de despacho;7 programaciones terminales/0 pendientes/9 solicitudes/3 artefactos/3 objetos. Piloto de conflicto de un elemento completado; mezcla de resultados cubierta localmente. Ver outputs/GEOFIELD_AUTOMATION_STAGE7IDC_CONFLICT_PILOT.json.

2026-12-01 — 7J-A preparada: fundación cerrada para reglas diarias/semanales con zona/hora local, fechas limitadas, plantilla inmutable, estados/versiones y auditoría. Todas nacen pausadas; cupo25 no retiradas, carrera real de último cupo y rollback vacío/protegido verificados.91 controles PostgreSQL17 local sin red aprobados. SQL NO aplicado; SHA2561235773dd5582dc8ec61eac6e82d86d127afadbf2aeb7d15ecfdb3177b541e4b. Tablas propuestas remotas ausentes, Preview conserva7 programaciones terminales/0 pendientes/9 solicitudes/3 artefactos. Sin resolutor, ocurrencias, cron, trabajador, entregas, runtime o Producción. Siguiente autorización exacta SQL7J-A. Ver GEOFIELD_AUTOMATION_STAGE7JA_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7JA_REVIEW.sql.

2026-12-01 — SQL exacto autorizado/aplicado exclusivamente Preview mujwsfhkocsuuahlrssn: automation_stage7ja_preview /20261201163044, SHA2561235773dd5582dc8ec61eac6e82d86d127afadbf2aeb7d15ecfdb3177b541e4b. Verificadas creación pausada, activación/pausa/retiro, cuatro instantáneas, rechazo terminal, RLS y helpers cerrados;30 denegaciones directas reales para anon/authenticated/service_role. Transacción de pruebas revertida; reglas/eventos0/0, programaciones7/solicitudes9/artefactos3 y hashes previos idénticos.91 pruebas locales conservadas. Sin cron, resolutor, ocurrencias, trabajador o Producción. Siguiente7J-B: contrato de lectura y resolución determinista. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7JA_APPLIED.json.


2026-12-01 — 7J-B preparada: dos RPC STABLE de lectura/lista/detalle y proyección determinista individual diaria/semanal, READ ONLY, permisos actuales y EXECUTE exclusivo service_role. Horizonte1–7 días/límite10, salto DST omitido y hora repetida primera sola vez; no materializa ni despacha.48 controles PostgreSQL17 local sin red aprobados, incluidas zonas30/45min, Samoa, límites, permisos y rollback. SHA2562b4aff9d0a09f3e0b3426653929760bc8a64ee8cf989cdc16e3b40e5119248b1. SQL NO aplicado; RPC remotas ausentes/reglas0/eventos0/solicitudes9/programaciones7 conservadas. Sin API HTTP/UI, cron, trabajador o Producción. Siguiente autorización exacta SQL7J-B. Ver GEOFIELD_AUTOMATION_STAGE7JB_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7JB_REVIEW.sql.


2026-12-01 — SQL exacto autorizado/aplicado exclusivamente Preview mujwsfhkocsuuahlrssn: automation_stage7jb_preview /20261201164139, SHA2562b4aff9d0a09f3e0b3426653929760bc8a64ee8cf989cdc16e3b40e5119248b1. Detalle/versiones textuales, proyección7 días/límite3, ventana exacta, NY salto/repetición, Lord Howe30min y Samoa verificados en transacción revertida. Denegados anon/authenticated en ambas RPC y tracker; lectura service_role BEGIN READ ONLY aprobada. RPC STABLE/definer/grants exclusivos verificados. Reglas/eventos0/0, programaciones7/solicitudes9/artefactos3 y hashes previos idénticos.48 controles locales conservados. Sin API HTTP/UI, materialización, cron, trabajador o Producción. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7JB_APPLIED.json. Siguiente7J-C: API HTTP de lectura/proyección con actor autenticado y contrato estricto; escrituras de reglas y materialización siguen pendientes.


2026-12-01 — 7J-C completada: GET /api/automation-recurrences en Preview, modos lista/detalle/proyección, actor Auth verificado owner/admin, consulta y respuesta estrictas, deadline25s/abort y sin reintentos.237 pruebas y5 recorridos API→PostgreSQL local sin red con identidad sintética aprobados; build2641. Runtime6221834701e3d0d9e845deb14507d25237507d73 /Vercel success; HTTP anónimo GET401 y POST405/no-store comprobados. Reglas/eventos0/0, solicitudes9/programaciones7/artefactos3 conservados. Sin SQL nuevo, UI, materialización, cron o Producción. Piloto HTTP con sesión real aún no realizado. Siguiente7J-D: interfaz de consulta/proyección y piloto autenticado de lectura; administración de reglas/materialización posteriores. Ver GEOFIELD_AUTOMATION_STAGE7JC_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7JC_RESULT.json.

2026-12-01 — 7J-D publicada Preview, runtimef57db0ec /Vercel success: panel ES/EN/FR de consulta, detalle/auditoría y proyección; cliente GET con validadores compartidos y aislamiento de contexto/abort.128 pruebas y build2645 aprobados. Piloto owner Test Limite Org con sesión real: lista vacía y hora de servidor correctas; ES/EN/FR e inspección visual verificados. Sin reglas remotas, detalle/proyección positivos cubiertos localmente, no en sesión real. Reglas/eventos0/0, programaciones7/solicitudes9/artefactos3 conservados. Sin SQL nuevo, cron, materialización o Producción. Siguiente7J-E-A: escritura idempotente de reglas con permisos/auditoría/conflictos; aplicación de SQL requiere autorización exacta. Ver GEOFIELD_AUTOMATION_STAGE7JD_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7JD_PILOT.json.

2026-12-01 — 7J-E-A preparada: journal cerrado, escritor create/activate/pause/retire y recuperación de recibo histórico por actor. UUID/comando canónico idempotentes, versión esperada, permisos vigentes, snapshots/recibo atómicos y rollback protegido.82 controles PostgreSQL17 local sin red aprobados, incluidas dos carreras reales y fallo de journal sin mutación parcial. SQL NO aplicado, SHA25630087973ae07ead9f6d2d6309b2bdba44a1cc00ade5c09dc1c7211e545b110d2. Writer/journal remotos ausentes; reglas/eventos0/0, solicitudes9/programaciones7 conservadas. Sin HTTP/UI, materialización, cron o Producción. Siguiente autorización exacta SQL7J-E-A. Ver GEOFIELD_AUTOMATION_STAGE7JEA_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7JEA_REVIEW.sql.

2026-12-01 — SQL exacto autorizado/aplicado exclusivamente Preview mujwsfhkocsuuahlrssn: automation_stage7jea_preview /20261201171027, SHA25630087973ae07ead9f6d2d6309b2bdba44a1cc00ade5c09dc1c7211e545b110d2. Creación/replay, conflicto de comando/versión, activar/pausar/retirar, cuatro eventos/recibos e histórico verificados en transacción revertida; tracker y15 accesos directos denegados. RPC exclusivas service_role/helpers privados comprobados. Reglas/eventos/recibos0/0/0; solicitudes9/programaciones7 y hashes anteriores idénticos.82 controles locales conservados. Sin HTTP/UI de escritura, materialización, cron o Producción. Siguiente7J-E-B: integración HTTP autenticada de escritura y recuperación de operaciones. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7JEA_APPLIED.json.


2026-12-01 — 7J-E-B publicada Preview, runtime6345e0b7/Vercel success: POST autenticado de comandos cerrados y GET de recibo histórico por operación. Actor verificado, UUID estable, contratos compartidos y resultado incierto conserva misma operación.179 pruebas,11 recorridos API→RPC local sin red y build2645 aprobados. HTTP anónimo GET/POST401 y PUT405/no-store verificados. Identidades locales sintéticas; piloto HTTP de escritura con sesión real pendiente. Reglas/eventos/recibos0/0/0, solicitudes9/programaciones7 conservados. Sin SQL nuevo, UI de escritura, materialización, cron o Producción. Siguiente7J-E-C: interfaz con operación conservada y piloto autenticado. Ver GEOFIELD_AUTOMATION_STAGE7JEB_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7JEB_RESULT.json.

2026-12-01 — 7J-E-C publicada Preview, runtime067b85b7/Vercel success. Editor ES/EN/FR con revisión independiente, plan conservado antes del POST, UUID estable, recuperación GET y cierre explícito.203 pruebas y build2648 aprobados. Piloto owner real Test Limite Org: creación pausada, cierre/reapertura, replay sin duplicados, recibo recuperado, siete fechas proyectadas y activar/pausar. Regla26a6005f-bb49-4dde-a959-88761ec625ab pausada versión3; tres eventos/recibos. Solicitudes9/programaciones7 conservadas. Sin SQL nuevo, cron, materialización o Producción. Siguiente: base de materialización idempotente y supervisada de ocurrencias. Ver GEOFIELD_AUTOMATION_STAGE7JEC_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7JEC_PILOT.json.

2026-12-01 — 7J-F-A preparada: materialización individual supervisada en programación pending, ledger inmutable por regla/fecha local a través de versiones, UUID/comando idempotentes y recuperación de recibo histórico. Ventana futura1min–7d, versión/horario/fuentes/actor/creador revalidados, cuota100 preservada.82 controles PostgreSQL17 local sin red aprobados, con carreras de UUID, fecha y pausa; fallo de ledger revierte programación/evento/recibo. SQL NO aplicado. Preview conserva regla pausada versión3, eventos/recibos3/3, solicitudes9/programaciones7 y hashes previos. Sin HTTP/UI de materialización, despacho, cron o Producción. Siguiente: autorización SQL exacto7J-F-A; después API autenticada y revisión UI. Ver GEOFIELD_AUTOMATION_STAGE7JFA_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7JFA_REVIEW.sql.

2026-12-01 — 7J-F-A SQL autorizado aplicado en Preview mujwsfhkocsuuahlrssn, migration20261201175152, SHA256618e499bdb81f1d1aa83253b44218baab23622cfa082b6aa60e48dbfdde3f481.15 controles remotos revertidos y82 locales aprobados. Ocurrencias0; regla original pausada v3, eventos/recibos3/3 y solicitudes9/programaciones7 con hashes conservados. RPC solo service_role, ledger inmutable y RLS cerrado. Sin HTTP/UI, cron, despacho o Producción. Siguiente7J-F-B: API HTTP autenticada de materialización y recuperación.

2026-12-01 — 7J-F-B publicada Preview, runtime9c8ad282/Vercel success. POST autenticado /api/automation-occurrences y GET de recibo histórico por operación. Actor derivado de Auth, contrato cerrado/recibo anidado validado, deadline25s y UUID/comando conservados ante resultado incierto.280 pruebas,11 recorridos API→RPC local sin red con identidad sintética y build2648 aprobados. HTTP público GET/POST401, PUT405/no-store comprobados. Ocurrencias0, regla pausada v3 y solicitudes9/programaciones7 con hashes conservados. Sin SQL nuevo, UI, cron, despachos o Producción. Siguiente7J-F-C: interfaz de revisión/materialización con operación conservada y piloto autenticado. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7JFB_RESULT.json.

2026-12-01 — 7J-F-C publicada Preview, runtime09934e12/Vercel success. Interfaz ES/EN/FR de revisión/materialización con operación conservada, restauración tras cierre, retry/GET exactos y recibo histórico separado del estado actual.174 pruebas y build2653 aprobados. Piloto owner real Test Limite Org: una fecha materializada, recuperación sin duplicados, pausa de regla no cancela programación; cancelación independiente verificada. Regla pausada v5, ocurrencia1 y programación nueva cancelada v2; solicitudes9 y siete programaciones originales con hashes conservados. Sin SQL nuevo, cron, despacho o Producción. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7JFC_PILOT.json. Próximo alcance por definir: historial y seguimiento de ocurrencias materializadas.

2026-12-01 — 7J-G-A preparada: lector STABLE de historial/detalle de ocurrencias, paginación keyset de25 con corte de creación y filtro por regla, materialización histórica separada de estados actuales. RPC solo service_role y gestor vigente; recibos por actor no se exponen.48 controles PostgreSQL17 local sin red aprobados, READ ONLY y rollback con historia. SQL no aplicado, SHA2560cce64cd559c4bc8171f86eab4103e7faa8c4899373be6d5a4277e339f375c66. Preview conserva ocurrencia1/programaciones8/solicitudes9 y regla pausada v5. Siguiente autorización SQL exacto7J-G-A, después API HTTP autenticada de historial/detalle7J-G-B. Sin cron, despacho o Producción.

2026-12-01 — 7J-G-A SQL autorizado aplicado Preview, migration20261201183632, SHA2560cce64cd559c4bc8171f86eab4103e7faa8c4899373be6d5a4277e339f375c66. Mismo archivo aplicado por execute_sql ante fallo interno del método de migraciones; historia registrada separadamente.13 controles remotos READ ONLY revertidos y48 locales aprobados. Historial v4 separado de regla pausada v5/programación cancelada v2; permisos exclusivos y sin hallazgos advisor en nuevas funciones. Ocurrencia1/programaciones8/solicitudes9 y hashes conservados. Sin HTTP/UI, cron, despacho o Producción. Siguiente7J-G-B: API HTTP autenticada de historial/detalle.

2026-12-01 — 7J-G-B publicada Preview, runtimebd709dc3/Vercel success. GET /api/automation-occurrences amplía history/detail con filtro por regla, keyset25 y cursor portable validado; recibos privados/POST existentes compatibles.238 pruebas,9 recorridos API→PostgreSQL READ ONLY local sin red y build2653 aprobados. Identidad local sintética, piloto autenticado real pendiente. HTTP GET historial/detalle401, POST401 y PUT405/no-store verificados. Ocurrencias1/programaciones8/solicitudes9 y hashes conservados. Sin SQL nuevo, UI, cron, despacho o Producción. Siguiente7J-G-C: interfaz de historial/detalle y piloto autenticado de lectura. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7JGB_RESULT.json.

2026-12-01 — 7J-G-C completada Preview, runtime25e14528/Vercel success. Interfaz ES/EN/FR de historial y detalle: consulta explícita, filtro por regla, keyset25/cap250, fechas locales y separación de historia/estados actuales.146 pruebas y build2657 aprobados. Piloto owner real Test Limite Org verificó lista, filtro, detalle y actualización: materialización v4, regla pausada v5 y programación cancelada v2. Paginación múltiple/cap probados con fixtures locales; remoto contiene una fila. Ocurrencias1/programaciones8/solicitudes9 y hashes intactos. Sin SQL nuevo, cron, despacho o Producción. Ver GEOFIELD_AUTOMATION_STAGE7JGC_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7JGC_PILOT.json.

2026-12-01 — Continuación tras7J-G-C: preparado diseño7K de selección supervisada de próximas ocurrencias entre reglas, reutilizando resolutor y ledger existentes. Página explícita de hasta cinco reglas, horizonte acotado de servidor, fechas ya materializadas excluidas a través de versiones, estados actuales revalidados y sin orden global prometido entre páginas. SQL/implementación/pruebas pendientes; no aplicado ni desplegado. Próxima entrega concreta7K-A: RPC READ ONLY, rollback y pruebas locales antes de autorización exacta. Ver GEOFIELD_AUTOMATION_STAGE7K_PLAN.md.
