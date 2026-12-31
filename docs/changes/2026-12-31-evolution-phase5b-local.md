# Evolution Fase 5B - derechos y limites unificados en local

## Estado y alcance

Implementacion local en rama preview, base ad5a7d48a08bd6b7af80b99e252c497b6eff06f8. Reutiliza el primer bloque certificado y el cierre P5-TRACKER-01, sin repetir sus pruebas remotas o nativas. GO local con los resultados finales consignados abajo; no es certificacion de despliegue, Android o Produccion.

No se consulto ni modifico SQL remoto. No hay migracion, reparacion, compra, cambio de suscripcion, commit, push ni deploy. Produccion/main/DEMO no utilizados. 3B, retencion y archivo conservan el estado OFF previamente acreditado: no se modifica ningun flag, job, manifiesto ni politica GPS.

## Inventario de limites existentes

| Limite o derecho | Clasificacion | Fuente y alcance | Comportamiento conservado |
| --- | --- | --- | --- |
| Geocercas activas por organizacion | Aplicado en servidor | Contrato transaccional certificado 2B/2D; org_entitlements.max_geocercas | El servidor conserva cuotas, permisos e historial. Rechazo confirmado 409 plan_limit_exceeded; no se duplican sus reglas en un catalogo local. |
| Admision de trackers | Control HTTP existente | api/invite-tracker.js lee org_entitlements.max_trackers y cuenta memberships role=tracker, revoked_at IS NULL, org exacta | 403 tracker_limit_reached al alcanzar el cupo. No se cambia el algoritmo ni se certifica una reserva atomica nueva bajo concurrencia. |
| Limites configurados y overrides | Derechos publicados por servidor | org_entitlements une org_billing y plans; max_trackers YA incluye tracker_limit_override | Se conserva el valor devuelto, incluido cero; no se aplica el override por segunda vez desde otra lectura. |
| Estado comercial, renovacion y suscripcion contratada | Informacion comercial autorizada | org_billing y v_billing_panel, actor/organizacion actuales | No recalculan limites, no convierten un error en Gratis y no modifican suscripcion ni proveedor. Plan contratado, estado y limites publicados son conceptos separados. |
| Trackers con asignacion activa | Medicion de alcance distinto | v_billing_panel.trackers_used y consumo del primer bloque | No equivale al numero de membresias empleado al invitar. Se etiqueta y no se usa para denegar invitaciones. |
| Registros mensuales | Informativo parcial | Seis fuentes confirmadas instrumentadas | Se conserva partial/six_confirmed_record_sources en pantalla y CSV. No bloquea captura ni sincronizacion. |
| Fotos/archivos acumulados | Informativo parcial o desconocido | managed_work_files_v1; si faltan tamanos, unknown | No se transforma cobertura parcial en totalidad del almacenamiento facturado. No bloquea subidas por esta comparacion. |
| Informes generados | Informativo en alcance medido | Artefactos confirmados del generador | Comparacion y alertas, sin nueva cuota de ejecucion comercial. La operacion permanente sigue apagada. |
| GPS y transferencia | Desconocido/no medido | Contrato de consumo actual: null/not_measured | Nunca cero inferido, ni denegacion por supuesto consumo. No se inventa una medida. |
| Cuotas mensuales de la propuesta, presupuesto/admisiones Gratis y retencion por plan | Pendiente de aplicacion | planProposal/proposalDetails son referencias | No se activan restricciones, bajas, cobros por excedente, archivo o eliminacion. Requieren decision y contrato servidor antes de cualquier enforcement. |
| Privacidad GPS y aislamiento | Obligatorio, independiente del plan | Guard de personas, autorizacion explicita de flotas y barrera de lectura instalados | No se alteran. Un plan mas caro no autoriza posiciones exteriores ni lectura ajena. |

Catalogo comercial conservado: Gratis USD 0, Equipo/pro USD 29, Operaciones/enterprise USD 99, Enterprise 100/enterprise_100 USD 169 al mes por organizacion. Tarjetas: 2/10/50/100 trackers y 1/25/250/250 geocercas. Son capacidades de catalogo: el limite concreto de una organizacion procede del servidor y puede tener override. No se crean codigos team/operations para checkout ni nuevos IDs de precio.

## Cambios compatibles realizados

- authorizedEntitlements centraliza verificacion de fuente, organizacion, enteros seguros y comparacion de cuota con alcance explicito. Null, ausente, negativo o invalido no significan cero. Un dato unknown, partial o de otro alcance nunca bloquea por consumo.
- useServerOrgEntitlements lee las vistas existentes con la sesion del usuario, sin service_role ni fallback privilegiado. Los limites solo proceden de org_entitlements. org_billing aporta estado/renovacion si esta disponible, nunca un limite reconstruido. Si solo hay billing, los derechos siguen desconocidos.
- El snapshot visible queda ligado a actor, organizacion, rol y sesion; cambio de contexto, refresh o respuesta tardia descarta derechos anteriores. No hay cache de derechos terminados ni persistencia nueva. Una lectura es un snapshot informativo, no un permiso reutilizable: cada escritura sigue autorizada en servidor.
- El hook existente usa la nueva via en preview.tugeocercas.com y desarrollo localhost. Fuera de ese ambito conserva su contrato anterior. No se presentan 9999 trackers sinteticos a los trackers ni se exige lectura de facturacion para usar el lector GPS autorizado.
- TrackerDashboard separa acceso de lectura y cupo de invitacion. La comprobacion HTTP/RPC/RLS existente sigue decidiendo que posiciones puede leer. No se cambia GPS, transportes, posiciones, realtime, rutas o colas offline.
- InvitarTracker mantiene el bloqueo de un conteo exacto, autorizado y del mismo contexto que alcanza el limite. Si falta el recuento o falla su consulta, permite solicitar la invitacion al servidor con advertencia ES/EN/FR; este vuelve a comprobar el cupo. Identidad, asignacion, permiso de invitacion y proteccion de envio duplicado permanecen exigidos. No se promete cupo disponible por desconocimiento.
- NuevaGeocerca separa el conteo de identidades canonicas activas devueltas por el lector autorizado de la lista visual filtrada por nombre y de borradores optimistas. Las respuestas de otro contexto se descartan. Cero es un limite valido; sin evidencia de consumo no se deniega por consumo. Creacion/edicion conservan el escritor transaccional y sus rechazos.
- Planes, Facturacion e Inicio dejan de presentar un fallback Gratis como derecho verificado. ServerEntitlementsSummary y planUsageScope comparten la misma verificacion. Se muestran overrides reales, no una mezcla con una segunda lectura. Los botones y contratos Dodo/Paddle existentes se conservan; no se tocan checkout, productos, precios, webhooks ni suscripciones.
- Facturacion utiliza los mismos limites autorizados para sus tarjetas de capacidad y no convierte consumo null en cero. Conserva separados sus datos de suscripcion/proveedor. El cambio de actor/org desmonta el panel anterior.
- PlanUsagePanel y CSV version 2 reutilizan effectiveRights, ahora delegado al verificador comun. Se conserva el formato CSV, enteros exactos, columnas existentes y distincion measured/unknown/partial. La comparacion con una propuesta sigue siendo informativa y no constituye recibo ni permiso.

## Archivos y dependencias

Nuevos: src/lib/authorizedEntitlements.js, src/hooks/useServerOrgEntitlements.js y src/components/ServerEntitlementsSummary.jsx. Integracion: useOrgEntitlements, planUsageScope, PaddlePlans, Billing, Pricing, Inicio, InvitarTracker, TrackerDashboard y NuevaGeocerca. Regresiones nuevas en phase5b-entitlements, useServerOrgEntitlements, phase5b-summary y phase5b-tracker-access; casos anadidos a las suites de invitacion y editor de geocercas. No cambia ninguna expectativa anterior.

Dependencias SQL: solo vistas y contratos YA existentes. No hace falta SQL nuevo para este bloque, ni procedimiento de instalacion/rollback SQL. Si se decide imponer cuotas mensuales, ampliar derechos por funcion o unificar semanticamente membresias/asignaciones, primero se debe presentar estructura, propuesta, impacto y rollback; aqui no se ejecuta ni se implementa ese cambio de producto.

## Verificacion reproducible

Resultados finales, 2026-12-31 UTC:

- npm test focalizado: 12 archivos, 91/91 pruebas aprobadas, exit 0 (18.47 s).
- npm run build: exit 0 (17.25 s), 2836 modulos transformados.
- git diff --check: sin errores. Configuracion comercial, API servidor y SQL sin cambios en este bloque.
- Los nuevos montajes de prueba iniciales se ajustaron por texto responsive duplicado. El ensayo de un archivo tracker legacy no importado por las rutas detecto un error de parseo preexistente; se restauro intacto y se verifico el adaptador del mapa activo y el hook autenticado, sin reparar pantallas ajenas al alcance. La ejecucion final anterior incluye todas las pruebas afectadas y conserva las expectativas previas.

Comando de pruebas focalizadas (no suite GPS nativa ni auditorias anteriores):

```powershell
npm test -- src/test/phase5b-entitlements.test.js src/hooks/useServerOrgEntitlements.test.jsx src/hooks/useOrgEntitlements.test.jsx src/pages/InvitarTracker.test.jsx src/test/phase5-usage-panel.test.jsx src/test/plan-usage.test.js src/test/plan-usage-csv.test.js src/test/paddle-plans.test.js src/test/phase5b-summary.test.jsx src/test/PlansProposal.test.jsx src/components/geocercas/NuevaGeocerca.test.jsx src/test/phase5b-tracker-access.test.js
npm run build
```

Cobertura: cuatro planes y override, cero/ausencia/valores invalidos, actor/org/rol/sesion, revocacion de capacidad de lectura en contexto, respuesta tardia, fuentes denegadas, billing parcial, consumo desconocido y parcial, alcances incompatibles, invitacion sin conteo y rechazo final servidor, cupo conocido, catalogo canonico frente a lista visual, preservacion de edicion a cuota, textos ES/EN/FR, CSV v2 y catalogo/precios existentes. No se conectan usuarios reales ni se certifica un piloto remoto en este paso.

Avisos de herramientas existentes: datos Browserslist antiguos, opciones esbuild/oxc y chunk principal grande. No se cambian dependencias o arquitectura para resolver estos avisos ajenos al bloque.

## GO / NO-GO

GO para el segundo bloque local: pruebas y build concluyeron exit 0. NO-GO para declarar desplegado, cerrar toda Fase 5 o activar limites comerciales nuevos: esos resultados no forman parte de esta ejecucion. Siguiente paso compatible: publicacion y comprobacion funcional breve del bloque, solo cuando se autorice; no repetir las certificaciones anteriores.
