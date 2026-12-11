# 3H-A: captura del puente histórico geocerca–geofence

Preparada el 11 de diciembre de 2026. SQL NO aplicado; exclusivamente Supabase Preview mujwsfhkocsuuahlrssn. No publicación web, APK ni Producción.

## Dependencia funcional del plan maestro

Las geometrías3D y las asignaciones3G ya tienen observaciones históricas. La ruta GPS también enlaza asignaciones por geocerca_id con geofences.source_geocerca_id; además usa geofences.created_at para ordenar candidatos. Consultar esos valores actuales para fechas antiguas inventaría una atribución. Esta entrega conserva ambos valores desde una observación inicial, sin reconstruir el pasado. Es la fuente pendiente previa a una composición histórica conservadora.

No añade lector/RPC, interfaz, modificación del mapa, CSV ni recálculo GPS. La futura composición deberá exigir fronteras de observación conocidas en las tres fuentes y tratar empates/ausencias como desconocidos, sin sustituir referencias actuales. No atribuye cuadrillas ni determina labor, asistencia, horas o superficie trabajada.

## Contenido y activación

Tabla cerrada operation_geofence_reference_versions con organización/geofence, source_geocerca_id, source_created_at, evento observado/baja, cadena, actor, motivo, hora y SHA256 de contenido. El timestamp de origen se conserva como dato declarado usado por la ruta para prioridad; nunca se utiliza como comienzo de observación ni como prueba de creación real.

Observación inicial de todas las geofences existentes en una transacción junto con dos triggers de origen. Actor inicial desconocido, hora del servidor; bloqueo breve SHARE ROW EXCLUSIVE sobre geofences, máximo10.000 filas, lock_timeout2s y statement_timeout15s. No modifica geofences ni los historiales de geometría/asignación. No cambia cuerpos de funciones heredadas ni sus permisos.

UPDATE de referencia o de created_at crea una versión; nombre/geometría/estado activo sin esos cambios no la duplican. DELETE guarda una marca conservando el UUID anterior aunque la geocerca de origen ya no exista. Recreación de UUID continúa la cadena. observed con source_geocerca_id NULL significa que no se declaró vínculo en esa observación; es distinto de un período no observado. Múltiples geofences pueden compartir origen: no impone una falsa relación uno-a-uno ni elige un ganador silencioso.

## Integridad y seguridad

UUID y organización de una geofence no se pueden cambiar durante la captura. Las observaciones con referencia no nula exigen geocerca existente en el mismo org; bajas conservan referencias sin consultarlas en vivo. Esta tabla registra el valor del vínculo en geofences, no la existencia/nombre/estado histórico de geocercas ni sus generaciones. La permanencia de una referencia no certifica que el origen continúe existiendo. No copia geometría, coordenadas, datos de contacto ni tarifas.

Cadena por org/geofence, predecesor compuesto, bloqueo transaccional por identidad, campos de servidor y huella canónica UTC. Rechaza contenido idéntico, retroceso del reloj, cambios/borrados/TRUNCATE del historial y TRUNCATE del origen. OLD debe coincidir con la última observación antes de actualizar o borrar. Ediciones relevantes requieren READ COMMITTED; no finge consistencia bajo una instantánea antigua. El bloqueo de la fila de origen serializa sus modificaciones normales; la contención del helper de captura está acotada a2s.

RLS sin políticas y cero grants para PUBLIC/anon/authenticated/service_role en tabla/esquema/activación/helpers. Tres helpers invoker y un único definer privado, limitado a los dos triggers de geofences, search_path vacío y ejecución directa revocada. Actor JWT authenticated derivado de auth.uid y sujeto a las dos membresías de gestor; servicio/SQL administrativo dejan actor desconocido. No se confía en updated_by ni owner_id. Organización activa/no suspendida exigida; una modificación de origen incompatible falla con todo su historial en la misma transacción.

Sin FK a geofence/geocerca vivas para retener bajas; sí RESTRICT a organización/actor y predecesor, por lo que el historial debe conservarse ante futuras eliminaciones. No concede nuevos permisos sobre fuentes ni corrige políticas anteriores. Campos source_created_at nulos se conservan como no declarados; fechas infinitas se rechazan.

## Parada conservadora

GEOFIELD_COVERAGE_STAGE3HA_STOP_REVIEW.sql retira solo los dos triggers nuevos y registra stopped_at. Conserva versiones, helpers cerrados y activación; no toca captura3D/3G ni borra objetos/datos. Requiere autorización independiente si se utiliza. Desde la parada hay un período desconocido; reactivar exige nueva migración revisada. No se ofrece una reversión que elimine snapshots.

## Verificación y límites

65 controles aprobados en PostgreSQL17.5 WASM/PGlite0.3.14, base efímera en memoria y datos sintéticos: compilación/baseline, fallo atómico por referencia incompatible, datos iniciales intactos, relink/desvinculación/prioridad temporal, independencia de nombre/geometría, actor/roles/revocación, duplicados, fechas infinitas, igualdad de hashes ante zonas distintas, referencias cruzadas, marca de baja sin origen vivo, recreación, muchos-a-uno, inmutabilidad,21 denegaciones de roles, RLS/grants, parada y reinicio rechazado. Fixture conserva un trigger anterior de prueba para verificar que la parada no lo retire.

Docker/WSL continúa sin arrancar. El motor WASM usa una conexión: NO acredita una carrera nativa ni integración con PostGIS y todos los triggers reales del puente. Tras autorización, se deberá verificar el SQL en Preview y ejecutar pruebas de origen completamente revertidas; no afirmar una prueba física o de carga por estos controles. No hace falta compilar web para este cambio SQL.

Preflight remoto de solo lectura:15 geofences,9 con origen,0 referencias cruzadas/inexistentes,0 grupos de origen duplicado actuales; created_at timestamptz,0 nulos/infinitos.15 versiones de geometría,47 versiones de asignaciones y30.411 posiciones conservadas. Tabla nueva ausente. Huella geofences5a83b127cdfa8de24ab3471120e61b5e. No hubo escrituras remotas.

SQL exacto: outputs/GEOFIELD_COVERAGE_STAGE3HA_REVIEW.sql
SHA256: 3a4e82090744cf2f84ba9c17ac5ca204b25b9195966134c2455c28c393d1690a
Prueba: node supabase/verification/coverage_geofence_references_stage3ha_local.mjs RUTA_DE_CARPETA_CON_PGLITE_0.3.14
Evidencia privada: outputs/GEOFIELD_COVERAGE_STAGE3HA_LOCAL.json

Siguiente3H-B: lectura autenticada del puente observado y composición con los historiales existentes, manteniendo límites y desconocidos explícitos. La publicación y el piloto de esa interfaz serán posteriores. Referencias revisadas: https://supabase.com/changelog.md y https://supabase.com/docs/guides/database/postgres/triggers .
