# Incidencias 5B — API de catálogos, auditoría e idempotencia

2026-11-30. Preparada exclusivamente para rama Preview y Supabase `mujwsfhkocsuuahlrssn`. SQL exacto autorizado y aplicado como20261130102441. La preparación siguiente se conserva como revisión previa; el registro aplicado está al final. SHA256 del archivo exacto propuesto: `D415A429D77A73E3C68EEE8BA00152AF963AF138F37D8C8F99DCE90BEC33D64F`.

## Alcance y reutilización

Se reutilizan incident_categories e incident_subcategories de5A, el verificador de sesión web/runtime existente y la función Vercel de enrutamiento. Nueva ruta `/api/incident-catalog`, contrato puro `lib/incident-catalog.js` y handler independiente. No se crean nuevas funciones Vercel ni rutas de escritura sobre incidents. No cambia ninguna incidencia, categoría antigua, foto, formulario, cola, GPS, jornada, plan comercial o cuenta Auth. No hay editor nuevo en esta etapa.

Inspección viva: columnas/constraints/RLS/ACL de5A, organizaciones, roles y settings; las tablas5A siguen vacías. Las nuevas RPC, schema privado, operaciones y eventos aún no existen. Conteos antes/después de la preparación:0 categorías,0 subcategorías,1 incidencia,1 evento antiguo y26.644 posiciones GPS. Sin escrituras remotas durante esta preparación.

## Permisos

El backend obtiene el actor de la sesión verificada, nunca del cuerpo. Se admite `x-incident-catalog-user` como comprobación adicional de identidad esperada. Propietarios/administradores pueden escribir y ver auditoría; tracker web/runtime solo puede leer catálogo activo. Runtime nunca escribe. La RPC vuelve a comprobar organización activa/no suspendida, org_members activo y memberships no revocado, con roles coherentes. Roles viewer o membresías discordantes quedan denegados.

Las escrituras y lecturas de trackers exigen Incidencias habilitado. Los administradores pueden consultar catálogo inactivo/auditoría aunque el módulo se desactive. La autorización se repite incluso para replay de una operación anterior; no se recuperan respuestas tras revocación. Los bloqueos FOR SHARE conservan las filas de autorización durante la transacción. Se mantienen las cuatro tablas cerradas al acceso directo de PUBLIC/anon/authenticated/service_role. Solo service_role puede ejecutar las dos RPC públicas; es el backend de confianza quien suministra p_actor. No son RPC para invocar desde el navegador con una clave pública.

## Escritura y concurrencia

`POST /api/incident-catalog` acepta exclusivamente org_id, operation_id, entity, action y data. entity: category/subcategory. Acciones: create, update (etiquetas completas), set_active. UUID estable, etiquetas ES/EN/FR, código ASCII estable. Código, padre y organización no se editan ni se trasladan. No hay eliminación. Cambios de etiqueta o estado requieren expected_version y motivo de1–1000 caracteres; incrementan versión una sola vez.

Una categoría con hijos activos no puede desactivarse: primero se desactivan explícitamente sus hijos. Una subcategoría no se crea/reactiva bajo un padre inactivo o de otra organización. No hay cascadas implícitas ni sustituciones silenciosas.

Todas las escrituras de catálogo de una organización se serializan con un advisory lock transaccional; las configuraciones son de baja frecuencia. Evita carreras padre/hijo y UUID/replay, sin bloquear otras organizaciones. Timeout de bloqueo2 s y timeout SQL15 s; errores transitorios se devuelven como retry_later. No equivale a una prueba de carga para grandes volúmenes.

La nueva incident_catalog_operations conserva hash SHA256 de actor/entidad/acción/payload JSONB canónico y respuesta del servidor por organización/operation_id. Mismo UUID y mismo payload/actor devuelve la respuesta original aunque el registro haya cambiado después; UUID con otro payload o actor devuelve operation_conflict. Reenviar siempre el mismo comando hasta confirmar; un cambio de intención requiere otro UUID. Los conflictos de negocio usan PT409, no SQLSTATE40001, para evitar reintentos automáticos de PostgREST sobre una condición que exige intervención.

incident_catalog_events conserva una entrada por mutación aceptada, con actor, motivo, versión, before_state, after_state, operation_id y recepción del servidor. Replays y errores no añaden eventos. Las RPC no permiten actualizar/eliminar journal o auditoría; el cierre ACL impide cambios directos por roles de aplicación. No se promete resistencia a modificaciones realizadas por un superusuario de la base fuera del contrato.

## Lecturas y errores

`GET /api/incident-catalog?org_id=...&entity=category` lista categorías. Para subcategorías se exige entity=subcategory y category_id. mode=detail exige id. mode=events exige id y permiso administrativo. Paginación de1–100 filas; lista por UUID ascendente con after exclusivo y auditoría por versión descendente con before_version exclusivo. Respuesta incluye has_more y next_cursor, nunca offsets ni una declaración de exportación completa. Son páginas del catálogo vigente, no un snapshot histórico de toda la configuración; el editor/caché offline requerirá su propio control de versión en5C.

Los trackers solo ven categorías activas e hijos activos de padres activos, sin created_by ni eventos internos. El historial completo permanece accesible a administradores. Cache-Control no-store, private, cuerpo máximo16 KiB, validación por whitelist y respuesta máxima1 MB. Errores sanitizados:401 sin autenticación,403 sin permiso,409 conflicto,422 validación SQL,503 catálogo aún no instalado o reintento transitorio. Campos inválidos detectados por el handler se rechazan400 antes de llamar RPC. Producción devuelve404 antes de abrir conexión.

## Validación y pendientes

- 77 comprobaciones PostgreSQL17 local aislado: permisos, roles, módulo desactivado, revocación antes de replay, fronteras de organización, versiones, código/padre inmutables, nombres históricos, paginación, auditoría y preservación de incidencia antigua.
- Concurrencia real de conexiones: replay paralelo, dos ediciones con la misma versión, creación de hijo frente a desactivación de padre. Solo un ganador cuando corresponde; cero hijos activos con padre inactivo.
- Rollback con auditoría no vacía rechazado; rollback vacío conserva5A e incidencias; reaplicación con journal vacío aprobada. Contenedor local retirado.
- 73 pruebas Node de API, contratos, Incidencias y enrutamiento compartido aprobadas. Build Preview configurado correcto. No se cambió interfaz; no corresponde revisión visual de un editor aún inexistente.

Estos ensayos usan fixtures/identidad sintética local y dependencias HTTP simuladas en pruebas Node. No se ha hecho una escritura autenticada contra Preview ni una prueba PostgREST HTTP nueva. Hasta autorizar e instalar el SQL exacto, la API publicada responde catalog_not_ready a solicitudes autorizadas. Después se verifican migración, ACL, RPC, regresión y conciliación en Preview antes de iniciar5C (editor/captura compatible).

SQL principal y rollback de revisión: outputs/GEOFIELD_INCIDENTS_STAGE5B_REVIEW.sql y GEOFIELD_INCIDENTS_STAGE5B_ROLLBACK_REVIEW.sql del espacio de trabajo. Copias en supabase/preview-releases/incidents-stage5b, fuera de migraciones automáticas. Archivo generado con Supabase CLI migration new. Prueba reproducible: `python scripts/test-incident-catalog-stage5b.py --report <ruta-de-salida.json>` (Docker y postgres:17 locales; no conecta a Supabase remoto).

## Reversión

La reversión propuesta requiere autorización independiente, bloquea ambas tablas nuevas y se niega si existe journal o auditoría. Elimina solo RPC/schema/helper y dos tablas de5B, sin CASCADE y sin borrar5A/incidencias. Con uso real debe preservarse el historial y preparar una estrategia específica; no ejecutar ese rollback. No se aplicó ningún rollback remoto.

Referencias: [RLS y permisos](https://supabase.com/docs/guides/database/postgres/row-level-security), [control de bloqueos PostgreSQL](https://www.postgresql.org/docs/17/explicit-locking.html). Se conserva la separación Preview/Producción.

2026-11-30 — SQL5B exacto autorizado y aplicado solo en Preview mujwsfhkocsuuahlrssn: incidents_catalog_api_stage5b_preview /20261130102441. SHA256 D415A429D77A73E3C68EEE8BA00152AF963AF138F37D8C8F99DCE90BEC33D64F. Cuatro tablas de catálogo/journal/eventos con RLS y sin acceso directo cliente/service_role; dos RPC EXECUTE solo service_role y helper invoker privado con search_path cerrado. Pasaron42 comprobaciones RPC/permisos reales dentro de transacción revertida: creación, replay idéntico, conflictos de payload/versión, coherencia padre/hijo, paginación y snapshots de auditoría, actor inválido,24 denegaciones de tabla y4 denegaciones RPC cliente. Catálogos/journal/auditoría finales en cero;1 incidencia,1 evento antiguo y26.644 posiciones conservados; hashes de6 funciones antiguas, settings y contenido de incidents iguales antes/después. Asesores WARN idénticos; INFO RLS sin políticas56→58 por las dos tablas cerradas nuevas, sin ampliar grants. Sin nuevas cuentas/sesiones Auth, seed, UI, APK ni Producción. Validado alcance SQL/RPC; API publicada498040c con73 pruebas locales y build, piloto HTTP autenticado/interfaz pendiente de5C. Evidencia GEOFIELD_INCIDENTS_STAGE5B_APPLIED.json.
