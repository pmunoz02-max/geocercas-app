# FIX-04A - Prevencion de unidades duplicadas en Preview

## Alcance y contratos revisados

Se leyeron los cierres FIX-01, FIX-02 H/I/J y FIX-03, el panel Operations, su clasificador de dependencias, server/operations/index.js y los contratos SQL locales existentes. Sin consultas SQL remotas ni cambios de esquema, RPC o autorizacion.

El contrato operation_units ya restringe code a ^[a-z][a-z0-9_]{0,39}$ y tiene UNIQUE(org_id,code), tambien para unidades inactivas. create_unit inserta el codigo exacto; no normaliza mayusculas/espacios ni reactiva. read_operations_setup(kind units) devuelve solo activas e incluye id/label/symbol/precision, pero no code ni active. Por ello esa lista no permite detectar duplicados de forma fiable.

La API existente GET /api/operations?org_id=...&mode=units ya invoca read_operations_core con autorizacion administrativa y devuelve todas las unidades de esa organizacion, activas e inactivas, con codigo/estado y paginacion. Se reutiliza ese contrato; no hace falta SQL ni una nueva API. Esta conclusion procede de los contratos del repositorio, sin inspeccion remota adicional de Supabase.

## Comportamiento implementado

- Lectura paginada del catalogo administrativo solo para gestores web. Validacion de org por fila, codigo, id, estado booleano, duplicados de id y ciclos de cursor; no se publica una pagina parcial como catalogo completo.
- Cache en el almacen existente bajo scope de organizacion y usuario, con comprobacion de scope/org y completitud. Respuestas tardias se descartan mediante generacion/contexto. Avisos locales aislados por scope.
- El catalogo asesor se actualiza sin bloquear ni retrasar el estado de sincronizacion de las operaciones. No modifica el dispatcher ni sus dependencias.
- Codigo existente activo: boton Guardar unidad bloqueado y mensaje que indica seleccionar la unidad en una orden. No se selecciona automaticamente ni se reutiliza su UUID para otra alta.
- Codigo existente inactivo: bloqueado y mensaje distinto; elegir otro codigo. No se crea de nuevo ni reactiva automaticamente.
- Comprobacion tanto al editar como al enviar el formulario, incluso si se omite la validacion nativa. Se conservan los bloqueos de cola anteriores para altas pendientes/conflictivas.
- Validacion exacta de 1 a 40 caracteres conforme al contrato SQL; sin trim, minusculas forzadas ni transformacion del payload. El campo antes limitado a 20 admite ahora los 40 ya soportados por el contrato.
- Textos de duplicado activo/inactivo, formato invalido y catalogo no actualizado en ES/EN/FR.

## Offline, identidad e idempotencia

Un catalogo guardado previamente por ese scope permite prevenir duplicados conocidos sin conexion. Si falta, falla o esta desactualizado, se avisa y se permite guardar un codigo nuevo como pendiente: no se afirma disponibilidad global ni confirmacion del servidor. La restriccion UNIQUE existente resuelve carreras con otros clientes al sincronizar. No se cambia la politica de reintento, la generacion de operation_id/id nuevos ni los payloads de operaciones ya guardadas.

El selector de unidades para ordenes sigue usando el setup activo existente; no se ofrecen inactivas como opcion utilizable. El catalogo de prevencion no convierte coincidencias de codigo en confirmacion de UUID. kg/tm reales permanecen inconclusos segun el corte G.6, sin abrir su IndexedDB ni consultarlos, reenviarlos, archivarlos o borrarlos en esta entrega.

## Pruebas y ajuste de latencia

Regresiones focalizadas con fake-indexeddb y API simulada: codigos validos/invalidos, activas/inactivas en tres idiomas, duplicado en otra pagina, cache por scope, identidad ajena, catalogo fallido/incompleto, cancelacion y respuesta tardia, nuevo UUID, offline y conservacion de historicos equivalentes kg/tm. Sin pruebas manuales ni datos reales.

Primera suite focalizada: 35/35. La primera ejecucion completa Operations obtuvo 2009 aprobadas y una prueba previa fallida al esperar sincronizacion pendiente. El aislamiento de esa prueba paso sin cambiarla; se elimino el acoplamiento de la lectura asesora al await de sincronizacion y se agrego una regresion que deja el catalogo sin responder mientras exige sincronizacion completa. Las pruebas previas no se alteraron ni desactivaron.

Resultados finales reales:

- npm test -- operations Operations: **2011/2011 pruebas, 42/42 archivos, exit 0**, 97.20 s. Incluye las **37 regresiones nuevas FIX-04A**, todas las suites anteriores Operations/UI y reconciliacion seleccionadas por esos filtros, sin modificar pruebas previas.
- npm run build: **exit 0**, 25.72 s; avisos de bundle/Browserslist no bloqueantes.
- Logs completos locales ignorados: outputs/fix04a-operations-final.log y outputs/fix04a-build-final.log. El intento inicial fallido permanece en outputs/fix04a-operations.log, sin ocultarlo.
- No se declara una nueva ejecucion de la suite global ni de las 598 comprobaciones SQL. La simulacion del navegador no certifica Android fisico ni Produccion.

## Limites y decision

La prevencion UI es informativa/conservadora, no un reemplazo de la unicidad transaccional. Un catalogo viejo puede desconocer una unidad creada por otro actor; se mantiene la respuesta de conflicto existente del servidor sin reconstruir operaciones ni reutilizar IDs. No se incorpora gestion de reactivacion ni cambios SQL a FIX-04A.

**GO FIX-04A en Preview web.** Pruebas afectadas y build aprobados. Publicacion exclusivamente origin/preview:

- Commit funcional: 64be9b7e6f93accc8e5b04ba536f964bc6ca5910.
- Vercel: dpl_5EfkQJbYv2nhcCdCSZBXeB5Prwdh, READY; ref preview y SHA exacto verificados por lectura del servicio.
- Deployment: https://geocercas-app-v3-hhmuncxjg-pietros-projects-338208c7.vercel.app.
- Esta evidencia se incorpora en un commit documental posterior, sin cambios al codigo probado.

Sin SQL, acceso a IndexedDB real ni solicitudes escritoras de piloto. main y Produccion intactos. FIX-04A no declara completadas otras fases de FIX-04.
