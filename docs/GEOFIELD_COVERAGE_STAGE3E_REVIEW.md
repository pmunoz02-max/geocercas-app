# 3E: cobertura por actividad asignada actual

Preparada el 11 de diciembre de 2026. Pendiente publicación en Preview y piloto autenticado. No requiere migración SQL, nuevos permisos ni actualización Android.

## Resultado funcional

Cobertura GPS añade un selector de actividad asignada actual, combinable con persona, geocerca, período y calidad. Todas mantiene el análisis existente. Una actividad concreta selecciona los puntos cuya asignación resuelta por la fuente GPS tiene actualmente ese activity_id; recalcula calidad, tramos, movimiento, cuadrícula y conteos con ese subconjunto completo.

El plan maestro contempla cobertura por labor/equipo. Esta entrega incorpora únicamente la dimensión que puede respaldarse con los datos existentes: actividad registrada en la asignación. No acredita qué tarea se ejecutó, no valida una clasificación física de movimiento y no reconstruye actividad o cuadrilla históricas. No vincula movimientos de vehículos a trabajo peatonal. Las pruebas físicas diferidas, costos comerciales y revisión general de módulos siguen aplazados.

## Fuente y consistencia

Reutiliza la selección de `get_tracker_route_positions_preview` a través de las páginas completas de 3A. Esa fuente aplica geometrías y registros de asignaciones actuales a las fechas de los puntos; si hay superposición, conserva su prioridad existente. No se unen ni duplican posiciones por cada asignación posible. No se interpreta que una asignación estuviera vigente en el reloj actual solo porque la consulta la seleccionó para un punto antiguo.

Antes y después de leer las páginas y comprobar su contexto, el backend lee activities y asignaciones de la misma organización, con catálogo completo, orden estable y límite de 2.000 registros por tabla. Si cambian las referencias/nombres/estados de actividad observados durante la lectura, rechaza con conflicto. Si falta la asignación de un punto leído, exige repetir; no inventa un vínculo.

Estas relecturas son comprobaciones de consistencia observable, no una nueva transacción global ni un historial inmutable de asignaciones. El hash de análisis incorpora actividad y metadatos leídos; diferencia la selección del contexto GPS base, sin presentarse como firma de seguridad.

Solo se aplica el filtro tras completar y validar todas las páginas. El presupuesto original de hasta 10.000 puntos se conserva antes de filtrar: no se obtiene una selección aparentemente completa recortando primero una página. Las exclusiones de calidad de la asignación seleccionada permanecen y siguen interrumpiendo tramos.

## Totales y desconocidos

La respuesta filtrada incluye `activity_filter` con ID, etiqueta/estado leídos al consultar, alcance `current_assignment_activity`, puntos de la base, seleccionados, de otras referencias de actividad y referencias sin activity_id conocido. Los conteos se concilian: base = seleccionados + otras referencias + sin actividad.

Los puntos sin recepción conocida del conjunto base no pueden atribuirse a una actividad. Se informan en un campo separado, con ese alcance visible; `summary.excluded_without_receipt` es null en la respuesta filtrada. Todas conserva el contador y comportamiento previos. Un resultado vacío sigue significando datos insuficientes para esta selección, no ausencia de trabajo.

## API, permisos e interfaz

`GET /api/coverage?mode=analyze&activity=UUID` reutiliza sesión web de gestor, identidad derivada del servidor, ambas membresías y comprobación posterior de permisos. Un ID fuera del catálogo de la organización devuelve 404. Parámetros inválidos o usados en modos históricos/setup se rechazan. No cambia la RPC SQL, los grants, las rutas GPS ni el historial 3D.

Setup añade activities con nombre y estado, incluidas actividades inactivas para no ocultar referencias existentes. La UI ES/EN/FR muestra el alcance, invalida el mapa al cambiar filtros y comprueba que la respuesta corresponde a la actividad elegida antes de mostrarla. Sigue disponible la consulta histórica de geometría, separada de este análisis de asignaciones actuales.

## Validación y entrega

102 pruebas distintas aprobadas en nueve archivos de lógica, HTTP, UI, cliente SDK y regresión de Cobertura/historial. Build correcto de 2.708 módulos. Revisión visual local con datos simulados: Conducir devuelve 2 puntos, Caminar 1 y Todas 3, con alcance y contador de recepción no atribuida visibles. No se enviaron coordenadas del dispositivo.

Preflight remoto de solo lectura: service_role ya dispone de SELECT en activities y asignaciones; Test Limite Org tiene 2 actividades y 4 asignaciones. Permanecen 15 versiones, 15 geocercas y 30.411 posiciones GPS. No se modificó Supabase ni se publicó este incremento durante la preparación.

Evidencia local: `outputs/GEOFIELD_COVERAGE_STAGE3E_VALIDATION.json`. La publicación del commit concreto en preview y el piloto con sesión administrativa sobre datos existentes requieren autorización. La atribución histórica de actividad/cuadrilla continúa pendiente de fuentes verificables; no se sustituye por la membresía actual.
