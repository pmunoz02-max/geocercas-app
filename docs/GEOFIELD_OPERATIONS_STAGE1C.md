# Operations 1C: ejecución individual y avances

Estado: etapa 1C aplicada y validada por HTTP exclusivamente en Supabase Preview
`mujwsfhkocsuuahlrssn`. Fecha local: 2026-11-27. Migración: `20261128034255`.

## Contrato

Se amplía `/api/operations`, sin crear otra función Vercel. Se conserva la verificación
Auth/runtime y la pertenencia canónica activa de 1B. Las nuevas tablas no permiten acceso
directo a anon, authenticated ni service_role: solo las dos RPC tienen EXECUTE service_role,
con SECURITY DEFINER y search_path vacío. El backend deriva actor y contexto runtime;
ningún identificador de actor del cuerpo concede permisos. Producción sigue bloqueada.

POST conserva `{org_id,operation_id,action,data}`. Los UUID son generados por el cliente y
se conservan en cada reintento. `work_order_id` siempre es obligatorio en `data`.

| Acción | Campos adicionales de data | Permiso |
|---|---|---|
| start | id (sesión nueva), participant_id | Participante vinculado al actor |
| pause / resume / finish | id (sesión), expected_version | Mismo actor original y persona vinculada activa |
| record_progress | id (avance nuevo), session_id, expected_version, quantity, note opcional | Misma sesión activa del actor |
| review_progress | id (avance), expected_version, status, approved_quantity, review_note opcional | Owner/admin web, distinto del autor |

`expected_version` es entero positivo: versión de sesión para transiciones/declaraciones;
versión del avance para revisión. Cada declaración incrementa la versión de su sesión.
La respuesta incluye order, session y progress (null cuando no corresponde). Un replay
devuelve la respuesta original, aunque luego haya nuevas versiones: recargar antes de otra
acción. Reusar operation_id con cuerpo distinto produce HTTP 409. Nueva operación con una
versión vieja también produce 409 (PT409, nunca 40001 para conflictos de negocio).
La misma bitácora operations_requests/events de 1B se escribe atómicamente; los eventos
usan entity_type=order y action=execution:acción. No se crean auditorías duplicadas.

GET `mode=execution|progress&id=<orden>&cursor=<uuid opcional>` tiene páginas de 100 y
next_cursor. Orden por UUID, no cronológico ni snapshot entre páginas. Los totales cubren
todos los avances visibles, no solo la página. Owner/admin ven la orden completa; trackers
ven sus sesiones/cantidades originales y necesitan seguir vinculados a participante/persona
activos. No se exponen datos de compañeros. totales.scope distingue order/own; target_quantity
es la meta de la orden, no una cuota individual inferida. Unidad mediante unit_id del contrato 1B.

## Estados y cantidades

Una sesión por participante/orden, sin reapertura tras finish en esta etapa. Start abre
active; pause cierra el intervalo; resume abre otro; finish cierra active o paused.
Timestamps UTC del servidor; elapsed_seconds acumula solo intervalos activos. La lectura
incluye current_elapsed_seconds. No se aceptan timestamps del dispositivo ni se infieren
horas desde GPS, nómina o asistencia. La auditoría conserva cada transición.

La orden está in_progress si hay sesiones activas; paused si no hay activas y existe alguna
pausada; completed solo cuando todos los participantes activos han finalizado. Si todos los
que empezaron finalizaron pero falta alguien por comenzar, permanece in_progress. Los
estados cambian junto con la versión de la orden dentro del mismo bloqueo por organización.

Avances incrementales positivos, precisión de la unidad y límite inferior a 1e14. Se puede
superar la meta sin recorte silencioso. Se almacenan decimal en PostgreSQL; la interfaz
futura deberá atender los límites de precisión JSON/JavaScript para magnitudes extremas.
Cada avance nace pending. El total declared incluye también las declaraciones rechazadas;
approved solo suma cantidades aprobadas. pending/rejected suman declaraciones de esos
estados. Una aprobación parcial conserva la declaración original y exige motivo; su parte
no aprobada se obtiene por diferencia, sin reclasificarla como otra declaración rechazada.
Rechazo requiere approved_quantity=0 y motivo; aprobación requiere >0 y <=declared.
No hay autoaprobación, incluso si el participante es owner/admin. Una segunda persona con
rol administrativo debe revisar. La revisión es final e inmutable; correcciones posteriores
requieren un futuro flujo explícito, no sobrescribir cantidades. Cerrar una sesión u orden
no aprueba sus avances. Se puede revisar después del cierre con el módulo habilitado.

Al desactivar Operations se bloquean nuevas operaciones y se conserva lectura histórica.
Replays previamente confirmados siguen devolviendo su respuesta si la identidad y los
vínculos siguen autorizados. Revocación de miembro/persona/participante precede al replay.
No se modifica la sesión original al reasignar personal.user_id; el nuevo usuario no hereda
los registros del anterior. No hay suplantación administrativa de trabajadores.

## SQL autorizado e impacto

`supabase/preview-releases/operations-stage1c/proposed.sql`: dos tablas nuevas, RLS cerrada,
tres índices de consulta, dos RPC service-only y una clave única adicional en participantes
para la FK compuesta org/orden/participante. FKs RESTRICT preservan historial. La migración
no activa organizaciones ni inserta datos. Mantiene las RPC de 1B sin reemplazarlas.
Rollback vacío ensayado y protegido: rechaza si existen sesiones o avances; con historia se
requiere diseñar una reversión que la conserve. No ejecutar automáticamente en hosted.

Se revisaron columnas, constraints, índices, triggers, políticas y permisos vivos de 1B:
no hay triggers de usuario ni políticas en las tablas cerradas; cero órdenes/activaciones.
Los helpers privados y RPC existentes conservan search_path vacío y grants acotados.

## Verificación

- PostgreSQL 17 aislado: 52 comprobaciones, incluyendo replay paralelo, revisión concurrente,
  estados con dos participantes, cantidades, privacidad, revocación y permisos.
- PostgREST 14.1 con JWT sintético local: 7 comprobaciones HTTP 200/403/409; conflictos
  respondieron en menos de un segundo en la ejecución registrada, sin bucles de retry.
- 9 pruebas adicionales: paginación 100+3, totales completos, FK compuesta, reasignación de
  identidad, carrera de avances con una versión y negativa del rollback con historia.
- Rollback vacío y reaplicación verificados con esquema aislado recién creado.
- Suite Node 24: 38 archivos, 367 pruebas aprobadas; 60 cubren API Operations 1B/1C.
- Vite build aprobado. Avisos existentes: Browserslist antiguo y bundle principal grande.

Reproducir: `run-local.ps1 -PythonPath <python> -EvidenceDirectory <carpeta-local>` dentro
de esta carpeta. Requiere Docker y las imágenes postgres:17-alpine / PostgREST v14.1.
No usa credenciales hosted, publica puertos ni conecta los contenedores a redes externas.
El script se niega a reemplazar contenedores que ya existan y retira solo los que crea.

Validación integrada completada tras autorización del usuario: SQL aplicado, objetos/grants
y advisors revisados, 34 comprobaciones HTTP aprobadas y limpieza íntegra verificada.
UI ES/EN/FR, cola offline, fotos y Android físico pertenecen a 1D; no están implementados.

Referencias verificadas: https://supabase.com/changelog.md y
https://supabase.com/docs/guides/database/functions . Los cambios recientes revisados no
requieren alterar este contrato RPC; no se actualizó SDK/CLI ni se fusionaron ramas Supabase.

SHA256 del SQL concreto entregado: E23C752057457F987282D5C0C9E75CCF84E269398044B46828CC3774F1E3B1FE.

## Aplicación y validación integrada

El usuario autorizó expresamente el archivo concreto de 1C solo en Preview. Se verificó
SHA256 E23C752057457F987282D5C0C9E75CCF84E269398044B46828CC3774F1E3B1FE y destino
ACTIVE_HEALTHY antes de aplicar operations_execution_stage1c_preview, versión 20261128034255.
El archivo aprobado permanece inalterado; copia de evidencia en applied.sql.

Run HTTP b65d8769-a31b-482c-902a-3d35a19d95c2: tres usuarios Auth sintéticos
(owner, tracker y ajeno), una organización aislada y runtime sintético revocable. Las 34
comprobaciones pasaron usando https://preview.tugeocercas.com/api/operations . Incluyeron
creación administrativa, inicio web tracker, pausa/reanudación/declaración/cierre runtime,
replays idénticos, conflictos 409, precisión, rechazo de revisión tracker, aprobación parcial
con motivo, rechazo de otro avance, cierre completed, historial y runtime revocado.

Conciliación previa a limpiar: una orden completed versión 9, una sesión completed, dos
avances: 12,25 declaradas/10 aprobadas y 2 declaradas/rechazadas. Total declarado 14,25;
aprobado 10; rechazo íntegro 2; diferencia parcial no aprobada 2,25. Once eventos de orden,
ocho de ejecución; catorce eventos y solicitudes globales, sin duplicados por replay.

Se cerraron las sesiones web y revocó el runtime. Tras limpieza transaccional con guardas
de identidad de fixture y cantidades esperadas, se retiraron sus tres usuarios Auth.
Verificación final: cero sesiones/avances/órdenes/participantes/unidades/ledger/eventos, cero
organizaciones activadas; cero organización, membresías, runtime, personal, actividad y
billing del fixture. No se alteraron planes o billing de clientes. Logs del proveedor pueden
conservar el rastro normal de la prueba; no se borraron esos logs.

Security Advisor: 41 INFO RLS sin políticas (39 anteriores + dos tablas cerradas), 85 search_path
mutable, 3 extensiones public, 286 definer anon, 293 definer authenticated y una protección
de contraseñas filtradas desactivada. Los WARN conservan los conteos anteriores; no se
certifica auditoría global limpia. Las dos RPC nuevas solo tienen EXECUTE service_role,
search_path vacío y las tablas RLS sin permisos directos a roles de aplicación.
Remediación informativa de tablas cerradas:
https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy .
Los hallazgos ajenos permanecen registrados para revisión separada.

La etapa 1C queda validada para API y persistencia en Preview. La prueba runtime es
sintética y no certifica un teléfono Android, interfaz, fotos ni cola offline de 1D.
