# Fase 5A — catálogo universal de Incidencias

2026-11-30. Aplicada con autorización expresa en Supabase Preview `mujwsfhkocsuuahlrssn`, migración 20261130095932. El texto de preparación siguiente se conserva como revisión previa; el registro de aplicación está al final. La prueba física de 4D queda diferida por decisión del usuario, sin declarar completa la Fase 4. GeoField incluye seguimiento de flotas; las categorías propuestas no presuponen seguimiento exclusivo de personas ni uso agrícola.

## Auditoría y reutilización

Revisión estática de módulo, traducciones, transporte, cola, reportes y migraciones; revisión viva de columnas, PK/FK, índices, constraints, triggers, funciones, ACL y políticas de las tablas de incidencias. Preview ACTIVE_HEALTHY / PostgreSQL17. Existen org_incident_settings, incidents, incident_observations, incident_operations, incident_evidence e incident_events: RLS activo, cero políticas, cero permisos directos de PUBLIC/anon/authenticated/service_role y cero triggers de usuario. Sus RPC service_role conservan actor verificado en backend. No se propone ampliar estos permisos.

En la consulta de metadatos, incidents.category está restringida a pest/disease/anomaly/other, y la interfaz tiene etiquetas agrícolas. Existen severidad, estados, observaciones, medidas correctivas, evidencias privadas, mapas, CSV y cola offline: se reutilizan. Incidencias y eventos tienen un registro cada uno; tracker_positions tiene26.644. Solo se consultaron metadatos y conteos, sin exportar el contenido de incidencias ni ubicaciones. No existen incident_categories ni incident_subcategories.

## Entrega exacta y límites

Dos tablas nuevas cerradas: incident_categories y incident_subcategories. Organización, UUID, código estable ASCII, etiquetas ES obligatoria y EN/FR opcionales, activo, versión positiva, creador y timestamps finitos. La subcategoría referencia una categoría del mismo org_id por FK compuesta. El modelo de dos niveles evita árboles recursivos y ciclos sin funciones ni triggers. Código único por organización para categorías, por categoría para subcategorías; un código puede repetirse en otra organización. Claves e índices soportan consultas por organización/padre y referencias a autores. ON DELETE/UPDATE RESTRICT conserva referencias.

Las dos tablas llevan RLS y REVOKE ALL explícito para PUBLIC, anon, authenticated y service_role, incluso frente a default privileges amplios. Cero políticas/RPC/escritores/seed; no se activan módulos. No se cambian incidents.category ni sus constraints, registros, RPC o configuración. No se añade UI, no se altera Android, formularios, GPS, facturación ni Producción.

La base sola no ofrece edición auditada ni idempotencia, autorización por membresía, snapshots de nombres, desactivación coherente de hijos o transiciones de versión. Esas condiciones deben implementarse y probarse antes de habilitar cualquier escritor en5B. created_by referencia identidad existente, no prueba membresía por sí solo. Los timestamps/versiones son campos con validaciones básicas, no un flujo de auditoría aún.

## Secuencia 5B y siguientes

- API de catálogo con actor del servidor, rol owner/admin vigente, idempotencia, bloqueo/versionado y eventos inmutables. Códigos/identidades estables; desactivación en lugar de borrado.
- Integración compatible con incidencias antiguas: referencias opcionales y snapshots al crear una incidencia nueva; una etiqueta actual nunca reclasifica el historial por coincidencia de código. Clientes antiguos continúan con sus cuatro categorías.
- Editor ES/EN/FR, selección por tracker, mensajes rojos, conflictos y cola offline conservando UUID, organización, categoría y versión originales. Catálogos no disponibles no deben producir sustituciones silenciosas.
- Prioridad y responsable separados de severidad; formularios específicos mediante el motor versionado existente, acciones y resolución sobre el historial actual. No crear un módulo sanitario paralelo.
- Ejemplos configurables, no seeds: avería, neumáticos, mantenimiento y entrega para flotas; inspección y seguridad para campo; plaga/enfermedad cuando lo requiera una organización agrícola.

## Revisión y reversión

Archivos exactos en outputs del espacio de trabajo: GEOFIELD_INCIDENTS_STAGE5A_REVIEW.sql y GEOFIELD_INCIDENTS_STAGE5A_ROLLBACK_REVIEW.sql. La migración se generó con Supabase CLI2.109.1 en proyecto local aislado y se conserva en supabase/preview-releases/incidents-stage5a; no está en el directorio de migraciones automáticas. No ejecutar db push para aplicarla.

Reversión propuesta solo para tablas vacías, con bloqueo exclusivo y comprobación antes del DROP, sin CASCADE. Si hay datos o dependencias posteriores debe conservarse el historial y preparar otra revisión; la autorización de aplicación no autoriza rollback remoto.

Pruebas SQL locales con PostgreSQL17 aislado, fixture sintético, red deshabilitada y sin puertos publicados. Comprueban compilación, aislamiento, permisos, traducciones/códigos, PK/FK, invariantes, preservación de fila antigua, rechazo de reversión no vacía, rollback vacío y reaplicación. No certifican integración con todos los objetos remotos. Resultado y hash se adjuntan después de terminar los controles.

Referencias revisadas: [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [changelog](https://supabase.com/changelog.md). Los cambios de CLI/SDK anunciados no requieren actualización de dependencias para esta propuesta de DDL básico.

Validación final: 52/52 controles SQL locales aprobados; 33/33 pruebas de regresión Incidencias aprobadas. Hash SHA256 exacto del SQL: DEA7BCF6CF70E942C9E131F7A576C4199415232C711A93209D81FD6265E6B059. Contenedor local retirado al terminar. Sin cambios de código ejecutable, no se repite build de aplicación. La consulta remota final mantiene1 incidencia,1 evento y26.644 posiciones; tablas propuestas ausentes. No se ejecutó SQL remoto. Script reproducible del espacio de trabajo: work/incidents5a-local-test.py; resultado outputs/GEOFIELD_INCIDENTS_STAGE5A_LOCAL_TEST_RESULT.json.

2026-11-30 — Usuario autoriza SQL5A exacto únicamente en Preview mujwsfhkocsuuahlrssn. Hash DEA7BCF6CF70E942C9E131F7A576C4199415232C711A93209D81FD6265E6B059 comprobado; aplicada incidents_catalog_foundation_stage5a_preview /20261130095932. Dos tablas vacías, RLS activo, cero políticas y privilegios exclusivos postgres. Pasaron24 denegaciones reales SELECT/INSERT/UPDATE/DELETE para anon/authenticated/service_role en ambas tablas, en transacción revertida. Se preservan hashes de las6 funciones y constraints de incidents; conteos1 incidencia,1 evento y26.644 posiciones. Asesores WARN sin cambios; INFO RLS sin políticas54→56, esperado por las2 tablas cerradas. Sin seed, activación, API/escritores nuevos, UI, APK o Producción. 5A aplicada/verificada; siguiente5B API con auditoría/idempotencia antes de habilitar catálogos. Ver GEOFIELD_INCIDENTS_STAGE5A_APPLIED.json.
