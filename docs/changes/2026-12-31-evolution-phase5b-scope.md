# Evolution Fase 5B - alcance preparado e implementacion local

Solo Preview. Primer bloque certificado y P5-TRACKER-01 cerrado; conservar la barrera SQL obligatoria y el lector paginado. Este archivo conserva el alcance aprobado; la implementacion y resultados locales se registran en [informe 5B](2026-12-31-evolution-phase5b-local.md). No autoriza migraciones adicionales ni publicacion.

## Bloque compatible

Centralizar la lectura/presentacion de derechos efectivos por organizacion reutilizando org_entitlements, org_billing y v_billing_panel. Reutilizar la distincion verified/unknown de planUsageScope en las vistas de planes y consumidores existentes, sin convertir fallback de interfaz o propuestas comerciales en permisos del servidor. Preservar overrides empresariales y los codigos reales free/pro/enterprise/enterprise_100; los alias comerciales team/operations son presentacion, no identificadores nuevos de checkout.

Conservar las comparaciones de consumo y CSV con campos medidos, desconocidos y de alcance parcial. Identificar que cuotas y derechos ya tienen control transaccional, sin crear un segundo catalogo de planes. GPS/transferencia sin medicion completa no reciben enforcement. No se cambia tarifa, proveedor Dodo/Paddle, suscripcion ni producto/precio remoto.

## Archivos/dependencias previstos

src/hooks/useOrgEntitlements.js, src/lib/planUsageScope.js y su reutilizacion en Pricing/Billing/Planes; componentes existentes de planes y PlanUsagePanel/CSV solo donde haya duplicacion o etiqueta incoherente. Reutilizar contratos de lectura y autorizacion del servidor. No cambiar rutas tracker ni imponer que su acceso dependa de la lectura administrativa de planes.

Primero implementar lo compatible sin SQL. Si una capacidad requiere modificar vistas/RPC o aplicar un limite nuevo, presentar antes estructura real, SQL, impacto y rollback; no activar bloqueos por inferencia. Las reglas de admision Gratis y nuevos derechos empresariales requieren contrato concreto, no una cifra inventada desde una medicion parcial.

## Aceptacion y limites

Mismo actor/org obtiene el mismo plan/override verificado en sus vistas; cambiar contexto descarta datos anteriores; fuentes ausentes/denegadas se muestran desconocidas, sin promesas de capacidad contratada. Se conservan controles servidor existentes y el acceso legitimo tracker. Mensajes ES/EN/FR y pruebas focalizadas solo de lo modificado.

Sin nuevas tarifas, compras, modificaciones de suscripcion, cron, retencion/archivo automaticos o full_route. La privacidad de personas no depende del plan comercial; 3B sigue OFF. No incorporar Fase 6 ni trabajo de Produccion/main/DEMO. No repetir las comprobaciones ya acreditadas del primer bloque.
