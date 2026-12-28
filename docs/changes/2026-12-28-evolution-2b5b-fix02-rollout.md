# Evolution 2B.5B con FIX02 - Cierre funcional en Preview web

## Resultado: GO

Rollout completado exclusivamente en Preview mujwsfhkocsuuahlrssn, rama preview. FIX02 publicado, recuperacion auditada verificada, escrituras habilitadas solo Preview/preview, rechazo real de cuota HTTP409 y creacion administrativa HTTP200 con recibo valido. No se reinstalo ninguna de las cuatro migraciones ni se modificaron planes, cuotas, historicos o correspondencias. Sin main, DEMO, Produccion o Promote.

## Preflight, capacidad y publicacion

Proyecto confirmado por get_project (ACTIVE_HEALTHY, host db.mujwsfhkocsuuahlrssn.supabase.co). Rama y remoto origin pmunoz02-max/geocercas-app verificados; diff acotado FIX02, sin secretos. Se reutilizan las 307/307 pruebas afectadas y build exit0 del informe FIX02; no hubo cambios funcionales nuevos durante el rollout.

Organizacion positiva seleccionada antes de activar: pruebatugeo, ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a; actor autenticado owner vigente/coherente, plan existente enterprise, capacidad 250 y uso inicial 4. Se descarto paddle-preview-test: tenia capacidad pero la sesion no tenia membresia; no se crearon permisos ni se uso fallback. Test Limite Org se conserva para el rechazo: free existente, uso/capacidad 1/1.

Commit funcional 24304eeabd0fa9f01b2d280f5696efe731b0735a publicado exclusivamente origin/preview. Deployment OFF dpl_C3u3wg8RxVJkXCWKJph3wBt8qgD1, Preview Ready y SHA exacto acreditados por UI Vercel. GET autorizado dio 200 en ambas organizaciones; POST seguro con UUID invalido dio 503 not_attempted/automatic_retry=false. La nueva verificacion de identidad de Vercel fue completada por el usuario; se comprobo Config false y scope Preview/gitBranch preview antes de recuperar.

## Recuperacion y activacion

Se ejecuto unicamente evolution_2b5a_recover.sql, registrado como evolution_2b5b_fix02_reviewed_recovery: concesiones writer/readiness a service_role atomicas, sujetas a readiness exacta. No migraciones de instalacion. Pasaron evolution_2b3_verify, evolution_2b4_verify, evolution_2b5a_verify y evolution_2b5b_fix01_verify. ready=true, revision evolution-2b5a-v1; scopes vacios.

Se guardo GEOFIELD_GEOFENCE_WRITES_ENABLED=true exclusivamente Preview/preview y se redeployo el mismo commit revisado. Deployment activo dpl_k4338TYbX9KSSpzC7jEeGxbvneBg, Preview Ready, SHA 24304eeabd0fa9f01b2d280f5696efe731b0735a, alias preview.tugeocercas.com. URL inmutable https://geocercas-app-v3-ofvfa1xo6-pietros-projects-338208c7.vercel.app. No Promote ni entorno Production.

## Dos solicitudes reales, sin reenvios

Las peticiones se hicieron por API desde Chrome con sesion administrativa existente; JWT permanece dentro del mismo origen, sin copiarse a archivos/chat. Geometria completamente inventada cerca de 0/0, sin capturar ubicacion nueva. Antes de cada POST se comprobo ausencia del UUID mediante GET404.

1. Cuota en Test Limite Org: UUID nuevo 19680a74-a1b1-4ddf-8c73-c479786393ca, PILOTO_2B5B_FIX02_CUOTA_01. Un solo POST -> **409**, ok=false,error=plan_limit_exceeded,code=P0001,error_category=business,outcome=rejected,automatic_retry=false. Cero fila persistida; no recibo ni falso resultado desconocido.
2. Creacion positiva en pruebatugeo: UUID nuevo fca81784-5065-44ea-bf6e-979456591041, PILOTO_EVOLUTION_2B5B_FIX02_01. Un solo POST -> **200**, ok=true,saved=1,mode=created,automatic_retry=false. Recibo validado kind=geofence_write_result,contract_version=1,org_id exacto,actor_id autenticado,model=geofences,action=create,UUID/item coincidentes y updated_by coherente. created_at 2026-12-28T15:48:37.515902+00:00. Lectura posterior GET200, mismo UUID/nombre/org y active=true. Se conserva esta unica fila sintetica autorizada; no desactivacion ni eliminacion implicita.

El UUID fallido del piloto FIX01 no se reutilizo ni reconstruyo. No se usaron planes/limites distintos, filas inactivas para eludir cuota ni cambios de asignacion. Ambas API siguen compartiendo el clasificador y sus pruebas locales; no se declara un segundo piloto remoto de escritura legacy no ejecutado.

## Permisos, referencias e historial

POST sin credencial ->401. Consultar el UUID positivo dentro de Test Limite Org ->404, sin filtrar la entidad de la otra org. Verificacion SQL READ ONLY final: EXECUTE writer service_role=true, authenticated=false, anon=false; ninguno de anon/authenticated/service_role tiene DML directo en geofences/geocercas/mapa. Readiness final ready=true, scopes=0. No se alteraron roles/membresias para simular revocacion; no se confunde evidencia SQL previa con sesiones HTTP reales de otros actores.

La geocerca nueva tiene source_geocerca_id=null e is_default=false. Se genero exactamente una version geometrica (numero1,event_kind=observed) y una version de referencias. No se crearon asignaciones o mapas: tracker_assignments=0,map_count=0 antes/despues. No correspondencias inferidas por nombre ni referencias anteriores cambiadas.

## Integridad antes/despues

| Contador | pruebatugeo antes | despues | cambio autorizado |
| --- | ---: | ---: | ---: |
| Canonicas | 4 | 5 | +1 piloto |
| Activas | 4 | 5 | +1 piloto |
| Historial geometrico | 4 | 5 | +1 piloto |
| Historial de referencias | 4 | 5 | +1 piloto |
| Legacy | 3 | 3 | 0 |
| Mapas/asignaciones tracker | 0/0 | 0/0 | 0 |

En pruebatugeo las huellas de registros anteriores, excluyendo exclusivamente el UUID nuevo y sus versiones, coinciden exactamente con las anteriores:
- Canonicas previas: 23b9f1316915f801a9b7b8176d3cf740.
- Historial geometrico previo: 2427b7a6fbbfb5410965cfc9ff6e5dc8.
- Historial de referencias previo: 3f52af418d98023b028dd6bbb5295133.
- Legacy completo: 0ef56f8f00f5e40c79f22f7b013e5ec6, sin cambio.
- Mapas: d41d8cd98f00b204e9800998ecf8427e, sin cambio.

Test Limite Org mantiene exactamente todos los contadores y cinco huellas del baseline (2 canonicas/1 activa, 2 versiones geometricas y 2 de referencias; sin legacy/mapa/asignaciones). Cero geometrias invalidas, divergencias JSON/geom o fuentes/mapas no verificables nuevas. En pruebatugeo habia **una discrepancia de flags legacy** antes del piloto y sigue siendo una: no es una regresion ni fue reparada. No se declara integridad absoluta de modulos no inspeccionados.

## Estado final y limites

GO para cerrar Evolution 2B.5B en Preview web con el alcance observado. Se mantiene habilitada la escritura de geocercas en Preview conforme a la autorizacion; no se activa automatizacion permanente. No hubo fallo material nuevo que requiriese otra parada. El procedimiento de parada SQL auditada + gate OFF se conserva para futuras incidencias.

Se actualizan ROADMAP/PROGRESS/runbook. El commit de cierre solo DOCS se publica exclusivamente preview; su SHA y Ready finales se adjuntan a outputs/EVOLUTION_2B5B_FIX02_ROLLOUT_RESULTS.json y entrega final, evitando commits autorreferentes. No se declaran Android ni Produccion validados. kg/tm, IndexedDB y fotos no se modificaron.
