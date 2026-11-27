# Validación de Fase 1A aplicada

Fecha: 2026-11-27. Destino remoto propuesto: Preview mujwsfhkocsuuahlrssn.
Estado actual: SQL autorizado, aplicado y verificado exclusivamente en Supabase Preview.
Migración: operations_foundation_stage1a_preview, versión 20261127230339.
SHA256 aprobado: C09F29E074A9C5E0330AA8D49B0F00E21A0E533B6F9A9EF7BDDE953F0CF7127A.
Las secciones de preparación siguientes conservan evidencia anterior a la aplicación.

## Verificación remota posterior a la autorización

- Proyecto confirmado por get_project: mujwsfhkocsuuahlrssn / pruebatugeo, ACTIVE_HEALTHY.
- Archivo cotejado por SHA256 con el SQL revisado y probado localmente.
- Preflight: cuatro tablas ausentes; ninguna de las cuatro constraints nuevas existía.
- apply_migration devolvió success=true. SQL íntegro autorizado, sin modificaciones.
- Cuatro tablas presentes, cada una con relrowsecurity=true.
- Cero filas en configuración, unidades, órdenes y participantes; cero organizaciones activadas.
- Cero privilegios inesperados en siete operaciones de tabla para anon/authenticated/service_role.
- Cuatro constraints únicos compuestos y siete índices operativos presentes.
- Referencias compuestas verificadas hacia actividad, geocerca, planificación, unidad,
  orden, persona y asignación de la misma organización.
- Registro confirmado en supabase_migrations.schema_migrations: 20261127230339.
- Advisor: cuatro avisos nuevos INFO rls_enabled_no_policy, intencionales para tablas cerradas.
  El total de este tipo pasa de 33 a 37. Otros conteos se mantienen: 85 search_path,
  3 extensiones en public, 286 funciones definer anon, 293 definer authenticated y 1 Auth.
- No se modificaron avisos existentes, Producción, billing, GPS ni Android.
- No se ejecutaron fixtures ni pruebas destructivas remotas; reversión solo probada localmente.

Referencia del aviso esperado:
https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy

## Inspección remota de solo lectura

Proyecto Preview ACTIVE_HEALTHY, PostgreSQL 17. Se consultaron metadatos de tablas,
columnas, constraints, claves, índices, triggers, funciones, grants, políticas y default ACL.
La consulta de catálogos se ejecutó con BEGIN TRANSACTION READ ONLY, timeout local y ROLLBACK.
No se ejecutaron INSERT, UPDATE, DELETE, DDL ni migraciones en Supabase.
Snapshot sin filas de negocio: GEOFIELD_OPERATIONS_PREVIEW_METADATA.json.
No se consultó Producción ni se cambiaron claves o configuración de entornos.

## Pruebas locales

Se inició Docker Desktop y se utilizó postgres:17-alpine en un contenedor temporal
llamado geofield-operations-review-20261127, con --network none y sin puertos publicados.
No se conectó a Supabase ni se montaron sus archivos o credenciales.

- Bootstrap mínimo de dependencias: compila.
- SQL de fundación exacto: compila y confirma transacción local.
- Cuatro tablas con RLS: comprobadas.
- Siete privilegios de tabla comprobados para cada uno de anon/authenticated/service_role
  en las cuatro tablas: ninguno permitido, incluso con grants heredados simulados.
- Cero organizaciones configuradas por instalar: comprobado.
- 18 casos negativos de constraints: aprobados. Incluyen los cuatro vínculos de órdenes,
  los tres de participantes, cinco cambios de organización en entidades referenciadas,
  cantidad cero/NaN, archivo sin fecha, fechas inversas, precisión de unidad y duplicado.
- Fixtures funcionales finalizan con ROLLBACK.
- Reversión con datos existentes: rechazada como se esperaba; datos conservados.
- Reversión con tablas vacías: aprobada; tablas base conservadas y constraints añadidos retirados.

El contenedor temporal y su volumen se retiraron al terminar. Docker Desktop queda iniciado;
no se detiene el servicio compartido del usuario.

## Límites y pendientes

El bootstrap local reproduce solo dependencias mínimas a partir del esquema inspeccionado.
No reproduce todos los triggers, roles, ACL heredadas, dependencias de funciones ni carga de Preview.
No se ha probado la instalación real, lock_timeout, concurrencia ni reversión sobre Preview.
No hay API, interfaz, avances, sesiones, fotos ni Android Operations en Fase 1A.
No se activó una organización ni se modificaron billing/GPS.
No se ejecutó build web: no se cambió código ejecutable de la aplicación.
No hay commit, push ni deployment de esta preparación.

## Alcance de la autorización recibida

El usuario autorizó GEOFIELD_OPERATIONS_FOUNDATION_REVIEW.sql únicamente en
Supabase Preview mujwsfhkocsuuahlrssn. Crea cuatro tablas cerradas, siete índices
operativos y cuatro constraints únicos compuestos en tablas existentes.
Las claves compuestas protegen organización e historial; sus referencias restringirán
borrados y cambios de organización cuando existan registros Operations relacionados.
No inserta datos ni habilita clientes. Permisos y advisors posteriores revisados.
La validación de este paso precede RPC/API/interfaz; no autoriza Producción.
