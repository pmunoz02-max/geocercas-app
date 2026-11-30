# Registro de avances de GeoField Operations

| Etapa | Entregado y comprobado | Pendiente |
|---|---|---|
| 1A | Fundación aplicada en Supabase Preview; cuatro tablas cerradas | Sin pendientes de su alcance |
| 1B | Órdenes/unidades/participantes; PT409 aplicado; 17 pruebas HTTP Preview; fixtures retirados | UI y captura de campo fuera del alcance |
| 1C | API y SQL aplicados; revisión separada; 34 pruebas HTTP Preview; limpieza íntegra | UI/offline/Android fuera de su alcance |
| 1D | UI ES/EN/FR, cola offline, fotos y APK Preview preparadas; 74 pruebas Android aprobadas | SQL 20261128043707 y Storage HTTP verificados; inspección visual y Android físico pendientes |

2026-11-27 — Solicitud del usuario: avanzar 1C y registro de avances. Se conserva la separación
Preview/Producción y el checkout original con cambios ajenos. Implementación en clon limpio
de rama preview. Se preparan dos tablas y dos RPC, sin ejecutar DDL remoto. Las lecturas de
metadatos confirman cero órdenes y organizaciones activadas al preparar la propuesta.

Decisiones 1C: cantidades declaradas no se sustituyen por aprobadas; revisión final por otra
persona administrativa; un ciclo de ejecución por participante; tiempos de servidor sin GPS;
idempotencia y auditoría comunes con 1B. Registro detallado y límites en GEOFIELD_OPERATIONS_STAGE1C.md.
No se declara 1C terminada hasta su instalación autorizada y verificación integrada en Preview.

SQL 1C entregado para autorización: SHA256 E23C752057457F987282D5C0C9E75CCF84E269398044B46828CC3774F1E3B1FE.

2026-11-27 — SQL 1C autorizado y aplicado exclusivamente en mujwsfhkocsuuahlrssn como
operations_execution_stage1c_preview, versión 20261128034255. Pasaron 34 comprobaciones
HTTP reales con tracker web/runtime y supervisor sintéticos. Conciliación: 14,25 declaradas,
10 aprobadas, 2 rechazadas; la diferencia parcial permanece conservada. Fixture retirado
con comprobación SQL de cero remanentes y cero organizaciones activadas. 1C completada
para su alcance API/persistencia. Próxima etapa: 1D, sin iniciar por este cierre.

2026-11-27 — El usuario solicita 1D e indica que no dispone de Android para prueba física.
Se preparan interfaz administrativa/tracker, cola IndexedDB de ejecución/avances/fotos,
archivo de conflictos y shell Preview. Cronología declarada del dispositivo separada del
servidor. SQL de dos tablas, bucket privado y RPC acotadas pendiente de autorización; no
se aplicó DDL 1D remoto. Compilación APK debug Preview v22 y 74 pruebas Android aprobadas.
Pruebas locales: 52 regresiones 1C + 31 fotos + 19 cronología; suite web 401 aprobadas y
36 pruebas focalizadas tras los ajustes finales. Build web correcto. Inspección visual
pendiente por bloqueo de acceso del navegador al servidor local; Android físico pendiente
por falta de dispositivo. No se declara 1D completada. Ver GEOFIELD_OPERATIONS_STAGE1D.md.

2026-11-27 — Usuario autoriza aplicar el SQL 1D. Aplicado exclusivamente en Supabase Preview
como operations_offline_evidence_stage1d_preview, versión 20261128043707. Pasaron las 47
comprobaciones HTTP, incluyendo foto privada, firma temporal, rechazo público, replays y
cronología del dispositivo. Fixture completamente retirado y verificado, sin activaciones.
SQL/API/Storage validados. Revisión visual y Android físico siguen pendientes: 1D no cerrada.
2026-11-29 — 3A preparada: lectura de rutas paginada, control de contexto y calidad GPS. 27 pruebas SQL aisladas y 55 de código/regresión; build Preview correcto. SQL pendiente de autorización exacta. No hay endpoint ni mapa nuevo habilitado; sin cambios Android/Producción. Detalle: GEOFIELD_COVERAGE_STAGE3A_REVIEW.md.

2026-11-29 — Usuario autoriza SQL 3A exacto, SHA256 55AC9B34266BA92007E48E9F650681E8746485BEBA1FE785AA275280F62006D4. Aplicado solo Preview como gps_coverage_read_foundation_stage3a_preview / 20261129213546. Invoker/STABLE, anon/authenticated sin EXECUTE y service_role autorizado. Seis denegaciones reales de rol/contrato comprobadas. Lectura histórica: 390 puntos únicos en dos páginas, total igual a fuente original. Conteos iguales antes/después: posiciones 26.644, geocercas 15, asignaciones 47; RPC original intacta. Asesores sin cambios. 3A validada; siguiente API/mapa 3B. Sin cambios Android/Producción.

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


2026-11-30 — Piloto web 4D retomado y verificado con owner existente en Preview. Consulta visible 28/11 15:18–16:18 America/Guayaquil: 387 recibidos, 383 aceptados, 4 excluidos; 388 intervalos (378 no clasificables, 10 insuficientes, 0 en bandas de movimiento). Reglas y detalle desplegados/cerrados, horarios locales descendentes y motivos inspeccionados. Muestra densa de unos 5 s excluida por mínimo30 s; no constituye validación física. Aviso383 sin estado de simulación conocido y cuadrícula119 conservados. Solo lectura, sin mutaciones remotas. Siguiente: evaluar ventanas para muestreo denso sin atravesar cortes y luego contraste físico. Evidencia GEOFIELD_MOVEMENT_STAGE4D_WEB_PILOT_RESULT.json.


## Ajuste 4D v2 — 2026-11-30

Regla gps-displacement-v2: acumula observaciones aceptadas consecutivas en ventanas sin solapamiento hasta alcanzar al menos30 s, sin exceder el menor de300 s y el filtro de continuidad. Cada enlace intermedio debe pertenecer a un segmento aceptado de3A; rechazo, duplicado temporal, salto o hueco vacía el acumulador y conserva el motivo del corte. Si el siguiente punto excede el presupuesto total, se conserva el prefijo corto sin clasificar y se inicia la siguiente ventana en el último punto. Los restos menores de30 s no se clasifican. Las ventanas consecutivas pueden compartir un punto límite, pero no duración. Cada ventana compara únicamente sus extremos, sin reconstruir el recorrido ni descartar idas y vueltas. Se conserva point_count, partición temporal por serie y la misma separación de permisos/organización/snapshot. Sin SQL, nuevas consultas remotas, APK o cambios de GPS nativo. Sigue experimental y pendiente de contraste físico.

Validación local: 96/96 pruebas de cálculo, API, UI y cobertura aprobadas, incluyendo capturas cada5 s, restos, puntos intermedios rechazados/simulados, duplicados, huecos, presupuesto de ventana, recorrido de retorno y partición temporal. Build Preview correcto. Publicación y consulta autenticada se registrarán a continuación.


2026-11-30 — Ajuste 4D v2 publicado como 8e34641 (Vercel success) y consulta owner verificada en Preview. Misma ventana histórica:387 puntos,383 aceptados,4 excluidos, aviso383 sin estado de simulación conocido y cuadrícula119 conservados. Nuevas112 ventanas:19 sin desplazamiento neto detectable,2 lentas,38 rápidas,43 no clasificables,10 insuficientes; son etiquetas heurísticas no validadas físicamente. Detalle muestra ventana30,01 s y resto9,97 s, fechas locales descendentes; paginación100→112 sin truncar cálculo, botón final desaparece. 96 pruebas relevantes y build aprobados. Solo lectura; sin SQL/APK/Producción. Evidencia GEOFIELD_MOVEMENT_STAGE4D_V2_WEB_PILOT_RESULT.json. Siguiente: contraste físico documentado con reposo y caminata conocidos; no inferir trabajo/asistencia.


2026-11-30 — Usuario difiere prueba física4D y pide continuar plan maestro. Se mantiene Fase4 parcial y se prepara5A: dos catálogos cerrados de categorías/subcategorías universales por organización, adecuados también para flotas. Auditoría viva metadata/RLS/grants/constraints/índices/triggers/RPC, sin contenido personal. Cero cambios a incidencias/RPC/historial existentes; tablas nuevas aún ausentes. 52 comprobaciones SQL locales PostgreSQL17 y 33 pruebas de regresión aprobadas. SQL exacto pendiente de autorización, SHA256 DEA7BCF6CF70E942C9E131F7A576C4199415232C711A93209D81FD6265E6B059. Sin SQL remoto, UI, APK, facturación ni Producción. Detalle GEOFIELD_INCIDENTS_STAGE5A_REVIEW.md.


2026-11-30 — Usuario autoriza SQL5A exacto únicamente en Preview mujwsfhkocsuuahlrssn. Hash DEA7BCF6CF70E942C9E131F7A576C4199415232C711A93209D81FD6265E6B059 comprobado; aplicada incidents_catalog_foundation_stage5a_preview /20261130095932. Dos tablas vacías, RLS activo, cero políticas y privilegios exclusivos postgres. Pasaron24 denegaciones reales SELECT/INSERT/UPDATE/DELETE para anon/authenticated/service_role en ambas tablas, en transacción revertida. Se preservan hashes de las6 funciones y constraints de incidents; conteos1 incidencia,1 evento y26.644 posiciones. Asesores WARN sin cambios; INFO RLS sin políticas54→56, esperado por las2 tablas cerradas. Sin seed, activación, API/escritores nuevos, UI, APK o Producción. 5A aplicada/verificada; siguiente5B API con auditoría/idempotencia antes de habilitar catálogos. Ver GEOFIELD_INCIDENTS_STAGE5A_APPLIED.json.


2026-11-30 — 5B preparada por solicitud del usuario: API /api/incident-catalog con contrato cerrado, actor verificado y revalidación SQL, read tracker activo y administración owner/admin. RPC nuevas propuestas, journal SHA256/replay y auditoría atómica before/after. Versiones/motivos obligatorios; código/padre inmutables; coherencia padre/hijo por bloqueo organizacional. 77 comprobaciones SQL locales incluidas carreras reales y rollback protegido,73 pruebas Node/API/regresión y build aprobados. SQL NO aplicado: SHA256 D415A429D77A73E3C68EEE8BA00152AF963AF138F37D8C8F99DCE90BEC33D64F. Tablas5A vacías,1 incidencia,1 evento antiguo,26.644 posiciones conservadas. Sin editor, APK, nuevas sesiones/usuarios, facturación o Producción. Endpoint devuelve catalog_not_ready hasta aprobación/aplicación. Ver GEOFIELD_INCIDENTS_STAGE5B_REVIEW.md.


2026-11-30 — SQL5B exacto autorizado y aplicado solo en Preview mujwsfhkocsuuahlrssn: incidents_catalog_api_stage5b_preview /20261130102441. SHA256 D415A429D77A73E3C68EEE8BA00152AF963AF138F37D8C8F99DCE90BEC33D64F. Cuatro tablas de catálogo/journal/eventos con RLS y sin acceso directo cliente/service_role; dos RPC EXECUTE solo service_role y helper invoker privado con search_path cerrado. Pasaron42 comprobaciones RPC/permisos reales dentro de transacción revertida: creación, replay idéntico, conflictos de payload/versión, coherencia padre/hijo, paginación y snapshots de auditoría, actor inválido,24 denegaciones de tabla y4 denegaciones RPC cliente. Catálogos/journal/auditoría finales en cero;1 incidencia,1 evento antiguo y26.644 posiciones conservados; hashes de6 funciones antiguas, settings y contenido de incidents iguales antes/después. Asesores WARN idénticos; INFO RLS sin políticas56→58 por las dos tablas cerradas nuevas, sin ampliar grants. Sin nuevas cuentas/sesiones Auth, seed, UI, APK ni Producción. Validado alcance SQL/RPC; API publicada498040c con73 pruebas locales y build, piloto HTTP autenticado/interfaz pendiente de5C. Evidencia GEOFIELD_INCIDENTS_STAGE5B_APPLIED.json.


2026-11-30 — 5C preparada: editor web owner/admin de categorías/subcategorías dentro de Incidencias, nombres ES/EN/FR, estado con motivo, versiones e historial antes/después. Reutiliza RPC5B, sin SQL nuevo ni sustitución del formulario/historial antiguo. Journal durable por cuenta/org para respuesta incierta, retry exacto tras recarga, exportación/archivo conservando; motor común extraído manteniendo DB/API de Jornadas. Pasaron99 pruebas relevantes y7 de repetición UI final, build y6 casos Chrome aislados con HTTP simulado/IndexedDB real; sin errores ni desbordes. Publicación/piloto autenticado pendientes de este registro. Sin APK, Auth nuevo, facturación ni Producción. Ver GEOFIELD_INCIDENTS_STAGE5C_REVIEW.md.

