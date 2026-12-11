# 3H-C: interfaz compuesta y mapa histórico

11 de diciembre de 2026. Preparada localmente para Preview; no publicada. Reutiliza los lectores3H-B autorizados y aplicados. No SQL nuevo.

En Cobertura GPS → Consultar asignación histórica, el usuario selecciona una asignación y un momento local. Conserva Ver asignación guardada y añade Componer contexto histórico. Se consulta assignment_context por la API autenticada existente; se valida el contrato completo también en cliente antes de mostrarlo.

La vista reúne el estado global, instante consultado/instantánea en hora local con zona, resolución del puente y sus motivos de desconocimiento, conteos inspeccionados/desconocidos, todas las candidatas con UUID y procedencia directa/origen, versiones y observaciones guardadas. La fecha original del puente se identifica como fecha de fuente, no de observación. Se conserva el formulario de18 campos de la asignación y sus datos históricos. No se sustituyen nombres o enlaces con valores actuales.

El mapa solo aparece para complete: representa todas las geometrías candidatas históricas, sin puntos GPS ni recorridos. Muestra nombre observado y UUID; las geometrías no marcadas activas llevan aviso. partial, assignment_unknown, assignment_deleted, no_spatial_reference y no_candidates no producen un mapa. La advertencia no equipara fuentes disponibles con vigencia laboral, trabajo, horas ni superficie. No cambia el análisis GPS actual, CSV ni el panel de geometría individual.

La interfaz ES/EN/FR usa las mismas claves y muestra errores en rojo. Cambiar fecha/asignación/usuario/organización/API o cerrar el panel cancela la consulta y elimina resultados; respuestas tardías no pueden reponerlos. El mapa se remonta por asignación/instante/snapshot para evitar conservar capas de otra consulta. No escrituras de negocio, ubicación capturada, APK o Producción.

Validación:143 pruebas distintas en8 archivos (interfaz nueva, asignación previa, composición/API, geometría, panel histórico, API histórica y exportación), aprobadas. Build2716 módulos aprobado. Revisión visual sintética local: geometría dibujada y contexto parcial sin mapa, sin referencias a clientes reales. Fixtures y servidor temporales eliminados/detenidos. No equivale al piloto con sesión real.

Después de publicar el commit exacto autorizado: piloto owner en Test Limite Org con la asignación existente Caminar, momento11/12/2026 16:30 America/Guayaquil (contexto completo y geometría B); cambiar a10/12/2026 12:00 (desconocido, sin mapa) y restaurar el momento conocido. Verificar ocultación al cambiar selección y cierre, sin editar fuentes ni enviar ubicación. No se requieren nuevas migraciones. La publicación y ese piloto quedan pendientes de aprobación del commit.
