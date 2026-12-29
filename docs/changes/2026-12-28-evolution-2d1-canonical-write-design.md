# Evolution 2D.1 - Autoridad transaccional canónica: estructura y propuesta

## Estado y alcance

Trabajo exclusivamente local sobre rama `preview`, base `f54e9cb8969f625a0bf0976e4eec577caa1b7a30`. Sin SQL remoto, modificación de datos reales, commit, push o deploy. Producción/main/DEMO intactos.

La solicitud actual prioriza consolidar escrituras. El diagnóstico inicial 2D proponía detalle/navegación por identidad: ese consumidor sigue pendiente y no se da por implementado con este informe. Se reutilizan los cierres 2B/2C, sin repetir pilotos web.

**GO para el diseño; NO-GO para declarar consolidada la autoridad de datos.** La implementación exige modificar el contrato SQL y sus proyecciones. Se presenta primero su estructura y los cambios propuestos, conforme al límite solicitado. No se modifica ninguna API, helper, trigger ni migración en esta entrega.

## Estructura inspeccionada

| Capa | Archivos/objetos | Situación actual |
| --- | --- | --- |
| API canónica | `api/geofences.js` | `model=geofences`, autoriza y usa el escritor compartido |
| API compatible | `api/geocercas.js` | `model=geocercas`, conserva identidad y campos legacy |
| Frontera común | `server/api-lib/geofence-write.js`, `geofence-authorization.js` | Consulta disponibilidad y llama una sola RPC de escritura; sin DML alternativo ni reenvío automático |
| RPC pública | `public.write_geofence_authorized(uuid,uuid,text,text,uuid,jsonb)` | Una transacción/autorización, dos ramas de persistencia |
| Autorización/guard | `geofence_write_private.require_writer`, `write_scope`, guards BEFORE/AFTER | Organización activa, actor y membresías coherentes; capacidad privada por transacción/proceso/org/actor |
| Fuente canónica | `public.geofences` | UUID propio, organización, `source_geocerca_id`, geometrías, círculo, estado e historial |
| Compatibilidad | `public.geocercas` | UUID legacy distinto, tenant, aliases, estados, geometrías, visibilidad y referencias personales/asignaciones |
| Correspondencias | `public.geocerca_geofence_map` y `source_geocerca_id` | No intercambiables; comprobar ámbito y coherencia por identificadores explícitos |
| Proyección histórica | `sync_geocerca_to_geofence`, `tg_geocercas_after_sync`, triggers de default/historia/cuota | Proyección legacy hacia canónica; no proyección equivalente de canónica hacia legacy |
| Disponibilidad | `read_geofence_write_contract` y verificadores 2B | Control de definiciones/ACL y gate Preview; una revisión futura requiere actualizar las verificaciones |

Fuentes SQL locales auditadas: migraciones `20261227204019_evolution_2b3_geofence_write_preview.sql`, `20261228010813_evolution_2b4_geofence_authorization_preview.sql`, `20261228012948_evolution_2b5a_geofence_contract_preview.sql`, `20261228141844_evolution_2b5b_fix01_organization_status_preview.sql`. La definición efectiva del escritor está reemplazada en 2B.4: no basta inspeccionar 2B.3. El snapshot revisado `supabase/verification/coverage_history_stage3db_live_functions.sql` contiene el puente histórico. No se afirma haber vuelto a consultar el servidor en esta fase.

Se conserva SECURITY DEFINER/propietario postgres/search_path vacío del escritor, EXECUTE limitado, revocación coordinada por locks de organización/membresías y bloqueo de DML directo. La unicidad de fuente que incorpora el fixture local no sustituye una comprobación del esquema remoto antes de una futura instalación.

## Hallazgo material: entrada única no equivale a fuente única

- La rama canónica actualiza solamente `geofences`; no actualiza la fila legacy enlazada.
- La rama legacy actualiza `geocercas`; su trigger copia campos compartidos completos hacia `geofences`, aunque no formen parte del cambio solicitado.
- El escritor comprueba correspondencia y compatibilidad de estado, pero no evita que una descripción legacy antigua sobrescriba una descripción canónica más reciente al editar otro campo legacy.
- El helper histórico contiene fallback por nombre. El escritor 2B lo contiene con su precondición de colisión y los guards: no se declara un bypass de seguridad demostrado. La autoridad nueva debe prescindir de esa selección, no habilitarla.

Los archivos antiguos `GeofenceForm.jsx`, `admin/GeocercasV2.jsx`, `services/GeofenceService.js` y `services/geocercasService.js` conservan DML/RPC obsoletos. 2B les revocó acceso: son consumidores incompatibles que fallan cerrados, no caminos autorizados alternativos acreditados. No se cambian a ciegas formatos EWKT/coords ni se afirma que todos estén alcanzables desde el router. El editor activo `components/geocercas/NuevaGeocerca.jsx` ya utiliza la API canónica. `shared/GeoMap.jsx` no se clasifica como escritor por contener lecturas.

## Cambios SQL propuestos — no implementados

Nueva migración independiente; no editar/reinstalar las cuatro migraciones certificadas.

1. **Conservar la entrada pública de 2B.** Misma firma, autorización transaccional y contratos HTTP. Ambas API continúan llamándola una vez. Reutilizar coordinación por organización, membresías y roles, sin fallback privilegiado ni nueva RPC pública de escritura.
2. **Resolver identidad antes de mutar.** Ruta canónica usa UUID canónico. Adaptador legacy exige fuente explícita del mismo ámbito y comprueba el mapa cuando exista. Ausencia de mapa no habilita inventar una correspondencia; contradicción, multiplicidad o fuente ausente se rechazan de forma segura. Sin vinculación por nombre, igualdad accidental de UUID ni reparación de filas antiguas.
3. **Una autoridad privada canónica.** Traducir campos legacy autorizados a una intención de cambio y aplicar una única mutación lógica en `geofences`. No convertir la solución en dos llamadas API o dos escrituras independientes. En nuevas altas legacy reservar identidades distintas y establecer exclusivamente sus vínculos nuevos dentro de la misma transacción. Las altas canónicas sin legacy no deben generar duplicados por compatibilidad.
4. **Proyección compatible dentro de esa transacción.** Actualizar la fila legacy vinculada únicamente con los campos compartidos incluidos en la intención autorizada; conservar tenant, UUID, campos exclusivos, arrays y referencias. No volcar filas completas para regularizar discrepancias previas. Una discrepancia que impida una mutación semánticamente segura debe producir revisión requerida, sin reparación automática. Definir explícitamente aliases de estado/desactivación y acoplamiento de geometría/círculo.
5. **Evitar ciclos de triggers.** El puente actual legacy→canónica debe convertirse en un consumidor estrecho de esa autoridad. La proyección inversa requiere contexto privado de dirección/recurso/operación ligado a la capacidad 2B; el scope org/actor por sí solo no acredita la dirección. No usar GUC del cliente ni `pg_trigger_depth()` como autorización. Eliminar selección por nombre. Mantener guards y consumidores legítimos de default, tenant, cuotas e historia.
6. **No duplicar efectos.** La captura histórica canónica registra el cambio efectivo una vez; la proyección no origina una segunda mutación canónica. Preservar validación PostGIS, precisión, círculos/metadatos y geometrías no enviadas. Mantener las cuotas y serialización existentes: probar el último cupo y evitar contar dos veces la misma geocerca lógica sin relajar límites.
7. **Conservar recibos y compatibilidad.** La respuesta legacy mantiene su UUID/modelo/item; la canónica mantiene los suyos. No cambiar silenciosamente la versión del contrato ni añadir promesas de idempotencia que hoy no existen. Si se incorpora identidad canónica adicional, especificarla como adición compatible y actualizar su validador. Sin reintentos automáticos ante resultados desconocidos.
8. **Instalación/recuperación futuras.** Añadir preflight de definiciones, links/constraints y ACL, migración atómica y nueva revisión de disponibilidad/verificación. Gate de escrituras apagado durante instalación; habilitar solo tras verificación. Rollback operativo: apagar gate y revocar entrada de mutación, conservar lectura/RLS/guards/datos/historia. Sin DROP CASCADE, borrado de proyecciones ni restauración de helpers inseguros. No ejecutar este procedimiento en 2D.1.

### Objetos que necesitarían cambiar

`write_geofence_authorized`, helpers privados de resolución/mutación/proyección, puente `sync_geocerca_to_geofence` y su trigger consumidor, capacidad/guard de proyección y verificación de disponibilidad. Los triggers históricos y de cuotas deben conservar sus garantías; cualquier adaptación mínima requiere pruebas conjuntas. No se proponen cambios de PK, reasignación de UUID, nuevas asociaciones históricas, planes ni límites. RLS/grants siguen siendo los de 2B.

### Etapas después de revisar esta propuesta

- Implementar migración y rollback locales, con precondiciones contra el contrato certificado.
- Probar ambos modelos y consumidores conjuntamente, sin activar remoto.
- Preparar procedimiento exacto de instalación y rollout Preview para autorización posterior.

Pruebas exigidas: edición canónica seguida de cambio legacy no relacionado sin pérdida; edición inversa; escrituras simultáneas y revocación; mismo nombre con UUID diferentes sin adopción; filas sin vínculo/contradictorias sin reparación; roles y organizaciones; geometrías, círculos, cuotas y default; referencias/historia sin duplicación; atomicidad ante error y rollback sin reapertura. Conservar contratos y casos 2B como regresiones.

## Verificación de esta entrega

- Vitest focalizado: **286/286**, cinco suites, exit 0 (escritura 2B.5A, autorización 2B.2, errores/consumidores FIX02 y editor).
- `npm run build`: **exit 0**. Advertencias preexistentes sobre tamaño de bundle y Browserslist; no impiden compilar.
- Caracterización nativa: **146/146 comprobaciones del arnés**, exit 0, incluidas cinco nuevas; los **20/20 casos HTTP locales** también pasan (el arnés incluye su comprobación agregada: no sumar como suites independientes). PostgreSQL **17.6**, PostGIS **3.3.7**, no se afirma certificación 17.11 en esta entrega. Red del contenedor `none`, sin puertos, cero conexiones remotas. HTTP real en loopback con adaptador a las RPC PostgreSQL instaladas y Auth sintética; no proceso PostgREST ni piloto web remoto.
- **Fallo reproducido, no solo riesgo:** dos recibos válidos; la descripción canónica cambia a `Canonical authority probe` mientras legacy conserva `Authorized bridge`. Editar únicamente `visible=false` vía legacy devuelve la descripción canónica a `Authorized bridge`. UUID canónico y legacy distintos e inalterados. El caso termina en ROLLBACK y el snapshot completo de fuentes/historial/referencias/mapa resulta idéntico al anterior.
- Evidencia local reproducible: `outputs/EVOLUTION_2D1_AUTHORITY_CHARACTERIZATION_RESULTS.json` (salida local ignorada por Git). Estado explícito `NO_GO_CANONICAL_AUTHORITY_REQUIRES_SQL_DESIGN`: las pruebas caracterizan el fallo, no lo corrigen. El arnés certificado y las cuatro migraciones quedaron sin modificar. El contenedor temporal se eliminó al finalizar.
- Primer intento interrumpido por timeout Docker antes del caso nuevo, exit 1; no se contó como aprobado. La repetición completa descrita arriba finalizó exit 0.

Reproducir: `npm test -- src/test/geofence-write.evolution2b5a.test.js src/test/geofence-authorization.evolution2b2.test.js src/test/geofence-errors.evolution2b5b-fix02.test.js src/test/geofence-error-clients.evolution2b5b-fix02.test.js src/components/geocercas/NuevaGeocerca.test.jsx`; `npm run build`; `python supabase/verification/evolution_2d1_authority_local.py` con Docker disponible e imagen local del laboratorio. La caracterización reutiliza el harness certificado sin editar sus pruebas ni migraciones; su estado NO_GO distingue reproducción del problema de implementación resuelta. Datos inventados, red none, sin puertos y rollback del caso antes de continuar la suite.

## Conclusión

La frontera única de autorización ya existe y se conserva. Falta una autoridad única de datos dentro de SQL. **NO-GO para cerrar la consolidación o habilitar una sustitución parcial desde cliente; GO para revisar esta propuesta y continuar con su implementación SQL local como etapa siguiente.** No se altera el estado operativo certificado de Preview.

## Continuación autorizada: implementación local

La propuesta de este informe se implementa posteriormente en una migración independiente, sin SQL remoto. El NO-GO anterior describe el estado de diagnóstico, no la conclusión del ensayo posterior. [Implementación SQL local y resultados](2026-12-28-evolution-2d1-canonical-authority-local.md).
