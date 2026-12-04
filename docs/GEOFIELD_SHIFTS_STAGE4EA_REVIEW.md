# 4E-A: base cerrada de fichajes declarados

Aplicada con autorización exacta el 4 de diciembre de 2026 exclusivamente en Supabase Preview mujwsfhkocsuuahlrssn, migración shifts_capture_stage4ea_preview. SHA256 769578941001684d84e8fdb7255e9d8e71708fcbc854603d2414b6fd4748a09c. No habilita captura web/Android. Retoma jornadas, mientras la prueba física de clasificación GPS permanece diferida. Vehículos y flotas siguen dentro del uso del producto.

## Alcance

Nueva tabla operation_shift_captures ligada por organización a una jornada y persona. Captura check_in/check_out con UUID de operación, hash del payload, actor, instante declarado y recepción del servidor separados. Ubicación reported con coordenadas/precisión o unavailable sin coordenadas; no se exige GPS para conservar una declaración. No acredita presencia física, asistencia validada, salario ni horas trabajadas. Falta de GPS no implica ausencia; desplazamiento no implica caminar o inactividad.

Trigger invoker de inserción toma bloqueo compartido del plan, comprueba estado publicado/persona y congela versión, zona e inicio/fin planificados. Hora de recepción siempre del servidor. Plan cancelado o borrador rechaza nueva inserción; futuro flujo offline deberá conservar el pendiente y mostrar conflicto, sin perder datos. Las capturas previas conservan su snapshot si cambia o se cancela el plan. FK RESTRICT preservan referencias históricas y pueden impedir borrar plan/persona/actor/organización referenciados. No se alteran tablas antiguas ni pipeline GPS.

UPDATE/DELETE/TRUNCATE bloqueados por triggers. Tabla con RLS sin políticas; todos los privilegios revocados a PUBLIC/anon/authenticated/service_role. Helpers privados sin EXECUTE cliente. No RPC escritor, API, revisión, seed, backfill, permisos nuevos, APK ni activación. Propietario de base sigue pudiendo modificar DDL: inmutabilidad de aplicación, no protección frente al administrador de infraestructura.

Unicidad org+actor+operation_id evita insertar el mismo identificador dos veces. No implementa replay ni compara hashes entre reintentos: lo hará la API/RPC siguiente. Tampoco resuelve dos UUID distintos para una entrada, empareja entrada/salida ni calcula duración. Actor y persona deben validarse contra identidad vigente en el futuro escritor; la FK de esta fundación no demuestra que el actor sea la persona. Nunca exponer inserción directa.

Contrato puro lib/shift-captures.js rechaza campos de autoridad enviados por cliente (actor/persona/recepción/snapshot), exige UTC canónico y ubicación coherente. Admite hora declarada futura como declaración no verificada; no la transforma en hora trabajada. La siguiente API deberá clasificar coherencia temporal y conflictos explícitamente, conservando el registro local.

## Validación y reversión

36 comprobaciones PostgreSQL en base desechable aislada sin red, con fuentes mínimas sintéticas: compilación, recepción/snapshot impuestos, duplicado, relaciones, datos inválidos, cancelación, historial inmutable, 15 intentos reales de acceso directo denegados, RLS y reversión vacía/reaplicación. 50 pruebas JS de contrato nuevo y planes existentes aprobadas. No es piloto HTTP ni prueba física Android. Evidencia privada outputs/GEOFIELD_SHIFTS_STAGE4EA_LOCAL.json.

Rollback separado bloquea tabla, exige cero capturas y retira solo tabla/helpers nuevos, sin CASCADE ni borrar historia. Con capturas debe diseñarse otra reversión conservadora. Requiere autorización independiente si llega a necesitarse.

Antes de aplicar: comparar hash del SQL exacto, verificar proyecto Preview y tabla ausente. Aplicación atómica con lock_timeout2s/statement_timeout15s. No ampliar permisos ni deshabilitar controles para resolver fallos.

Siguiente: 4E-B RPC/API de captura con identidad vigente, permisos tracker/web/runtime, hash/replay, recepción atómica y conflictos. Después UI/cola durable, revisión y piloto Android en alcance separado.

## Verificación remota tras aplicación

Tabla vacía, RLS/cero políticas, tres triggers activos y helpers invoker/search_path vacío, sin EXECUTE cliente o service_role. Quince intentos reales de acceso SELECT/INSERT/UPDATE/DELETE/TRUNCATE denegados entre anon/authenticated/service_role, en transacción revertida. FK/checks/índices comprobados. Jornadas2, avances5, formularios8 e incidencias4 conservados por conteo. No hubo inserción de fichajes remotos ni piloto de API. Asesor INFO RLS sin políticas esperado para la tabla cerrada; no certifica una auditoría global limpia. Evidencia local outputs/GEOFIELD_SHIFTS_STAGE4EA_APPLIED.md. No se ejecutó reversión ni push.
