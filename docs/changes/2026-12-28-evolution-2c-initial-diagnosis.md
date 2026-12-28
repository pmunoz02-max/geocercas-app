# Evolution 2C - Diagnostico inicial, sin implementacion

Objetivo del plan maestro: consolidar geofences como modelo canonico y migrar consumidores gradualmente, manteniendo vistas/puentes explicitos y geometria PostGIS. No implica retirar legacy ni reparar correspondencias.

## Punto de partida

La certificacion2B.5C reutiliza seguridad/cuotas2B.5B y acredita tracker real y consumidores mapa/asignaciones. 2B quedo cerrado tras desplegar y verificar la correccion de baja de asignacion (e7bd55e6, Ready/SHA exacto, active=false). Este diagnostico no autoriza implementacion ni migraciones.

## Consumidores identificados localmente

- Editor activo: src/App.jsx -> src/pages/NuevaGeocerca.jsx -> src/components/geocercas/NuevaGeocerca.jsx; usa src/lib/geofencesApi.js y el contrato transaccional.
- src/pages/AsignacionesPage.jsx y api/asignaciones.js consumen geofences y source_geocerca_id explicito; no se debe deducir correspondencia por nombre ni igualdad accidental de UUID. Mantienen status/estado y sincronizacion derivada tracker_assignments: distinguir modelo canonico y proyeccion, comprobar bajas efectivas.
- src/pages/Planificacion.jsx y TrackerDashboard.jsx leen geofences; src/pages/Reports.jsx, CostosPage.jsx y CostosDashboardPage.jsx reutilizan listGeofences. Revisar contratos de filtros activos/historicos antes de cambiar cada consumidor.
- src/pages/admin/GeocercasV2.jsx, src/pages/AdminPersonal.jsx y src/components/GeofenceForm.jsx contienen accesos legacy/directos. Su mera existencia no acredita una ruta activa: comprobar alcanzabilidad desde App/router antes de migrar o retirar. DML directo sigue sujeto a los guards2B; no reabrir permisos para preservar un cliente antiguo.
- server/api-lib/geofence-authorization.js mantiene lectores manager/tracker y relaciones explicitas de origen. api/geofences.js y api/geocercas.js comparten escritura autorizada. No sustituirlas por acceso privilegiado desde cliente.

## Etapas propuestas

1. Inventario de rutas/consumidores activos y contrato comun de lectura, UUID canonico, org explicito, geometria y estado. Seleccionar un consumidor real; conservar payloads/historia.
2. Adaptar ese consumidor al catalogo canonico con pruebas focalizadas de aislamiento y referencias. Legacy mediante source/map verificado, nunca adopcion por codigo/nombre.
3. Extender por consumidores, distinguiendo geometria actual de geometria historica, asignaciones y fechas. No retirar vistas/triggers hasta demostrar ausencia de consumidores.

## Observaciones pendientes acotadas

Selector org de Inicio tracker volvio al anterior durante2B.5C; HTTP con org explicito autorizo correctamente pruebatugeo. Diagnosticar persistencia/race del selector por separado; no inferir cruce de datos ni declarar solucionado. La proyeccion tracker usa fechas UTC inclusivas, no precision horaria del formulario; documentar antes de unificar contratos temporales. La sincronizacion delete_insert sustituye UUID derivado, mientras UUID de asignacion canonica permanece: no presentar como historial inmutable de la proyeccion. No reparar filas antiguas.

Siguiente entrega: diseno de lectura canonica para un consumidor activo y su compatibilidad legacy. Produccion/main/DEMO intocables; automatizacion permanente sin activar.

## Avance2C.1 local

Implementada exclusivamente la lectura de /geocercas (ruta distinta del editor /geocerca), con catalogo canonico y compatibilidad legacy explicita. [Informe2C.1](2026-12-28-evolution-2c1-geocercas-canonical-read.md):219/219 pruebas afectadas y build exit0. Sin publicacion, SQL remoto ni reparaciones. Las etapas anteriores siguen siendo el marco para los demas consumidores, todavia no migrados.
