# Operations 1C: ejecución individual y avances

Estado: código preparado y probado localmente; SQL pendiente de autorización e instalación
exclusivamente en Supabase Preview `mujwsfhkocsuuahlrssn`. Fecha: 2026-11-27.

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

## SQL propuesto e impacto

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

No hay todavía validación integrada contra la nueva RPC en Supabase Preview: falta
aprobación del SQL. Antes de declarar 1C completada: instalar el archivo autorizado,
verificar objetos/grants/advisors, ejecutar prueba HTTP con fixtures aislados y limpiar.
UI ES/EN/FR, cola offline, fotos y Android físico pertenecen a 1D; no están implementados.

Referencias verificadas: https://supabase.com/changelog.md y
https://supabase.com/docs/guides/database/functions . Los cambios recientes revisados no
requieren alterar este contrato RPC; no se actualizó SDK/CLI ni se fusionaron ramas Supabase.

SHA256 del SQL concreto entregado: E23C752057457F987282D5C0C9E75CCF84E269398044B46828CC3774F1E3B1FE.
