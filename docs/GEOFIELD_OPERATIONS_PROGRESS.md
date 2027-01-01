## Estado vigente — Evolution 7D: plan maestro cerrado en Preview

**GO para el cierre del alcance aprobado de las siete fases en Preview.** No autoriza migración a Producción ni activación permanente. [Informe final](GEOFIELD_EVOLUTION_FINAL_REPORT.md) y [arquitectura vigente](GEOFIELD_EVOLUTION_ARCHITECTURE_CURRENT.md). Se aceptan las limitaciones documentadas y la conservación legacy de 7C; no quedan bloqueos materiales abiertos dentro del alcance certificado. GPS, 3B, retención y archivo permanecen apagados según las últimas evidencias; 7D no cambia configuración. Los bloques de estado inferiores son antecedentes cronológicos, no pendientes vigentes.

## Antecedente documentado — 7B cerrada GO; 7C completada con conservación

Piloto administrativo real del paquete Preview 575b1484: mapa cargado, Geocercas canónica/legacy y editor GET 200, identidad/org correctos y cursor coherente. Se reutiliza el acceso tracker ya verificado; sin repetir pruebas. [Cierre 7B](changes/evolution-phase7b2-preview-rollout.md). [7C](EVOLUTION_PHASE7C_RETIREMENT_DECISIONS.md) conserva tablas/APIs/datos activos y candidatos fuente sin necesidad material de retirada; define condiciones e impacto/recuperación. Cero cambios funcionales o retiradas en 7C. Fase 7 pendiente de aceptación 7D; no se amplía alcance. Sin SQL remoto/commit/push/deploy; GPS/3B/retención/archivo no activados.

## Antecedente documentado — 7B.2 publicada; piloto administrativo pendiente

575b1484 en Preview, Vercel Ready/SHA/alias y frontend real verificados. Tracker conserva catálogo autorizado y lectura propia de persistencia (HTTP 200, sin coordenadas ni capturas). Las rutas administrativas conservan su restricción; faltan mapa, Geocercas y paginación 4B con sesión owner/admin. [Rollout](changes/evolution-phase7b2-preview-rollout.md). 7B aún no cerrado; 7C no iniciado. No se repitieron 105 pruebas. Sin SQL remoto ni cambios en Producción; GPS/3B/retención/archivo no activados.

## Antecedente documentado — 7B.1 cerrada GO; 7B.2 lista en local

Tracker pmunoz02@gmail.com verificado en pruebatugeo: ready, tracker, isAdmin/isAppRoot false y lector administrativo GET rechazado 403 sin leer coordenadas. Con evidencias administrativas previas, [7B.1 cerrada en Preview web](changes/evolution-phase7b1-preview-rollout.md). [7B.2 consolida adaptadores GPS/geocercas](changes/evolution-phase7b2-adapters-local.md), preservando contratos; 105/105 pruebas afectadas y build Preview exit 0. 7B.2 sin commit/push/deploy, pendiente de aprobación. Sin SQL remoto ni retirada de datos/tablas/APIs; 3B/retención/archivo sin cambios. Apartados inferiores son antecedentes.

## Antecedente documentado — 7B.1 publicada: admin/selección GO, tracker pendiente

Preview 9af77a96 Ready/SHA/alias verificados. Regresión SDK sin cookie corregida; owner → admin → owner comprobado en Chrome, sesión conservada. 10 regresiones nuevas aprobadas y build Preview exit 0; no se repitieron 219 pruebas. [Evidencias](changes/evolution-phase7b1-preview-rollout.md). Falta sesión tracker real para GO completo; 7B.2 no iniciado. Sin SQL remoto; 3B/retención/archivo sin cambios.

## Evolution 7B.1 — piloto Preview: corrección de selección SDK

Publicación inicial 48c8db24 Ready; acceso administrativo inicial acreditado. El piloto detectó regresión en cambio de organización con SDK sin cookie; corrección mínima preparada, 10 regresiones nuevas aprobadas y build Preview exit 0, sin repetir 219 pruebas. [Rollout y estado](changes/evolution-phase7b1-preview-rollout.md). 7B.2 no iniciado hasta GO del piloto. Sin SQL remoto; 3B/retención/archivo sin cambios.

## Antecedente documentado — Evolution 7B.1 implementada local, GO

Contexto de organización unificado; ausencia, denegación e indisponibilidad diferenciadas. Sin fallback a membresías legacy ni roles globales. Invitación tracker selecciona solo su membresía tracker verificada, preservando otros roles por organización. 219/219 pruebas focalizadas en ocho suites y build Preview exit 0. [Informe, compatibilidad y límites](changes/evolution-phase7b1-organization-context-local.md). No publicado; sin SQL remoto, commit/push/deploy. Fases 1–6 cerradas; Fase 7 abierta. 3B/retención/archivo OFF según cierre vigente, sin modificar flags. Entradas inferiores conservadas como antecedentes.

## Antecedente documentado — Evolution 7A completada; GO para 7B local

Fases 1–6 cerradas. Inventario dirigido completado, reutilizando certificaciones. Conservar autoridades y compatibilidad activas; ninguna tabla/API/dato aprobados para retirada. Prioridad 7B: contexto de organización y fallbacks, separando ausencia, denegación e indisponibilidad sin debilitar autorización. [Inventario y criterios](EVOLUTION_PHASE7_LEGACY_INVENTORY.md). Solo documentación; sin SQL remoto, código funcional, commit/push/deploy. 3B/retención/archivo OFF según cierre vigente, sin consulta remota de flags. Las entradas inferiores son antecedentes y no reabren fases cerradas.

## Antecedente documentado — Fase 6 cerrada GO en Preview

Retirada explícita autorizada y saneamiento de 4.316 referencias legacy (2.651 históricos, 1.664 marcas sent y una copia auxiliar); cero restantes del ámbito aprobado. Diez confirmados intactos, sesión nativa HTTP 200, WAL/copias verificados y reinicio sin reimportación. v31 corrige la recuperación de pasos ya aplicados, con 104/104 pruebas y build Android exit 0; misma firma/paquete/backend y mismo manifiesto. Auditoría mínima sin coordenadas; GPS pausado y aplicación detenida. Sin reenvíos, importación, SQL remoto o cambios de datos del servidor. 3B/retención/archivo OFF. [Cierre real, evidencias y límites](changes/2027-01-01-evolution-phase6-authorized-legacy-close.md). Fase 7 queda pendiente de diagnóstico; no se ejecuta en esta entrega. Los apartados inferiores conservan antecedentes, no sustituyen este estado actual.

## Fase 6B v30 — instalada; 2.651 históricos no verificables e intactos

APK Preview compatible instalado sin desinstalar; firma, paquete, backend y firstInstallTime verificados. Clasificación física: 2.651 pendientes + 1.664 marcas antiguas + 1 copia auxiliar = 4.316 referencias UNVERIFIABLE/HOLD; cero UUID originales recuperables y cero pruebas históricas independientes adjuntas. Manifiesto exacto propuesto, sin aprobación. Integridad original y metadatos de los diez confirmados conservados; GPS pausado y servicio detenido. **GO instalación/inventario; NO-GO confirmación histórica independiente, disposición y cierre definitivo.** Sin borrados/importación/reenvíos, SQL remoto o publicaciones. 3B/retención/archivo OFF. [Evidencias y siguiente decisión](changes/2026-12-31-evolution-phase6b-v30-physical-classification.md).

## Fase 6B legacy — contrato local v30 listo; clasificación física pendiente

100/100 pruebas focalizadas (77 nuevas legacy, 11 sincronización revisada, 12 salud) y build Android exit 0. Manifiesto exacto, aprobación separada, conservación legítima cifrada no enviable, diario recuperable, saneamiento SQLite/preferencias y bloqueo de reimportación implementados. APK Preview v30 verificado, no instalado. No se leyeron ni clasificaron los 2.651 históricos reales; no se borró ni reenvió nada. Sin evidencia independiente, permanecer no verificable: salud actual no confirma capturas antiguas. GO para piloto de clasificación; NO-GO disposición real y cierre definitivo hasta manifiesto, cobertura y aprobación explícita. 3B/retención/archivo OFF; sin SQL remoto, commit/push/deploy o Producción. [Informe y límites](changes/2026-12-31-evolution-phase6b-legacy-contract-local.md) y [procedimiento solo clasificación](changes/2026-12-31-evolution-phase6b-legacy-classification-runbook.md).

## Antecedente documentado de Fase 6 — cierre definitivo preparado

El piloto físico v29 de salud y reconexión tiene GO: cuatro UUID persistidos de forma única, recibos explícitos, cola nueva con diez confirmados y cero pendientes; 2.651 históricos conservados y GPS pausado. La privacidad legacy no se declara resuelta por conservar o apartar la cola. Se prepara un tratamiento universal por legitimidad y persistencia, sin marcas antiguas como confirmación, con eliminación local aprobada de copias no autorizadas/no justificables, conservación legítima y auditoría mínima no espacial. **Cierre definitivo pendiente de implementar, aprobar y ejecutar esa disposición y verificar no reimportación**. No se han clasificado ni borrado los 2.651. [Contrato](GPS_LEGACY_QUEUE_DISPOSITION_CONTRACT.md) y [criterios de cierre](changes/2026-12-31-evolution-phase6-final-closure-plan.md). 3B, retención y archivo siguen apagados. Sin SQL remoto, cambios funcionales o publicación en este paso. Los apartados anteriores del piloto conservados más abajo son evidencia histórica y no el estado actual.

## Fase 6B FIX02 - v28 instalada; historicos intactos y exterior excluido

Actualizacion fisica exitosa sin desinstalar. Conteo previo real2651 pendientes (321 adicionales acumulados por v27), todos conservados junto a1664 marcaslegacy; seis grupos de archivos identicos tras instalar. Servicio activo no equivale a GPS guardado: exterior excluido, cola nueva vacia y sin cache. [Piloto v28](changes/2026-12-31-evolution-phase6b-fix02-v28-physical-pilot.md). Pendientes interior real y offline con concesion/vencimiento; NO-GO cierre Fase6. 3B/retencion/archivo OFF.

## Fase 6B FIX02 - SQL y web Preview instalados; APK listo, piloto pendiente

Preview mujwsfhkocsuuahlrssn verificado. RPC nueva instalada, identidad/organizacion/vigencia/exterior comprobados sin posiciones nuevas; huellas historicas iguales. Web funcional 9ec7840b Ready/SHA/alias verificados. APK v28 mismo certificado Preview y backend comprobados; pendiente telefono USB para actualizar sin borrar datos. [Instalacion y piloto](changes/2026-12-31-evolution-phase6b-fix02-preview-install.md). No se repiten 240 pruebas. 3B/retencion/archivo OFF; Fase6 sigue abierta.

## Fase 6B FIX02 territorial - implementado local; instalacion pendiente

Verificador canonico con autorizacion offline cifrada de hasta cinco minutos, sin nuevas coordenadas sin permiso verificable. Servidor mantiene decision definitiva. Sin tocar los 2330 historicos, SQL remoto ni publicaciones. [Informe territorial](changes/2026-12-31-evolution-phase6b-fix02-territorial-local.md). GO local; no se cierra Fase 6 ni se certifica el telefono. 3B/retencion/archivo OFF.

## Fase 6B FIX02 - candidata local fail-closed; NO-GO activacion (2026-12-31)

Clasificador nuevo y cola cifrada separada, legado conservado fuera del dispatcher, CAS/epoca contra respuestas tardias, backups excluidos y salud v2. No basta geometria: exige verificador privado territorial propuesto, aun no revisado/instalado; sin el responde 503/no persiste nuevas coordenadas. [Implementacion local, evidencias y tratamiento historico](changes/2026-12-31-evolution-phase6b-fix02-local.md). No se afirma cifrado de originales legacy ni cierre Fase 6. Sin SQL remoto/commit/push/deploy; telefono v27 sin modificar. 3B/retencion/archivo OFF.

## Fase 6B - NO-GO cierre: acumulacion GPS y privacidad local (2026-12-31)

Piloto fisico acredita salud real sin falsas confirmaciones, pero identifica rechazos territoriales y HTTP 410 reintentados, cola sin terminalidad ni motivos historicos por fila, y coordenadas locales/copies legacy sin proteccion propia ni exclusion de backup. [Diagnostico y solucion permanente, sin aplicar](changes/2026-12-31-evolution-phase6b-queue-diagnosis.md). Sin borrar/reclasificar/enviar filas ni SQL remoto. Fase 6 abierta; Fase 7 no iniciada. 3B/retencion/archivo OFF.

## Fase 6B - web publicada y Android v27 instalado, piloto fisico en curso

6a751c5e Ready/SHA/alias Preview verificados. APK Preview con certificado instalado compatible; actualizacion USB v26 a v27 exitosa, sesion y ambos archivos de cola intactos por hashes antes/despues. No se repiten 51 pruebas locales. [Evidencias y comprobaciones fisicas pendientes](changes/2026-12-31-evolution-phase6b-physical-pilot.md). Fase 6 NO cerrada hasta panel real, desconexion/reconexion y sincronizacion sin falsos positivos. Sin SQL remoto/Google Play/Produccion/main/DEMO; 3B/retencion/archivo OFF.

## Fase 6B - GO local Android y consumidor web, sin publicar (2026-12-31 UTC)

Lectura nativa manual del servicio real, permisos SO, conectividad, cola SQLite por identidad y ultimo acuse explicito tras confirmacion exacta; sin coordenadas ni sondeo permanente. Compatibilidad clientes antiguos con unknown. 25 pruebas web + 26 Android focalizadas aprobadas, build web y assembleDebug exit 0. [Implementacion, fuentes, limites y recuperacion](changes/2026-12-31-evolution-phase6b-local.md). Sin commit/push/deploy de 6B ni instalacion Android/SQL remoto. 6A publicada GO; 3B/retencion/archivo OFF. Pendiente piloto fisico autorizado y metricas independientes, no cierre integral Fase 6.

## Fase 6A - GO publicada y consulta real Preview (2026-12-31 UTC)

2e57f420 publicado solo preview; Vercel dpl_34B6WFMvceTgqjPgGXZE5C7mewri Ready/SHA/alias verificados. Consulta administrativa de salud HTTP 200: comunicacion y persistencia separadas, servicio/cola desconocidos, cuerpo sin coordenadas ni credenciales. Se reutilizan 148 pruebas/build de 6A, sin repetir. [Evidencias y limites](changes/2026-12-31-evolution-phase6a-preview-rollout.md). GO para iniciar 6B local; sin validacion Android fisica ni cierre total de Fase 6. Sin SQL remoto; 3B/retencion/archivo OFF.

## Fase 6A - salud y observabilidad, GO local (2026-12-31 UTC)

Consulta manual de metadatos existentes: comunicacion runtime separada de posicion guardada; servicio y cola nativa sin evidencia no se convierten en activo/cero pendientes. Mapa aclara antiguedad GPS, no actividad laboral. Se retiran coordenadas de pings y logs, sin alterar posiciones/recibos/colas. 148 pruebas focalizadas acreditadas y build exit 0. [Implementacion, limites y pendientes](changes/2026-12-31-evolution-phase6a-local.md). Sin SQL remoto, commit/push/deploy; 3B/retencion/archivo OFF. Fase 6 sigue abierta: productor nativo y metricas independientes pendientes, sin nueva migracion en este bloque.

## Fase 5 - cerrada GO en Preview web (2026-12-31 UTC)

Sesion administrativa real pruebatugeo@gmail.com, Test Limite Org: derechos free/2 trackers/1 geocerca confirmados HTTP 200; altas geocercas bloqueadas a 1/1; invitacion disponible con 1/2 sin enviar. Consumo HTTP 200 distingue registros/archivos parciales y GPS/transferencia desconocidos; cambio entre dos orgs autorizadas descarta el consumo anterior. Se reutilizan 91/91 pruebas, build y certificaciones previas; sin repetir suites ni escrituras. Tarifas, suscripciones y Dodo/Paddle intactos. Sin SQL remoto; 3B/retencion/archivo OFF. [Cierre y limites](changes/2026-12-31-evolution-phase5-close.md). [Fase 6 lista para iniciar, sin implementar](changes/2026-12-31-evolution-phase6-scope.md). Resuelve el pendiente de sesion del apartado anterior; no certifica Produccion ni Android.

## Fase 5B - publicada Preview; cierre pendiente de sesion administrativa (2026-12-31 UTC)

97a90d35 publicado exclusivamente preview; Vercel dpl_6C6QiZVa36TvnBSdF8yh1ugXz4ZZ Ready/SHA/rama y alias verificados. Chrome cargo version nueva tras reapertura segura; catalogo 0/29/99/169 y derechos no inventados para tracker. Pendiente el recorrido de cuotas/derechos/consumo con cuenta administrativa: sesion actual tracker, sin forzar acceso. GO publicacion; NO-GO cierre integral Fase 5 por piloto pendiente. Se conservan 91/91 pruebas, sin repetirlas. 3B/retencion/archivo OFF, sin SQL remoto ni cambios comerciales. [Evidencia](changes/2026-12-31-evolution-phase5b-preview-rollout.md). [Fase 6 preparada, sin iniciar](changes/2026-12-31-evolution-phase6-scope.md).

## Fase 5B - derechos y limites unificados localmente (2026-12-31 UTC)

Bloque compatible implementado: limites de org_entitlements sin fallback de plan ni doble override; actor/org/rol/sesion aislados, cuotas conocidas conservadas y consumo desconocido/parcial sin nuevos bloqueos. Lectura GPS separada de facturacion; paneles y CSV reutilizan los mismos derechos. Dodo/Paddle, suscripciones y precios intactos. Sin SQL remoto, commit/push/deploy; 3B/retencion/archivo OFF. 91/91 pruebas focalizadas y build exit 0. Resultados en [informe local y matriz de limites](changes/2026-12-31-evolution-phase5b-local.md). No declara publicado ni cierra toda Fase 5.

## Fase 5 - primer bloque certificado; P5-TRACKER-01 cerrado (2026-12-31 UTC)

GO Preview web. FIX01 instalado como 20261231010244; ocho barreras RLS, integridad de ocho fuentes conservada. HTTP tracker real: propias/legacy 200 positivas, ajenas/otra org cero filas, API administrativa 403. Propietario conserva RLS/RPC autorizadas; evidencias UI/CSV anteriores reutilizadas. bf889851 Ready/SHA/alias verificados, sin repetir 89 pruebas ni activar 3B/retencion/archivo. [Cierre y limites](changes/2026-12-31-gps-read-isolation-preview-install.md). [Siguiente bloque 5B](changes/2026-12-31-evolution-phase5b-scope.md). No cierra toda la Fase 5 ni certifica Android/Produccion.

## P5-TRACKER-01 - FIX01 instalado en Preview (2026-12-31 UTC)

Migracion 20261231010244, ocho barreras RLS y cinco vistas invoker; integridad de ocho fuentes conservada. Identidades reales en contexto SQL: tracker 1647 propias + cinco legacy, cero ajenas; propietario 1656 autorizadas, cero en org no autorizada/revocada. 3B/retencion/archivo OFF. GO DB/RPC; HTTP pendiente de reconectar Chrome. [Evidencia y siguiente bloque](changes/2026-12-31-gps-read-isolation-preview-install.md).

## P5-TRACKER-01 - FIX01 del preflight listo para autorizacion (2026-12-30)

Preflight real Preview compatible, pero el detector original confunde v_tracker_user_id con una vista GPS. Sin cambios remotos. FIX01 sustitutivo cambia una linea; 6/6 nuevas regresiones nativas, sin repetir las 89 anteriores. [Archivo exacto, diagnostico y resultados](changes/2026-12-30-gps-read-isolation-preview-preflight.md). La instalacion y cierre siguen pendientes.

## P5-TRACKER-01 - validacion nativa completada (2026-12-30)

GO local: PostgreSQL 17.12/PostGIS nativos en cluster WSL aislado, 9/9 comprobaciones pendientes; migracion funcional intacta. Las 52 SQL embebidas y 28 HTTP/cliente aprobadas no se repiten. Docker no responde al listado; se uso alternativa equivalente sin borrar volumen/datos existentes. [Informe y reproduccion](changes/2026-12-30-gps-read-isolation-native.md). Sin SQL remoto/commit/push/deploy; la correccion de Preview sigue pendiente de instalacion autorizada.

## P5-TRACKER-01 - correccion de lectura preparada en local (2026-12-30)

Barrera RLS restrictiva para ocho fuentes y vistas invoker, sin modificar datos o escritores. Causa en snapshot Preview: tp_select_org_members permisiva autoriza cualquier miembro y se suma por OR a lectura propia. 52/52 SQL en PostgreSQL 17.5 embebido y 28/28 tests cliente/API; Docker nativo pendiente por timeout. Sin SQL remoto, commit/push/deploy; la exposicion en Preview no se declara cerrada. [SQL, impacto, rollback y limites](changes/2026-12-30-gps-read-isolation-local.md).

## Fase 5 - NO-GO de cierre por aislamiento tracker (2026-12-30)

Sesion tracker real: API administrativa 403 (org propia/otra y actor suplantado); cinco legacy propias legibles. Bloqueo P5-TRACKER-01: SELECT directo de tracker_positions en pruebatugeo devuelve filas de otro actor, confirmado con LIMIT 1 y solo identificadores. No se afirma filtracion entre organizaciones ni se consultan coordenadas ajenas. GO administrativo previo conservado, sin certificacion integral. [Evidencia y siguiente bloque acotado](changes/2026-12-30-evolution-phase5-tracker-validation.md). Sin cambios SQL, funcionales o de datos.

## Fase 5 - publicado; validacion administrativa acreditada (2026-12-30)

Commit c51a7312, Vercel Ready/SHA/alias verificados. Mapa/lector 4B HTTP 200 y derechos/consumo aislados en dos organizaciones; CSV v2 descargado y comprobado. GO administrativo; cierre integral pendiente de sesion tracker real. 3B, retencion y archivo OFF. [Evidencias y siguiente bloque](changes/2026-12-30-evolution-phase5-first-block-preview.md).

## Fase 5 - primer bloque local (2026-12-30)

GO local: lector administrativo 4B paginado con ultima posicion por tracker, aislamiento por usuario/org/rol y sin fallback tras denegacion. Derechos efectivos servidor separados de referencias; consumo/CSV v2 distinguen medido, desconocido y parcial. 104/104 pruebas focalizadas, build exit 0. Dodo/Paddle y privacidad intactos; 3B, retencion y archivo OFF. Sin SQL remoto, commit, push o deploy. [Alcance, archivos y limites](changes/2026-12-30-evolution-phase5-first-block-local.md).

## Fase 4 - cierre del bloque autorizado en Preview (2026-12-30)

GO: contrato antirreintentos instalado; 17 posiciones exteriores y 17 recibos retirados en una transaccion. Las 32418 posiciones anteriores y cinco legacy conservan sus huellas. HTTP RPC 410 y recreacion directa rechazada; proyecciones reconciliadas. 3B, retencion y archivo OFF. [Resultados y limites](changes/2026-12-30-gps-retirement-preview-rollout.md). Fase 5 preparada: uso y derechos por plan, sin cambios comerciales. Integracion consumidora del lector paginado 4B y archivo real siguen fuera del bloque cerrado.

## Antirreintentos GPS — GO local, no instalado (2026-12-29)

Contrato permanente sin coordenadas ni custodia: marcas mínimas, rechazo de UUID y legacy retirados, HTTP 410 sin confirmación, retirada atómica y proyecciones por huella. Borrado directo canónico bloqueado sin marca. **59/59 SQL locales, 97/97 pruebas afectadas y build exit 0.** SQL del piloto preparado, no ejecutado; 17 pares intactos. 3B/retención/archivo sin cambios ni activación. Sin SQL remoto, commit, push o deploy. [Informe](changes/2026-12-29-gps-retirement-contract-local.md), [SQL e instalación/recuperación](GPS_RETIREMENT_INSTALL_ROLLBACK.md).

## Preparación de cierre Fase 4 — piloto delimitado, sin retirada (2026-12-29)

READ ONLY Preview: 17 posiciones exteriores/17 recibos identificados por UUID y versiones históricas, cero eventos y cero copias causales en stores legacy; un cursor y un fence_state derivados. Conservar 32418 puntos canónicos ajenos al lote y cinco positions + un tracker_latest de febrero. SQL exacto preparado con bloqueo previo: **NO-GO para borrar hasta implementar el contrato antirreintentos y obtener aprobación expresa.** 3B/retención/archivo permanecen OFF. [Manifiesto, impacto y recuperación](changes/2026-12-29-phase4-pilot-retirement-review.md). Sin modificación remota, commit, push ni deploy.

## Cierre de instalación GPS y 4B — GO Preview (2026-12-29)

Protección instalada: ocho stores y recibos, 8/8 comprobaciones remotas del guard y 8/8 de 4B. 56/56 SQL del guard, 28/28 compatibilidad local, 74/74 pruebas afectadas y build exit 0. Conteos/huellas históricos idénticos. Código e8bc451eff23648de8a5ee107eeb9c58b4a9db0e publicado solo preview; Vercel dpl_4hqWkZ7BUv6h5d6sP64DGZfSJag6 Ready y alias/SHA verificados. Edge send_position v186 activo, sin escritor privilegiado independiente. **3B OFF, retención y archivo sin activar, piloto conservado.** [Informe](changes/2026-12-29-gps-privacy-4b-preview-install.md). La siguiente integración consumidora de 4B queda fuera de este cierre.

## Protección GPS implementada en local — 2026-12-29

Guard transaccional común y permisos preparados para todas las vías inventariadas, con personas restringidas y flotas bajo autorización explícita de servidor. **53/53 SQL locales, 74/74 pruebas afectadas y build exit 0. No instalado ni publicado. 3B permanece OFF; NO-GO de reactivación.** Sin SQL remoto ni borrados. [Informe](changes/2026-12-29-gps-privacy-guard-local.md), [SQL/impacto/recuperación](GPS_PRIVACY_GUARD_INSTALL_ROLLBACK.md), [retirada propuesta del piloto](GPS_PILOT_EXTERIOR_RETIREMENT_PROPOSAL.md).

## Privacidad GPS permanente y publicación independiente4A (2026-12-29)

PERSONAS:solo persistencia dentro de geocercas activas/asignadas/vigentes.FLOTAS:exterior solo con autorización explícita de servidor;por defecto restringido.3B permanece OFF(enabled_orgs=0 verificado READ ONLY).Marcador29/12/2026,11:02:17 corresponde a una posición conservada del piloto3B,no se borra. RLS tp_insert_own requiere guard común antes de afirmar privacidad universal o reactivar3B. **GO publicación4A de solo lectura;NO-GO reactivación3B.** [Regla](GPS_PRIVACY_PERSONS_FLEETS.md),[informe](changes/2026-12-29-evolution-phase4a-privacy-release.md),[SQL4 definitivo local/impacto/rollback](EVOLUTION_GPS_PHASE4_SQL_REVIEW.md).54/54 pruebas4A/build acreditados;27/27 SQL4 locales,nunca remotos.

## Evolution Fase 4A — Lecturas y conservación, GO local (2026-12-29)

Iniciada Fase4 en un bloque: lecturas GPS idénticas en curso compartidas por sesión/org/parámetros,sin caché posterior y con aislamiento;10 lectores→1 consulta en prueba local.54/54 pruebas afectadas y build exit0. Sin SQL remoto,commit/push/deploy,archivo,borrados o cambios comerciales. Propuesta previa de SQL:última posición por tracker,políticas versionadas por plan sin plazos nuevos,manifiestos privados que preserven recibos/eventos/idempotencia. El límite global500/1000 no garantiza todos los trackers;pendiente del contrato SQL propuesto,no se disimula ampliando límites. **GO local,NO-GO de retención/archivo**. [Informe](changes/2026-12-29-evolution-phase4a-local.md),[estructura/impacto/rollback](sql-proposals/EVOLUTION_PHASE4_LIFECYCLE_PROPOSAL.md).3B sigue apagada;Producción/main/DEMO intactos.

## Evolution Fase 3 — Cierre GO Preview; Fase 4 preparada (2026-12-29)

Revisión documental frente al plan maestro, sin repetir pruebas ni SQL remoto: ruido contextual, eventos transaccionales, orden, filtrado lógico de candidatas e idempotencia cubiertos por 3A/3B y evidencias existentes. Android real acreditó persistencia exterior, recibo y ausencia de duplicados; el reintento fue RPC, no un reenvío forzado del teléfono. No quedan bloqueos materiales demostrados en el alcance certificado. **GO de cierre de Fase 3 en Preview**, sin declarar rendimiento masivo, transiciones físicas no realizadas ni Producción. 3B permanece instalada/publicada y apagada; no confundir ese cierre con full_route permanente. [Matriz de cierre y límites](changes/2026-12-29-evolution-phase3-close.md). [Fase 4 preparada](changes/2026-12-29-evolution-phase4-initial-scope.md): conservación y consultas de posiciones/recibos/eventos; sin activar retención, archivo o purga. Este estado sustituye pendientes históricos ya resueltos por 3B, conservando sus informes originales.

## Evolution 3A/3B — GO piloto conjunto Preview (2026-12-29)

Migración3B instalada una sola vez y código5a760258 en Vercel Ready/SHA exacto. Android real:HTTP200,posición fuera de QuitoA guardada con recibo y UUID. Reintento RPC con payload exacto/sesión vigente:mismo recibo/posición,duplicate=true;una sola fila por UUID. Piloto17 posiciones/17 recibos,cero duplicados;cero eventos sin transición física. Las32418 posiciones históricas conservan conteo/huella. Política piloto cerrada;flagOFF solo Preview para despliegue documental. **GO de certificación conjunta**,sin operación permanente ni Producción. Evidencia distingue recepción,servicio activo,persistencia y reintento RPC,no un reenvío forzado desde Android. [Informe](changes/2026-12-29-evolution-phase3ab-preview-certification.md).

## Evolution 3A — Asignación vigente, recepción confirmada, exclusión espacial (2026-12-29)

Actualización real: QuitoA vigente hasta 2027-02-07, frecuencia5min y proyección tracker activa. Vercel Preview acredita POST autenticado HTTP200 con outside_assigned_geofence; una asignación y una geocerca comprobadas. Consulta final15:47:21Z: cero posiciones persistidas. El bloqueo por vencimiento anterior queda sustituido; no se confunde recepción con almacenamiento. **Certificación3A pendiente** de captura dentro de la geocerca y reintento exacto; no se inventa muestra ni se modifican datos. 3B continúa solo local. [Evidencia actualizada](changes/2026-12-29-evolution-phase3a-android-active-check.md).

## Evolution 3A — Android activo, sin persistencia por asignación vencida (2026-12-29)

READ ONLY en Preview: runtime activo y membresía tracker vigente; cero posiciones recientes en pruebatugeo. QuitoA tiene asignación vencida desde2026-03-07; piloto alternativo inactivo/eliminado. Fuentes alternativas sin posiciones recientes. No se ejecuta reintento sin captura/UUID verificable ni se modifica historia. **NO-GO para certificar3A**; necesita nueva asignación de prueba autorizada y captura real. 3B permanece local, sin instalación. [Evidencia](changes/2026-12-29-evolution-phase3a-android-active-check.md).

## Evolution 3B — GO local, sin publicación (2026-12-29)

Diagnóstico operativo de la sesión GPS documentado; por autorización posterior, 3B continúa localmente manteniendo pendiente la certificación 3A. Bloque conjunto full_route/inside_only, idempotencia UUID/legacy con evidencia, eventos transaccionales/contextuales y parada segura. 54/54 SQL aisladas, 194/194 pruebas de aplicación y build exit 0. Gates apagados; sin SQL remoto, commit/push/deploy ni credenciales operativas nuevas. [Resultados](changes/2026-12-29-evolution-phase3b-local.md), [activación tracker](changes/2026-12-29-gps-runtime-operational-diagnosis.md), [SQL/impacto/rollback](EVOLUTION_GPS_PHASE3B_LOCAL_RUNBOOK.md). NO-GO remoto hasta preflight autorizado y aprobación.

## Evolution Fase 3A — Publicada Preview, captura positiva pendiente

b864286e publicado exclusivamente preview, Vercel Ready/SHA verificados en Chrome. Panel GPS y rechazo real401 correctos. Captura/reintento autenticados pendientes: sesión administrativa sin token runtime. No se declara GO del piloto positivo ni se implementa 3B antes de su gate. [Evidencia](changes/2026-12-29-evolution-phase3a-preview-rollout.md). Sin SQL remoto ni publicación de 3B.

## Evolution Fase 3A — GPS, bloque local (2026-12-29)

GO local: validación de captura/precisión, timestamp original, círculos históricos, respuestas seguras y última posición por org/tiempo. 159/159 pruebas afectadas y build exit 0. Sin filtros universales, SQL remoto, commit/push/deploy ni cambios en posiciones/historial. [Informe y pendientes](changes/2026-12-29-evolution-phase3a-gps-local.md). [Propuesta SQL previa](sql-proposals/EVOLUTION_PHASE3_GPS_EVENTS_PROPOSAL.md), sin implementar. No cierra Fase 3.

## Evolution 2F y Fase 2 — Cierre GO Preview web (2026-12-29 UTC)

Cinco proyecciones de prueba regularizadas en una sola transacción aprobada; cero bloqueos de discrepancia en esos pares. Canónicas, geometrías, UUID, asignaciones, cuotas e historial conservados. Sin migraciones. Certificaciones 2B–2E reutilizadas; compatibilidad legacy conservada. [Cierre real](changes/2026-12-29-evolution-2f-phase2-close.md). [Fase 3 preparada](changes/2026-12-29-evolution-phase3-initial-scope.md), sin iniciar implementación. Este cierre sustituye el NO-GO anterior de 2F; no altera sus evidencias históricas.

# Registro de avances de GeoField Operations

## Evolution 2F — Diagnóstico acotado: cinco inconsistencias materiales, propuesta sin ejecutar (2026-12-29 UTC)

Solo READ ONLY en Preview. Persisten8 pares sin mapa,6 legacy sin source y6 discrepancias de aliases;0 fuentes duplicadas/ajenas, mapas inválidos o diferencias geométricas entre pares. Mapas ausentes y huérfanos se conservan sin reparación. Cinco pares tienen impacto: uno canónicamente inactivo bloquea toda escritura; otros cuatro activos bloquean cambios de estado. Propuesta mínima: regularizar únicamente la proyección del par inactivo hacia false, con source demostrado, hashes, autorización2B, capacidad2D y acta externa de mantenimiento; sin reactivar nada ni tocar historia. Cuatro pares requieren decisión administrativa explícita. **NO-GO para cerrar Fase2 todavía**; SQL puntual con capacidades2B/2D preparado, sin nueva migración y pendiente de aprobación/actor; cuatro decisiones administrativas pendientes. Sin cambios remotos, código funcional, commit/push/deploy, Producción/main/DEMO. [Informe](changes/2026-12-29-evolution-2f-discrepancies.md) y [propuesta](sql-proposals/EVOLUTION_2F_PROJECTION_REGULARIZATION_PROPOSAL.md).

## Evolution 2E — Consumidores: corrección acotada de detalle, GO para 2F (2026-12-29 UTC)

Revisión integrada con certificaciones2B/2C/2D reutilizadas. Lectores canónicos de planificación/tracker/reportes/costos y referencias explícitas de asignaciones/GPS conservados. Corregido solo detalle: modelo/UUID/org/actor explícitos, descarte de respuestas tardías y círculos2C; legacy sin vínculo no se adopta por nombre.228/228 pruebas y build exit0. Sin SQL, GPS/offline/historia, Producción/main/DEMO ni operación permanente. Commit06b770b3 publicado solo preview, Vercel READY/SHA exacto. Chrome: ruta legacy enlazada, retiro de detalle al cambiar org, círculo histórico real y ruta canónica correctos; sin nuevas filas. GO para2F. [Informe](changes/2026-12-29-evolution-2e-consumers.md).

## Evolution 2D.2 — GO Preview web: autoridad SQL canónica publicada y piloto cerrado (2026-12-29 UTC)

Instalada únicamente la nueva migración2D en mujwsfhkocsuuahlrssn (historial20261229020111), sin reinstalar2B. Ready/ACL verificados y siete huellas SHA-256 intactas tras instalar. Commit bcfb8daa607d0e0e9deca4edf0eaa606f742a276 publicado solo preview, Vercel READY/SHA exacto, piloto con gate habilitado solo después de verificarlo. Ocho POST200 con recibos válidos y un rechazo de cuota409. Altas canónica/legacy, proyección y geometría, sin sobrescritura; ambas nuevas geocercas inactivas al terminar, historial1→2→3. Filas originales de siete tablas con hashes idénticos;4/250 activas y seis discrepancias legacy anteriores conservadas. Sin rollback material, reparaciones, Producción/main/DEMO, promoción ni operación permanente. [Evidencias y límites](changes/2026-12-29-evolution-2d2-preview-rollout.md). Detalle/navegación2D sigue pendiente.

## Evolution 2D.1 — Autoridad canónica SQL implementada localmente (2026-12-28)

Nueva migración independiente sobre 2B: única mutación canónica, adaptador/proyección legacy dentro de la transacción y capacidad privada por actor/org/UUID/fase. Puente antiguo sin copia por nombre; sin reparar vínculos ni discrepancias históricos. Recibos, tenant, UUID, geometrías/círculos, cuotas, referencias e historial conservados. **208/208** comprobaciones conjuntas (141 anteriores +67 nuevas), **20/20 HTTP** contra 2D dentro de un agregado del arnés, **286/286** Vitest y build exit 0. Rollback operativo y recuperación fallida/segura acreditados. **GO local; sin instalación remota ni activación**, commit/push/deploy, Producción/main/DEMO. [Informe](changes/2026-12-28-evolution-2d1-canonical-authority-local.md) y [procedimiento](EVOLUTION_GEOFENCE_CANONICAL_AUTHORITY_LOCAL.md). Detalle/navegación 2D sigue pendiente.

## Evolution 2D.1 - Propuesta de autoridad canónica; implementación SQL pendiente (2026-12-28)

Ambas API ya comparten el escritor transaccional 2B, pero sus ramas mantienen dos fuentes: edición canónica no proyecta legacy y una edición legacy copia campos completos hacia canónica. Se presenta estructura y cambio SQL antes de implementarlo, según el límite solicitado. Sin modificación funcional ni migraciones, SQL remoto, commit/push/deploy. 286/286 pruebas focalizadas y build exit 0. Caracterización local146/146 (cinco nuevas) y20/20 HTTP del arnés: sobrescritura reproducida, UUID/snapshot conservados tras rollback; no es una corrección. PostgreSQL17.6/PostGIS3.3.7, sin conexiones remotas. **GO diseño / NO-GO cierre de consolidación** hasta implementar la autoridad privada canónica y proyección transaccional compatible, sin vincular por nombre ni reparar discrepancias. El detalle/navegación del diagnóstico inicial 2D sigue pendiente. [Informe y propuesta](changes/2026-12-28-evolution-2d1-canonical-write-design.md).

## Evolution 2C.2 - Cierre Geocercas Preview web, GO para 2D (2026-12-28)

2C.1 publicado2d64f327 Ready/SHA exacto; piloto administrativo real correcto:5canonicas/3legacy vinculadas sin duplicados, inactivas visibles y mapa por identidad. Correccion material de circulos historicos3dd2e04c Ready/SHA exacto,224/224 pruebas y build exit0; circulos existentes verificados sin cambiar filas. Legacy sin vinculo verificada con fixture temporal de transporte retirado, no fila Supabase. Edicion del piloto200/recibo/UUID/geometria/inactividad conservados. Tracker real: ambos GET200 devuelven solo QuitoA/default y su fuente; /geocercas administrativa rechazada por guard previo, sin ampliar permisos. Seguridad2B reutilizada. Sin SQL remoto, reparaciones, Produccion/main/DEMO ni promocion. [Cierre](changes/2026-12-28-evolution-2c2-preview-pilot.md) y [diagnostico2D](changes/2026-12-28-evolution-2d-initial-diagnosis.md). Cierra esta pantalla, no toda la Fase2.

## Evolution 2C.1 - Geocercas lee catalogo canonico, GO local (2026-12-28)

/geocercas prioriza geofences y mantiene legacy autorizadas sin correspondencia unica, sin enlaces por nombre o UUID coincidente entre modelos. Estados/UUID/geometrias conservados; mapa completo con circulos/huecos/multipoligonos mediante opcion exclusiva de esta pantalla. Lectura GET autenticada, org/actor y cancelacion; escrituras, otros consumidores y SQL intactos. 219/219 pruebas afectadas (7archivos), build exit0 y diff correcto. Sin SQL remoto, reparacion, commit/push/deploy ni Produccion. [Informe y limites](changes/2026-12-28-evolution-2c1-geocercas-canonical-read.md).

## Evolution 2B.5C - Cierre 2B Preview web, GO para 2C (2026-12-28)

Evidencias2B.5B reutilizadas. Chrome real: edicion administrativa200/recibo, mapa/catalogos y nueva asignacion201; tracker asignado200, no asignada404, otra org403 y escrituras403 en ambas API. Geocerca sintetica desactivada con historial1->2 y uso5->4/250. Detectado y corregido fallo material status/estado que mantenia activa la proyeccion tracker: e7bd55e6 publicado solo preview, Vercel Ready/SHA exacto, PATCH200 y proyeccion final active=false. Huellas canonicas/historiales/legacy anteriores intactas. 222/222 pruebas afectadas y build exit0. Sin nuevas migraciones, reparaciones, planes/cuotas, Produccion/main/DEMO ni automatizacion permanente. [Cierre y limites](changes/2026-12-28-evolution-2b5c-functional-certification.md). [Diagnostico inicial2C](changes/2026-12-28-evolution-2c-initial-diagnosis.md): migrar consumidores activos por etapas, sin retirar legacy ni reparar correspondencias implicitamente.

## Evolution 2B.5B con FIX02 - GO Preview web (2026-12-28)

24304eea publicado solo preview, Vercel Ready/SHA verificado OFF y activo. Sin reinstalar migraciones; recuperacion auditada y cuatro verificadores correctos. Rechazo real409 de cuota en Test Limite Org y unica creacion200 con recibo valido en pruebatugeo (4/250 ->5/250). Una version geometrica y una de referencias nuevas; todas las huellas previas intactas, cuota org sin cambios. Permisos/aislamiento correctos; Preview habilitado, automatizacion permanente/Produccion intactas. [Cierre funcional](changes/2026-12-28-evolution-2b5b-fix02-rollout.md).

## Evolution 2B.5B-FIX02 - Errores de cuota corregidos localmente (2026-12-28)

GO local: ambas API comparten reconocimiento del P0001 real de cuota ->409 plan_limit_exceeded/rejected sin reintento; errores SQL definitivos se separan de transporte/recibos inciertos. Avisos ES/EN/FR y propagacion de metadata en clientes. 307/307 pruebas afectadas y build exit0; limites de los cuatro planes intactos. Sin SQL remoto, commit/push/deploy ni activacion; parada anterior conservada. [Informe FIX02](changes/2026-12-28-evolution-2b5b-fix02.md).

## Evolution 2B.5B con FIX01 - SQL instalado, piloto detenido (2026-12-28)

NO-GO de cierre: cuatro migraciones instaladas y verificadas; FIX01 elimina el 403 administrativo (GET200), aislamiento 401/403 y gate OFF503 acreditados. b3221520 publicado solo preview, Vercel Ready/SHA verificado antes y despues de activacion. Unico POST sintetico rechazo cuota next=2>limit=1 como HTTP500/unknown. Parada auditada revoca writer/readiness, gate false; 0 filas/historial del piloto, huellas identicas. Sin reparaciones, cambios de plan ni Produccion. [Ejecucion y recuperacion](changes/2026-12-28-evolution-2b5b-fix01-rollout.md).

## Evolution 2B.5B-FIX01 - Consulta self-only local (2026-12-28)

GO local: API reutiliza el predicado de organizacion/rol de 2B.4 mediante RPC SECURITY INVOKER con JWT del usuario, sin SELECT adicional a organizations, sin fallback privilegiado ni cambios RLS. 183/183 pruebas afectadas, 141/141 PostgreSQL y 20/20 HTTP sintetico local; build exit 0. Cuarta migracion, verificacion y rollback logico preparados; runbook ajustado por dependencia de 2B.4. Sin instalacion remota, commit/push/deploy ni activacion; rollout/piloto siguen pendientes. [Informe](changes/2026-12-28-evolution-2b5b-fix01.md).

## Evolution 2B.5B - Despliegue OFF, NO-GO por lectura de organizacion (2026-12-28)

Autorizacion de las tres migraciones y verificacion Vercel completadas. Commit funcional b6b1e23b publicado solo en preview y Vercel Ready con SHA acreditado; gate false exclusivo Preview/preview. Fallo material: ambas API devuelven 403 a owner vigente porque organizations tiene RLS activa sin politicas SELECT (membresias visibles 1/1, org visible 0). **Se detiene antes de SQL y piloto**: ninguna de las tres migraciones instalada, sin activacion, reparaciones ni datos de prueba. Contadores/huellas de Test Limite Org identicos. [Informe real y causa](changes/2026-12-28-evolution-2b5b-execution.md). Siguiente paso: corregir lectura autorizada de organizacion con la RLS real antes de reintentar; no es un fallo de roles que deba repararse ni un GO de rollout.

## Evolution 2B.5B - Preflight real, detenido (2026-12-28)

**NO-GO para activacion/piloto**. Rama preview y proyecto mujwsfhkocsuuahlrssn verificados; READ ONLY en Test Limite Org: 2 canonicas, 1 activa, 2 versiones geometricas y 2 de referencias; cero discrepancias detectadas. No hubo commit, push, deploy, DDL, reparacion ni piloto. Bloqueos: autorizacion limitada a 2B.3/2B.4 omite la disponibilidad obligatoria 2B.5A, y Vercel requiere verificacion de identidad para completar el preflight de entorno. [Resultados reales y huellas](changes/2026-12-28-evolution-2b5b-preflight.md). Las pruebas locales GO de 2B.5A no acreditan un rollout remoto.

## Evolution 2B.5A - API transaccional local (2026-12-28)

**GO para 2B.5B**: ambas API usan solo readiness + write_geofence_authorized, sin DML/fallback de escritura antiguo. Gate de despliegue OFF por defecto; actor/org del contexto autenticado y autorizacion SQL transaccional. Compatibilidad de item/alias legacy, desactivacion, cuotas/asignaciones/historia verificada localmente. **7184/7184 tests completos (287 archivos), build exit 0; 124/124 SQL conjuntas y 20/20 HTTP locales**. Datos/Auth/wire sinteticos; pendiente piloto real Preview. Sin SQL remoto, reparacion, commit, push, deploy o Produccion. [Informe](changes/2026-12-28-evolution-2b5a-api-integration.md) y [secuencia exacta 2B.5B](EVOLUTION_GEOFENCE_PREVIEW_2B5B_RUNBOOK.md).

## Evolution 2B.4 - Cierre local RLS/helpers y mapa (2026-12-28)

**GO local**, migracion/verificacion/parada preparadas. Politicas permisivas sustituidas en el paquete, mapa por org/rol/asignacion, helpers restringidos y guard transaccional contra escrituras directas/definers antiguos; quotas, puente legacy, tenant e historia conservados. **107/107 SQL conjuntas 2B.3+2B.4**, **95/95 SQL originales intactas**, **95/95 HTTP afectadas** y build exit 0. No instalado remotamente: API sigue bloqueada; sin reparacion de datos, commit, push, deploy o Produccion. [Informe](changes/2026-12-28-evolution-2b4-geofence-rls-helpers.md) y [procedimiento futuro](EVOLUTION_GEOFENCE_RLS_INSTALL_ROLLBACK.md). Pendiente instalacion autorizada y posterior integracion API; no es cierre de la Fase 2 completa.

## Evolution 2B.3 - Contrato SQL transaccional local (2026-12-27)

Migracion aditiva, verificacion READ ONLY y rollback seguro preparados y probados con datos sinteticos: 95/95 comprobaciones nativas PostgreSQL/PostGIS y 95/95 pruebas HTTP de bloqueo, exit 0. API no habilitada; cuotas, puentes e historia anteriores conservados. Sin SQL remoto, reparacion de datos, commit, push o deploy. [Informe y limites](changes/2026-12-27-evolution-2b3-geofence-write-contract.md). Cierre global RLS/helpers y autorizacion de escrituras directas pendientes de 2B.4.

## Evolution 2B.2 - Autorizacion de geocercas, local (2026-12-27)

Frontera comun de actor/org/rol y lecturas autorizadas implementada sin cambios de Operations/reconciliacion. Escrituras de geocercas bloqueadas expresamente hasta contrato SQL transaccional. [Informe y pruebas](changes/2026-12-27-evolution-2b2-geofence-authorization.md). Sin SQL remoto, datos reparados, commit, push o deploy. 503/503 pruebas afectadas, 18/18 regresiones Node y build exit 0. GO local; 2B.3 y cierre RLS/helpers pendientes.

## Cierre integral FIX-01 a FIX-08 - Preview web (2026-12-27)

**GO para cerrar el ciclo de correcciones y retomar Evolution.** 7015/7015 pruebas completas (285 archivos), npm test exit 0; npm run build exit 0. Chrome acredita avisos ES/EN/FR sin duplicados, verde con recibo durante 5024 ms, archivo asistido de un UUID nuevo, fechas configuradas y actualizacion real entre versiones sin recarga forzada ni perdida de registros. kg y tm permanecen intactos e inconclusos. Correctivo material acotado a traduccion/deduplicacion de avisos, commit f14fbc63, Vercel Preview READY. [Informe, evidencias y limitaciones](changes/2026-12-27-fix01-fix08-cycle-close.md).

Estado actual: FIX-01, FIX-02, FIX-03, FIX-04, FIX-05, FIX-06, FIX-07 y FIX-08 cerrados en Preview web. Las entradas anteriores conservan su estado historico a la fecha indicada. No se declara Android fisico ni Produccion; no se ejecuta SQL ni se activa operacion permanente. Siguiente entrega: delimitar consumidores y compatibilidad de la Fase 2, modelo canonico de geocercas, antes de cualquier propuesta estructural.


## FIX-08 - Actualizacion coordinada en Preview web (2026-12-27)

Worker por release verificada, sin activacion forzada ni recargas. Coordinacion por ciclo de vida de todos los clientes; aviso ES/EN/FR en web y capturas offline. IndexedDB, fotos, sesiones, colas, recibos y API sin modificaciones. **2268/2268 pruebas afectadas (60 archivos) y build exit 0**; manifiesto del build verificado. [Diagnostico, resultados y limites](changes/2026-12-27-fix08-service-worker-update.md). GO tecnico Preview web; sin SQL ni Produccion, sin certificacion fisica Android/TWA.


## FIX-07 - Fechas de presentacion en Preview web (2026-12-27)

Formato central de Operations, Cuadrillas e historial local, reutilizando reportTime sin modificarlo. Idioma ES/EN/FR, zona configurada en Operations con respaldo de dispositivo/UTC, offsets historicos para DST y raya para fechas invalidas o ambiguas. Solo presentacion: timestamps, calculos, exportaciones, recibos y datos intactos. **92/92 pruebas finales afectadas y build con exit 0**; matriz previa Operations 2123/2123 antes del ultimo ajuste visual del informe, sin sumar ambas. [Informe y publicacion](changes/2026-12-27-fix07-display-time.md). GO tecnico FIX-07 web Preview; sin SQL o Produccion, FIX-08 pendiente.


## FIX-06 - Resolucion local asistida en Preview web (2026-12-27)

Asistente segun los cuatro diagnosticos, por defecto Conservar sin cambios. Archivo local opcional con exportacion completa previa, advertencias de prerrequisitos/relaciones, UUID exacto, motivo y aceptacion explicita. Reutiliza el archivo trazable FIX-02, conserva originales/fotos/historial, bloquea revisiones obsoletas y no reenvia, aplica recibos ni reactiva operaciones. **2108/2108 pruebas en 44 archivos y build con exit 0.** Repeticion final con un trabajador tras timeout preexistente de carga, sin modificar el test ni su limite. [Informe y publicacion](changes/2026-12-27-fix06-assisted-resolution.md). GO tecnico FIX-06 web Preview; sin SQL/nueva arquitectura/IndexedDB real, kg/tm intactos. FIX-07/FIX-08 pendientes; Android fisico y Produccion no validados.


## FIX-05 - Avisos unificados en Preview web (2026-12-22)

Verde solo con recibo validado, visible cinco segundos y descartable; amarillo para guardado local pendiente; rojo especifico persistente hasta cierre o resolucion, tambien durante reintentos; procesamiento accesible. Mensajes ES/EN/FR para las 17 acciones de Operations/Cuadrillas, sin avisos espejo ni confirmacion por HTTP 200/cola vacia. **2057/2057 pruebas en 43 archivos y build con exit 0.** Sin cambios de sincronizacion, validadores, reconciliacion, SQL o IndexedDB real. [Informe y publicacion](changes/2026-12-22-fix05-operation-notices.md). GO tecnico FIX-05 web Preview; FIX-06 a FIX-08 pendientes, Android fisico y Produccion no validados.


## FIX-04B - Cierre integral FIX-04 en Preview web (2026-12-22)

**GO para iniciar FIX-05.** Inspeccion de estructura Preview confirma UNIQUE(org_id,code) para activas/inactivas y escritor identico al contrato local. 15 comprobaciones nuevas de concurrencia/idempotencia/recibo aprobadas en PostgreSQL local aislado; codigo SQL 23505 -> HTTP 409/request_failed seguro, sin inventar unit_duplicate. Mismo UUID/payload recupera el recibo original; payload distinto -> operation_conflict. Evidencia FIX-04A reutilizada, sin repetir suites/build ni pilotos. Sin cambios funcionales o SQL; kg/tm reales intactos e inconclusos. [Informe de cierre y publicacion](changes/2026-12-22-fix04b-server-unit-close.md). FIX-05 a FIX-08 pendientes; Android fisico y Produccion no validados.


## FIX-04A - Prevencion de duplicados de unidades en Preview (2026-12-22)

Catalogo administrativo paginado existente, con codigo y estado activo/inactivo por organizacion; prevencion al editar/enviar, cache por usuario/organizacion y avisos ES/EN/FR. Sin UUID reutilizados, reactivaciones ni cambios SQL; offline e idempotencia conservados. Lectura asesora no bloquea sincronizacion. **2011/2011 pruebas en 42 archivos y build con exit 0.** kg/tm reales no modificados. [Informe y publicacion](changes/2026-12-22-fix04a-unit-duplicates.md). GO tecnico para FIX-04A web Preview; no se cierra el resto de FIX-04 ni se valida Android fisico o Produccion.


## FIX-03 - Errores HTTP seguros en Preview (2026-12-22)

Transporte corregido para conservar status HTTP con respuestas vacias/no JSON/JSON invalido y codigos publicos especificos del servidor. Errores permanentes, temporales y de red distinguidos; politica previa de reintentos conservada. Mensajes seguros ES/EN/FR, sin detalles internos. **1974/1974 pruebas Operations/UI (41 archivos) y build con exit 0.** Sin SQL, cambios de reconciliacion ni IndexedDB real; kg/tm conservan su estado inconcluso documentado. [Informe, alcance y publicacion](changes/2026-12-22-fix03-http-errors.md). FIX-04 a FIX-08 siguen pendientes; Android fisico y Produccion no validados.


## FIX-02H/I/J - Cierre integral FIX-02 en Preview web (2026-12-22)

**GO para iniciar FIX-03.** FIX-02 cerrado en Preview web: revision material sin bloqueos nuevos, npm test **6690/6690 (275 archivos), exit 0**, npm run build **exit 0**. Evidencia funcional G.6 reutilizada sin repetir pruebas manuales. kg/tm permanecen inconclusos e intactos conforme al corte G.6, sin reenvio, confirmacion, archivo o borrado. Riesgos residuales documentados aceptados; sin SQL ni cambios funcionales, sin validar Android o Produccion. [Informe de cierre y publicacion](changes/2026-12-22-fix02hij-preview-close.md) y [contrato tecnico](GEOFIELD_OPERATIONS_HISTORICAL_CONFLICTS.md). FIX-03 a FIX-08 siguen pendientes.


## FIX-02G - Cierre funcional Preview web (2026-12-22)

**GO, validacion real FIX-02G.6.** Interfaz de conflictos y consultas manuales inconclusas verificadas en ES/EN/FR; exportaciones versionadas de kg/tm leidas de forma reversible e identicas al snapshot completo, UUID/revisiones/diagnosticos conservados. Se mantienen dos conflictos inconclusos por falta del JSON original, sin confirmacion, reenvio, archivo o borrado. Alta independiente PRUEBA_FIX02G6_INDEPENDIENTE_01 con un solo POST/HTTP 200, recibo valido, detalle persistido y ningun conflicto nuevo. Se cierra FIX-02G web Preview, no FIX-02 completo, Android ni Produccion. [Informe y evidencias](changes/2026-12-22-fix02g6-preview-functional-close.md).


| Etapa | Entregado y comprobado | Pendiente |
|---|---|---|
| 1A | Fundación aplicada en Supabase Preview; cuatro tablas cerradas | Sin pendientes de su alcance |
| 1B | Órdenes/unidades/participantes; PT409 aplicado; 17 pruebas HTTP Preview; fixtures retirados | UI y captura de campo fuera del alcance |
| 1C | API y SQL aplicados; revisión separada; 34 pruebas HTTP Preview; limpieza íntegra | UI/offline/Android fuera de su alcance |
| 1D | UI ES/EN/FR, cola offline, fotos y APK Preview preparadas; FIX-01 validado funcionalmente en Preview web | Android físico y otros escenarios de 1D conservan sus pendientes; este cierre no valida Android ni Producción |

## Antecedente documentado de correcciones — cierre funcional FIX-01

**2026-12-21 UTC (2026-12-20 en America/Guayaquil): GO para FIX-01 en Preview web**,
commit `66106781`, exclusivamente Supabase Preview `mujwsfhkocsuuahlrssn`.
Antecedentes locales: **426/426 pruebas Operations** y **5230/5230 pruebas generales**
aprobadas; no repetidas en el piloto real.

Creación única desde UI de **PRUEBA_FIX01_ORDEN_01**, actividad Cosecha, unidad
`prueba_1d`, meta 10: un POST, **HTTP 200**, recibo válido `ok: true` / versión 1, persistencia
confirmada en Supabase (una sola fila) y orden visible en lista/detalle.
Orden `5f40b0c9-494c-4660-adad-a29205655cd6`; operación
`14305503-ed55-4c68-af02-3b1ad05659a4`; servidor `2026-12-21T04:15:08.00056+00:00`.
Conflictos históricos `kg` (`9a8a4bd4…`) y `tm` (`728e299d…`) conservados íntegramente,
comparados antes/después en IndexedDB; **cero conflictos nuevos**.

| Corrección | Estado |
|---|---|
| FIX-01 | Cerrado: validado funcionalmente en Preview web en el escenario documentado |
| FIX-02 | Cerrado integralmente en Preview web (H/I/J); kg/tm inconclusos conservados |
| FIX-03 | Implementado y comprobado en Preview web: HTTP/codigos preservados y mensajes seguros |
| FIX-04 | Cerrado en Preview web: UI 4A y proteccion servidor/idempotencia 4B; sin SQL nuevo |
| FIX-05 | Implementado y comprobado en Preview web: avisos de recibo/local/error y procesamiento unificados |
| FIX-06 | Implementado y comprobado en Preview web: resolucion local asistida, sin reenvio ni confirmacion automatica |
| FIX-07 | Implementado y comprobado en Preview web: formato temporal visual con idioma/zona/DST, sin cambiar datos o exportaciones |
| FIX-08 | Implementado en Preview web: releases inmutables, actualizacion sin recarga forzada y aviso ES/EN/FR; pruebas locales aprobadas |

Detalle y UUID completos en [cierre funcional de Operations 1D](GEOFIELD_OPERATIONS_STAGE1D.md#cierre-funcional-fix-01-en-preview-web--2026-12-21).
**Sin validación Android ni Producción**; el GO se limita al escenario web descrito.
La conservación de los conflictos es esperada y no invalida la confirmación de la orden.

2026-12-20 — Antecedente de cierre local **FIX-01**: verificados los **19 hallazgos** AUD-01 a AUD-13,
incluidos AUD-10A/B y AUD-11A/B/C/D; matriz y alcance en
[Operations 1D](GEOFIELD_OPERATIONS_STAGE1D.md#cierre-documental-fix-01--2026-12-20).
**426 pruebas de Operations aprobadas en 21 suites**; **5.230 pruebas generales aprobadas en
255 suites**. TEST-01: **21** de navegación; TEST-02: **78** del módulo y CSV sintético
verificado con **212 filas, 52 columnas y BOM UTF-8**. `npm run build` exitoso, 2.803 módulos;
`git diff --check` sin errores. Pendientes: avisos Browserslist, chunks >500 kB, `esbuild`/`oxc`
y tiempo en plugins; diagnósticos esperados de Vitest y dos timeouts de UI de una corrida
previa, aprobados después de forma aislada y en dos suites completas. **GO para Preview solo
como validación local (estado histórico, sustituido por el cierre web anterior)**; no se ejecutaron publicación, piloto remoto
autenticado ni prueba física Android/GPS en este cierre. No se cambiaron SQL, transporte ni
dependencias.

2026-12-20 — AUD-05 corregido en la cola local de Operations. `start` espera las operaciones
que producen su orden/participante; sus efectos secundarios sobre la orden no generan
dependencias inversas. Se conservan versiones por entidad y aislamiento de conflictos.
`npm test -- Operations operations`: **345 pruebas aprobadas en 20 suites**, incluidas las
dos regresiones de ciclo con expectativas intactas. Sin SQL ni transporte modificados.
Detalle: [AUD-05 en Operations 1D](GEOFIELD_OPERATIONS_STAGE1D.md#aud-05-dependencias-causales-2026-12-20).

AUD-10 — La cola valida recibos por acción antes de retirar operaciones o fotos. Respuestas
vacías/incompletas conservan UUID, cuerpo y bytes para reintento idempotente; los adjuntos
exigen identidad y metadatos persistidos. `npm test -- Operations operations`: **374 pruebas
aprobadas en 21 suites**. Sin SQL ni transporte modificados. Detalle:
[AUD-10 en Operations 1D](GEOFIELD_OPERATIONS_STAGE1D.md#aud-10-confirmaciones-válidas-antes-de-retirar-datos-locales).

2026-12-20 — AUD-11: el encolado atómico rechaza versiones inferiores a la confirmada en
caché del mismo alcance, sin reescribir `expected_version`, UUID, cuerpo ni fotos. Se ignoran
cachés con identidades no verificables y se conserva el funcionamiento offline sin caché.
`npm test -- Operations operations`: **383 pruebas aprobadas en 21 suites**. Sin SQL ni
transporte modificados. Detalle:
[AUD-11 en Operations 1D](GEOFIELD_OPERATIONS_STAGE1D.md#aud-11-versiones-confirmadas-al-encolar-2026-12-20).

2026-12-20 — AUD-10A: las fotos se reconocen solo tras verificar con Web Crypto el SHA-256
y tamaño de los bytes enviados, sus identidades y timestamps SQL. Fallos conservan evidencia
y permiten reintento. `npm test -- Operations operations`: **389 pruebas aprobadas en 21
suites**. Sin SQL ni transporte modificados.

AUD-10B — Verificado el reconocimiento directo y concurrente de fotos: la última nunca
elimina un padre sin recibo válido; se conservan registros históricos y evidencia archivada.
`npm test -- Operations operations`: **397 pruebas aprobadas en 21 suites**.

2026-12-20 — AUD-11A: cachés de sesión aisladas por alcance, orden y UUID; `review_progress`
no sustituye sesiones de otros trabajadores. Se conservan aliases históricos y se ignoran
asociaciones ambiguas. `npm test -- Operations operations`: **403 pruebas aprobadas en 21 suites**.

2026-12-20 — AUD-11B: cuadrillas confirmadas persistidas desde lecturas autorizadas y recibos
válidos, incluso sin caché previa; aislamiento por alcance/UUID y sin retrocesos de versión.
`npm test -- Operations operations`: **411 pruebas aprobadas en 21 suites**.

2026-12-20 — AUD-11C: `participantOrders` exige alcance verificable y asociación coherente
participante–orden; se ignoran mapeos ambiguos o de otros alcances y se conserva evidencia
histórica del mismo scope. `npm test -- Operations operations`: **415 pruebas aprobadas en 21 suites**.

2026-12-20 — AUD-11D: contexto de dependencias saneado por alcance; `orderId` ajeno no se
asigna a registros históricos y una vinculación sin orden verificado no espera órdenes
arbitrarias. `npm test -- Operations operations`: **418 pruebas aprobadas en 21 suites**.

2026-12-20 — AUD-12: revalidación persistida antes de cada foto; archivado detiene nuevos
despachos y protege confirmaciones tardías y concurrencia entre pestañas. `npm test --
Operations operations`: **423 pruebas aprobadas en 21 suites**.

2026-12-20 — AUD-13: sincronización calculada con todos los resultados y la cola persistida;
conflictos permanentes visibles junto a errores transitorios y estados parcial/completo
consistentes en Panel y Cuadrillas. `npm test -- Operations operations`: **426 pruebas
aprobadas en 21 suites**.

2026-11-27 — Solicitud del usuario: avanzar 1C y registro de avances. Se conserva la separación
Preview/Producción y el checkout original con cambios ajenos. Implementación en clon limpio
de rama preview. Se preparan dos tablas y dos RPC, sin ejecutar DDL remoto. Las lecturas de
metadatos confirman cero órdenes y organizaciones activadas al preparar la propuesta.

Decisiones 1C: cantidades declaradas no se sustituyen por aprobadas; revisión final por otra
persona administrativa; un ciclo de ejecución por participante; tiempos de servidor sin GPS;
idempotencia y auditoría comunes con 1B. Registro detallado y límites en GEOFIELD_OPERATIONS_STAGE1C.md.
No se declara 1C terminada hasta su instalación autorizada y verificación integrada en Preview.

SQL 1C entregado para autorización: SHA256 E23C752057457F987282D5C0C9E75CCF84E269398044B46828CC3774F1E3B1FE.

2026-11-27 — SQL 1C autorizado y aplicado exclusivamente en mujwsfhkocsuuahlrssn como
operations_execution_stage1c_preview, versión 20261128034255. Pasaron 34 comprobaciones
HTTP reales con tracker web/runtime y supervisor sintéticos. Conciliación: 14,25 declaradas,
10 aprobadas, 2 rechazadas; la diferencia parcial permanece conservada. Fixture retirado
con comprobación SQL de cero remanentes y cero organizaciones activadas. 1C completada
para su alcance API/persistencia. Próxima etapa: 1D, sin iniciar por este cierre.

2026-11-27 — El usuario solicita 1D e indica que no dispone de Android para prueba física.
Se preparan interfaz administrativa/tracker, cola IndexedDB de ejecución/avances/fotos,
archivo de conflictos y shell Preview. Cronología declarada del dispositivo separada del
servidor. SQL de dos tablas, bucket privado y RPC acotadas pendiente de autorización; no
se aplicó DDL 1D remoto. Compilación APK debug Preview v22 y 74 pruebas Android aprobadas.
Pruebas locales: 52 regresiones 1C + 31 fotos + 19 cronología; suite web 401 aprobadas y
36 pruebas focalizadas tras los ajustes finales. Build web correcto. Inspección visual
pendiente por bloqueo de acceso del navegador al servidor local; Android físico pendiente
por falta de dispositivo. No se declara 1D completada. Ver GEOFIELD_OPERATIONS_STAGE1D.md.

2026-11-27 — Usuario autoriza aplicar el SQL 1D. Aplicado exclusivamente en Supabase Preview
como operations_offline_evidence_stage1d_preview, versión 20261128043707. Pasaron las 47
comprobaciones HTTP, incluyendo foto privada, firma temporal, rechazo público, replays y
cronología del dispositivo. Fixture completamente retirado y verificado, sin activaciones.
SQL/API/Storage validados. Revisión visual y Android físico siguen pendientes: 1D no cerrada.
2026-11-29 — 3A preparada: lectura de rutas paginada, control de contexto y calidad GPS. 27 pruebas SQL aisladas y 55 de código/regresión; build Preview correcto. SQL pendiente de autorización exacta. No hay endpoint ni mapa nuevo habilitado; sin cambios Android/Producción. Detalle: GEOFIELD_COVERAGE_STAGE3A_REVIEW.md.

2026-11-29 — Usuario autoriza SQL 3A exacto, SHA256 55AC9B34266BA92007E48E9F650681E8746485BEBA1FE785AA275280F62006D4. Aplicado solo Preview como gps_coverage_read_foundation_stage3a_preview / 20261129213546. Invoker/STABLE, anon/authenticated sin EXECUTE y service_role autorizado. Seis denegaciones reales de rol/contrato comprobadas. Lectura histórica: 390 puntos únicos en dos páginas, total igual a fuente original. Conteos iguales antes/después: posiciones 26.644, geocercas 15, asignaciones 47; RPC original intacta. Asesores sin cambios. 3A validada; siguiente API/mapa 3B. Sin cambios Android/Producción.

2026-11-29 — 3B implementada: API de lectura owner/admin y mapa GPS con filtros de ventana/persona/geocerca/calidad, geometría canónica y muestra completa. 646 pruebas aprobadas, build Preview correcto y seis revisiones visuales sintéticas. Sin SQL/APK/Producción. Publicación y piloto autenticado pendientes al preparar este registro; ver GEOFIELD_COVERAGE_STAGE3B_REVIEW.md. No iniciar 3C.

2026-11-29 — 3B publicada en Preview, commit c42cf00bc66dde82769f3dcc95a6fe615c208f00, Vercel success. Página HTTP 200; API rechaza anónimo 401, runtime 403, token inválido 403 y POST 405. Cinco comprobaciones remotas aprobadas, sin escritura. Piloto owner/admin autenticado pendiente.

2026-11-29 — Usuario confirma piloto 3B y solicita 3C. Implementada cuadrícula fija y huella de celdas ocupadas (50/100/250 m nominales), solo sobre puntos aceptados de 3B. Conteos sin interpolación, sin recorte a geocerca ni cálculo de superficie trabajada. No requiere SQL/APK; sin cambios Producción. Build Preview correcto y seis casos visuales sintéticos aprobados. Regresión completa: 652/653 aprobadas, una espera de carga en formulario offline; repetición aislada de ese archivo y UI cobertura: 16/16 aprobadas. Publicación/piloto 3C pendientes al preparar este registro. Ver GEOFIELD_COVERAGE_STAGE3C_REVIEW.md.

2026-11-29 — Usuario confirma 3C y solicita continuar. Preparada 4A: base cerrada de jornadas planificadas por organización/persona y orden opcional, zona horaria e instantes separados, sin migrar asistencia antigua ni interpretar GPS como trabajo. Hallada incompatibilidad org_id/created_at en helpers de asistencias; archivos preservados. SQL no aplicado, SHA256 6AFD029A84FC7BB16866E12578FCE616E7F4C2584863B3F6B9C9D7D7AE5B0D5F. 42 pruebas SQL locales y 36 de contrato/regresión aprobadas; build correcto. Tabla nueva aún ausente y cuatro fuentes antiguas conservan cero filas. API, UI, fichajes/revisión y clasificación pendientes de 4B–4D. Ver GEOFIELD_SHIFTS_STAGE4A_REVIEW.md.

2026-11-29 — SQL 4A exacto autorizado y aplicado exclusivamente en Supabase Preview mujwsfhkocsuuahlrssn: operations_shifts_foundation_stage4a_preview / 20261130014021. Hash 6AFD029A84FC7BB16866E12578FCE616E7F4C2584863B3F6B9C9D7D7AE5B0D5F. Tabla vacía, RLS activo/cero políticas, cliente y service_role sin privilegios; tres lecturas reales rechazadas con 42501. Trigger invoker privado con search_path vacío, restricciones e índices verificados. Conteos conservados: cuatro fuentes asistencia/eventos en cero y posiciones GPS 26.644. Asesores WARN sin cambios; INFO RLS sin políticas 51→52 por la nueva tabla cerrada intencionalmente. Sin UI/API nueva, APK ni Producción. 4A validada para fundación; siguiente 4B, no iniciada en este cierre. Evidencia GEOFIELD_SHIFTS_STAGE4A_APPLIED.json.

2026-11-29 — 4B preparada: API /api/shifts de jornadas (borrador/edición/publicación/cancelación), snapshots, auditoría atómica, versiones e idempotencia SHA256; publicación sin solapamientos por bloqueo transaccional de persona. SQL adicional NO aplicado, SHA256 B4599EBAD4DED73CC7AD8DDB6A117E318EFD991311669D3B9EF6B3A17A313874. 62 comprobaciones PostgreSQL17 locales con concurrencia, 63 de API/contrato incluidas en 716 de regresión completa; todas aprobadas. Build Preview correcto. Lectura remota: 4A vacía, 26.644 posiciones, RPC/tablas 4B ausentes. Sin UI, APK ni Producción. Hasta aplicar SQL exacto, API devuelve shifts_not_ready para solicitudes autorizadas. Ver GEOFIELD_SHIFTS_STAGE4B_REVIEW.md.

2026-11-29 — SQL 4B exacto autorizado y aplicado solo en Supabase Preview mujwsfhkocsuuahlrssn: operations_shifts_api_stage4b_preview / 20261130020143. SHA256 B4599EBAD4DED73CC7AD8DDB6A117E318EFD991311669D3B9EF6B3A17A313874. RLS y cierre de acceso directo en tres tablas, RPC EXECUTE solo service_role, funciones/search_path verificados. Pasaron 11 comprobaciones RPC en transacción revertida (creación/replay/edición/publicación/snapshot/solapamiento/versión/cancelación/auditoría/denegación) y tres rechazos reales 42501 por rol. Cero planes/eventos/journal tras ROLLBACK; posiciones 26.644 y fuentes asistencia/eventos en cero conservadas. WARN de asesores iguales; INFO RLS sin políticas 52→54 por dos tablas cerradas nuevas. Sin usuarios/sesiones Auth nuevos, UI, APK ni Producción. 4B validada para SQL/RPC; piloto de escritura por sesión web e interfaz corresponde a 4C, no iniciada por este cierre. Ver GEOFIELD_SHIFTS_STAGE4B_APPLIED.json.

2026-11-29 — 4C web preparada: pestaña/ruta Jornadas, borrador/edición/publicación/cancelación e historial con zona explícita. IndexedDB conserva operación incierta y UUID por cuenta/org, reserva atómica entre pestañas, reintento exacto y archivo sin borrar servidor. Horarios nocturnos, DST y mensajes rojos ES/EN/FR. 749 pruebas de regresión aprobadas (incluyen 33 focalizadas), build correcto y seis casos Chrome aislados con frontend/IndexedDB reales y API simulada; recarga tras respuesta perdida no duplica operación. Sin SQL/APK/Producción. Publicación y piloto autenticado pendientes al preparar este registro. Alcance 4C web, no fichajes ni jornadas offline/Android.

2026-11-29 — 4C web publicada y piloto autenticado completado en Chrome con owner existente de Test Limite Org. Implementación b62cd1b; ajuste db85c2f corrige captura inmediata de input de fechas para que campo, UTC visible y persistencia coincidan. 34 pruebas focalizadas y 750/750 finales aprobadas; build final correcto. Seis casos visuales/recuperación simulados ya aprobados. Piloto real: formulario inválido, creación, edición motivada/nocturna, publicación, snapshot, rechazo rojo de solapamiento, motivo obligatorio de cancelación, historial antes/después y persistencia tras recarga. Conciliación remota: 2 jornadas canceladas (versiones4/2), 6 operaciones, 6 eventos; último after_state igual a cada jornada; cero publicadas y cero pendientes/alertas al final en UI. Pruebas conservadas, sin borrado histórico. Posiciones26.644 y asistencias/attendances en cero conservadas. Sin nuevos SQL, usuarios/sesiones Auth, permisos, APK ni Producción. Alcance validado: planificación web con sesión; fichajes, jornadas offline/Android y clasificación no incluidos. Evidencia GEOFIELD_SHIFTS_STAGE4C_WEB_PILOT_RESULT.json.

2026-11-30 — 4D inicial experimental preparada: movimiento GPS neto por series en Cobertura GPS, reglas versionadas y motivos de insuficiencia. Misma fuente completa/snapshot 3A, sin nuevas lecturas ni SQL. No acredita actividad, asistencia ni horas trabajadas; validación física pendiente. Regresión: 773/774 iniciales; único fallo en selector de prueba corregido y repetición UI 14/14 aprobada. Build y seis vistas Chrome aisladas ES/EN/FR desktop/móvil aprobados. Prueba focalizada final y publicación/piloto web en curso. Ver GEOFIELD_MOVEMENT_STAGE4D_REVIEW.md.


Cierre 4D inicial 2026-11-30: 58/58 pruebas focalizadas finales aprobadas, incluyendo snapshot común y UI corregida; regresión amplia previa 773/774, único fallo del selector de prueba resuelto en repetición. Build y seis vistas simuladas aprobados. Commit runtime 371b338ed6094fc47b52e7bd4e1e37970e821b31 publicado en preview; Vercel success. Piloto autenticado de consulta pendiente: conexión de pestaña devolvió Debugger unattached y alternativa nativa detectó actividad manual, por lo que se detuvieron los clics. No se cambiaron datos remotos durante esta comprobación. Validación física sigue pendiente.


2026-11-30 — Piloto web 4D retomado y verificado con owner existente en Preview. Consulta visible 28/11 15:18–16:18 America/Guayaquil: 387 recibidos, 383 aceptados, 4 excluidos; 388 intervalos (378 no clasificables, 10 insuficientes, 0 en bandas de movimiento). Reglas y detalle desplegados/cerrados, horarios locales descendentes y motivos inspeccionados. Muestra densa de unos 5 s excluida por mínimo30 s; no constituye validación física. Aviso383 sin estado de simulación conocido y cuadrícula119 conservados. Solo lectura, sin mutaciones remotas. Siguiente: evaluar ventanas para muestreo denso sin atravesar cortes y luego contraste físico. Evidencia GEOFIELD_MOVEMENT_STAGE4D_WEB_PILOT_RESULT.json.


## Ajuste 4D v2 — 2026-11-30

Regla gps-displacement-v2: acumula observaciones aceptadas consecutivas en ventanas sin solapamiento hasta alcanzar al menos30 s, sin exceder el menor de300 s y el filtro de continuidad. Cada enlace intermedio debe pertenecer a un segmento aceptado de3A; rechazo, duplicado temporal, salto o hueco vacía el acumulador y conserva el motivo del corte. Si el siguiente punto excede el presupuesto total, se conserva el prefijo corto sin clasificar y se inicia la siguiente ventana en el último punto. Los restos menores de30 s no se clasifican. Las ventanas consecutivas pueden compartir un punto límite, pero no duración. Cada ventana compara únicamente sus extremos, sin reconstruir el recorrido ni descartar idas y vueltas. Se conserva point_count, partición temporal por serie y la misma separación de permisos/organización/snapshot. Sin SQL, nuevas consultas remotas, APK o cambios de GPS nativo. Sigue experimental y pendiente de contraste físico.

Validación local: 96/96 pruebas de cálculo, API, UI y cobertura aprobadas, incluyendo capturas cada5 s, restos, puntos intermedios rechazados/simulados, duplicados, huecos, presupuesto de ventana, recorrido de retorno y partición temporal. Build Preview correcto. Publicación y consulta autenticada se registrarán a continuación.


2026-11-30 — Ajuste 4D v2 publicado como 8e34641 (Vercel success) y consulta owner verificada en Preview. Misma ventana histórica:387 puntos,383 aceptados,4 excluidos, aviso383 sin estado de simulación conocido y cuadrícula119 conservados. Nuevas112 ventanas:19 sin desplazamiento neto detectable,2 lentas,38 rápidas,43 no clasificables,10 insuficientes; son etiquetas heurísticas no validadas físicamente. Detalle muestra ventana30,01 s y resto9,97 s, fechas locales descendentes; paginación100→112 sin truncar cálculo, botón final desaparece. 96 pruebas relevantes y build aprobados. Solo lectura; sin SQL/APK/Producción. Evidencia GEOFIELD_MOVEMENT_STAGE4D_V2_WEB_PILOT_RESULT.json. Siguiente: contraste físico documentado con reposo y caminata conocidos; no inferir trabajo/asistencia.


2026-11-30 — Usuario difiere prueba física4D y pide continuar plan maestro. Se mantiene Fase4 parcial y se prepara5A: dos catálogos cerrados de categorías/subcategorías universales por organización, adecuados también para flotas. Auditoría viva metadata/RLS/grants/constraints/índices/triggers/RPC, sin contenido personal. Cero cambios a incidencias/RPC/historial existentes; tablas nuevas aún ausentes. 52 comprobaciones SQL locales PostgreSQL17 y 33 pruebas de regresión aprobadas. SQL exacto pendiente de autorización, SHA256 DEA7BCF6CF70E942C9E131F7A576C4199415232C711A93209D81FD6265E6B059. Sin SQL remoto, UI, APK, facturación ni Producción. Detalle GEOFIELD_INCIDENTS_STAGE5A_REVIEW.md.


2026-11-30 — Usuario autoriza SQL5A exacto únicamente en Preview mujwsfhkocsuuahlrssn. Hash DEA7BCF6CF70E942C9E131F7A576C4199415232C711A93209D81FD6265E6B059 comprobado; aplicada incidents_catalog_foundation_stage5a_preview /20261130095932. Dos tablas vacías, RLS activo, cero políticas y privilegios exclusivos postgres. Pasaron24 denegaciones reales SELECT/INSERT/UPDATE/DELETE para anon/authenticated/service_role en ambas tablas, en transacción revertida. Se preservan hashes de las6 funciones y constraints de incidents; conteos1 incidencia,1 evento y26.644 posiciones. Asesores WARN sin cambios; INFO RLS sin políticas54→56, esperado por las2 tablas cerradas. Sin seed, activación, API/escritores nuevos, UI, APK o Producción. 5A aplicada/verificada; siguiente5B API con auditoría/idempotencia antes de habilitar catálogos. Ver GEOFIELD_INCIDENTS_STAGE5A_APPLIED.json.


2026-11-30 — 5B preparada por solicitud del usuario: API /api/incident-catalog con contrato cerrado, actor verificado y revalidación SQL, read tracker activo y administración owner/admin. RPC nuevas propuestas, journal SHA256/replay y auditoría atómica before/after. Versiones/motivos obligatorios; código/padre inmutables; coherencia padre/hijo por bloqueo organizacional. 77 comprobaciones SQL locales incluidas carreras reales y rollback protegido,73 pruebas Node/API/regresión y build aprobados. SQL NO aplicado: SHA256 D415A429D77A73E3C68EEE8BA00152AF963AF138F37D8C8F99DCE90BEC33D64F. Tablas5A vacías,1 incidencia,1 evento antiguo,26.644 posiciones conservadas. Sin editor, APK, nuevas sesiones/usuarios, facturación o Producción. Endpoint devuelve catalog_not_ready hasta aprobación/aplicación. Ver GEOFIELD_INCIDENTS_STAGE5B_REVIEW.md.


2026-11-30 — SQL5B exacto autorizado y aplicado solo en Preview mujwsfhkocsuuahlrssn: incidents_catalog_api_stage5b_preview /20261130102441. SHA256 D415A429D77A73E3C68EEE8BA00152AF963AF138F37D8C8F99DCE90BEC33D64F. Cuatro tablas de catálogo/journal/eventos con RLS y sin acceso directo cliente/service_role; dos RPC EXECUTE solo service_role y helper invoker privado con search_path cerrado. Pasaron42 comprobaciones RPC/permisos reales dentro de transacción revertida: creación, replay idéntico, conflictos de payload/versión, coherencia padre/hijo, paginación y snapshots de auditoría, actor inválido,24 denegaciones de tabla y4 denegaciones RPC cliente. Catálogos/journal/auditoría finales en cero;1 incidencia,1 evento antiguo y26.644 posiciones conservados; hashes de6 funciones antiguas, settings y contenido de incidents iguales antes/después. Asesores WARN idénticos; INFO RLS sin políticas56→58 por las dos tablas cerradas nuevas, sin ampliar grants. Sin nuevas cuentas/sesiones Auth, seed, UI, APK ni Producción. Validado alcance SQL/RPC; API publicada498040c con73 pruebas locales y build, piloto HTTP autenticado/interfaz pendiente de5C. Evidencia GEOFIELD_INCIDENTS_STAGE5B_APPLIED.json.


2026-11-30 — 5C preparada: editor web owner/admin de categorías/subcategorías dentro de Incidencias, nombres ES/EN/FR, estado con motivo, versiones e historial antes/después. Reutiliza RPC5B, sin SQL nuevo ni sustitución del formulario/historial antiguo. Journal durable por cuenta/org para respuesta incierta, retry exacto tras recarga, exportación/archivo conservando; motor común extraído manteniendo DB/API de Jornadas. Pasaron99 pruebas relevantes y7 de repetición UI final, build y6 casos Chrome aislados con HTTP simulado/IndexedDB real; sin errores ni desbordes. Publicación/piloto autenticado pendientes de este registro. Sin APK, Auth nuevo, facturación ni Producción. Ver GEOFIELD_INCIDENTS_STAGE5C_REVIEW.md.


2026-11-30 — 5C publicada en Preview, runtime 4548e146b3fb8fefce8dd26e85a014fd121db8a7 y Vercel confirmado correcto. Piloto con sesión owner web existente de Test Limite Org: crear categoría/subcategoría PILOTO 5C de flotas, editar con motivo, errores rojos de requeridos/motivo y bloqueo del padre con hijo activo, desactivar hijo/padre y verificar persistencia tras recarga. Conciliación SQL de solo lectura: cinco operaciones y cinco eventos; categoría inactiva v3 y subcategoría inactiva v2, últimos after_state iguales a filas actuales. Hashes de incidencia/configuración iguales; una incidencia y un evento antiguo. Posiciones aumentaron de 26.644 a 30.411 durante el trabajo: no se afirma invariancia ni causa; el piloto no escribió GPS. Las filas de prueba se conservan inactivas con auditoría. 99 pruebas relevantes, repetición final UI 7/7 y seis casos visuales simulados aprobados; replay por respuesta perdida validado con HTTP simulado, distinto del piloto autenticado normal. Sin SQL nuevo, APK, usuarios/sesiones Auth nuevos ni Producción. Catálogos aún no vinculados a captura de incidencias nuevas. Evidencia GEOFIELD_INCIDENTS_STAGE5C_WEB_PILOT_RESULT.json.

2026-11-30 — Continuación solicitada tras 5C: preparada 5D-A, base cerrada de selección de catálogo por incidencia y snapshots de servidor. Tabla adicional sin modificar incidents/RPC/filas antiguas; trigger invoker privado, FK compuestas, versión/estado/padre validados, bloqueo compartido con editor 5B e inmutabilidad del historial. 36 comprobaciones PostgreSQL17 locales incluidas carrera real y rollback protegido, más 54 pruebas de regresión aprobadas. SQL NO aplicado: SHA256 17C1A22A92B8DF70B7C097B8AF27444717D2FB26C088727DD60D50B2AB458939. Tabla remota aún ausente; una incidencia/un evento antiguo y hashes incidents/settings preservados en baseline. Sin API/UI de captura nuevas, APK, Auth nuevo o Producción. Preparación para autorización concreta de SQL; siguientes API compatible/idempotente y selector/offline/piloto. Ver GEOFIELD_INCIDENTS_STAGE5DA_REVIEW.md.

2026-11-30 — SQL exacto 5D-A autorizado y aplicado solo en Preview mujwsfhkocsuuahlrssn como incidents_catalog_selection_stage5da_preview /20261130145908. SHA256 17C1A22A92B8DF70B7C097B8AF27444717D2FB26C088727DD60D50B2AB458939 verificado. Tabla vacía, RLS/cero políticas, tres FK compuestas e índices; trigger privado invoker, search_path cerrado y EXECUTE exclusivo postgres. Pasaron15 denegaciones reales de SELECT/INSERT/UPDATE/DELETE y función para anon/authenticated/service_role, en transacción revertida. Hashes de cuatro RPC existentes, contenido incidents y settings idénticos antes/después; una incidencia y un evento antiguo. Avisos WARN de seguridad iguales; INFO RLS sin políticas58→59 esperado por tabla cerrada. Se mantienen36 comprobaciones SQL locales y54 regresiones previas; no se afirma piloto HTTP5D. Sin seed/backfill, API/selector nuevo, APK, Auth nuevo ni Producción. Base5D-A aplicada/verificada; siguiente5D-B API compatible e idempotente antes de habilitar captura. Evidencia GEOFIELD_INCIDENTS_STAGE5DA_APPLIED.json.

2026-11-30 — Solicitada5D-B: API compatible de captura con catálogo preparada. POST create con catalog_selection y GET catalog=1 usan RPC nuevas; camino legacy intacto. Actor verificado, membresías/módulo, reutilización de validación GPS/geocerca/asignación, core+selección+journal atómicos y replay antes de consultar catálogo vigente. Snapshots históricos en lista/detalle/datos de informe; no selector ni CSV/UI nuevos. Paginación nueva recepción/ID descendentes corrige empates sin modificar lector antiguo. 52 controles PostgreSQL17 locales con fixtures sintéticos y carreras,92 pruebas API/cola/transporte y build aprobados. SQL NO aplicado: SHA256 6C38C6C643E540869B0477B8BB9B3145581E4147C2C5F861BC35C8654D9AF4B8. Cero selecciones remotas, una incidencia y hashes incidents/settings conservados; RPC5D-B ausentes en baseline. Publicación API preparada para devolver503 not_ready hasta instalación autorizada; piloto HTTP autenticado pendiente. Sin Auth nuevo, APK, GPS, facturación ni Producción. Ver GEOFIELD_INCIDENTS_STAGE5DB_REVIEW.md.

Cierre de preparación5D-B: runtime9a332184dd0956e766d334f3ed5679321d64d253 desplegado en Preview con Vercel success. HTTP real sin credenciales devuelve401 authentication_required, sin acceso a datos; no equivale a piloto autenticado. Prueba adicional real de concurrencia local entre configure legacy y captura valida orden de bloqueos y rechazo module_disabled después de esperar, sin deadlock. Total final52 controles SQL y92 pruebas Node/API/cola/transporte; build correcto. SQL definitivo NO aplicado, SHA2566C38C6C643E540869B0477B8BB9B3145581E4147C2C5F861BC35C8654D9AF4B8. Instalación pendiente de autorización exacta; no habilitar selector antes de verificar RPC remotas.

2026-11-30 — SQL5D-B exacto autorizado y aplicado exclusivamente en Supabase Preview mujwsfhkocsuuahlrssn: incidents_catalog_capture_stage5db_preview /20261130151634. SHA2566C38C6C643E540869B0477B8BB9B3145581E4147C2C5F861BC35C8654D9AF4B8 confirmado. Dos RPC públicas EXECUTE solo service_role; helper privado invoker, search_path cerrado; tabla5D-A sigue RLS/cero políticas/sin grants directos. Pasaron27 comprobaciones reales RPC/permisos en transacción revertida: creación atómica con selección, replay idéntico, conflicto de payload, renombrado/desactivación sin cambiar respuesta histórica, detalle, rechazo de categoría inactiva sin incidencia parcial, una selección/journal, cuatro denegaciones RPC cliente y quince denegaciones de tabla/helper. Fixtures sintéticos con manager/geocerca existentes, sin crear Auth; no quedaron filas nuevas. Una incidencia/un evento antiguo/cero selecciones finales; hashes incidents/settings y cuatro RPC antiguas intactos. Asesores seguridad idénticos antes/después. Conservadas52 pruebas SQL locales y92 API/cola/transporte previas; no se confunde RPC SQL con piloto HTTP autenticado ni prueba GPS física. API Preview ya publicada; SQL5D-B aplicado/verificado. Siguiente5D-C selector y piloto autenticado, no iniciado en este cierre. Sin APK ni Producción. Evidencia GEOFIELD_INCIDENTS_STAGE5DB_APPLIED.json.

2026-11-30 — Solicitada5D-C: selector web Preview de categorías/subcategorías activas, idiomas/fallback, paginación explícita y snapshots históricos en lista/detalle. Caches por cuenta/org/padre; cola conserva selección/versiones originales, errores definitivos pausados con reintento/exportación/archivo sin borrar datos. Clientes nativos/legacy conservan flujo previo. 131 pruebas relevantes y seis casos visuales aislados aprobados; build correcto. Sin SQL nuevo ni APK. Piloto autenticado pendiente: sesión GeoField localizada, herramienta detuvo clics por actividad manual. No confundir simulación con piloto real. Ver GEOFIELD_INCIDENTS_STAGE5DC_REVIEW.md.

2026-11-30 — 5D-C publicada en Preview, runtime d20d515b30a7767fa78549c4cb6c7c550b745b0f; Vercel success. Piloto con sesión owner existente de Test Limite Org y autorización expresa de ubicación del navegador: categoría/subcategoría PILOTO creadas vía UI, selección de ambas, captura única, pendiente local y confirmación, detalle persistido, cierre con motivo, renombrado auditado y desactivación hijo/padre. Conciliación final de solo lectura: dos incidencias totales (una legacy intacta y una piloto cerrada v2), tres eventos totales, una selección con categoría/hijo originales v1/v1, una observación piloto. Catálogo: diez operaciones/diez eventos totales (incremento5), raíz inactiva v3 y subcategoría inactiva v2. Hash de incidencia legacy ba2b5930c475fb16d17c9a630872a47f y settings4414ebbf42467ec9e970265d52e75261 conservados. No se exportan coordenadas al informe. La lectura final opcional de Chrome no se ejecutó por límite de revisión automática; estado final comprobado en Supabase. 131 pruebas relevantes,12 de repetición final del selector, seis vistas simuladas y build correctos. Sin SQL nuevo, APK, Auth nuevo ni Producción. Validado alcance selector/captura web; CSV/mapa/estadísticas universales y Android siguen fuera de esta entrega. Evidencia GEOFIELD_INCIDENTS_STAGE5DC_WEB_PILOT_RESULT.json.

2026-11-30 - 5E implementada: lectura catalog=1 en reportes y detalle web Preview; filtros por IDs de categoria/subcategoria separados de categorias anteriores, nombres historicos en tabla/mapa/detalle y CSV con procedencia, IDs, codigos, versiones y traducciones originales. 75 pruebas distintas aprobadas (73 logica/API y 2 UI), 11 repetidas al final; build correcto. Seis vistas simuladas ES/EN/FR escritorio/movil, sin errores JS ni desbordamiento global. Corregida codificacion UTF-8 tras rechazo del primer build Vercel. Sin SQL, datos remotos, APK ni Produccion; piloto autenticado especifico de 5E pendiente.

Publicacion 5E confirmada: runtime cbf14a02fd0c486fb649fb70a9f11d142685e505, Vercel success. Piloto autenticado pendiente; no se crearon incidencias ni se solicito GPS en esta entrega.

2026-11-30 - Piloto web 5E autenticado validado con owner existente de Test Limite Org: dos incidencias completas, una de catalogo cerrada y una anterior detectada; filtros separados por categoria/subcategoria, limpiar restituye dos, marcador/detalle con nombres historicos. CSV real descargado y analizado: una fila filtrada, IDs exactos, versiones 1/1, nombres originales conservados tras renombrado/desactivacion. Evento de descarga agoto espera pero archivo verificado y UI final completada mediante Chrome nativo. Sin incidencias nuevas, GPS, Auth nuevo, SQL ni Produccion. Ver GEOFIELD_INCIDENTS_STAGE5E_WEB_PILOT_RESULT.json.

2026-11-30 - Preparada 5F-A prioridad y responsable: SQL/RPC aditivas, estado de gestion independiente de severity/autor/incidents.version, persona vigente de la misma org sin exigir login, nombres historicos, motivo obligatorio, dos versiones esperadas, idempotencia y auditoria inmutable. 87 comprobaciones locales PostgreSQL17 sin red aprobadas, incluidas concurrencia y paginacion de 105 eventos. Preview inspeccionado solo lectura: dos incidencias y tres eventos legacy intactos, nueva tabla ausente. SQL NO aplicado; requiere autorizacion concreta. Endpoint/interfaz pendientes de 5F-B/5F-C. SHA256 B4CB71092E26F97BC325EADBF316115D6EE66E7F25782B14E6424E0CE1A1E98B. Ver GEOFIELD_INCIDENTS_STAGE5FA_REVIEW.md.

2026-11-30 - SQL 5F-A autorizado y aplicado exclusivamente en Preview mujwsfhkocsuuahlrssn, migracion 20261130163004. Hash exacto B4CB71092E26F97BC325EADBF316115D6EE66E7F25782B14E6424E0CE1A1E98B. Tres tablas cerradas con RLS y tres RPC solo service_role verificadas. Lecturas de dos incidencias existentes devuelven prioridad Sin definir/sin responsable/version0; directorio minimo y rechazo de actor no autorizado comprobados. Cero filas nuevas de gestion/eventos/journal. Dos incidencias, tres eventos previos y una seleccion conservados; hashes de datos/settings y seis RPC legacy intactos. Asesores seguridad seis hallazgos antes/despues, cero advertencias nuevas. 87 pruebas locales previas conservadas; no se presenta como piloto HTTP. Siguiente 5F-B API, despues 5F-C interfaz. Sin APK ni Produccion. Evidencia GEOFIELD_INCIDENTS_STAGE5FA_APPLIED.json.

2026-11-30 - 5F-B API prioridad/responsable publicada exclusivamente en Preview, runtime8082e15a5c9dafa3c7e29360a97eb07081dfd74d; Vercel success. Ruta/api/incident-triage sobre funcion existente, sesion web/runtime verificada, directorio y escritura solo gestores web, actor derivado de sesion, versiones y operacion preservadas, errores seguros y limites. 238 pruebas API/regresion y build aprobados. HTTP real:401 sin sesion para lectura/escritura y403 con token invalido para directorio. Cero filas gestion/eventos/journal, dos incidencias y hashes intactos. Sin SQL nuevo, UI, APK ni Produccion. Piloto autenticado de escritura pendiente con5F-C. Ver GEOFIELD_INCIDENTS_STAGE5FB_REVIEW.md.

2026-11-30 - 5F-C interfaz de prioridad/responsable publicada y piloto web autenticado validado en Preview; runtime54e7adce77b641635724593eeae7be9d84601378, Vercel success. Motivo rojo obligatorio, lectura/escritura segun permisos, comandos locales por cuenta/org/incidencia con UUID/versiones inmutables, reintento/exportacion/archivo. 117 pruebas, seis vistas simuladas ES/EN/FR escritorio/movil y build2584 modulos correctos. Piloto owner existente: incidencia legacy abierta Alta/P M v1, persistencia tras recarga, regreso explicito a Sin definir/sin responsable v2; dos eventos/dos operaciones sin duplicados. Una fila gestion y datos legacy/settings intactos por hash; sin nuevas incidencias/GPS/Auth/SQL/APK ni Produccion. No se anaden filtros/columnas de prioridad a reportes masivos o CSV en esta entrega. Ver GEOFIELD_INCIDENTS_STAGE5FC_WEB_PILOT_RESULT.json.

2026-11-30 - Preparada5F-D-A para incluir prioridad/responsable en mapa/filtros/CSV mediante lectura por lotes, sin una consulta por incidencia. Nueva RPC manager-only e indice de cursor; pagina100 con candidato101 y cursor exclusivo recepcion/UUID descendente. Nombres historicos y gestion ausente virtual version0, sin backfill. 37 pruebas PostgreSQL17 locales aisladas,207 incidencias sinteticas y205 empates de timestamp; permisos, paginacion, hash/RPC anteriores y rollback con datos conservados. SQL NO aplicado, SHA256 421FF07769FB19F965FD1C7726A18EFD57D18C49B26A38CCF1CC6E5005EEC9C4. Preview lector ausente, dos incidencias y gestion1/eventos2/operaciones2 intactos. API/interfaz de reportes siguen pendientes de aplicar/verificar la base autorizada. Sin APK ni Produccion.

2026-11-30 - SQL5F-D-A exacto autorizado y aplicado exclusivamente en Supabase Preview mujwsfhkocsuuahlrssn, migracion20261130170554. Lector manager-only e indice DESC comprobados; lectura real de dos incidencias con snapshots de catalogo, gestion explicita v2 y virtual v0. Cursor final/infinito y rechazo de tracker/actor no autorizado verificados. Conteos y hashes de incidentes/gestion/eventos/journal y funciones previas intactos. Asesores6 antes/despues, cero advertencias nuevas;37 pruebas locales previas conservadas. API/interfaz de reportes pendiente5F-D-B, sin APK ni Produccion. Evidencia GEOFIELD_INCIDENTS_STAGE5FDA_APPLIED.json.

2026-11-30 - 5F-D-B API, mapa, filtros y CSV publicados exclusivamente en Preview; runtime0b3232849fc0c0389f10a97e052111ef38152f11, Vercel success. Lectura por lotes manager-only con cursor preciso, validación completa y exportación bloqueada ante error/página incompleta. Prioridad/responsable históricos y versiones en tabla/popup/detalle/CSV, hora local más UTC. 237 pruebas, seis vistas simuladas ES/EN/FR escritorio/móvil y build2586 módulos aprobados. Piloto owner existente de Test Limite Org de solo lectura:2 filas v0/v2, filtros combinados, cero resultados bloquea CSV, detalle v0, descarga CSV real analizada con2 filas y snapshots intactos. Conteos y hashes de incidencias/gestión conservados. Sin SQL nuevo, GPS, Auth nuevo, APK ni Producción. Fase5 sigue parcial. Ver GEOFIELD_INCIDENTS_STAGE5FDB_REVIEW.md y GEOFIELD_INCIDENTS_STAGE5FDB_WEB_PILOT_RESULT.json.

2026-11-30 - Preparada5G-A base cerrada de acciones correctivas: tres tablas nuevas, responsable histórico, plazo UTC/zona, estados/versiones independientes, historial y journal inmutables, RLS/sin grants ni RPC pública.106 comprobaciones PostgreSQL17 aislado sin red aprobadas; núcleo/evidencias y hashes de RPC/datos previos conservados. Preview inspeccionado solo lectura: tablas propuestas ausentes, incidencias2 y gestión1/eventos2/operaciones2 intactos. SQL NO aplicado; requiere autorización exacta. SHA2565C1500C9A38EA549625214FD031A2F875FEC08B309E5D19207B78CFDD59E57DD. API con auditoría/idempotencia atómicas e interfaz pendientes5G-B/5G-C. Sin APK ni Producción. Ver GEOFIELD_INCIDENTS_STAGE5GA_REVIEW.md.

2026-11-30 - SQL5G-A exacto autorizado y aplicado solo en Supabase Preview mujwsfhkocsuuahlrssn, migración20261130173619. Tres tablas vacías con RLS/sin grants y dos funciones privadas invoker verificadas;36 denegaciones reales SELECT/INSERT/UPDATE/DELETE en transacción revertida. Hashes de datos incidents/triage y funciones públicas intactos; dos incidencias conservadas. WARN de asesores sin cambios; INFO RLS sin políticas62→65 esperado.106 pruebas locales previas conservadas. Sin API/UI nueva, APK ni Producción. Base5G-A aplicada/verificada; siguiente5G-B RPC/API atómica con permisos, auditoría e idempotencia. Ver GEOFIELD_INCIDENTS_STAGE5GA_APPLIED.json.

2026-11-30 - Preparada5G-B RPC/API de acciones correctivas: gestor web verificado, dos versiones esperadas, motivo, bloqueo consistente, action/event/journal atómicos y replay por org/actor/operación; lecturas e historial100 con cursores exclusivos.55 comprobaciones PostgreSQL17 aislado sin red y270 pruebas API/regresión aprobadas; build2586 módulos correcto. SQL NO aplicado, SHA25646651C078A5EB010BCE8F190015DAC7F0B0001BC5C0A4F6F222BB1BA92968D90; requiere autorización exacta. Preview solo lectura conserva tablas5G-A en cero, dos incidencias y hashes de incidencias/triage/RPC previos intactos. Runtime375617ddbc2ac846142409cbdce3c1d077c05542 enviado a Preview; publicación/HTTP pendientes de confirmar al preparar este registro. Interfaz/piloto autenticado pendientes5G-C; sin APK ni Producción. Ver GEOFIELD_INCIDENTS_STAGE5GB_REVIEW.md.

Cierre de preparación5G-B: runtime375617ddbc2ac846142409cbdce3c1d077c05542 publicado exclusivamente en Preview con Vercel success. Tres comprobaciones HTTP sin credenciales aprobadas GET/POST401 y DELETE405. Conciliación remota solo lectura posterior: RPC5G-B ausentes, acciones/eventos/operaciones cero, dos incidencias y hashes incidents/triage/funciones públicas intactos.55 controles SQL locales,270 API/regresión y build2586 módulos aprobados. SQL exacto NO aplicado; pendiente de autorización concreta. Interfaz y piloto autenticado5G-C no iniciados. Sin APK ni Producción.

2026-11-30 - SQL5G-B exacto autorizado y aplicado exclusivamente en Preview mujwsfhkocsuuahlrssn, migración 20261130175456. Tres RPC solo service_role y tablas cerradas verificadas;18 comprobaciones RPC reales en transacción revertida aprobadas, incluidos replay, conflictos, auditoría y permisos. Acciones/eventos/operaciones cero, dos incidencias y hashes incidents/triage/funciones previas intactos. Asesores sin cambios, cero hallazgos nuevos.55 pruebas SQL locales y270 API/regresión previas conservadas. API Preview instalada/publicada; siguiente5G-C interfaz y piloto autenticado. Sin APK ni Producción. Evidencia GEOFIELD_INCIDENTS_STAGE5GB_APPLIED.json.

2026-11-30 - 5G-C interfaz y piloto web autenticado completados en Preview, runtime10db0cf y ajuste finalebcd2055190adc3a8794c66f982d53306c798ea2, Vercel success. Acciones correctivas owner/admin, estados/versiones, responsable histórico, plazo local/zona, auditoría y comando durable por cuenta/org/incidencia con retry/exportación/archivo.294 pruebas de regresión,18 focalizadas finales, seis vistas simuladas y build2590 aprobados. Piloto owner existente Test Limite Org: acción creada/editada/iniciada/completada v4 y segunda cancelada v2, explicación requerida roja, vencimiento2dic12:00 America/Guayaquil conservado tras recarga, terminales sin edición, cero pendientes/alertas finales. Ajustado onInputCapture de datetime-local tras detectar primer plazo null; edición explícita v2 verificada. Conciliación2 acciones/6 eventos/6 operaciones, after_state y journal coherentes, hashes incidentes/triage/RPC anteriores intactos. Sin SQL nuevo, GPS, fotos, APK, Auth nuevo ni Producción. Replay perdido probado en simulación, no inducido en piloto real. Fase5 continúa parcial. Ver GEOFIELD_INCIDENTS_STAGE5GC_WEB_PILOT_RESULT.json.

2026-11-30 - Preparada5H concentración de incidencias: vista alternativa de conteos absolutos por cuadrícula50/100/250m nominales, mismo conjunto filtrado completo5F-D-B, sin consultas adicionales ni ponderaciones. Reutiliza origen fijo/proyección equivalente esférica de cobertura; informa coordenadas inválidas y fuera del mapa, sin calcular área afectada ni inferir ausencia en celdas vacías. CSV agregado íntegro con conteos, límites, filtros y marcas UTC de lectura; tabla50 no limita cálculo/exportación.83 pruebas y seis vistas simuladas ES/EN/FR escritorio/móvil aprobadas; seis CSV con2 filas/suma11 analizados, build2592 módulos correcto. Runtime004a988ea55b73068dfc5eb9c3c2af2ac6e20242 enviado a Preview; publicación/piloto de lectura pendientes de confirmar. Sin SQL/API/APK/Producción. Fase5 parcial. Ver GEOFIELD_INCIDENTS_STAGE5H_REVIEW.md.

Cierre5H: runtime004a988ea55b73068dfc5eb9c3c2af2ac6e20242 publicado exclusivamente en Preview con Vercel success. Piloto owner existente Test Limite Org de solo lectura:2 incidencias/2 celdas100m, cambio250m, filtro catálogo1/1, prioridad Alta0 con CSV bloqueado, limpiar2. Descarga CSV real analizada con2 filas/suma2/tamaño250 y marcas UTC/filtros. Conteos y hashes incidents/triage/acciones intactos; acciones2/eventos6/operaciones6 previas conservadas.83 pruebas, seis vistas simuladas y seis CSV locales aprobados; build2592 correcto. Sin SQL/API/APK/GPS/Auth nuevo ni Producción. Fase5 parcial. Ver GEOFIELD_INCIDENTS_STAGE5H_WEB_PILOT_RESULT.json.

2026-11-30 - Preparada5I-A base cerrada de formularios por tipo de incidencia: vinculos categoria/subcategoria a versiones existentes publicadas, identidad/hash inmutables, revision, integridad entre organizaciones y padres, unicidad por ambito, RLS sin acceso directo y rollback que conserva historial.54 comprobaciones PostgreSQL17 aisladas sin red aprobadas. Preview inspeccionado solo lectura: tabla ausente,2 incidencias y8 respuestas con hashes intactos. SQL NO aplicado; requiere autorizacion exacta. SHA256 809CBD83539A0C9E0E43370D4209AEE8F41351362750B855BEAE3BE71A2371C0. API/auditoria/idempotencia/captura/interfaz pendientes; sin APK ni Produccion. Ver GEOFIELD_INCIDENTS_STAGE5IA_REVIEW.md.

2026-11-30 - SQL5I-A exacto autorizado y aplicado exclusivamente en Preview mujwsfhkocsuuahlrssn, migracion20261130184353. SHA256 809cbd83539a0c9e0e43370d4209aee8f41351362750b855beae3be71a2371c0. Tabla nueva vacia con RLS/cero politicas, siete indices y trigger invoker privado; cero privilegios directos o acceso al esquema/funcion para anon/authenticated/service_role. Dos incidencias y ocho respuestas conservadas por hash, funciones publicas sin cambios. Asesores: seis grupos antes/despues, cero WARN/ERROR nuevos; INFO esperado RLS sin politicas para tabla cerrada.54 pruebas SQL locales previas aprobadas. API/interfaz/captura pendientes5I-B; sin APK ni Produccion. Evidencia GEOFIELD_INCIDENTS_STAGE5IA_APPLIED.json.

2026-11-30 - Preparada5I-B API de configuracion de formularios de incidencias, runtimee2df61bf8d23b91a10cc13db8a1d777ec459365b publicado exclusivamente en Preview con Vercel success. Gestores web verificados; comandos con revision esperada, motivo, auditoria antes/despues y journal idempotente; tablas cerradas/RPC service-only.55 comprobaciones PostgreSQL17 sin red y372 pruebas API/regresion aprobadas, build2592 correcto. HTTP real GET/POST401 y DELETE405 sin credenciales. SQL exacto NO aplicado, SHA256 5be06b6af0fc574b493803e792c1ac9781aa06220d5d221f79584d7ea5be3701; nuevas tablas/RPC ausentes, vinculos0, dos incidencias y ocho respuestas con hashes intactos. Piloto autenticado/interfaz pendientes5I-C; sin APK ni Produccion. Ver GEOFIELD_INCIDENTS_STAGE5IB_REVIEW.md.

2026-11-30 - SQL5I-B exacto autorizado y aplicado exclusivamente en Preview mujwsfhkocsuuahlrssn, migracion20261130190241. SHA256 5be06b6af0fc574b493803e792c1ac9781aa06220d5d221f79584d7ea5be3701. Dos tablas RLS cerradas y dos RPC service-only verificadas. Prueba RPC real en transaccion revertida: creacion, replay, conflictos de operacion/revision, no-op, lectura/listado, auditoria antes/despues, actor no autorizado e inmutabilidad aprobados; vinculos/eventos/operaciones cero al finalizar. Dos incidencias y ocho respuestas con hashes intactos; funciones publicas anteriores sin cambios. Cero advertencias nuevas de seguridad, solo dos INFO esperados por RLS sin politicas en tablas cerradas.55 pruebas SQL locales y372 API/regresion previas conservadas. API Preview publicada; interfaz/piloto HTTP autenticado pendientes5I-C. Sin APK ni Produccion. Evidencia GEOFIELD_INCIDENTS_STAGE5IB_APPLIED.json.

2026-11-30 - 5I-C interfaz y piloto autenticado completados exclusivamente en Preview, runtime9f351ce872846908e647ead3e5c5ca4f2cda44c5 con Vercel success. Panel gestores web ES/EN/FR: categoria/subcategoria, formulario/version publicada, motivo rojo obligatorio, activacion/desactivacion, historial local y comando durable por cuenta/org con retry/export/archivo.147 pruebas y9 focalizadas finales aprobadas, seis vistas simuladas escritorio/movil sin errores ni desbordamientos, build2596 correcto. Piloto owner existente Test Limite Org: categoria nueva PILOTO5I-C conservada, vinculo c8bd1278-a449-4964-a1c5-c511989517c1 creado/desactivado/reactivado v3 sobre formulario version3; persistencia tras recarga, antes/despues/motivos/actor/hora local y cero pendientes finales. Conciliacion1 vinculo/3 eventos/3 operaciones, auditoria y journal coherentes. Dos incidencias/ocho respuestas y hashes incidents/responses/triage/acciones intactos. Respuesta perdida validada solo en simulacion. Sin SQL nuevo/GPS/fotos/APK/Auth nuevo/Produccion. Captura de respuestas por incidencia pendiente, Fase5 parcial. Ver GEOFIELD_INCIDENTS_STAGE5IC_WEB_PILOT_RESULT.json.

2026-11-30 - Preparada5I-D-A base cerrada de respuestas versionadas por incidencia. Tabla aditiva con RLS/cero privilegios y trigger privado invoker; congela vinculo/revision/clasificacion original/version/hash, separa captura declarada y recepcion del servidor, impide UPDATE/DELETE y duplicar UUID de operacion por org/actor. Resolucion subcategoria exacta antes de categoria raiz; bloqueos compartidos con catalogo/configuracion, sin reclasificacion legacy.68 comprobaciones PostgreSQL17 aislado sin red aprobadas, incluidos cambio de version, inmutabilidad, unicidad concurrente y rollback guardado. Conciliacion Preview solo lectura: tabla ausente,2 incidencias/8 respuestas de orden/1 vinculo/3 eventos/3 operaciones y hashes previos intactos. SQL NO aplicado; SHA256 85832d578757d97993efa545e6eb694a90152d93da2e98ece84d9d80aa382257. Validacion de preguntas/permisos de captura/replay/API/interfaz pendientes5I-D-B y posteriores. Sin APK ni Produccion. Ver GEOFIELD_INCIDENTS_STAGE5IDA_REVIEW.md.

2026-11-30 - SQL5I-D-A exacto autorizado y aplicado exclusivamente en Preview mujwsfhkocsuuahlrssn, migracion20261130201130. SHA256 85832d578757d97993efa545e6eb694a90152d93da2e98ece84d9d80aa382257. Tabla de respuestas vacia con RLS/cero politicas, siete indices, cuatro FKs y trigger privado invoker/search_path vacio verificados.21 privilegios y ejecucion del trigger denegados; seis intentos reales de lectura/insercion anon/authenticated/service_role rechazados sin filas nuevas.2 incidencias/8 respuestas de orden/1 vinculo/3 eventos/3 operaciones y hashes incidents/order_responses/bindings/funciones publicas intactos. Cero advertencias nuevas; un INFO esperado de RLS sin politicas para tabla cerrada.68 comprobaciones locales previas conservadas. Captura aun no habilitada; siguiente5I-D-B API con validacion de preguntas/permisos/idempotencia. Sin APK ni Produccion. Evidencia GEOFIELD_INCIDENTS_STAGE5IDA_APPLIED.json.

2026-11-30 - Preparada5I-D-B API web de captura de formularios por incidencia, runtime4e2ac0ea15dbaf1735e86214df7dc26a3b70a57d publicado exclusivamente en Preview con Vercel success. Gestores o tracker autor de incidencia; contexto/version esperados, validacion compartida de preguntas/condiciones/unidades/fechas, replay antes de catalogo vigente, journal inmutable y transaccion respuesta+journal.53 pruebas PostgreSQL17 locales y281 API/regresion aprobadas, build2596 correcto. HTTP real GET/POST401 y DELETE405 sin credenciales. Respuestas incidencias0, journal/RPC nuevos ausentes, hashes incidents/order_responses/bindings/funciones previas intactos. SQL NO aplicado; SHA256 d7cab23265b2975a7ff375858c9540ba69d31c3bf7be8fed570c5f915d96f2b9. Fotos no respaldadas rechazadas, interfaz/piloto autenticado/offline/Android pendientes. Sin APK ni Produccion. Ver GEOFIELD_INCIDENTS_STAGE5IDB_REVIEW.md.

2026-11-30 - SQL5I-D-B exacto autorizado y aplicado exclusivamente en Preview mujwsfhkocsuuahlrssn, migracion20261130203113. SHA256 d7cab23265b2975a7ff375858c9540ba69d31c3bf7be8fed570c5f915d96f2b9. Journal RLS cerrado y cuatro RPC service-only con configuracion segura verificados; cero privilegios directos o ejecucion privada. Respuesta temporal validada con motor compartido y RPC reales como service_role para tracker autor: preparar/guardar/replay/conflicto/listado gestor/detalle/actor no autorizado/journal coherente/recuperacion tras cierre y desactivacion/inmutabilidad aprobados en transaccion revertida. Respuestas y operaciones0 al finalizar; incidencias2/respuestas de orden8/vinculos1 con hashes previos y funciones anteriores intactos. Cero advertencias nuevas; INFO esperado de RLS sin politicas en journal cerrado.53 pruebas SQL locales y281 API/regresion previas conservadas. API Preview publicada y base disponible; interfaz/piloto HTTP autenticado de captura pendientes5I-D-C. Fotos de formulario sin soporte de Storage aun rechazadas. Sin APK/Auth nuevo/GPS ni Produccion. Ver GEOFIELD_INCIDENTS_STAGE5IDB_APPLIED.json.


2026-11-30 — 5I-D-C implementado: captura web, validación por pregunta, historial original, hora local y journal idempotente. Sin SQL nuevo. Publicación/piloto autenticado en curso; fotos/offline/Android de incidencias aún pendientes.

2026-11-30 — 5I-D-C completado en Preview: Vercel success, piloto owner autenticado con ubicación Chrome autorizada, 3 errores obligatorios, una respuesta version1 con 0/false, histórico readonly persistente tras recarga y hora local. DB: una respuesta/una operación; incidencia piloto versión1, respuestas de órdenes8. 141 pruebas y seis simulaciones visuales aprobadas. Sin SQL nuevo/APK/Producción. Fotos/offline/Android de captura de formularios de incidencias pendientes. Evidencia GEOFIELD_INCIDENTS_STAGE5IDC_PILOT_RESULT.json.

2026-11-30 — Preparada 5I-E-A base cerrada de fotos de formularios de incidencias: tabla RLS sin políticas ni grants directos, manifiesto de respuesta original/autor, identidad inmutable, reserved→ready una vez, bucket privado JPG/PNG 2MiB sin políticas cliente y rollback solo vacío. 74 comprobaciones PostgreSQL17 local sin red aprobadas. Baseline Preview solo lectura: incidencias3/respuestas1/operaciones1/vínculos2/fotos órdenes6; tabla/bucket nuevos ausentes. SHA256 e220b7d5c54143c0e92477b0fd7d821bb43c707d8d2c57605582cb4558bdd6e5. SQL NO aplicado; autorización concreta pendiente. API/UI siguen rechazando fotos; bytes/hash, URLs, offline y Android pendientes. Sin Producción. Ver GEOFIELD_INCIDENTS_STAGE5IEA_REVIEW.md.

2026-11-30 — SQL5I-E-A exacto autorizado y aplicado en Supabase Preview mujwsfhkocsuuahlrssn, migración20261130210442; SHA256e220b7d5c54143c0e92477b0fd7d821bb43c707d8d2c57605582cb4558bdd6e5. Tabla de fotos RLS cerrada y bucket privado JPG/PNG2MiB verificados, cero políticas/grants directos y nueve accesos reales denegados. Tabla/bucket vacíos, hashes de incidencias/respuestas/vínculos/fotos órdenes/funciones públicas intactos; advisors sin novedades. 74 pruebas locales previas. Fotos aún no habilitadas; siguiente5I-E-B reserva/confirmación/API privada. Sin APK/Producción. Ver GEOFIELD_INCIDENTS_STAGE5IEA_APPLIED.json.

2026-11-30 — Preparada 5I-E-B API web privada de fotos: reserve/upload/confirm idempotentes, verificación tamaño/firma/SHA256 tras descarga, upsert=false, lectura autorizada y URL120s, límites/timeout y recuperación de reserva existente tras cierre/desactivación. Nueva tabla journal cerrada y tres RPC service-only en SQL revisable; capacidad photo activada solo al aplicar SQL. 61 comprobaciones PostgreSQL17 local sin red y205 API/regresiones aprobadas; build2600 correcto. SQL NO aplicado, SHA256 d02bb2c3e31e2ac5190d1db5c864872d1f74314817a2ab9dd7e6aae2fcb70f94. UI/piloto Storage real/offline/Android pendientes. Sin Producción. Ver GEOFIELD_INCIDENTS_STAGE5IEB_REVIEW.md.

2026-11-30 — 5I-E-B API publicada únicamente en Preview, runtime2fafef6b67dd185584b59327507ffda0c635ffe2, Vercel success. 205 pruebas API/regresión,61 SQL aisladas y build2600 aprobados. HTTP real GET/POST401 sin sesión, DELETE405. SQL NO aplicado; SHA256d02bb2c3e31e2ac5190d1db5c864872d1f74314817a2ab9dd7e6aae2fcb70f94. Sin subida real/GPS/APK/Producción. Autorización concreta del SQL pendiente; después5I-E-C interfaz/piloto. Evidencia GEOFIELD_INCIDENTS_STAGE5IEB_REVIEW_RESULT.json.

2026-11-30 — SQL5I-E-B exacto autorizado y aplicado exclusivamente en Supabase Preview mujwsfhkocsuuahlrssn, migración20261130212501. SHA256d02bb2c3e31e2ac5190d1db5c864872d1f74314817a2ab9dd7e6aae2fcb70f94. Journal RLS cerrado, tres RPC service-only2s/15s UTC y helpers privados cerrados; photos_supported=true.12 comprobaciones remotas en transacción revertida aprobadas, fotos/operaciones/objetos0 al terminar. Hashes incidencias/respuestas/vínculos/funciones públicas previas intactos; advisor sin novedades.61 SQL locales y205 API/regresión previas. API/base disponibles; siguiente5I-E-C interfaz y piloto autenticado de fotos. Sin subida real/GPS/APK/Producción. Evidencia GEOFIELD_INCIDENTS_STAGE5IEB_APPLIED.json.

2026-11-30 — 5I-E-C interfaz de fotos implementada: captura JPG/PNG2MiB, journal atómico con bytes/IDs estables, retry/export/archivo, aviso de respuesta confirmada con fotos pendientes, histórico y apertura privada bajo acción.208 pruebas y seis vistas simuladas aprobadas. Sin SQL nuevo; publicación y piloto autenticado real en curso. Offline/Android pendientes.

2026-11-30 — 5I-E-C completado en Preview, runtime ba08333 publicado con Vercel success. Piloto autenticado owner en Test Limite Org: formulario piloto_5iec_fotos_20261130 v1, foto requerida, error por ausencia verificado, PNG sintético 987 bytes confirmado y visible mediante URL privada también tras recarga. Conciliación: 2 respuestas/2 operaciones, 1 foto ready/1 operación/1 objeto privado, sin duplicados. Incidencias y respuesta histórica previas y fotos de órdenes conservan sus hashes. Vínculo anterior inactivo revisión2 y nuevo activo revisión1 con historial conservado.208 pruebas,6 vistas simuladas y build2602 aprobados. Sin SQL nuevo, GPS nuevo, APK ni Producción. Offline/Android pendientes; pérdida HTTP probada solo en simulación. Evidencia GEOFIELD_INCIDENTS_STAGE5IEC_PILOT_RESULT.json.

2026-11-30 — 5I-E-D-A base local implementada: preparación autenticada y caché aislada por org/usuario/incidencia con plazo7d; queueOffline conserva contexto, revisión, bytes/SHA256 e IDs estables sin red; reintento existente sin rebase, conflictos403/409 preservados. Corregida limpieza logout: mantiene pendientes/archivos de respuestas y retira preparaciones.229 pruebas aprobadas (226 regresión/base y3 limpieza real), build2603. Sin SQL ni cambios remotos/APK/Producción. No expuesto aún en interfaz; siguiente5I-E-D-B controles y shell de arranque offline, después piloto web y Android por separado. Ver GEOFIELD_INCIDENTS_STAGE5IEDA_REVIEW.md.

2026-11-30 — 5I-E-D-B interfaz web y página descargada /incident-responses-offline.html implementadas en Preview. Preparación autenticada después de verificar caché, identidad org/usuario, guardado local de foto+0/false, contador/exportación y reintento desde sesión web; cierre/cambio de cuenta despeja identidad. Worker v4 y manifiesto transitivo estático, sin cachear API/evidencias/URLs privadas.250 pruebas aprobadas, build2609 limpio y6 escenarios Chrome aislado ES/EN/FR escritorio/móvil,12 capturas revisadas: cierre/reapertura offline, un reinicio de navegador con servidor local apagado y reconexión sin duplicados con API sintética. Sin SQL/GPS/APK/Producción. Piloto web autenticado offline pendiente; no ejecutado. Ver GEOFIELD_INCIDENTS_STAGE5IEDB_REVIEW.md.

2026-11-30 — 5I-E-D-C piloto web autenticado completado en Preview: PNG sintético guardado Offline, mismo pendiente conservado tras cerrar/reabrir, un reintento confirmó respuesta y foto; imagen privada 256x144 abierta después de recarga. Conciliación: 3 respuestas/3 operaciones, 2 fotos/2 operaciones/2 objetos, una sola respuesta piloto; hashes de incidencias y primera respuesta intactos. Sin SQL/GPS/APK/Producción. Android pendiente. Alcance de reapertura detallado en GEOFIELD_INCIDENTS_STAGE5IEDC_REVIEW.md.

2026-11-30 — 5I-E-D-D-A API preparada para Android: runtime verificado por identidad/membresías existentes, pista de usuario, marcador estricto y rechazo de gestor runtime antes de RPC/Storage. 237 pruebas aprobadas. Sin SQL ni datos remotos nuevos. Clientes/UI Android continúan cerrados; puente, APK y piloto físico pendientes. Ver GEOFIELD_INCIDENTS_STAGE5IEDDA_REVIEW.md.

2026-11-30 — 5I-E-D-D-B candidata Android Preview v25 preparada: puente de respuestas/fotos con rutas fijas e identidad nativa, panel tracker y menú de apertura offline, journal/fotos/IDs originales y guardado por cuenta. 283 pruebas web y84 Android aprobadas; build2610 y APK firmada correctos, mismo certificado de v24. Sin SQL ni cambios GPS/Producción. No instalada: actualización conservando datos y piloto físico pendientes. Ver GEOFIELD_INCIDENTS_STAGE5IEDDB_REVIEW.md.

2026-11-30 — Instalada candidata5I-E-D-D-B en TECNO: Preview v24→v25 mediante adb install -r Success. Firma instalada/candidata idéntica, fecha primera instalación conservada. Dos bases quick_check ok; cero IDs GPS previos ausentes. 97 archivos WebView/preferencias conservados sin cambios;16 IndexedDB/Local Storage idénticos. No se abrió automáticamente la app. Piloto funcional de incidencias offline pendiente. Evidencia GEOFIELD_INCIDENTS_STAGE5IEDDB_DEVICE_RESULT.json.

2026-11-30 — Corrección de emparejamiento ante invalid_auth: TrackerInviteStart deja de escanear tokens sb-* de otros proyectos y usa la sesión del cliente Supabase configurado. Un 401 permite una sola renovación y reintento del mismo código; cambio de usuario, error de red y otros rechazos no se reenvían.58 pruebas aprobadas, build2611 correcto. Sin SQL/APK nuevo ni cambios de permisos. Reintento real del usuario pendiente tras publicación Preview.

2026-11-30 — Sesión tracker renovada mediante emparejamiento; comprobación de solo lectura con credencial nativa: GET Incidencias200, enabled=true, una incidencia propia. El historial apareció en Android, pero conservaba un aviso403 anterior. Corregido únicamente el refresco manual: limpia mensaje tras carga y detalle correctos; conserva error si falla.51 pruebas y build2611 aprobados. Sin SQL/APK nuevo ni nuevas incidencias. Piloto funcional offline pendiente.

2026-11-30 — Corregido selector de organización tracker en /incidencias: la selección local de sesión antes limitada a /formularios se admite también en Incidencias, solo para membresías tracker resueltas. Hidratación SDK conserva la selección válida. No persiste organización global ni cambia contexto GPS, permisos o SQL.40 pruebas aprobadas y build2611. Verificación física de selección por usuario pendiente tras despliegue Preview.

2026-11-30 — 5I-E-D-D-C piloto físico TECNO v25: usuario confirma guardado sin red con foto, un pendiente, reintento de la misma operación, foto privada y pendiente retirado. Reapertura fría desde menú nativo sin Wi-Fi/datos confirmada después de sincronizar, con0 pendientes. Conciliación Preview: una respuesta/operación, una foto ready/operación/objeto privado, sin duplicados. Primer intento requirió Wi-Fi y se mezcló Chrome/APK; no declarar aislado reinicio offline con pendiente aún sin enviar. Sin SQL nuevo/Producción. Ver GEOFIELD_INCIDENTS_STAGE5IEDDC_PILOT_REVIEW.md.

2026-11-30 — Fase6A preparada: contrato v1 y motor puro de productividad sobre informes completos/autorizados de órdenes. Cantidades exactas BigInt y salidas decimales, agrupación por orden/persona/cuadrilla histórica/actividad/geocerca y unidad; conciliación contra totales, período por recepción con microsegundos, metas solo por orden completa. Horas validadas/costos sin fuente permanecen null.110 pruebas y build2611 aprobados. Sin SQL/API/UI nueva, APK o Producción. Próximo6B: lectura autorizada y consistente con NUMERIC textual. Pendientes físicos/Fase4 conservados. Ver GEOFIELD_PRODUCTIVITY_STAGE6A_REVIEW.md.


## FIX-02G.4C.1 — corrección local acotada

ADV-01 y ADV-02 corregidos en la propuesta SQL de reconciliación: objetivos no visibles indistinguibles de ausentes dentro del contexto autorizado e identidades comparadas mediante UUID, conservando payload y hashes C/W/E/D/P. Suites originales intactas: 127/127 y adversarial 59/70; 39/39 regresiones nuevas. Los once fallos restantes pertenecen a ADV-03…ADV-09, pendientes. **NO-GO para aplicar el conjunto en Preview**. Sin SQL remoto, API/UI/IndexedDB real, commit, push ni deploy; Producción intocable. [Informe y evidencias](changes/2026-12-21-fix02g4c1-preview.md).


## FIX-02G.4C.2 — evidencia temporal e intención de bajas

ADV-03 y ADV-04 corregidos localmente, conservando ADV-01/02: capturas confirmadas usan fechas históricas persistidas vinculadas por hashes, sin reinterpretarlas con reloj/zona actuales; evidencia temporal ausente se marca unknown. Altas, bajas, vinculaciones y desvinculaciones tienen prerrequisitos diferenciados, sin suponer satisfechas referencias o pertenencias ausentes. Ejecutadas las 236 comprobaciones anteriores: 230 aprobadas y seis fallos conservados de ADV-05…ADV-09; nuevas regresiones 56/56. **NO-GO para aplicar el conjunto en Preview**. Sin SQL remoto, API/UI/IndexedDB real, commit, push o deploy. [Informe y evidencias](changes/2026-12-21-fix02g4c2-preview.md).


## FIX-02G.4C.3 — recibos completos y eventos contradictorios

ADV-05 y ADV-07 corregidos localmente: validación estricta de recibos de las 17 acciones, coherencia de identidades/versiones/relaciones y detección de contradicciones materiales en todos los eventos de la operación autorizada. Evidencia inválida o contradicción material impide confirmed; ausencia de evento se advierte por separado. Se conservan ADV-01 a ADV-04 y las pruebas existentes. Ejecutadas 292 comprobaciones anteriores: 289 aprobadas y tres fallos pendientes de ADV-06/08/09. Nuevas regresiones 201/201, incluidas C/W/E/D/P y corrupción privilegiada sintética. **NO-GO para aplicar el conjunto en Preview**. Sin SQL remoto, API/UI/IndexedDB real, commit, push o deploy; Producción intocable. [Informe y evidencias](changes/2026-12-21-fix02g4c3-preview.md).


## FIX-02G.4C.4 — evidencia fotográfica y objetos huérfanos

ADV-06 corregido localmente: distingue recibo histórico, metadatos sin recibo válido, objeto huérfano, ausencia y catálogo no verificable; consulta solo rutas canónicas dentro del contexto autorizado. Objeto presente no confirma una operación ni verifica sus bytes. Se preservan ADV-01 a ADV-05 y ADV-07 y las pruebas existentes. Ejecutadas 493 comprobaciones anteriores: 491 aprobadas y dos fallos pendientes de ADV-08/09; nuevas regresiones 44/44. **NO-GO para aplicar el conjunto en Preview**. Sin SQL remoto, API/UI/IndexedDB real, URLs firmadas, transferencias de fotografías, commit, push o deploy; Producción intocable. [Informe y evidencias](changes/2026-12-21-fix02g4c4-preview.md).


## FIX-02G.4C.5 — rollback reforzado; confidencialidad pendiente en frontera

ADV-09 implementado localmente: catálogo y fuentes SQL/PLpgSQL detectan consumidores directos/indirectos; se aborta ante SQL dinámico opaco, otros clientes, sentencias preparadas, estado parcial o cuerpo no reconocido. Reversión atómica con cuatro DROP RESTRICT y reinstalación del mismo artefacto verificada; límites de SQL dinámico/conexiones futuras documentados. ADV-08 normaliza diagnósticos dentro de la RPC y preserva autorización/fallos inesperados, pero no puede suprimir el contexto del protocolo ni interceptar conversiones UUID previas al cuerpo. Ejecutadas 537/537 comprobaciones existentes y 61 nuevas: 59 aprobadas, dos fallidas bloqueantes. **NO-GO para cierre integral o aplicación en Preview** hasta resolver la frontera autorizada, sin API/UI en esta entrega. Sin SQL remoto, IndexedDB real, commit, push o deploy; Producción intocable. [Informe y evidencias](changes/2026-12-21-fix02g4c5-preview.md).


## FIX-02G.4C.5C.1 — Frontera del router exterior

Implementación local acotada: await de handlers, captura sync/async y del cargador, error público estable sin detail dinámico y sin segunda respuesta tras envío/cierre. Conserva contratos HTTP de Operations/Formularios; autenticación, validadores, transporte y RPC intactos. 148/148 pruebas en seis suites. Las 598 comprobaciones SQL no se modificaron ni reejecutaron; último resultado 596 aprobadas y dos fallidas. GO local para esta entrega; NO-GO para cierre integral de ADV-08 o publicación. Sin SQL remoto, IndexedDB real, commit, push o deploy; Producción intocable. [Informe](changes/2026-12-21-fix02g4c5c1-preview.md).


## FIX-02G.4C.5C.2 — Identidad para futura reconciliación

Resolvedor independiente local: actor/runtime verificados por Auth o sesión persistida, organización activa, membresías y rol canónico vigentes; sin confiar en cuerpo o cabeceras de identidad. Distingue 401, 403, 503 y 500 seguro. Roles múltiples sin elevación; revocación consultada en cada llamada. Consumidores existentes y UUID compartido intactos. 54 pruebas nuevas más 148 HTTP anteriores: 202/202 aprobadas. 598 SQL intactas/no reejecutadas (último resultado 596/598). GO local acotado; cierre integral ADV-08 pendiente. Sin endpoint, esquemas, transporte, SQL remoto, IndexedDB real, commit, push o deploy. [Informe](changes/2026-12-21-fix02g4c5c2-preview.md).


## FIX-02G.4C.5C.3 — Validación histórica independiente

Módulo local para las 17 acciones C/W/E/D/P: campos, UUID compatibles PostgreSQL, versiones, cantidades, enums y límites; distingue altas/bajas/desvinculaciones. Sin mutación, defaults, normalización o ventanas temporales actuales. Fechas, contexto y precisión de unidad quedan explícitamente deferred cuando requieren evidencia SQL. Adaptador interno preparado para futuros escalares numéricos sin pérdida; transporte no implementado. 181 pruebas nuevas más las 202 anteriores: 383/383 aprobadas. 598 SQL intactas/no reejecutadas (último resultado 596/598). GO local estructural; cierre integral ADV-08 pendiente. Sin endpoint, SQL remoto, IndexedDB real, commit, push o deploy. [Informe](changes/2026-12-21-fix02g4c5c3-preview.md).


## FIX-02G.4C.5C.3A — Auditoría adversarial independiente

NO-GO para integrar el validador sin correcciones. PostgreSQL 17.11 local aislado: 65 casos de oráculo y 15 tamaños medidos. 383/383 regresiones anteriores pasan; nuevas 172: 160 pasan y 12 fallan. Cinco hallazgos: tamaño jsonb con exponentes, rango numeric de cero, presupuesto de recorrido, descriptores no enumerables y arrays dispersos; tres medios y dos bajos, sin explotación remota demostrada para los casos de objetos JS. UUID y regex contrastados sin discrepancia en los casos ensayados. Implementación inalterada por SHA256; 598 SQL previas intactas/no reejecutadas. Sin SQL remoto, transporte, endpoint, commit, push o deploy. [Informe y evidencias](changes/2026-12-21-fix02g4c5c3a-preview-audit.md).


## FIX-02G.4C.5C.3B.1 — AUD-01/AUD-02 corregidos localmente

Tamaño numérico jsonb según coeficiente/posición/escala de PostgreSQL y ceros con exponentes válidos; sin convertir valores históricos a Number ni expandir potencias arbitrarias. Payloads/hashes intactos. PostgreSQL 17.11 local: 41 casos base y 30 tamaños. Ejecutadas 555 previas (551 pasan, cuatro fallan de AUD-03/04/05) y 157 nuevas (157 pasan): total 712, 708 aprobadas/cuatro pendientes. Pruebas previas intactas por SHA256; 598 SQL intactas/no reejecutadas. GO local acotado; NO-GO de integración mientras sigan los hallazgos 3, 4 y 5. Sin SQL remoto, transporte nuevo, endpoint, commit, push o deploy. [Informe](changes/2026-12-21-fix02g4c5c3b1-preview.md).


## FIX-02G.4C.5C.3B.2 — Seguridad estructural VAL-03/04/05

Corregidos recursos, descriptores y arrays: presupuestos fijos, recorrido memoizado, corte temprano, rechazo de accesores/proxies sin trampas e índices densos sin propiedades adicionales. Sin mutación del payload; aritmética 3B.1 preservada. Documentados límites de reflexión nativa, memoria ya asignada y adaptador numérico interno de confianza. 712 previas intactas más 62 nuevas: 774/774 aprobadas. 598 SQL intactas/no reejecutadas (último resultado 596/598). GO local acotado; no declara cierre integral de ADV-08 ni endpoint/transporte. Sin SQL remoto, IndexedDB real, commit, push o deploy. [Informe](changes/2026-12-21-fix02g4c5c3b2-preview.md).


## FIX-02G.4C.5C.3C — Auditoría final combinada: NO-GO para 5C.4

774 previas intactas aprobadas; nuevas 157: 156 pasan y una falla. PostgreSQL 17.11 local aceptó 33 solicitudes de las 17 acciones/C-W-E-D-P, con hashes originales comprobados; 27 casos base y 30 tamaños adicionales. Se preservan tamaños, ceros, getters/Proxy y arrays en los casos probados, pero C3C-01 reproduce coste cuadrático en el trim auxiliar de ceros finales de un coeficiente de 100002 dígitos: supera dos segundos bajo el presupuesto lógico. VAL-03 no queda cerrado integralmente; bloquear avance a 5C.4 hasta corregir y repetir. Implementación y once pruebas previas intactas por SHA256; 598 SQL intactas/no reejecutadas. Sin SQL remoto, transporte nuevo, endpoint, commit, push o deploy. [Informe](changes/2026-12-21-fix02g4c5c3c-preview-audit.md).


## C3C-01 — Corrección lineal: GO local para continuar 5C.4

Sustituido exclusivamente el recorte regex de ceros finales por un índice inverso lineal, acotado por el límite de lexema ya existente. Sin cambios de payload, precisión, escala o hashes. 931 previas intactas más 30 nuevas: 961/961 aprobadas; el caso original se rechaza por tamaño en ~2.32 ms y ya no agota dos segundos. El bloqueo C3C-01 de la auditoría 3C queda resuelto. 598 SQL intactas/no reejecutadas (último resultado 596/598). GO para continuar el trabajo local de 5C.4, sin declarar cierre integral ADV-08 ni autorizar publicación. Sin SQL remoto, transporte nuevo, endpoint, commit, push o deploy. [Informe](changes/2026-12-21-c3c01-preview-fix.md).


## FIX-02G.4C.5C.4 — Parser y transporte JSON sin pérdida

Componentes independientes: bytes UTF-8 originales, números de marca privada sin Number, duplicados rechazados, límites previos a materializar y p_data raw sin serializador SDK. Transporte preparado solo para read_operations_reconciliation de Preview, identidad derivada de 5C.2, sin ruta ni invocación remota; respuestas lossless y errores seguros. PostgreSQL 17.11 local confirmó nueve round-trips C/W/E/D/P, diferencias de escala y bigint. 961 anteriores intactas + 134 nuevas: 1095/1095 aprobadas. 598 SQL intactas/no reejecutadas. GO local de componentes; pendientes integración raw HTTP/endpoint y cierre integral ADV-08. Sin SQL remoto, IndexedDB real, commit, push o deploy. [Informe](changes/2026-12-21-fix02g4c5c4-preview.md).


## FIX-02G.4C.5C.5 — Endpoint local: GO para 5C.6

Integrado POST /api/operations-reconciliation mediante función raw independiente: solo Preview mujwsfhkocsuuahlrssn, límites HTTP, identidad 5C.2, validación de 17 acciones y transporte lossless 5C.4. Solo read_operations_reconciliation; recibos/ámbito/actor/versiones y evidencias validados, errores seguros y can_dispatch:false. Sin RPC de escritura ni helpers Storage. 1095 anteriores intactas + 242 nuevas: **1337/1337 aprobadas** en quince suites. 598 SQL preservadas/no ejecutadas (último resultado 596 aprobadas/dos fallidas). **GO local para 5C.6; no declara cierre integral ADV-08 ni autoriza publicación.** HTTP real PostgREST/PostgreSQL reservado a 5C.6. Sin SQL remoto, UI, IndexedDB real, commit, push o deploy. Producción intocable. [Informe](changes/2026-12-21-fix02g4c5c5-preview.md).


## FIX-02G.4C.5C.6 — HTTP real: cierre público local de ADV-08

**GO para la frontera HTTP pública local; no para el protocolo SQL privilegiado ni para publicar.** PostgreSQL 17.11 + PostgREST v14.1 aislados: 349/349 comprobaciones HTTP reales, 17 acciones y C/W/E/D/P; bigint y decimales sin pérdida, UUID/fechas inválidos, 401/403/500/503, revocación, aislamiento, respuestas inválidas, errores asíncronos y límites. 1337/1337 pruebas existentes intactas. **598 SQL ejecutadas: 596 aprobadas y los mismos dos fallos privilegiados**, que no atraviesan la API; no se declara 598/598. Cero escrituras del endpoint y Storage API/helpers, sin conexiones remotas. Auth es una fixture JWT HTTP local; consultas de identidad y RPC son PostgREST/SQL reales. 41 fuentes anteriores idénticas; contenedores/redes eliminados. Sin cambios funcionales, SQL remoto, UI, IndexedDB, commit, push o deploy. [Informe y evidencias](changes/2026-12-22-fix02g4c5c6-preview.md).


## FIX-02G.4C.6 — Auditoría final acotada: GO SQL Preview

GO técnico para instalar únicamente el lector SQL en Preview mujwsfhkocsuuahlrssn, con procedimiento exacto de instalación/validación/rollback lógico y físico. Seguridad, aislamiento, recibos, ausencia de escrituras y compatibilidad conformes; 41 artefactos anteriores intactos. ADV-08 aceptado cerrado en frontera pública local; SQL conserva 596/598 sin reabrir los dos límites privilegiados. **npm test: 6569 aserciones aprobadas, pero exit 1 por auth-router.test.js vacío (271 suites pasan/una vacía falla); CI global no verde.** Se registra como higiene no bloqueante para esta instalación SQL aditiva, no como permiso para publicar; no se borra ni excluye. npm run build correcto, exit 0. Sin nuevas pruebas, cambios funcionales, SQL remoto, commit, push o deploy. [Informe](changes/2026-12-22-fix02g4c6-preview-audit.md) y [procedimiento](GEOFIELD_OPERATIONS_RECONCILIATION_PREVIEW_INSTALL_ROLLBACK.md).


## FIX-02G.4D — Instalación aplicada exclusivamente en Supabase Preview

**GO para 4E.** Proyecto verificado mujwsfhkocsuuahlrssn/pruebatugeo, ACTIVE_HEALTHY. Migración auditada aplicada como **20261222125900 / operations_reconciliation_fix02g4d_preview**, sin editar el archivo. Cuatro cuerpos/firmas/ACL/propiedades exactos; lector solo postgres/service_role, helpers privados, anon/authenticated denegados. Siete comprobaciones RPC en READ ONLY correctas; 13 hashes/conteos de tablas (249 filas), RLS/ACL y seis rutinas anteriores idénticos. Recarga de catálogo enviada. Motor remoto real 17.6; laboratorio anterior 17.11, diferencia documentada. Sin fallo material ni rollback. Sin DML de negocio, fixtures, Storage API, IndexedDB, corrección del test vacío, commit, push o deploy. API HTTP aún no publicada. [Cierre real 4D](changes/2026-12-22-fix02g4d-preview-applied.md).


## FIX-02G.4E — Preparación de publicación Preview

Eliminado solo auth-router.test.js no versionado/vacío tras verificar historial; las 38 pruebas reales del router permanecen. npm test **exit 0, 6569/6569, 271 suites**; npm run build **exit 0**. Diff revisado, sin credenciales detectadas; evidencia remota con identidades permanece local y se publica un resumen. Commits por componente y deployment origin/preview en preparación; validación autenticada pendiente de enlace de Chrome. Sin SQL adicional, IndexedDB, push a main o promoción. [Resultado 4E](changes/2026-12-22-fix02g4e-preview-release.md).


### FIX-02G.4E — resultado real de publicación
6569/6569 pruebas, 271 suites y build: exit 0. Publicados 88ba13c9, 5e86bc64, 91b31804 y 603663de solo en preview. Vercel Ready y SHA verificado. Sesión administrativa real: el endpoint rechaza el JSON válido con HTTP 400 invalid_json_input; NO-GO para cierre 4E, pendientes aislamiento/recibos tras corregir transporte desplegado. Sin SQL adicional, Storage, escrituras de operaciones o cambios en IndexedDB. Véase docs/changes/2026-12-22-fix02g4e-preview-release.md.


## FIX-02G.4E.1 — corrección del cuerpo raw standalone

Causa reproducida: el guard req.body disparaba el getter JSON.parse de Vercel antes de leer el stream original. Corrección aislada mediante descriptor sin ejecutar accessor, sin reconstruir objetos parseados. 1241/1241 pruebas afectadas (14 nuevas), build exit 0. Publicación y POST real pendientes; no se anticipa GO. Sin SQL adicional, otros transportes ni IndexedDB. [Informe 4E.1](changes/2026-12-22-fix02g4e1-preview-raw-body.md).


### FIX-02G.4E.1 — GO del transporte verificado en Preview

7e98e50d publicado exclusivamente en preview; Vercel Ready y SHA exacto, deployment dpl_8PijxvmTm2RzwYePW8ZjkLmsV5su. POST con sesión real: HTTP 200/not_found_as_of/can_dispatch:false, sin recibo inventado. Sin token/inválido 401, organización ajena 403, UUID/claves duplicadas 400. Cantidad raw de seis decimales aceptada y siete rechazada sin redondeo. 1241/1241 pruebas afectadas y build exit 0. GO acotado para 4E.1; no declara validado un recibo histórico remoto ni cierre integral 4E. Sin SQL, Storage, escrituras, IndexedDB o Producción. [Evidencias](changes/2026-12-22-fix02g4e1-preview-raw-body.md).


## FIX-02G.5A - Cliente de lectura separado de la cola

Cliente explicito .reconcileHistorical(key, historicalJson), solo Preview y sesion web autenticada. Requiere payload raw original cotejado con registro persistido; legacy ambiguo o escala no verificable queda inconcluso sin enviar. Reutiliza parser/validador auditados sin serializar a Number; separa confirmed/absent/discrepant/inconclusive, todos readOnly y canDispatch:false. Relee solo mediante transacciones readonly y descarta resultados obsoletos; no confirma, reenvia, archiva, elimina ni altera fotos/estados. Sin UI/Android, SQL o Produccion. Pruebas/publicacion en curso. [Informe](changes/2026-12-22-fix02g5a-preview-client.md).


### FIX-02G.5A - verificaciones locales aprobadas

1817/1817 pruebas Operations/router en 36 suites, exit 0; suite cliente definitiva 71/71 tras integrar isCurrent (conjuntos solapados, no sumar). Build exit 0; cliente presente en bundle sin dependencias Node externalizadas o credenciales de servicio. GO local acotado; push solo preview y Ready pendientes de registrar. No se ejecuta reconciliacion automatica ni se modifica IndexedDB. [Resultado](changes/2026-12-22-fix02g5a-preview-client.md).


### FIX-02G.5A - GO publicado en Preview

258792d9 publicado solo en preview. Vercel READY, deployment dpl_7r13WkesxkhSg2w766oZxajiDKey y SHA exacto verificados. Cliente explicito de lectura y cuatro estados separado de la cola; original JSON obligatorio, sin inferencias ni cambios en IndexedDB. 1817 Operations/router y 71 cliente definitivo aprobados (solapados), build final exit 0. Sin piloto remoto de cliente, UI, Android, SQL o Produccion. [Informe final](changes/2026-12-22-fix02g5a-preview-client.md).


## FIX-02G.5B - Piloto Chrome: kg/tm inconclusos y conservados

Sesion administrativa real y proyecto Preview verificados. Ambos UUID historicos localizados; body es objeto y no hay JSON original verificable en los registros. Cliente 5A desplegado invocado dos veces: inconclusive/historical_payload_required, canDispatch:false, cero llamadas HTTP de reconciliacion. GET de catalogo 200: kg/tm/prueba_1d activos; los IDs actuales de kg/tm difieren de los IDs historicos, sin inferir confirmacion por codigo. Fingerprints completos identicos antes/despues; dos conflictos, mismas revisiones/errores, sin response anadido. GO para avanzar a 5C manteniendo ambos inconclusos; NO-GO para darlos por confirmados o resolverlos automaticamente. Sin codigo, SQL, reenvios, archivo, borrado, commit/push/deploy o Produccion. [Informe 5B](changes/2026-12-22-fix02g5b-preview-pilot.md).


## FIX-02G.5C - Interfaz manual de diagnosticos

Componente reutilizable en conflictos/denegados web: consulta explicita a 5A, cuatro diagnosticos ES/EN/FR, archivo original opcional en memoria, sin reconstruir payloads. Evita consultas simultaneas por scope/operacion y descarta resultados al cambiar revision/identidad. Exportar y Archivar intactos; diagnostico separado del estado local, sin acknowledgment, flush, reenvio o escritura. 139/139 pruebas focalizadas (36 nuevas), seis suites y build exit 0. GO local; publicacion solo preview/Ready pendientes de verificar. Sin SQL, IndexedDB real, Android o Produccion. [Informe 5C](changes/2026-12-22-fix02g5c-preview-conflicts-ui.md).


### FIX-02G.5C - GO publicado en Preview

Interfaz cf18f103 publicada solo en preview; Vercel READY, deployment dpl_3c1fWAgvDx68jjuYyKcRZqgrdibd y SHA exacto verificados. 139/139 pruebas focalizadas, seis suites, build exit 0. Consulta manual ES/EN/FR sin escrituras; Exportar/Archivar intactos. No se repite el piloto 5B ni se declaran resueltos kg/tm, que siguen inconclusos sin original verificable. Sin SQL, main o Produccion. [Cierre 5C](changes/2026-12-22-fix02g5c-preview-conflicts-ui.md).


## Continuacion real: interior/offline/vencimiento v28

Contexto nativo pmunoz02/pruebatugeo finalmente verificado. Cuatro capturas interiores tienen fila unica en Supabase Preview; cuatro nuevas offline permanecen cifradas, no confirmadas ni enviadas al servidor. Vencimiento observado con callback posterior y cola sin crecimiento. Los2651 historicos mantienen exactamente hashes/conteos originales. Red restaurada con Preview pausado ANTES para evitar reenvios. Consulta web de salud no autorizada sigue pendiente y no se declara cierre integral Fase6. Sin cambios funcionales/SQL remoto/commit/push/deploy. [Informe real](changes/2026-12-31-evolution-phase6b-fix02-interior-offline-expiry.md).


## Salud FIX02: piloto físico v29 completado — GO

Android Preview v29 instalado conservando firma, firstInstallTime, sesión y ambas colas. Consulta de salud nativa real HTTP 200 con ámbito propio. Los cuatro UUID autorizados se enviaron una sola vez desde la revisión manual: recibos explícitos y una fila por UUID en Supabase Preview. Cola nueva: diez confirmados, cero pendientes; los seis anteriores sin cambios. Los 2.651 históricos conservan sus huellas y contadores, sin borrados, importación ni reenvíos. GPS permanece pausado y la red restaurada. Se cierra este pendiente físico de FIX02; no se inicia otro bloque. Sin SQL remoto, cambios de código, commit, push, deploy o Producción. 3B, retención y archivo siguen apagados. [Cierre real](changes/2026-12-31-evolution-phase6b-v29-physical-close.md).
