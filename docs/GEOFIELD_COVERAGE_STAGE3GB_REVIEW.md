# 3G-B: captura transaccional de asignaciones

Preparada el 11 de diciembre de 2026. SQL no aplicado ni publicado; destino propuesto exclusivamente Supabase Preview mujwsfhkocsuuahlrssn. Requiere autorizar el archivo exacto antes de aplicarlo.

## Resultado

La activación observa las asignaciones existentes y cada cambio posterior relevante en la misma transacción que modifica su origen. Incluye altas, cambios de usuario/persona/actividad/geocerca, fechas/rango/horas, estados y baja lógica; la baja física conserva una marca con el último contenido observado. Recrear un UUID continúa su cadena.

Cambiar nombre o estado activo de una actividad, o el vínculo personal.user_id, genera versiones para las asignaciones afectadas. No incorpora el nombre/contacto de la persona, tarifas o posiciones GPS. Se mantienen separados el usuario directo y el usuario observado de la persona: la ruta actual admite ambos. Cambios solo de descripción, nombre de persona o frecuencia de envío no generan versiones.

La captura respeta los efectos actuales de las FK: borrar personal puede desvincular personal_id y producir la nueva observación si las demás restricciones heredadas lo permiten; borrar una geofence puede eliminar asignaciones y deja sus marcas de baja. La FK legacy de actividad usa SET NULL pero activity_id es NOT NULL: una baja referenciada sigue fallando de manera atómica. No se corrige esa contradicción heredada ni se cambian cuotas, triggers personales anteriores o permisos de origen.

## Activación y desconocidos

La migración exige historial vacío y crea tabla privada de activación con hora del servidor y cantidad inicial. Bloquea brevemente actividades/asignaciones/personal y el historial para instalar baseline y seis triggers en una única transacción. Capacidad de baseline hasta10.000 filas y tiempo máximo15s; lock_timeout2s. Aborta completamente ante un origen incompatible.

Todas las asignaciones existentes, incluidas las eliminadas lógicamente, reciben una primera observación con actor desconocido. No se copian fechas declaradas como comienzo de validez histórica. Antes de esa observación, la atribución sigue desconocida. La hora observada tampoco es el instante de commit ni prueba de trabajo realizado.

Se valida que actividad/persona/geofence/geocerca/org_people referenciados existan en la misma organización al observar. Valores nulos permanecen desconocidos cuando el esquema de origen los admite. Para bajas físicas se conserva el último snapshot sin buscar una referencia que ya desapareció por cascada. Un cambio de UUID u organización de una asignación se rechaza para evitar traslado ambiguo de la cadena.

## Atomicidad, permisos y concurrencia

Tres guardias BEFORE STATEMENT adquieren un bloqueo transaccional común antes de escribir filas de activities/asignaciones/personal, incluidas sentencias generadas por FK. Tres capturas AFTER ROW guardan los cambios. La serialización abarca estas escrituras de metadatos entre organizaciones; no bloquea por ese mecanismo la ingestión GPS ni las consultas. Es una decisión conservadora de consistencia para Preview y necesita evaluación de carga antes de producción.

Escrituras con aislamiento distinto de READ COMMITTED se rechazan explícitamente; no se finge una lectura coherente bajo un snapshot antiguo. Espera de bloqueo limitada a2s. El bloqueo se retiene hasta terminar la transacción: el escritor debe mantener transacciones breves. Contención o errores de captura revierten la modificación de origen y sus efectos; no se reintenta automáticamente ni se pierde silenciosamente una observación.

Hasta2.000 asignaciones afectadas por fila de actividad/persona; superar el límite falla atómicamente. No es un tope global a la cantidad de asignaciones nuevas. La observación obtiene filas actuales con un helper VOLATILE para ver los cambios propios de la sentencia. Se compara OLD con la versión previa para cambios/bajas de asignación y se omiten snapshots idénticos.

Los únicos helpers SECURITY DEFINER son los tres manejadores de trigger, privados, con tabla/momento/nivel verificados, search_path vacío y ejecución revocada. Los cinco helpers restantes son INVOKER y también cerrados; no hay RPC pública nueva ni grants directos de historial. JWT authenticated deriva actor de auth.uid y 3G-A exige ambas membresías administrativas vigentes. service_role y SQL administrativo conservan actor desconocido; no se confía en owner_id o campos editables. Las restricciones de organización activa y de actor de3G-A pueden hacer fallar una escritura antes permitida si ya no cumple esas condiciones.

## Parada y límites históricos

Archivo separado GEOFIELD_COVERAGE_STAGE3GB_STOP_REVIEW.sql retira los seis triggers, fija stopped_at y conserva todas las versiones, activación y helpers cerrados. No borra datos ni emplea CASCADE. Requiere autorización independiente si llega a utilizarse. Después de parar, las modificaciones no se observan; reactivar exige otra migración revisada. La reversión vacía3G-A no sirve sobre un historial poblado.

No cambia el mapa, el CSV actual ni la RPC GPS. No habilita todavía análisis con asignaciones históricas, ni reconstruye cambios anteriores o cuadrillas. El puente geocerca–geofence y otros vínculos no observados, incluido org_people, deben evaluarse antes de un lector retrospectivo; los UUID conservados no autorizan resolverlos con relaciones actuales. No acredita superficie, asistencia, horas laborales ni labor ejecutada. Flotas y personas conservan el mismo alcance.

## Evidencia y puerta pendiente

62 comprobaciones locales PostgreSQL17.6 en base desechable sin red: baseline y fallo atómico, fuentes intactas, dependencias, actor/permisos, bajas lógicas/físicas, FK, referencia cruzada, reversión completa por snapshot inválido, dos carreras, espera acotada real, aislamiento, parada y reinicio rechazado. Pruebas sintéticas que reproducen las FK implicadas. Los dos triggers personales reales de límites/cuotas se inspeccionaron pero no se ejecutaron en el fixture, que excluye su infraestructura comercial. No sustituye la verificación remota posterior a la autorización.

Preflight remoto de solo lectura:47 asignaciones,0 versiones de asignación, referencias existentes/del mismo org,0 organizaciones incompatibles,0 nombres de actividad demasiado largos y0 fechas infinitas. Huella de asignaciones3e97729a61c1ee7eefab902348c9c573. No se modificó Supabase ni se publicó web/APK/Producción.

SQL exacto: outputs/GEOFIELD_COVERAGE_STAGE3GB_REVIEW.sql
SHA256: f5d9f17e551976990f2bd47429750ca302edbfb4358c0d3c73a69cf429859936
Pruebas: supabase/verification/coverage_assignment_history_stage3gb_local.py
Evidencia privada: outputs/GEOFIELD_COVERAGE_STAGE3GB_LOCAL.json

Tras autorización: aplicar únicamente Preview, verificar baseline/cierre/permisos y probar modificaciones sintéticas revertidas sin cambiar filas reales. El lector histórico y su piloto corresponden a una entrega posterior. Referencias revisadas: https://supabase.com/changelog.md y https://supabase.com/docs/guides/database/postgres/triggers .
