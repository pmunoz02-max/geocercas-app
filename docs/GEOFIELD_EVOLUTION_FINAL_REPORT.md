# GeoField Evolution — Informe final del plan maestro

## Decisión 7D

**GO: cierre de las siete fases del alcance aprobado en Preview.** Fases 1–6 se reutilizan como cerradas; 7B certificada y conservación 7C aceptada mediante 7D. No quedan bloqueos materiales abiertos en ese alcance. **NO-GO para migrar a Producción o activar operación permanente en esta entrega**: requiere autorización y condiciones futuras separadas. No constituye certificación de capacidad ilimitada, eliminación integral de legacy ni de todos los dispositivos.

Entorno autorizado: Supabase Preview mujwsfhkocsuuahlrssn; rama origin/preview; alias https://preview.tugeocercas.com. Base funcional revisada: 575b14849b35921aba2c1e843b46c7abb7aea25f. 7D no conecta con SQL remoto, no altera flags, no elimina tablas/APIs/datos y no añade funcionalidades. GPS, 3B, retención y archivo quedan apagados según últimos cierres acreditados. Los guards de privacidad y antirreintentos no se deshabilitan.

## Resultados de las siete fases

| Fase | Resultado y criterio de cierre | Evidencia reutilizada |
|---|---|---|
| 1 — Estabilización | Baseline documentada, correcciones FIX-01 a FIX-08, recibos, conflictos, transporte, avisos y actualización segura. Las garantías arquitectónicas se completan con fases posteriores; el ciclo FIX solo no demuestra toda la arquitectura original. | [Cierre FIX](changes/2026-12-27-fix01-fix08-cycle-close.md): 7015/7015, build exit 0, piloto web y SW v4→v5 sin pérdida; f14fbc63. |
| 2 — Autoridad canónica | Geofences como autoridad transaccional; autorización, lectura compuesta y consumidores compatibles. Cinco geocercas exclusivamente de prueba regularizadas con aprobación; referencias/historial preservados. | [Cierre 2F/Fase 2](changes/2026-12-29-evolution-2f-phase2-close.md), que remite a certificaciones 2B–2E. Compatibilidad sin vínculo no equivale a defecto eliminable. |
| 3 — GPS/eventos | Ruido e incertidumbre tratados sin filtro rígido universal, idempotencia y eventos transaccionales. Piloto 17 posiciones/17 recibos; motor 3B instalado pero apagado. Privacidad permanente posterior prevalece sobre autorización exterior temporal. | [Cierre Fase 3](changes/2026-12-29-evolution-phase3-close.md): 159 pruebas 3A, 54 SQL/194 afectadas 3B y 35 rollout ya acreditadas; funcional 5a760258. |
| 4 — Conservación/rendimiento | Infraestructura 4B paginada y ciclo de vida preparado; guard permanente y antirreintentos. Retirada exacta autorizada de 17 posiciones exteriores del piloto, recibos/proyecciones reconciliados. 32418 anteriores y cinco legacy conservadas en aquel corte. | [Retirada y cierre](changes/2026-12-30-gps-retirement-preview-rollout.md): 59 SQL/97 afectadas y build; funcional 76602740. Retención/archivo automático OFF. |
| 5 — Derechos y consumo | Lector 4B integrado, última posición, cuotas/derechos servidor, CSV y distinción medido/parcial/desconocido. Aislamiento tracker corregido obligatoriamente en servidor/DB. | [FIX01 aislamiento](changes/2026-12-31-gps-read-isolation-preview-install.md) y [cierre Fase 5](changes/2026-12-31-evolution-phase5-close.md): 91/91 afectadas/build; funcional 97a90d35. Dodo/Paddle preservados. |
| 6 — Salud y Android | Señales reales separadas; autorización territorial local limitada, clasificación de respuestas y recibos. Diez confirmados conservados. Disposición aprobada de 4316 referencias del manifiesto (2651 históricos, 1664 sent, una auxiliar), saneamiento y bloqueo de reimportación. | [Cierre físico definitivo](changes/2027-01-01-evolution-phase6-authorized-legacy-close.md): v31, 104/104 y build Android; 8f5640ad. [Cuatro offline confirmados](changes/2026-12-31-evolution-phase6b-v29-physical-close.md). |
| 7 — Simplificación y cierre | Inventario dirigido, contexto unificado, fallbacks inseguros eliminados y mecánicas GPS/geocercas consolidadas. Pilotos admin/tracker GO. Conservación explícita donde retirada no aporta mejora material; cierre documental 7D. | [7A](EVOLUTION_PHASE7_LEGACY_INVENTORY.md), [7B real](changes/evolution-phase7b2-preview-rollout.md), [7C](EVOLUTION_PHASE7C_RETIREMENT_DECISIONS.md): 219 contexto, 10 corrección SDK, 105 adaptadores y build ya acreditados; base 575b1484. |

Los conteos son cortes de sus informes, no inventarios actuales del servidor. Las suites se solapan: no se suman como pruebas únicas del plan. No se repiten suites, pilotos ni build local en 7D documental. La compilación que realice Vercel es parte del despliegue documental.

## Criterios de aceptación comprobados por trazabilidad

| Criterio | Conclusión dentro del alcance aprobado |
|---|---|
| Aislamiento organizacional/actor | GO: autorización por organización/rol, revocación y RLS certificadas; incidente P5-TRACKER-01 cerrado con FIX01, lectura propia positiva y ajena excluida. No inferir autorización de un rol global. |
| Integridad e historial | GO: UUID, geometrías, correspondencias explícitas y recibos preservados; cambios/retiradas únicamente con aprobación exacta en sus fases. No se reparan históricos en 7D. |
| Privacidad GPS | GO: personas restringidas a geocercas activas asignadas y vigentes; exterior flota solo con autorización servidor. Diagnósticos mínimos sin coordenadas. 3B OFF no sustituye guards. |
| Confirmación e idempotencia | GO: recibo válido y persistencia distinguidos de servicio activo, HTTP 200 o marcas locales antiguas. Tombstones impiden recrear retirados; 410 no se considera guardado. |
| Lectura y compatibilidad | GO: catálogo canónico/legacy, mapa, cursor administrativo y tracker autorizado acreditados. No se retiran contratos activos por su nombre histórico. |
| Comercial | GO acotado: cuotas existentes y derechos efectivos; no nuevos bloqueos, tarifas o compras. Parcial/desconocido no se presenta como medido. |
| Operación deshabilitada | GO de continuidad documental: últimas evidencias mantienen GPS pausado y 3B/retención/archivo OFF. No hay reactivación ni lectura remota de configuración en 7D. |
| Publicación | Documentación únicamente a preview; SHA, Ready y alias se verifican después del push y se entregan en el acta externa y respuesta final. No se presupone éxito antes de verificarlo. |

## Arquitectura y compatibilidad

[Arquitectura vigente](GEOFIELD_EVOLUTION_ARCHITECTURE_CURRENT.md) y [DB_SCHEMA_MAP](DB_SCHEMA_MAP.md) distinguen autoridades, proyecciones y fuentes activas. Tracker_positions continúa activo; positions no es su reemplazo universal instalado. Memberships y org_members siguen necesarios. Geocercas y su mapa conservan consumidores legítimos. Asistencia derivada no sustituye jornadas/fichajes.

El objetivo original de retirar progresivamente legacy queda cumplido en el alcance aprobado mediante consolidación y decisión de conservación, **no mediante retirada física total**. Los 14 candidatos fuente de 7C permanecen; su ausencia del build revisado no demuestra que todos los clientes externos prescindan de ellos ni aporta por sí sola una mejora material de runtime. Retirada futura requiere candidato exacto, beneficio y compatibilidad demostrados, aprobación e impacto/recuperación definidos.

## Limitaciones aceptadas y pendientes reales

| Tema | Estado y condición futura; no bloquea este cierre Preview |
|---|---|
| Conflictos históricos kg/tm | Permanecen inconclusos e intactos en la última certificación. No reconstruir JSON histórico, confirmar por coincidencia de código ni reenviar automáticamente. Resolver solo con evidencia verificable y decisión explícita. |
| Dos errores SQL privilegiados ADV-08 | Resultado histórico 596/598 SQL, no 598/598. Aceptados y contenidos en frontera HTTP pública certificada; no se presentan como ausencia de fallos del protocolo privilegiado. |
| Android | Piloto físico limitado al dispositivo/versión Preview acreditados; no certifica todos los equipos, permiso permanente de segundo plano, servicio continuo, reinicio físico completo ni Google Play. |
| Autorización offline | Vigencia máxima local cinco minutos; revocación remota instantánea imposible desconectado. Actualizaciones soportadas y custodia de claves necesarias; pérdida total de estado local/APK antiguo queda fuera de la prueba de reimportación. |
| Saneamiento | Eliminación lógica/cifrada y WAL/copias certificada en el ámbito exacto, no garantía de sobrescritura física de flash ni limpieza universal de otros móviles. |
| Rendimiento | Paginación/presupuestos y regresiones acreditados; sin benchmark de flota masiva o capacidad/SLA universal. No se inventan métricas de batería, tráfico o hectáreas. |
| Consumos y costes | GPS/transferencia no medidos o parciales según fuente. Coste facturado y margen con clientes reales siguen pendientes para cuando existan; desarrollo no se presenta como consumo comercial real. |
| Límites propuestos/retención | Límites mensuales informativos, admisión gratuita y retención diferenciada no equivalen a enforcement instalado. Decisión comercial explícita antes de introducir restricciones; tarifas/suscripciones/Dodo/Paddle sin cambios en este cierre. |
| Operación permanente | GPS/3B/retención/archivo no activados; supervisión externa y contratación de servicios no se dan por habilitadas. Requieren decisión operativa aparte. |
| Correspondencias legacy | Se conservan legítimas sin correspondencia; no vínculos por nombre/geometría, reactivación ni regularización automática. Los conteos de cortes previos no sustituyen una futura precondición de cambio. |

No se abre un nuevo ciclo general de auditoría para estos límites aceptados. No hay pendiente material de implementación exigido por el alcance cerrado; las condiciones anteriores limitan afirmaciones y operaciones futuras.

## Condiciones para una futura migración a Producción

1. Aprobación expresa del alcance, destino, responsables y ventana. No Promote automático ni reutilización accidental de proyecto/alias/paquete Preview. Producción, main y DEMO no se inspeccionan en este cierre.
2. Inventario exacto de contratos/migraciones realmente necesarios y dependencias del destino; secuencia y recuperación por runbook. No aplicar indiscriminadamente todas las migraciones históricas/originales sustituidas. Copia/restauración y recuperación del destino verificadas antes del cambio, sin restaurar permisos vulnerables ni recrear datos retirados.
3. Mantener operación deshabilitada inicialmente y preservar guards territoriales/antirreintentos. Aprobar por separado cualquier activación de GPS, 3B, retención, archivo y supervisión; definir responsable y parada segura.
4. Confirmar compatibilidad de versiones cliente soportadas, identidad/membresías por organización, invitaciones, RLS, recibos y derechos efectivos en el destino. Prueba breve de los flujos afectados por la migración, sin repetir toda evidencia anterior sin causa.
5. Android requiere aprobación de distribución, firma/paquete/backend correctos y condiciones operativas de permisos/batería. Preview físico no autoriza Google Play ni seguimiento exterior de personas.
6. Resolver decisiones comerciales/medición solo si forman parte del lanzamiento: costes reales, alcance de cuotas informativas, política de conservación, contratos Dodo/Paddle y suscripciones. Ningún cobro o restricción nueva implícitos.
7. Aceptación final del destino y autorización de publicación/operación con evidencias específicas. El GO de desarrollo Preview no reemplaza ese GO de lanzamiento.

## Entrega 7D y trazabilidad de publicación

ROADMAP y PROGRESS contienen un único encabezado vigente y conservan estados anteriores como antecedentes. DB_SCHEMA_MAP corrige etiquetas que confundían compatibilidad con obsolescencia o autoridad. Se añaden arquitectura vigente, este informe y [acta 7D](changes/evolution-phase7d-master-plan-close.md); se publica también el cierre 7B/decisiones 7C ya preparados.

El SHA de esta misma entrega no se incrusta recursivamente en el documento. Tras el push se comprueban origin/preview, deployment Ready, SHA exacto y alias Preview; el resultado queda en outputs/GEOFIELD_EVOLUTION_7D_DEPLOYMENT_RESULT.json del espacio local de trabajo y en la respuesta de entrega. No se publican manifiestos privados, tokens, coordenadas o archivos de dispositivo.

**Resultado: GO final del plan maestro Evolution en Preview, con conservación legacy y límites anteriores aceptados; sin autorización de Producción ni operación permanente.**
