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

ROADMAP_ARCHITECTURE_EVOLUTION.md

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

## Evolution 2B.2 - Local Preview boundary (2026-12-27)

Shared geofences/geocercas identity, organization, coherent membership and role checks implemented locally. User-JWT reads only; no service-role fallback. Tracker catalogs scoped by active assignment/default and explicit legacy source. Administrative writes remain unconditionally unavailable until the transactional SQL contract exists. No remote SQL, data repair or publication. [Contract](EVOLUTION_GEOFENCE_AUTHORIZATION_CONTRACT.md) and [results](changes/2026-12-27-evolution-2b2-geofence-authorization.md). Affected tests 503/503, additional Node regressions 18/18 and build exit 0: local GO. RLS/helpers hardening and transactional revocation remain pending; this is not a Phase 2 completion.

## Preview correction gate - 2026-12-27

FIX-01 through FIX-08 closed for Preview web: full tests 7015/7015 and build exit 0, real Chrome update and data preservation verified. [Closure and residual limits](changes/2026-12-27-fix01-fix08-cycle-close.md). This does not certify the entire architecture Phase 1 or Android hardware. Next functional scope: Phase 2 canonical geofence consolidation, first mapping consumers and compatibility for one screen; no structural SQL or legacy removal authorized by this closure.

1. Purpose

This document defines the architectural evolution roadmap for App Geocercas.

The system currently contains a mix of:

canonical models

legacy compatibility structures

transitional schemas

The purpose of this roadmap is to guide the safe and gradual evolution of the platform architecture while maintaining operational stability.

This document defines:

canonical system targets

legacy deprecation strategy

tracking engine improvements

geofence model consolidation

SaaS scalability improvements

This roadmap is architectural guidance, not a migration script.

2. Current Architecture Status

The current system architecture includes:

Canonical components

organizations

memberships

profiles

personal

org_people

geofences

asignaciones

tracker_assignments

positions

tracker_geofence_events

tracker_latest

Legacy or transitional components

geocercas

tracker_positions

membership variants (org_users, user_organizations)

invitation variants

attendance variants (attendances, asistencias)

These legacy elements exist to maintain compatibility with historical code and data.

3. Long-Term Architecture Vision

The long-term architecture should converge to a clean canonical model.

Canonical domains

Identity and organizations:

organizations
memberships
profiles

Operational identity:

personal
org_people

Territorial model:

geofences

Assignments:

asignaciones
activities

Tracking pipeline:

tracker_assignments
positions
tracker_geofence_events
tracker_latest

Legacy structures should gradually disappear from the operational path.

4. Phase 1 — Stabilization

Objective:

Ensure the current system operates with a single canonical pipeline.

Key tasks:

formalize the tracking pipeline

document geofence evaluation model

stabilize event generation

enforce organization isolation

define SaaS limits

Outputs already implemented:

TRACKING_SCALABILITY_DECISION.md

GEOFENCE_ENGINE_ARCHITECTURE.md

GEOFENCE_EVENT_RULES.md

SaaS_LIMITS_AND_ENTITLEMENTS.md

Result:

A stable and scalable baseline architecture.

5. Phase 2 — Canonical Geofence Consolidation

Objective:

Fully migrate the platform toward the geofences model.

Current situation:

geocercas  → legacy model
geofences  → canonical model

Tasks:

ensure all new features use geofences

convert UI layers to read from geofences

maintain compatibility views where necessary

migrate spatial logic to PostGIS geometry

Result:

A single geofence model used by the entire platform.

6. Phase 3 — Tracking Engine Hardening

Objective:

Improve the reliability and performance of the tracking engine.

Key improvements:

refine geofence evaluation logic

improve event deduplication

implement jitter handling rules

optimize candidate geofence filtering

improve event idempotency

Expected outcome:

A robust geofence engine capable of handling large tracking volumes.

7. Phase 4 — Data Lifecycle Optimization

Objective:

Improve long-term scalability of tracking data.

Tasks include:

implement retention policies

archive historical positions

optimize time-series queries

support long-term event analytics

Relevant tables:

positions
tracker_geofence_events

This phase ensures sustainable storage growth.

8. Phase 5 — SaaS Monetization Expansion

Objective:

Expand the SaaS capabilities of the platform.

Key improvements:

enforce plan-based limits

introduce usage monitoring

support feature entitlements

enable enterprise customization

Core table:

org_billing

This phase aligns architecture with business growth.

9. Phase 6 — Observability and Reliability

Estado de cierre Preview: Fase 6 GO; disposición autorizada y saneamiento completados, diez confirmados conservados. Véase [cierre físico definitivo](changes/2027-01-01-evolution-phase6-authorized-legacy-close.md). El plan previo de disposición se conserva como antecedente; no se acredita rendimiento sin fuente.

Objective:

Improve operational visibility and system resilience.

Tasks:

expand monitoring dashboards

detect pipeline failures

track geofence evaluation performance

monitor tracker health

Relevant document:

SYSTEM_OBSERVABILITY_AND_MONITORING.md

This phase improves system maintainability.

10. Phase 7 — Legacy Decommissioning

Objective:

Gradually remove legacy structures once migration is complete.

Legacy targets include:

geocercas
tracker_positions
membership variants
attendance variants

Decommissioning must follow:

migration validation

data compatibility checks

staged rollout

safe fallback procedures

11. Migration Safety Strategy

All architectural changes must follow a controlled process.

Key rules:

implement changes in preview branch

validate behavior in preview deployments

ensure backward compatibility

promote to production only after verification

This ensures stability of the live system.

12. Architectural Governance

Future architectural changes should follow these principles:

canonical models over legacy structures

explicit documentation before schema changes

clear migration strategies

backward compatibility during transitions

Architecture decisions should always reference:

DB_SCHEMA_MAP.md
13. Future Architecture Opportunities

Possible long-term improvements include:

event-driven tracking pipelines

advanced geospatial analytics

AI-based movement pattern analysis

automated anomaly detection

route optimization algorithms

These features build on the existing tracking foundation.

14. Expected Outcome

Following this roadmap will lead to:

simplified database schema

improved system scalability

clearer operational flows

stronger SaaS monetization capabilities

easier long-term maintenance

This roadmap ensures that App Geocercas evolves into a robust geospatial SaaS platform.

## Continuacion real: interior/offline/vencimiento v28

Contexto nativo pmunoz02/pruebatugeo finalmente verificado. Cuatro capturas interiores tienen fila unica en Supabase Preview; cuatro nuevas offline permanecen cifradas, no confirmadas ni enviadas al servidor. Vencimiento observado con callback posterior y cola sin crecimiento. Los2651 historicos mantienen exactamente hashes/conteos originales. Red restaurada con Preview pausado ANTES para evitar reenvios. Consulta web de salud no autorizada sigue pendiente y no se declara cierre integral Fase6. Sin cambios funcionales/SQL remoto/commit/push/deploy. [Informe real](changes/2026-12-31-evolution-phase6b-fix02-interior-offline-expiry.md).


## Salud FIX02: piloto físico v29 completado — GO

Android Preview v29 instalado conservando firma, firstInstallTime, sesión y ambas colas. Consulta de salud nativa real HTTP 200 con ámbito propio. Los cuatro UUID autorizados se enviaron una sola vez desde la revisión manual: recibos explícitos y una fila por UUID en Supabase Preview. Cola nueva: diez confirmados, cero pendientes; los seis anteriores sin cambios. Los 2.651 históricos conservan sus huellas y contadores, sin borrados, importación ni reenvíos. GPS permanece pausado y la red restaurada. Se cierra este pendiente físico de FIX02; no se inicia otro bloque. Sin SQL remoto, cambios de código, commit, push, deploy o Producción. 3B, retención y archivo siguen apagados. [Cierre real](changes/2026-12-31-evolution-phase6b-v29-physical-close.md).
