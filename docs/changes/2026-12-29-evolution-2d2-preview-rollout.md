# Evolution 2D.2 — Instalación y piloto Preview

Estado intermedio: SQL instalado/verificado; publicación y piloto pendientes. No es un GO final.

## Identidad y paquete

Rama preview, HEAD base f54e9cb8969f625a0bf0976e4eec577caa1b7a30 y origin/preview iguales antes del trabajo. Proyecto verificado por conector: mujwsfhkocsuuahlrssn, host db.mujwsfhkocsuuahlrssn.supabase.co, ACTIVE_HEALTHY, PostgreSQL17.6. Solo Vercel geocercas-app-v3/prj_XAitX89OyfR7Jh79yZw4Mi1O3TmM, entorno Preview.

Única migración instalada: 20261228220000_evolution_2d1_canonical_authority_preview.sql, SHA-256 c6fcb77138dda3d3bf2801974a40aa546d3ce98e59b3b9575eae1e951f2c59be. No se reinstalaron las cuatro migraciones 2B. apply_migration success=true, 2026-12-29 UTC. [Implementación local](2026-12-28-evolution-2d1-canonical-authority-local.md), [rollback](../EVOLUTION_GEOFENCE_CANONICAL_AUTHORITY_LOCAL.md).

## Precondiciones e integridad

Inspección READ ONLY de columnas, PK/índices únicos, FK/CHECK, defaults, triggers, dependencias declaradas y ACL. Contrato anterior ready=true, hashes esperados del escritor/puente. No había canonical_scope. Coinciden índices de fuente única por org y default activo; mapa con timestamps obligatorios y defaults now(), compatible con INSERT explícito de tres columnas. CHECK legacy de presencia geométrica/radio positivo y trigger adicional de refresco de uso conservados; el adaptador existente alinea geometrías enviadas. pg_depend no lista consumidores del escritor/puente; no se infiere ausencia de consumidores PL/pgSQL a partir de ese catálogo: se revisó también el trigger y el código API.

Baseline global: geofences16, geocercas15, mapa1, versiones geométricas17, versiones de referencias16, asignaciones48, tracker_assignments7. Cero geometrías inválidas, fuentes o extremos de mapa incorrectos; seis discrepancias históricas entre flags legacy, conservadas sin regularizar.

Gate de escritura de la variable exclusiva Preview/branch preview cambiado temporalmente a false. Redeploy del mismo SHA: dpl_4NuJfgBpc9cZ8zPPtNXuQMTnVmKS, READY. POST de control con UUID deliberadamente inválido:503/geofence_write_contract_unavailable/outcome not_attempted; no mutación posible ni incluso con gate abierto. Primera solicitud Runtime.evaluate agotó la espera corta; solo se repitió esa entrada inválida/no escribible. El control inicial con un UUID planificado fue rechazado por revisión automática y no se ejecutó; se sustituyó por la alternativa no escribible.

Tras instalar, verificador 2D READ ONLY correcto: ready=true, authority_revision evolution-2d1-v1, protocolo compatible evolution-2b5a-v1. **Conteos y SHA-256 de las siete tablas idénticos al baseline**. Nuevas capacidades privadas, FORCE RLS y ACL postgres-only; escritor público conserva solo postgres/service_role. Sin ampliación de permisos.

Evidencias locales en outputs/2D2_PREFLIGHT.json, 2D2_STRUCTURE.json, 2D2_BASELINE.json, 2D2_INSTALL.json, 2D2_VERIFY.json, 2D2_AFTER_INSTALL.json, 2D2_AFTER_INSTALL_COMPARISON.json y 2D2_PERMISSIONS.json. Contienen agregados/metadatos, no credenciales. No se confunde la prueba local HTTP con el piloto real remoto pendiente.

## Publicación y piloto

Pendientes. Cuenta administrativa existente pruebatugeo@gmail.com, owner, org pruebatugeo ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a,4 activas/250; selección realizada sin cerrar sesión. Test Limite Org5500b0ab-fa37-4232-89ae-31d70ccc56a9 está1/1 y queda solo para rechazo de cuota.

Solo altas sintéticas nuevas para el piloto, edición y desactivación al terminar; sin reparación de datos anteriores. Comparar después huellas de filas originales excluyendo únicamente las entidades nuevas del piloto y sus versiones.

## Límites

Sin Producción, main, DEMO, promoción, cambio de planes/cuotas ni automatización permanente. Recuperación segura preparada y autorizada ante fallo material. El paquete local conserva208/208 comprobaciones,20/20HTTP,286/286Vitest y build exit0; no se repiten suites sin un cambio funcional.
