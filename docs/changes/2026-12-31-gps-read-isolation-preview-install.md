# P5-TRACKER-01 - instalacion FIX01 en Supabase Preview

2026-12-31 UTC (30 de diciembre en America/Guayaquil). Proyecto mujwsfhkocsuuahlrssn, ACTIVE_HEALTHY. Rama preview. Autorizacion expresa para FIX01 en sustitucion del original y continuacion del piloto/despliegue. No Produccion/main/DEMO ni promocion.

## Instalacion real

Aplicada solo 20261230143000_gps_read_isolation_preview_fix01.sql, SHA256 9885fb1bd4be03021014437675dc66e5ecbec28f45055171e37ea3af34ee644a, registro remoto 20261231010244 / gps_read_isolation_preview_fix01. Original 20261230131000 no instalado: se conserva como evidencia de revision, no como otra etapa instalable. No ejecutar db push general ni ambos archivos consecutivamente.

PostgreSQL real 17.6, PostGIS 3.3.7, columnas/FK verificadas. Se reutilizan 89 comprobaciones anteriores y las seis regresiones FIX01; no se repiten. El ajuste no contiene llamadas geometricas y usa las mismas capacidades de RLS/vistas de PostgreSQL 17 validadas nativamente.

Postinstalacion: ocho politicas restrictivas, RLS activa/forzada en ocho fuentes, cinco vistas invoker. Helpers SECURITY DEFINER con search_path vacio, EXECUTE postgres/authenticated; cero tablas protegidas con SELECT anon. La funcion de invitaciones conserva body MD5 c50acd87093f7b83668fc5e9a324a4f4: no se modifica para eludir el guard.

## Integridad sin consultar coordenadas

Conteos y huellas de identificadores/organizacion/actor/fechas iguales antes y despues en las ocho fuentes. tracker_positions=34065, positions=30411, tracker_latest=9; tracker_logs, tracker_locations, tracker_positions_legacy, tracker_geofence_events y hardware_observations=0. No se crean ni borran puntos, recibos o asignaciones. Las nuevas posiciones legitimas recibidas antes de este preflight no se confunden con las 17 capturas retiradas en la fase anterior.

17 marcas antirreintentos, cero recibos de piloto y cero manifiestos de archivo conservados. Ocho guards de privacidad de insercion ALWAYS activos; ingesta 3B y lifecycle deshabilitados. No se activan retencion/archivo ni cambian Dodo, Paddle, planes, cobros o suscripciones.

## Piloto de base de datos con identidades reales

Transacciones READ ONLY y SET LOCAL ROLE authenticated con identidad real en contexto SQL; sin credenciales nuevas ni cambios de sesion. Esto verifica RLS/grants directamente, no se presenta como login web.

Tracker pmunoz02@gmail.com / 49715346-0f7b-4f81-9286-c27000263c0b, pruebatugeo ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a: own_allowed=true; 1647 posiciones canonicas propias y cinco legacy visibles; cero canonicas/legacy de otros actores; cero filas ajenas en cobertura. Organizacion f0f185ae-e6d1-4045-9e4b-372a5b7b471a no autorizada: cero filas.

Propietario pruebatugeo@gmail.com / e0075bde-e518-4898-aabe-c34ecc3deb29: autorizacion administrativa=true; 1656 filas canonicas de pruebatugeo y las cinco legacy del tracker legibles. Org 5b03d60f-b312-4cd0-b2bc-365a84237d79 sin membresia: false/cero filas. Org f0f185ae-e6d1-4045-9e4b-372a5b7b471a con membresia revocada: false/cero filas. El rol de otra org no concede lectura transversal.

RPC 4B instalada: tracking_latest_page, org/actor correctos, una ultima posicion, has_more=false y todas las identidades en la organizacion pedida. Solo se extrajeron metadatos/conteos del resultado dentro de SQL; no se retornaron coordenadas. No fue necesaria recuperacion segura: no hubo fallos materiales tras instalar.

## Piloto HTTP tracker real

Chrome reconectado, sesion existente pmunoz02@gmail.com y rol Tracker visibles. Se reutiliza el cliente de la propia aplicacion, sin generar/copiar credenciales y sin aceptar ubicacion. Solicitudes expresamente filtradas por pruebatugeo, seleccionando solo id/org_id/user_id, LIMIT 3:

- Canonicas propias: HTTP 200, tres filas propias dentro del limite.
- Legacy propias: HTTP 200, tres filas propias dentro del limite.
- Canonicas de otro actor de la misma org: HTTP 200, cero filas (RLS las excluye).
- Org no autorizada f0f185ae-e6d1-4045-9e4b-372a5b7b471a: HTTP 200, cero filas.
- API tracking-latest administrativa, org propia y org no autorizada: HTTP 403 forbidden, sin items.

No se interpretan respuestas vacias como ausencia global de registros: los conteos privilegiados y el piloto previo acreditaban filas ajenas. El propio tracker obtiene filas positivas y queda excluido del conjunto ajeno. No se consultan coordenadas ni se modifica IndexedDB.

Para el propietario se acredita conservacion mediante identidad real en contexto RLS y RPC administrativa instalada. Se reutiliza la validacion de pantalla/mapa/consumo/CSV previa, sin repetirla. No se presenta este paso como un nuevo login HTTP del propietario. No hubo cambios en autenticacion, proveedores comerciales ni contratos HTTP de consumo.

## Publicacion y cierre

Commit funcional bf889851ffa2722551041ed42078eb4d3ba271ca, exclusivamente origin/preview. Vercel dpl_J9wKYD2ax9qwnejGJNuRMSFJcJ1a READY; SHA/rama exactos y target no production. Alias preview.tugeocercas.com y geocercas-app-v3-git-preview-pietros-projects-338208c7.vercel.app verificados. La publicacion documental posterior no cambia el paquete funcional.

GO: P5-TRACKER-01 cerrado y primer bloque de Fase 5 certificado en Preview web. Se combina el piloto HTTP tracker posterior, RLS/RPC con identidades reales y evidencias administrativas ya acreditadas. No se declara nueva certificacion Android ni de Produccion. La Fase 5 completa sigue abierta.

Sin repeticion de las 89 pruebas anteriores; se reutilizan ademas las seis regresiones acotadas FIX01. GEOFIELD_GPS_3B_ENABLED=false exclusivamente Preview/rama preview verificado por API Vercel; org_policy/lifecycle OFF, cero manifiestos de archivo y 17 marcas antirreintentos. Sin compras, cambios de suscripcion, rollback inseguro o promocion.

## Siguiente bloque preparado

Uniformar derechos efectivos, overrides y motivos de disponibilidad en las vistas comerciales y consumidores de cuotas existentes, reutilizando org_billing, plans, org_entitlements y v_billing_panel. Propuestas informativas separadas de permisos efectivos; desconocido/alcance parcial nunca se convierte en cupo aplicado. Sin tarifas, compras, nuevos bloqueos o migraciones de suscripciones. Presentar primero cualquier SQL adicional necesario; no ampliar a Fase 6 ni activar GPS exterior por plan, 3B, retencion o archivo.
