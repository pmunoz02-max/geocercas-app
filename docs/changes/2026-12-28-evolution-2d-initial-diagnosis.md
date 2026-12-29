# Evolution 2D - Diagnostico inicial propuesto

Sin implementacion ni SQL. Continuacion acotada de consolidacion canonica; GO para iniciar2D tras el cierre funcional2C.2 en Preview web. Ver [cierre y limites](2026-12-28-evolution-2c2-preview-pilot.md).

## Siguiente consumidor: detalle y navegacion por identidad

src/App.jsx dirige /geocercas/:id y /geofences/:id a src/pages/VerGeocerca.jsx. Ambas rutas llaman getGeofence({id}) sin org explicita; la carga depende de id/traduccion y no de org/actor. No distingue UUID legacy de UUID canonico por origen de la ruta. El contrato backend aplica autorizacion, pero esto no define una navegacion legacy compatible. No se ha ejecutado una escritura ni se declara fuga de datos por este diagnostico.

El detalle dibuja GeoJSON directamente y no interpreta el circulo historico con properties.shape/center/radius_m. El catalogo2C ya dispone de una interpretacion de lectura preservadora que podra reutilizarse. No migrar silenciosamente toda pantalla ni modificar contratos de escritura para resolver lectura.

## Diseno siguiente

1. Contrato explicito de ruta/origen, UUID y org/actor actual. /geofences/:id identifica canonica; mantener compatibilidad de las URLs /geocercas/:id sin adoptar por nombre o UUID accidental entre modelos. Resolver solo vinculos explicitos autorizados; si no hay vinculo, mostrar detalle legacy autorizado, sin reparacion ni fallback privilegiado.
2. Cancelar lecturas y limpiar datos al cambiar actor/org/id; no publicar respuestas tardias de otro scope. Mantener errores publicos seguros y no ampliar permisos tracker.
3. Reutilizar geometria completa y circulos, preservar UUID/estados/metadatos. Una geometria incompleta debe advertirse sin ocultar el registro autorizado.
4. Pruebas focalizadas de identidad canonica/legacy, vinculadas/huerfanas, cambio de scope y circulos. Publicacion/piloto solo tras autorizacion de esa fase.

Planificacion/Asignaciones/reportes y otras pantallas quedan para entregas posteriores. Produccion/main/DEMO, permisos y datos historicos intocables.

## Actualización de alcance 2D.1

La solicitud posterior prioriza consolidar escrituras, antes del consumidor de detalle. [Estructura y propuesta SQL](2026-12-28-evolution-2d1-canonical-write-design.md): la entrada transaccional 2B es común, pero la autoridad de datos sigue bifurcada. Se presenta el cambio requerido antes de implementarlo. El detalle/navegación anterior continúa pendiente; no se declara completado con 2D.1.

La implementación SQL local autorizada de la autoridad de escritura obtuvo GO local: [resultados y límites](2026-12-28-evolution-2d1-canonical-authority-local.md). No modifica el pendiente de detalle/navegación ni certifica un rollout remoto.
