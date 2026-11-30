# 5I-B: API de configuración de formularios de incidencias

Preparada el 30 de noviembre de 2026 para Preview `mujwsfhkocsuuahlrssn`. El SQL NO está aplicado: requiere autorización del archivo exacto `outputs/GEOFIELD_INCIDENTS_STAGE5IB_REVIEW.sql`. SHA256 `5be06b6af0fc574b493803e792c1ac9781aa06220d5d221f79584d7ea5be3701`.

## Resultado y alcance

Nueva ruta `/api/incident-forms`, dentro de la función existente de autenticación. Disponible exclusivamente cuando el entorno Vercel es Preview y la URL Supabase corresponde al proyecto autorizado. No cambia la interfaz ni la captura de incidencias. No añade fotos, respuestas ni asignaciones a incidencias.

La identidad se deriva de la sesión verificada; tanto HTTP como SQL exigen owner/admin vigente. El SQL reutiliza la comprobación canónica de organización activa, membresías vigentes y módulo habilitado para nuevos cambios. Los tokens runtime y el rol tracker no pueden configurar. Un replay exacto conserva el resultado anterior después de desactivar el módulo, pero exige que el actor siga autorizado. Las tablas permanecen sin acceso directo para clientes y service_role.

## Contrato HTTP

- `GET ?org_id=UUID&mode=list&after=UUID`: vínculos activos e inactivos de la organización, orden UUID ascendente, hasta100, candidato101 y cursor exclusivo `next_id`.
- `GET ?org_id=UUID&mode=detail&id=UUID&before_revision=N`: estado actual e historial descendente, hasta100, candidato101 y cursor exclusivo `next_revision`.
- `POST` JSON `{org_id, operation_id, action:"save", data}`. `data` exige `id`, `category_id`, `subcategory_id` explícita (UUID/null), `form_id`, `form_version_id`, `schema_hash`, `expected_revision`, `active` booleano y `reason` no vacío de hasta2000 caracteres. Crear usa revisión0; actualizar exige la revisión actual. Todos los UUID de comando y operación se normalizan a minúsculas. No se aceptan campos de actor, snapshots o timestamps del cliente.

El objetivo de un vínculo es inmutable; la actualización solo permite activar/desactivar. Cambiar formulario o versión requiere desactivar el vínculo anterior y crear otro. Categoría y subcategoría son ámbitos separados, con unicidad activa garantizada por5I-A. Esta API no elige aún qué formulario mostrar en la captura; el contrato futuro priorizará subcategoría exacta sobre categoría.

Los formularios/versiones y categorías disponibles se consultan por las API existentes de Formularios y Catálogos. Esta entrega no duplica su edición/publicación ni incluye un directorio adicional.

## Auditoría, idempotencia y seguridad

Dos tablas nuevas cerradas con RLS: eventos por vínculo/revisión y operaciones por organización/actor/UUID. Ambas impiden UPDATE/DELETE. La escritura guarda estado y evento antes/después, motivo, actor y hora del servidor junto al journal, en una sola transacción. Si falla la auditoría, no queda cambio parcial.

Un bloqueo transaccional por operación serializa reintentos simultáneos. Misma operación/mismo payload devuelve la respuesta original aunque cambie después el vínculo. Misma operación con otro payload produce409. El bloqueo de fila y revisión esperada impiden que dos cambios simultáneos se acepten con la misma revisión. Ningún handler reintenta ni genera operaciones nuevas automáticamente.

Dos RPC públicas únicamente ejecutables por service_role actúan como frontera controlada sobre tablas cerradas; por ello necesitan SECURITY DEFINER, search_path vacío y comprobación interna del actor, sin conceder acceso a anon/authenticated. Se siguen las [recomendaciones oficiales sobre funciones y privilegios](https://supabase.com/docs/guides/database/functions). El helper de historial permanece en esquema privado. No hay SQL dinámico.

Límites HTTP: solicitud16KiB, respuesta1MB, timeout25s; SQL lock_timeout2s/statement_timeout15s. Errores seguros, caché no-store y validación de organización, identidad, revisión y cursores en las respuestas. Ausencia de migración devuelve503 `incident_forms_not_ready` para gestores autenticados. No hay borrado ni reclasificación automática.

## Evidencia

55 comprobaciones PostgreSQL17 aislado sin red aprobadas: prerrequisitos reales, privilegios, roles, replays, conflictos, auditoría atómica, concurrencia,107 revisiones y107 vínculos paginados, inmutabilidad y rollback guardado.372 pruebas API/regresión aprobadas, incluidos Formularios, Catálogos, Prioridad y Acciones; build2592 módulos correcto. Resultados en `GEOFIELD_INCIDENTS_STAGE5IB_SQL_TEST_RESULT.json` y `GEOFIELD_INCIDENTS_STAGE5IB_API_TEST_SUMMARY.json`.

Preview inspeccionado solo lectura: vínculos0, nuevas tablas/RPC ausentes, incidencias2 y respuestas8. Hash incidencias `da67fe7a4f2f554ff6b0ab9696777a7a`, respuestas `310c4eab207d372e7b68e4fbe6337482`, funciones públicas `72692d839ba7762c2f5e9cbcff305be9`.

Publicación confirmada: runtimee2df61bf8d23b91a10cc13db8a1d777ec459365b en Preview, Vercel success. HTTP real GET/POST sin sesión401 y DELETE405. Conciliación posterior solo lectura conserva los conteos y hashes anteriores; tablas/RPC nuevas ausentes. El piloto autenticado de escritura corresponde a5I-C tras aplicar SQL e interfaz. Sin cambios en APK, GPS, Auth, facturación ni Producción. El rollback propuesto se niega si existen eventos u operaciones y conserva la tabla5I-A.

2026-11-30 - SQL5I-B exacto autorizado y aplicado exclusivamente en Preview mujwsfhkocsuuahlrssn, migracion20261130190241. SHA256 5be06b6af0fc574b493803e792c1ac9781aa06220d5d221f79584d7ea5be3701. Dos tablas RLS cerradas y dos RPC service-only verificadas. Prueba RPC real en transaccion revertida: creacion, replay, conflictos de operacion/revision, no-op, lectura/listado, auditoria antes/despues, actor no autorizado e inmutabilidad aprobados; vinculos/eventos/operaciones cero al finalizar. Dos incidencias y ocho respuestas con hashes intactos; funciones publicas anteriores sin cambios. Cero advertencias nuevas de seguridad, solo dos INFO esperados por RLS sin politicas en tablas cerradas.55 pruebas SQL locales y372 API/regresion previas conservadas. API Preview publicada; interfaz/piloto HTTP autenticado pendientes5I-C. Sin APK ni Produccion. Evidencia GEOFIELD_INCIDENTS_STAGE5IB_APPLIED.json.
