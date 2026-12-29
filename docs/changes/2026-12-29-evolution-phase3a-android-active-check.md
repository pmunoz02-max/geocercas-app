# Evolution 3A — Comprobación real con Android activo: persistencia bloqueada

## Resultado
**NO-GO para cerrar certificación 3A**. No es un rechazo de la nueva sesión runtime: existe y está activa. No se ha acreditado captura persistida ni se ejecutó un reintento ciego. 3B sigue preparado solo en local y sin autorización de instalación.

## Evidencias actuales, sin repetir certificaciones
Proyecto verificado ACTIVE_HEALTHY: mujwsfhkocsuuahlrssn, host db.mujwsfhkocsuuahlrssn.supabase.co, PostgreSQL17.6. Solo consultas BEGIN READ ONLY/ROLLBACK. Sin SQL remoto de modificación, Production/main/DEMO, nuevas credenciales o cambios en asignaciones.

Consulta 2026-12-29T15:37:51.765564Z:
- Tracker pmunoz02@gmail.com: 49715346-0f7b-4f81-9286-c27000263c0b, org pruebatugeo ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a.
- Organización activa/no suspendida y membresía tracker no revocada.
- Sesión runtime activa/no revocada, expira 2026-12-30T15:35:50.239070Z; last_seen_at 2026-12-29T15:37:49.107Z.
- tracker_positions: ninguna fila del tracker en esa org; cero recibidas en los últimos30 minutos.
- La actividad de sesión no prueba por sí sola recepción de coordenadas o inserción de posiciones. No se confunde last_seen_at con una captura guardada.

Consulta de las asignaciones exactas:
- QuitoA, geofence 0504daca-3d69-4175-985d-179ed71a874b, activa. Asignación ebd326a5-a827-4538-a03d-36e18b045463 muestra status/estado activa, pero finalizó 2026-03-07T04:18:00Z: no elegible ahora.
- PILOTO_EVOLUTION_2B5B_FIX02_01, geofence fca81784-5065-44ea-bf6e-979456591041, inactiva. Asignación bcd1baf9-ce80-4504-8b6b-6b11efc91fe5 está inactiva/is_deleted=true y terminó 2026-12-29T04:59:00Z.
- No hay asignación elegible según el helper certificado server/api-lib/assignment-eligibility.js y el receptor 3A. El código usa fecha/estado/borrado, no únicamente el texto activa.

Contraste acotado 2026-12-29T15:39:43.462885Z para evitar confundir fuentes:
- positions alternativa: últimas filas son históricas de febrero2026, source tracker-gps-web; ninguna posición reciente atribuible a Android.
- tracker_logs: ninguna fila del actor/org.
- tracker_assignments: solo la proyección del piloto cerrado, active=false. No se demostró una asignación nueva vigente en otra representación.

## Reintento controlado
No hay posición persistida reciente ni client_position_id confirmado que pueda repetirse como la misma muestra. No se generó otra identidad ni una captura sintética para simular el éxito. ADB no detectó un dispositivo USB conectado, por lo que tampoco se extrajo un payload del móvil ni se accedió a sus credenciales/cola. No se descargaron hashes de tokens de la base de datos.

El receptor 3A no inserta si loadActiveAssignments devuelve cero; responde stored:false/no_active_geofence_assignment. Esa es la exclusión determinada por los datos y el código, no una respuesta HTTP del móvil observada directamente en esta comprobación. Se mantiene esa distinción y no se afirma un POST positivo ni ausencia probada de duplicación.

## Acción necesaria antes del piloto positivo
Crear por el flujo administrativo normal una **nueva asignación de prueba vigente** del tracker en pruebatugeo, asociada a una geocerca activa que corresponda a su ubicación real; no reactivar ni reescribir asignaciones históricas para pasar la prueba. Esta orden autorizó verificación, no esa creación, y no se realizó. Luego obtener una captura con identificador estable y verificar una única fila antes/después de reenviarla exactamente, conservando payload y credencial en memoria.

El badge Android solo acredita invocación del puente/servicio, no recepción/persistencia. Una asignación nueva deberá probarse una sola vez; no repetir tests/build/deployment ya acreditados. Si el punto está fuera, la política inside-only de3A seguirá excluyéndolo: no cambiar geocercas ni coordenadas para fingir una captura válida.

## Instalación3B
El SQL/impacto/rollback locales ya están en EVOLUTION_GPS_PHASE3B_LOCAL_RUNBOOK.md. No se instalaron ni publicaron; no se ejecutó su preflight en esta tarea. Certificación3A pendiente por este bloqueo material. El objetivo full_route de3B aborda la exclusión de recorridos, pero no convierte esta ausencia de evidencia3A en una certificación.

Evidencia privada local sin credenciales: outputs/EVOLUTION_3A_ANDROID_ACTIVE_READONLY.json. No pruebas locales repetidas ni commit/push/deploy en esta comprobación.


## Actualización efectiva — 2026-12-29T15:47:21Z

Esta actualización sustituye el bloqueo temporal descrito arriba; conserva sus observaciones como evidencia histórica, no como estado actual.

- Preview exacto mujwsfhkocsuuahlrssn, ACTIVE_HEALTHY; consultas BEGIN READ ONLY / ROLLBACK.
- QuitoA: asignación ebd326a5-a827-4538-a03d-36e18b045463 activa/no eliminada, desde 2026-02-28T09:18:00Z hasta 2027-02-07T09:18:00Z; frecuencia 5 minutos / 300 segundos. Proyección tracker 558b4fe6-80ab-449f-bc86-a69ddb3d415c activa, período [2026-02-28,2027-02-08). El vencimiento anterior ya no es el bloqueo actual.
- Actor 49715346-0f7b-4f81-9286-c27000263c0b, organización ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a. Runtime activo/no revocado; last_seen_at observado 2026-12-29T15:42:49.191Z.
- Vercel, sesión existente de Chrome: POST /api/send-position autenticado (hasAuth:true), host preview.tugeocercas.com, ambiente/branch preview, deployment dpl_4dtMrwvkCjGiiyWY3xeMSZjgsw45. Request g26t5-1798559028508-7013a956609f, log 01MB17HQ71T35AM917CAAZ7S6W, 2026-12-29T15:43:50.497Z: HTTP 200, position_not_stored, reason outside_assigned_geofence, assignments_checked=1, geofences_checked=1. No se conserva información de credenciales ni prefijos de hashes de tokens.
- Se acredita recepción autenticada, no persistencia. El servidor clasifica las muestras fuera de la geocerca asignada; no se ha contrastado independientemente la coordenada física del móvil. HTTP 200 no equivale a stored:true.
- Consulta final a tracker_positions por org_id/user_id a 2026-12-29T15:47:21.150922Z: 0 filas. No hay muestra persistida/UUID verificable para el reintento controlado. No se reenviaron muestras sintéticas ni se generaron credenciales.

**NO-GO para cerrar certificación positiva 3A**: vigencia temporal y recepción confirmadas; faltan persistencia y reintento de una captura válida. La condición necesaria es una captura real considerada dentro de QuitoA por la política inside_only. No se alteran coordenadas, geometrías ni asignaciones para obtenerla. El requisito de recorridos fuera de geocercas sigue cubierto por la propuesta local 3B full_route; no está instalada ni publicada.

Sin modificaciones remotas, nuevos datos de prueba, commit, push o deploy. Pruebas/build anteriores reutilizados, sin repetición. Evidencia local saneada: outputs/EVOLUTION_3A_ASSIGNMENT_UPDATED_READONLY.json.
