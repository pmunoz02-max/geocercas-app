# 4G-B — API autenticada de revisión de declaraciones

Preparada localmente. SQL nuevo y publicación pendientes de autorización; interfaz4G-C no incluida. Solo Preview mujwsfhkocsuuahlrssn.

## Contrato y permisos

GET/POST /api/shift-reviews, en router lazy existente sin añadir función Vercel. Preview-only y no-store/private. Solo sesión web owner/admin verificada; cualquier cabecera runtime rechazada. Actor derivado del servidor y revalidado por SQL con org_members y memberships vigentes. Las dos RPC requieren claim service_role y EXECUTE exclusivo service_role; las tablas4GA siguen sin grants directos. Helper invoker de fuente privado sin EXECUTE cliente/service_role. No modificación de tabla, triggers o funciones4GA existentes.

POST acepta exclusivamente org_id, operation_id y data {shift_plan_id, expected_revision, expected_source_sha256, decision, reason}. UUID estable del cliente; motivo normalizado1–1000 caracteres, revisión entera0–999999999999999, hash64hex. Límite8KiB. No acepta autor, recepción, snapshot ni campos de asistencia/horas. Debe persistirse el comando exacto antes de enviar desde la futura UI.

La función bloquea primero la operación y después la jornada. Si el UUID existe, compara autor, jornada, revisión original, fuente, decisión y motivo: replay devuelve el mismo recibo inmutable; contenido distinto produce409 operation_conflict. Nuevo UUID con revisión obsoleta devuelve409 review_conflict; fuente cambiada devuelve409 source_conflict, sin insertar nada. Solo tras comprobar ambas inserta decisión y snapshot atómicos mediante trigger4GA, comparando también la fuente realmente congelada. Dos solicitudes concurrentes sobre una revisión tienen un ganador; dos reintentos idénticos devuelven un único recibo.

Replay POST vuelve a exigir permiso de escritura actual/módulo habilitado. Recuperación GET por operation_id devuelve solo recibos del mismo actor, con permiso administrativo actual; permite recuperar cuando el módulo está apagado, pero nunca tras revocación de membresía. No salta permisos para recuperar operaciones. Si hay timeout o resultado incierto, conservar UUID/comando y consultar GET antes de repetir; nunca fabricar otra operación automáticamente.

GET por shift_plan_id devuelve snapshot/hash actuales, latest_review, review_stale y página de historial descendente de10 revisiones. cursor es la última revisión de la página anterior; continuation estrictamente menor. Estado/fuente actuales pueden cambiar entre páginas: no representa una exportación transaccional de todas las páginas. Futuro cliente debe comprobar latest/hash al conciliar historia. No hay consulta masiva sin jornada ni carga sin límite.

Snapshot conserva los recibos y publicación; helper y trigger producen hashes idénticos. Un recibo nuevo o cancelación del plan vuelve obsoleta la revisión anterior sin editarla; la UI deberá señalarlo. GET recupera una decisión original incluso tras cambios posteriores de fuente. Sin coordenadas en snapshots ni tokens en respuesta. Validación compartida rechaza órganos/autor/operación/fuente y paginación incoherentes antes de responder200. Errores SQL desconocidos no se exponen.

## Validación

44 controles PostgreSQL locales, con red none y dependencias mínimas sintéticas, authorizer real/fundación capturas4EA y revisión4GA: permisos reales service_role/cliente, snapshot/hash, replay, recuperación, cambios de recibos/cancelación, conflictos de contenido/revisión/fuente, roles revocados/módulo apagado, dos carreras reales, historial13 filas paginado10+3, rollback/reaplicación conservando todos los recibos. Tres respuestas reales de PostgreSQL (recibo, estado y continuación) pasan el validador HTTP compartido.

136 pruebas JS/API/regresión en cuatro archivos aprobadas; incluye runtime/tracker denegados, inyección de autoridad, cuerpos/tokens/cursor inválidos, rechazo de respuesta corrupta y sanitización de fallos. Build2699 módulos correcto, sin modificar interfaz. Advertencias previas de bundle/Browserslist no corregidas en este alcance.

Preflight Preview solo lectura:0 revisiones,4 jornadas,4 fichajes y RPC nuevas ausentes. Hash jornadas b4c962a35fe2f203deab8d6196482b6c, fichajes ebb3939c24d3e1bddd6076d1a541b734 intactos. No se enviaron decisiones reales ni se aplicó SQL nuevo. No piloto HTTP autenticado de escritura ni interfaz todavía.

## Aplicación y reversión

SQL exacto: outputs/GEOFIELD_SHIFTS_STAGE4GB_REVIEW.sql
SHA256: 8eaf7f3970244d3e7ac17cfc7134818c67a0ab95103d5845163288669fdc8eed

Tras autorización: aplicar solo Preview y verificar permisos/lectura/replay/conflictos en transacción revertida; publicar commit exacto y comprobar errores HTTP públicos. Piloto con sesión owner real y decisiones visibles requiere4G-C/alcance posterior. Reversión separada retira solo las dos RPC y helper nuevo; conserva todas las revisiones y triggers4GA, sin borrar datos. Requiere autorización independiente si se necesita.

No certifica asistencia, tiempo efectivo, salario, ausencias o sanciones. No calcula decisiones a partir de GPS ni excluye vehículos/flotas. Sin APK/GPS, cambios comerciales, automatización o Producción.
