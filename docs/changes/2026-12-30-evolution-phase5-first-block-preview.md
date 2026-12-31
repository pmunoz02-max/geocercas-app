> Cierre posterior: primer bloque certificado en Preview web y P5-TRACKER-01 resuelto con FIX01. [Evidencia actual](2026-12-31-gps-read-isolation-preview-install.md). Los estados de bloqueo inferiores son historicos.

> Actualizacion posterior: validacion tracker ejecutada, cierre NO-GO por P5-TRACKER-01. [Resultados](2026-12-30-evolution-phase5-tracker-validation.md). El pendiente inferior queda sustituido por esta evidencia; no se declara certificacion integral.

# Evolution Fase 5 - primer bloque publicado en Preview

2026-12-30. Rama preview, proyecto Supabase mujwsfhkocsuuahlrssn ACTIVE_HEALTHY. Sin migraciones nuevas ni escrituras SQL. Dodo/Paddle, compras, suscripciones y tarifas no modificados. Se reutilizan 104/104 pruebas locales y build exit 0 del bloque, sin repetir auditorias.

## Publicacion

Commit funcional c51a7312a44ff74a8c763ced56648e38a9c8b90a. Vercel dpl_HrVk5mS7jevPGrAHWVf7YtibsQSW READY, target distinto de production, rama preview. Alias preview.tugeocercas.com y geocercas-app-v3-git-preview-pietros-projects-338208c7.vercel.app verificados contra ese SHA. Nunca Promote to Production.

Chrome estaba conectado con pruebatugeo@gmail.com, propietario. Se cerro/reabrio solamente la pestana GeoField de consulta, sin envios pendientes observados. La actualizacion normal del SW requirio dos reaperturas: primero bundle anterior main-DuxKsUts.js, despues main-DuNek_fh.js y solicitudes reales tracking-latest. No se borro almacenamiento, se cambio el SW ni se extrajeron credenciales.

## Validacion administrativa real

- pruebatugeo, org ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a: mapa visible, tres identidades listadas; GET tracking-latest HTTP 200, kind tracking_latest_page, actor e0075bde-e518-4898-aabe-c34ecc3deb29, items=0, has_more=false y next_user=null. Resultado canonico vacio compatible con la retirada previa; se conservaron las representaciones legacy autorizadas del mapa. No se declara una captura GPS nueva.
- Test Limite Org, 5500b0ab-fa37-4232-89ae-31d70ccc56a9: mapa propio y lectura tracking-latest HTTP 200, sin filas de la organizacion anterior en la tabla visible. No se modificaron posiciones ni asignaciones. El dataset real no exige 501 trackers: la frontera de dos paginas/501 se reutiliza de la prueba local, sin poblar datos artificiales.
- Derechos efectivos por organizacion: pruebatugeo enterprise / 10 trackers / 250 geocercas, Test Limite free / 2 / 1. Se conserva el cupo servidor de 10, sin reemplazarlo por los 50 de una tarjeta comercial. Al cambiar organizacion desaparecen consulta y CSV anteriores antes de recargar.
- Consumo pruebatugeo HTTP 200: registros=0, geocercas=4, trackers=1, archivos=0, informes=0. GPS y transferencia sin medicion; registros y archivos rotulados con alcance parcial.
- Test Limite: registros=5, geocercas=1, trackers=0, archivos=4476651 bytes, informes=4. GPS/transferencia desconocidos, no cero. Stock de archivos con su propia hora de observacion y alcance managed_work_files_v1.
- Descarga real de plan-usage-ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a-2026-12-team.csv a Downloads, 3727 bytes, SHA256 e5c4738c131ea4b95bc29491082fc33229addd004cceda4352186a4c490e9047. Lectura del archivo confirma version 2, derechos enterprise/10 separados de referencia team, GPS/transferencia not_measured y valor vacio, records partial/six_confirmed_record_sources y storage partial/managed_work_files_v1. No se publica el CSV ni se genera un informe remoto.

## Estado operativo y pendiente

GEOFIELD_GPS_3B_ENABLED=false, exclusivamente Preview/preview. Consulta READ ONLY confirma enabled_orgs=0, lifecycle_enabled_orgs=0, archive_manifests=0 y 17 marcas antirreintentos conservadas. No se cambia el guard GPS ni se activa retencion/archivo.

GO de publicacion y validacion administrativa. Pendiente unico de este piloto: lectura con una sesion tracker real en Chrome. La sesion disponible es propietaria; no se suplanta al tracker ni se usa service_role para declarar su validacion. Las regresiones locales de su via de lectura se mantienen, pero no sustituyen la comprobacion funcional solicitada. NO-GO de cierre integral hasta completar esa lectura.

## Siguiente bloque de Fase 5 - alcance preparado, no implementado

Consolidar el contrato de derechos efectivos y su consumo uniforme en planes/facturacion/acciones que ya tienen cuotas. Reutilizar org_billing, plans, org_entitlements, v_billing_panel y los contratos existentes de escritura; respetar overrides empresariales sin cambiarlos. Distinguir catalogo comercial, referencia informativa y derecho efectivo, con aislamiento por actor/org y revocacion.

Prioridad: sustituir presentaciones no verificadas por estado desconocido, conservar limites realmente vigentes y exponer el motivo de disponibilidad por capacidad. No activar bloqueos nuevos hasta definir la metrica completa y una comprobacion transaccional que respete concurrencia/idempotencia. GPS/transferencia siguen fuera de enforcement por falta de medicion. No usar un agregado parcial para limitar todo el servicio. Ningun plan concede seguimiento exterior a personas.

Archivos previstos: useOrgEntitlements.js, vistas Pricing/Billing y componentes de planes, plan-usage-api.js y validadores/CSV solo donde sea necesaria coherencia. Si hay una carencia real del contrato servidor, presentar SQL exacto, permisos, impacto y rollback antes de implementarlo/instalarlo. Sin nuevas tablas por anticipacion, tarifas, migracion de suscripciones, compras o configuracion de proveedores. No incorporar Fase 6 ni automatizaciones fuera del plan maestro.

Aceptacion: misma organizacion obtiene mismos derechos efectivos en todas las vistas, overrides existentes preservados, fallback no presentado como permiso servidor, contexto revocado/ajeno rechazado, mediciones incompletas explicitas y ningun cobro/bloqueo nuevo activado. Privacidad GPS y 3B/retencion/archivo OFF permanecen invariantes.
