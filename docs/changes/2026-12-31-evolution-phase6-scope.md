Estado actual: piloto v29 completado con GO; preparado el [cierre definitivo y tratamiento legacy](2026-12-31-evolution-phase6-final-closure-plan.md). La disposición de coordenadas sigue pendiente de implementación y aprobación. Este encabezado prevalece sobre estados históricos de preparación que se conservan debajo.

> Actualizacion local: el verificador y la autorizacion offline estan implementados; ver [informe territorial](2026-12-31-evolution-phase6b-fix02-territorial-local.md). No equivale a instalacion remota ni piloto fisico.

Estado actual: [FIX02 candidata local fail-closed](2026-12-31-evolution-phase6b-fix02-local.md), pendiente revision/prueba/aprobacion del verificador SQL privado y piloto posterior. Fase 6 sigue abierta.

Continuacion local: [6B implementada y probada localmente](2026-12-31-evolution-phase6b-local.md), sin publicacion web/Android. Las metricas independientes de pipeline y el piloto fisico siguen pendientes.

Estado actual: [6A publicada y consulta real GO](2026-12-31-evolution-phase6a-preview-rollout.md); 6B autorizada exclusivamente local. El alcance preparado siguiente conserva sus limites y exclusiones.

# Evolution Fase 6 - alcance preparado de observabilidad y fiabilidad

Estado: iniciada localmente con [bloque 6A](2026-12-31-evolution-phase6a-local.md), sin publicacion ni activacion. El resto del alcance se conserva como plan. Dependencia satisfecha: [Fase 5 cerrada GO Preview web](2026-12-31-evolution-phase5-close.md) tras el recorrido administrativo real. Fuentes: ROADMAP_ARCHITECTURE_EVOLUTION.md, seccion Phase 6 - Observability and Reliability, y SYSTEM_OBSERVABILITY_AND_MONITORING.md. No incorpora Fase 7, nuevas tarifas, contratacion de servicios ni operacion permanente.

## Bloque inicial compatible

Reutilizar los paneles y diagnosticos existentes para una lectura operativa acotada del pipeline GPS, evaluacion de geocercas, eventos, ultima posicion persistida y salud del tracker. Reutilizar observabilidad de automatizacion y consumo ya implementada, en vez de crear otro sistema de monitorizacion.

Prioridades del plan: ampliar la visibilidad del estado, detectar fallos reales del pipeline, identificar lecturas/procesos lentos con evidencia disponible y mostrar salud del tracker. Separar activo, deshabilitado, sin evidencia, retrasado y error. Un servicio activo o un heartbeat no demuestran posicion guardada. Ultima posicion/recibo confirmado no equivale a un formulario local pendiente de sincronizar.

La ausencia de posiciones de personas fuera de geocerca asignada y vigente es comportamiento de privacidad esperado. Ausencia de eventos ENTER/EXIT no prueba fallo si no hubo transicion. 3B, retencion, archivo y automatizacion deshabilitados se muestran como deshabilitados, sin activar nada para obtener una muestra.

## Consumidores y fuentes existentes a reutilizar

- src/pages/TrackerDashboard.jsx, lib/tracking-latest.js y src/lib/gpsAdminLatestReader.js: ultima posicion/lectura paginada autorizada, sin barrer historial ni usar fallback tras denegacion.
- server/automation/observer-local.js, lib/automation-observer*.js, scripts/automation-observer*.mjs y src/lib/automationHealthWords.js: estados e infraestructura ya existentes. No ejecutar workers ni iniciar observadores durante el diagnostico inicial.
- src/components/PlanUsagePanel.jsx y contratos de consumo: mediciones con su alcance, no volumen facturado inferido.
- Contratos de recibos/errores GPS y proyecciones ya instalados; posiciones, eventos y tracker_latest solo mediante lecturas autorizadas existentes, sin exponer coordenadas ajenas.

Estos son puntos de reutilizacion, no una autorizacion para modificar todos los archivos. Revisar primero las capacidades reales y cambiar solo consumidores con carencias materiales.

## Seguridad, privacidad y coste

Tracker solo sus datos; admin/owner solo su organizacion autorizada. Mantener restricciones runtime y revocacion. Sin service_role en cliente, acceso entre organizaciones ni fallback privilegiado. Mostrar agregados, identificadores minimos y fechas; excluir coordenadas, payloads, fotos, tokens y errores internos de logs operativos generales.

Consultas paginadas/acotadas y refresco manual o infraestructura ya aprobada. No prometer latencia, rendimiento de evaluacion o contadores de errores si no estan instrumentados: devolver desconocido/parcial. No anadir sondeos permanentes ni alertas externas por defecto.

## Dependencias y aceptacion

Primero implementar lo compatible con contratos ya certificados. Si faltan metricas indispensables o autorizacion de lectura, presentar antes estructura SQL, propuesta exacta, impacto y rollback; no consultar ni modificar SQL remoto durante la preparacion.

Aceptar un solo bloque coherente si muestra estado persistido/recibido/pendiente sin falsas confirmaciones; distingue indisponibilidad, ausencia de medicion y componentes apagados; respeta actor/org/rol; conserva datos/historial/colas y privacidad; y supera pruebas focalizadas nuevas y build. Una comprobacion funcional breve tras publicacion autorizada, reutilizando las certificaciones previas. Sin repetir suites ya aprobadas ni abrir auditorias marginales.

## Fuera de alcance

No activar 3B, retencion, archivo, cron, ejecucion desatendida o servicios externos. No modificar precios, suscripciones, cuotas o Dodo/Paddle. No retirar legacy ni reparar datos. Produccion/main/DEMO y promocion permanecen excluidos.

## Cierre autorizado posterior

El lote específico fue retirado y saneado tras aprobación explícita; cero referencias restantes y diez confirmados conservados. Las categorías no verificables no se reinterpretaron como recibos. [Cierre, recuperación v31 y límites](2027-01-01-evolution-phase6-authorized-legacy-close.md). Este antecedente no autoriza nuevas disposiciones ni reutilizar el lote para otras fuentes.
