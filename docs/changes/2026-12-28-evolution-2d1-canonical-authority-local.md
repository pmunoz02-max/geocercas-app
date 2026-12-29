# Evolution 2D.1 — Implementación SQL local de autoridad canónica

## Alcance

Continuación autorizada de [la propuesta](2026-12-28-evolution-2d1-canonical-write-design.md). Solo rama `preview`, base `f54e9cb8969f625a0bf0976e4eec577caa1b7a30`. Sin SQL remoto, datos reales, cambios de API/UI, commit, push, deploy ni activación. Producción/main/DEMO intactos. No se modifica ninguna migración ni prueba certificada de 2B.

Estado: **GO local para la implementación SQL y su recuperación**. El resultado final y los límites se registran abajo; no equivale a instalación en Preview.

## Implementación

Nueva migración independiente: `supabase/migrations/20261228220000_evolution_2d1_canonical_authority_preview.sql`.

- Conserva `public.write_geofence_authorized(uuid,uuid,text,text,uuid,jsonb)`, su frontera autenticada de backend, autorizaciones, locks de organización/membresías y validación 2B. No añade una RPC pública de escritura.
- Extrae la mutación canónica certificada de 2B en `geofence_write_private.write_canonical`, SECURITY INVOKER y sin EXECUTE cliente. Conserva validación de geometría/círculos, historial, UUID y cuotas. La fuente de una nueva alta legacy se establece explícitamente dentro de la transacción; las identidades existentes permanecen inmutables.
- La entrada legacy traduce únicamente los campos enviados. No reconstruye el cambio a partir de aliases históricos obsoletos. Un cambio de visibilidad o referencias no reescribe geometría/estado/descripción canónica ni genera una nueva versión de geometría.
- Crea `geofence_write_private.canonical_scope`: capacidad privada por transacción/proceso/org/actor, UUID canónico, UUID legacy y fase seed/canonical/projection. RLS FORCE, sin políticas ni acceso para anon/authenticated/service_role. Se elimina antes del recibo y se revierte ante error.
- `sync_geocerca_to_geofence` deja de seleccionar/copiar por nombre: solo reconoce una proyección previamente autorizada de ese UUID/org/actor y fase. Los guards BEFORE/AFTER adicionales vinculan la fila legacy exacta con esa capacidad. No usa GUC ni profundidad del trigger como autorización.
- El escritor canónico realiza el único cambio canónico y proyecta solo los campos compartidos incluidos en la intención. Una excepción de la proyección revierte fuente, compatibilidad e historial. Conserva tenant, fotos/referencias ajenas a este dominio, arrays, auditoría e identificadores no incluidos en el cambio.
- Las nuevas altas legacy generan un UUID canónico diferente y una correspondencia explícita nueva. Las altas canónicas independientes no crean filas legacy artificiales. Un mapa histórico ausente queda ausente; una fuente ambigua/ausente o un mapa contradictorio provoca revisión, nunca vinculación por nombre o reparación.
- Las bajas son desactivaciones, sin borrado físico. Los aliases de estado enviados contradictorios/null se rechazan. Las contradicciones históricas que hacen inseguro el cambio de estado se conservan y bloquean esa mutación.
- Los recibos conservan `contract_version=1`, modelo, UUID e item de la ruta original. Las actualizaciones vacías siguen acreditando al administrador que las ejecutó, sin inventar una mutación canónica para un cambio solo legacy.

### Disponibilidad y permisos

La disponibilidad mantiene `revision=evolution-2b5a-v1` como revisión compatible del protocolo HTTP existente y añade `authority_revision=evolution-2d1-v1`. No obliga a un cambio funcional de API para reconocer un contrato compatible. El verificador 2D exige la revisión de autoridad y los hashes nuevos del escritor, núcleo, puente y guard; comprueba las ACL/RLS/capacidades y la presencia de guards. Una revisión de protocolo diferente requeriría otra entrega API.

Se conservan los predicados de lectura, RLS, grants de tablas de negocio y revocación concurrente 2B. Las funciones públicas reemplazadas siguen SECURITY DEFINER/search_path vacío; las privadas nuevas quedan inaccesibles a clientes. No se amplían permisos de trackers ni se abren helpers.

La migración exige disponibilidad 2B y definición revisada del puente, obtiene locks solo durante instalación y aplica DDL atómicamente. No backfill, cambio de PK, normalización de estado ni reparación de correspondencias. La instalación repetida aborta sin modificar filas.

## Rollback y recuperación

[Procedimiento local](../EVOLUTION_GEOFENCE_CANONICAL_AUTHORITY_LOCAL.md). Rollback **operativo**: apagar gate de escritura antes de la parada y revocar EXECUTE al escritor público; conservar lectura, guard, RLS y datos. No reinstalar el puente con pérdida ni abrir permisos anteriores. Sin DROP CASCADE o eliminación de correspondencias creadas. Recuperación separada y explícita: concede EXECUTE dentro de una transacción que revierte si la disponibilidad/guards no son correctos. No reenvía solicitudes con resultado desconocido.

## Pruebas y evidencias

Las expectativas certificadas de 2B permanecen intactas. `evolution_2d1_local.py` ejecuta el arnés 2B completo y después `evolution_2d1_cases.py`; `--focused` es solo el atajo de desarrollo. Las simulaciones de discrepancias se crean explícitamente con privilegios del fixture en datos inventados, no mediante una vía de escritura de aplicación.

Cobertura añadida: sobrescritura reproducida ahora evitada; compatibilidad inversa; geometría con huecos, aliases y círculos; una versión por cambio geométrico; cambio solo legacy sin versión canónica; UUID/tenant/mapa/referencias; alta canónica sin duplicados; correspondencias ausentes/contradictorias y huérfanos sin reparación; entradas ambiguas; actor de recibos vacíos; aislamiento y denegaciones; capacidad no falsificable; error de proyección atómico; dos sesiones con escritura y revocación; último cupo; parada, recuperación bloqueada por protección deshabilitada y recuperación segura.

Resultados finales, todas las ejecuciones siguientes con **exit 0**:

| Comprobación | Resultado |
| --- | --- |
| Arnés conjunto nativo | **208/208**: 141 anteriores intactas + 67 nuevas |
| HTTP contra la nueva migración | **20/20**, dentro de una comprobación agregada del arnés; no sumar a 208 como suites independientes |
| HTTP 2B anterior | **20/20**, ejecutado antes de instalar 2D y conservado sin cambios |
| Vitest afectado | **286/286**, cinco suites |
| Build | **exit 0**, 2825 módulos; avisos previos de Browserslist/bundle |
| Diff | `git diff --check`, exit 0 |

Evidencias locales ignoradas por Git: `outputs/EVOLUTION_2D1_SQL_LOCAL_RESULTS.json` y `outputs/EVOLUTION_2D1_COMBINED_LOCAL_RESULTS.json`. La migración ensayada tiene SHA-256 `c6fcb77138dda3d3bf2801974a40aa546d3ce98e59b3b9575eae1e951f2c59be`.

Se reprodujo primero el fallo con el contrato anterior; con 2D la descripción canónica sobrevive al cambio legacy independiente. El ensayo de proyección fallida devuelve error y conserva exactamente el snapshot anterior. La parada deja ready=false y datos/historia intactos; deshabilitar el guard bloquea la recuperación y conserva EXECUTE revocado, y restaurar la protección permite recuperar sin replay. El contenedor temporal se elimina al finalizar.

Comandos: `python supabase/verification/evolution_2d1_local.py`; `npm test -- src/test/geofence-write.evolution2b5a.test.js src/test/geofence-authorization.evolution2b2.test.js src/test/geofence-errors.evolution2b5b-fix02.test.js src/test/geofence-error-clients.evolution2b5b-fix02.test.js src/components/geocercas/NuevaGeocerca.test.jsx`; `npm run build`.

Pruebas HTTP: solicitudes reales en loopback al código API existente y adaptador a las RPC instaladas en PostgreSQL local. Auth sintética; no proceso PostgREST ni sesión web real. El nombre de host Preview aparece en el adaptador como identidad de contrato, pero todo fetch externo está interceptado; cero conexiones remotas. No se certifica rollout remoto ni Android.

Los primeros intentos de desarrollo no sustituyen la ejecución final: uno falló al preparar un mapa sintético mediante DML sin la capacidad 2B; se corrigió exclusivamente el fixture. La ejecución focalizada posterior pasó 59 comprobaciones nuevas antes de añadir los últimos casos. No se alteraron pruebas anteriores para obtener ese resultado.

## Límite y siguiente paso

La configuración usada es PostgreSQL 17.6/PostGIS 3.3.7 del laboratorio certificado disponible; no se declara prueba con 17.11. Los controles de cuotas reales se reutilizan con configuración y callbacks sintéticos. La migración no certifica una copia del esquema remoto actual ni repara las discrepancias documentadas. Las lecturas de detalle/navegación del diagnóstico 2D siguen pendientes.

Tras los resultados locales, preparar revisión/instalación Preview como entrega separada y autorizada. Mantener la operación permanente apagada. No se ejecuta ningún paso remoto en esta entrega.

## Decisión

**GO local**: autoridad canónica transaccional y compatibilidad legacy implementadas y probadas, con rollback operativo. **No instalado ni validado remotamente**. Una instalación/piloto Preview requiere autorización separada y sus precondiciones; esta entrega no habilita nada en el servidor ni cierra toda la Fase 2D.
