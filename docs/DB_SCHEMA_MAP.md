# DB Schema Map

## Estado vigente — Evolution 7D: plan maestro cerrado en Preview

**GO para el cierre del alcance aprobado de las siete fases en Preview.** No autoriza migración a Producción ni activación permanente. [Informe final](GEOFIELD_EVOLUTION_FINAL_REPORT.md) y [arquitectura vigente](GEOFIELD_EVOLUTION_ARCHITECTURE_CURRENT.md). Se aceptan las limitaciones documentadas y la conservación legacy de 7C; no quedan bloqueos materiales abiertos dentro del alcance certificado. GPS, 3B, retención y archivo permanecen apagados según las últimas evidencias; 7D no cambia configuración. Los bloques de estado inferiores son antecedentes cronológicos, no pendientes vigentes.

### Alcance y precedencia del mapa

Actualización documental basada en contratos y certificaciones existentes; no es una nueva inspección remota ni acredita estructura vigente de Producción. La referencia archivada no sustituye migraciones instaladas y sus informes. Las descripciones de columnas históricas inferiores son orientativas y no autorizan ejecutar DDL ni retirar objetos. Autoridad significa decisión de negocio/autorización; compatibilidad activa no significa obsolescencia eliminable.


## Decisión vigente Evolution 7C

[7C conserva autoridades y compatibilidad](EVOLUTION_PHASE7C_RETIREMENT_DECISIONS.md). Cierre 7B verificado; ningún objeto SQL/API/dato retirado. Etiquetas históricas no autorizan una eliminación. Nota documental: no se inspeccionó ni modificó estructura remota.
## Precedencia vigente — Evolution 7A

Este mapa conserva etiquetas históricas. Para consolidación/retirada prevalece el [inventario dirigido 7A](EVOLUTION_PHASE7_LEGACY_INVENTORY.md), basado en cierres certificados y consumidores locales vigentes: geofences es autoridad transaccional con compatibilidad geocercas; tracker_positions sigue activo incluso en 4B; memberships y org_members participan en autorización conjunta. Ningún objeto se considera retirado por esta nota. No se reinspeccionó el esquema remoto en 7A.


Mapa de esquema de base de datos para `geocercas-app` (Supabase/PostgreSQL).

## Fuentes usadas

- Referencia local archivada: `_archive/prod_public_schema.sql` (no inspección actual de Producción)
- Migraciones activas: `supabase/migrations/`
- SQL operativo/demo: `supabase/sql/`
- Uso real en app/API: `api/`, `src/`, `server/`

## Convenciones del mapa

- `Canonica`: autoridad vigente del dominio, según contrato certificado; uso activo y autoridad no son sinónimos.
- `Compat/Legacy`: objeto historico o de compatibilidad que aun aparece en codigo.
- Multi-tenant principal por `org_id` (con compatibilidad historica en `tenant_id`).

## Dominios y objetos

### 1) Identidad y organizaciones

#### `public.organizations` (Canonica)

- Proposito: entidad tenant principal.
- PK: `id`
- Campos clave: `name`, `slug`, `owner_id`, `plan`, `active`, `suspended`, `is_personal`
- Relaciones:
- `memberships.org_id -> organizations.id`
- `geocercas.org_id -> organizations.id`
- `geofences.org_id -> organizations.id`
- `personal.org_id -> organizations.id`
- `asignaciones.org_id -> organizations.id`

#### `public.memberships` (Canonica)

- Proposito: membresia usuario-org con rol.
- PK logica: `(org_id, user_id)`
- Campos clave: `role` (`owner|admin|tracker|viewer`), `is_default`, `revoked_at`
- Uso: autorización por organización junto a org_members, organización activa, rol/runtime y revocación. Roles históricos o desconocidos no conceden acceso por defecto; ser admin en otra org no eleva al tracker invitado.

#### `public.profiles` (Canonica)

- Proposito: perfil app del usuario autenticado.
- PK: `id` (normalmente `auth.users.id`)
- Campos clave: `email`, `full_name`, `org_id`, `default_org_id`, `current_org_id`, `role`
- Uso: preferencias de contexto y datos de UI; profiles.role/org_id no conceden permisos por sí solos.

#### Objetos de soporte relacionados

- `public.roles` (catalogo de roles UI/admin)
- `public.user_organizations` (compat/legacy en algunas pantallas)
- `public.org_members` (fuente activa de autorización conjunta con memberships; no retirar); `public.org_users` (compatibilidad conservada)
- `public.org_invites`, `public.invitations`, `public.pending_invites`, `public.tracker_invites`

### 2) Personal

#### `public.personal` (Canonica)

- Proposito: trabajadores/personas operativas por organizacion.
- PK: `id`
- Campos clave:
- Identidad: `nombre`, `apellido`, `email`, `email_norm`, `telefono`, `phone_norm`, `documento`
- Estado: `vigente`, `activo`, `is_deleted`, `deleted_at`
- Contexto: `org_id`, `owner_id`, `user_id`, `position_interval_sec`
- Reglas notables:
- Soft delete (`is_deleted`)
- Normalizacion de identidad (`identity_key` generado)
- Intervalo minimo de envio (`position_interval_sec >= 300`)

#### `public.org_people` (Canonica en flujos nuevos)

- Proposito: relacion persona-organizacion normalizada.
- PK: `id`
- Campos clave: `org_id`, `person_id`, `vigente`, `is_deleted`

### 3) Geocercas

#### `public.geocercas` (compatibilidad y proyección activas)

- Proposito: geocercas historicas y operativas.
- PK: `id`
- Campos clave: `org_id`, `nombre`/`name`, `geojson`, `geom` (jsonb), `bbox`, `lat`, `lng`, `radius_m`, `active|activa|activo`, `is_deleted`
- Observacion: coexistencia de columnas heredadas y nuevas.

#### `public.geofences` (autoridad canónica transaccional y catálogo)

- Proposito: autoridad canónica con PostGIS. Ambas API reutilizan write_geofence_authorized y readiness; proyección legacy por correspondencia explícita, nunca por nombre o geometría parecida. Cuotas e historial se conservan.
- PK: `id`
- Campos clave: `org_id`, `name`, `geojson`, `geom` (geometry MultiPolygon), `lat`, `lng`, `radius_m`, `active`, `source_geocerca_id`
- Reglas notables:
- CHECK de forma (`polygon_geojson` o `lat/lng/radius`)
- Bounding box generado (`bbox`)

#### Puentes y vistas de compatibilidad

- `public.geofence_assignments`
- `public.geocerca_geofence_map`
- Vistas: `geocercas_feature`, `geocercas_geojson`, `geofences_compat`, `geofences_geojson`, `v_geofences_ui`, `v_geofences_active_ui`

### 4) Asignaciones y costos

#### `public.asignaciones` (Canonica)

- Proposito: asignacion persona-geocerca-actividad con ventana temporal.
- PK: `id`
- Campos clave:
- Referencias: `org_id`, `personal_id`, `org_people_id`, `geocerca_id`, `geofence_id`, `activity_id`
- Tiempo/estado: `start_date`, `end_date`, `period` (daterange), `start_time`, `end_time`, `estado`, `status`, `is_deleted`
- Frecuencia: `frecuencia_envio_sec`, `frequency_minutes`
- Reglas notables:
- Validacion de rango de fechas
- Soft delete

#### `public.activities` (Canonica)

- Proposito: catalogo de actividades para costos y planeacion.
- PK: `id`
- Campos clave: `org_id`, `tenant_id`, `name`, `active`, `hourly_rate`, `currency_code`

#### `public.activity_assignments` (Canonica en modulo costos)

- Proposito: asignacion directa tracker-actividad por fechas.
- PK: `id`
- Campos clave: `tenant_id`, `tracker_user_id`, `activity_id`, `start_date`, `end_date`

#### Vistas de costos/reportes

- `public.v_costos_detalle`, `public.v_costos_detalle_v2`
- `public.v_reportes_diario`, `public.v_reportes_diario_con_asignacion`

### 5) Tracking y asistencia

#### `public.tracker_positions` (fuente activa de ingesta y lectura GPS)

- Proposito: posiciones GPS basicas por tracker.
- PK: `id`
- Campos usados por contratos actuales: `id`, `org_id`, `user_id`, `lat`, `lng`, `recorded_at`, `created_at`. No confundir con alias de coordenadas de clientes o fuentes históricas.

#### `public.positions` (fuente alternativa/compatibilidad conservada)

- Proposito: ingesta enriquecida por org; no reemplaza universalmente tracker_positions en el despliegue certificado. 3B permanece deshabilitada.
- PK: `id`
- Campos clave: `org_id`, `user_id`, `personal_id`, `asignacion_id`, `lat`, `lng`, `recorded_at`, `source`, `battery`, `is_mock`

#### `public.tracker_logs` y `public.tracker_latest` (fuentes/proyecciones de compatibilidad conservadas)

- `tracker_logs`: historico de eventos/ubicaciones.
- `tracker_latest`: ultimo punto por usuario.

#### `public.tracker_assignments` (Canonica)

- Proposito: asignacion de trackers a geofences en periodos activos.
- PK: `id`
- Campos clave: `org_id`, `tracker_user_id`, `geofence_id`, `activity_id`, `start_date`, `end_date`, `period_tstz`, `active`, `frequency_minutes`

#### `public.tracker_geofence_events` (eventos conservados; contrato instalado en Preview)

- Fuente: `supabase/migrations/20260312120000_tracker_geofence_events.sql`
- Proposito: eventos `ENTER/EXIT` por geocerca.
- Campos clave: `org_id`, `user_id`, `personal_id`, `geocerca_id` (FK a `geofences.id`), `geocerca_nombre`, `event_type`, `lat`, `lng`, `source`, `created_at`
- RLS vigente: tracker exclusivamente actor propio; owner/admin por organización autorizada, incluidas fuentes/vistas legacy protegidas por FIX01. Una membresía genérica de la org no autoriza leer posiciones/eventos de otro actor.

#### Asistencia

- Tablas: `attendances`, `asistencias`, `attendance_events`; compatibilidad conservada. No equiparar asistencia derivada, jornadas y declaraciones/fichajes: sus evidencias y contratos difieren.
- Vistas: `v_attendance_last`, `v_attendance_daily`, `v_latest_attendance`

### 6) Billing y configuracion

#### `public.org_billing` (Canonica)

- Proposito: plan y estado de billing por organizacion.
- PK logica: `org_id`
- Campos clave: `plan_code`, `plan_status` (en scripts demo), `tracker_limit_override`, `over_limit`, `updated_at`

#### `public.app_settings` (Canonica)

- Proposito: settings globales de aplicacion.
- PK: `key`
- Campos clave: `value` (jsonb), `updated_at`, `updated_by`

### 7) Vistas clave para UI/API

- Contexto y membresia:
- `v_current_membership`, `my_memberships`, `my_org_ids`, `members_with_profiles`, `user_current_org`
- Personal y geocercas:
- `v_org_people_ui`, `v_personal_activo`, `v_geocercas_tracker_ui`, `v_geofences_ui`
- Costos/reportes:
- `v_costos_detalle`, `v_reportes_diario_con_asignacion`
- Tracking:
- `v_tracker_assignments_ui`, `v_positions_last_per_user`, `v_app_profiles`

## RPC/funciones SQL usadas por la app

### Contexto org y sesion

- `get_current_org_id`
- `current_org_id`
- `set_current_org`
- `ensure_user_context`
- `bootstrap_user_context` (invocada por backend; validar presencia en entorno)

### Organizaciones y membresias

- `create_organization`
- `set_member_role`
- `list_members_with_email`
- `remove_member`

### Invitaciones

- `invite_member`
- `cancel_invitation`
- `accept_invitation`
- `invite_member_by_email`

### Geocercas y admin

- `rpc_crear_geocerca`
- `f_admin_personal`
- `rpc_admin_assign_geocerca`
- `rpc_admin_upsert_phone`
- `admin_assign_role_org`
- `admins_list`
- `admins_remove`

### Costos y tracking demo

- `get_costos_asignaciones`
- `get_costos_asignaciones_v2`
- `resolve_org_for_tracker_dashboard` (referenciada en frontend; validar presencia en entorno)
- `load_demo_preview_dataset` (`supabase/sql/load_demo_preview_dataset.sql`)
- `demo_move_trackers` (`supabase/sql/demo_move_trackers.sql`)

## Relaciones principales (resumen)

- `organizations` 1:N `memberships`
- `organizations` 1:N `personal`
- `organizations` 1:N `geocercas` y 1:N `geofences`
- `personal` 1:N `asignaciones`
- `geocercas/geofences` 1:N `asignaciones` (segun flujo legacy/canonico)
- `activities` 1:N `asignaciones` y 1:N `activity_assignments`
- `tracker_assignments` referencia `geofences`, `activities` y tracker (`personal.user_id`)

## Seguridad (RLS)

- RLS activado en tablas sensibles de dominio (`organizations` relacionadas por membresia, `personal`, `geocercas`, `geofences`, `asignaciones`, `activities`, `positions`, `org_invites`, etc.).
- Patron dominante: acceso por pertenencia a `memberships` de la misma organizacion (`org_id`) y rol (`owner/admin/tracker`).
- Regla adicional: tablas demo como `tracker_geofence_events` tambien restringen por `memberships` activas.

## Notas de consistencia y deuda tecnica

- Coexisten objetos duplicados o de transicion: `geocercas` vs `geofences`, `attendances` vs `asistencias`, `tenant_id` vs `org_id`.
- Algunas referencias de codigo apuntan a objetos que pueden no estar en el dump principal (`resolve_org_for_tracker_dashboard`, `bootstrap_user_context`, `org_entitlements`).
- Recomendacion: mantener este mapa alineado con nuevas migraciones en `supabase/migrations/` y promover un set canonico unico por dominio.
## Planificación operativa

### `planning_items`

Tabla usada por el módulo `/planificacion` para registrar planificación operativa por organización, geocerca y actividad.

Columnas principales:

* `id uuid primary key`
* `org_id uuid not null`
* `geofence_id uuid not null`
* `activity_id uuid not null`
* `start_date date not null`
* `end_date date not null`
* `planned_hours numeric not null default 0`
* `planned_cost numeric not null default 0`
* `status text not null default 'draft'`
* `notes text`
* `created_by uuid not null default auth.uid()`
* `created_at timestamptz not null default now()`
* `updated_at timestamptz not null default now()`
* `archived_at timestamptz`

Estados válidos:

* `draft`
* `approved`
* `closed`
* `archived`

Restricciones:

* `end_date >= start_date`
* `planned_hours >= 0`
* `planned_cost >= 0`
* `status` limitado a los estados válidos
* `org_id` referencia `organizations(id)`
* `geofence_id` referencia `geofences(id)`
* `activity_id` referencia `activities(id)`

Índices:

* `planning_items_org_idx`
* `planning_items_org_period_idx`
* `planning_items_active_period_idx`
* `planning_items_org_geofence_idx`
* `planning_items_org_activity_idx`
* `planning_items_org_status_idx`

Seguridad:

* RLS activo.
* `SELECT`, `INSERT` y `UPDATE` permitidos solo a `owner/admin` de la organización.
* `DELETE` bloqueado.
* Archivo lógico mediante `archived_at` y `status = 'archived'`.

### Vistas relacionadas

#### `v_costos_detalle`

Vista base de costos operativos. Depende de:

* `asignaciones`
* `personal`
* `geofences`
* `activities`

Calcula:

* asignación
* organización
* persona
* geocerca
* actividad
* inicio/fin
* horas
* costo base

#### `v_tracking_coverage_preview`

Vista de cobertura de tracking. Depende de:

* `tracker_positions`

Calcula cobertura diaria por organización, usuario, persona y fecha:

* puntos capturados
* horas observadas
* minutos sin cobertura
* número de huecos
* porcentaje de cobertura
* nivel de confianza

#### `v_costos_hybrid_preview`

Vista híbrida para Planificación y reportes de costo auditado. Depende de:

* `v_costos_detalle`
* `asignaciones`
* `v_tracking_coverage_preview`

Calcula:

* `costo_base`
* `factor_cobertura`
* `costo_final`
* `estado_auditoria`

Esta vista es la fuente preferida para comparar planificación, costo operativo y evidencia de tracking.

#### `v_benchmarking_efficiency_preview`

Vista analítica para el módulo `/benchmarking`.

Estado:

* Disponible en Preview.
* Antecedente archivado que declaraba disponibilidad en Producción desde 2026-06-14; no verificado ni utilizado como certificación de Producción en Evolution 7D.

Depende de:

* `v_costos_hybrid_preview`
* `geofences`
* PostGIS `st_area(g.geom::geography)`

Propósito:

* Comparar eficiencia operativa entre asignaciones, geocercas, personas y actividades.
* Exponer métricas por unidad de área para gestión operativa.
* Mantener la lógica de área y costo en backend, no en frontend.

Columnas principales:

* `asignacion_id`
* `org_id`
* `personal_id`
* `geofence_id`
* `activity_id`
* `start_time`
* `end_time`
* `work_date`
* `period_day`
* `period_week`
* `period_month`
* `period_quarter`
* `period_semester`
* `period_year`
* `personal_nombre`
* `geofence_nombre`
* `activity_nombre`
* `area_m2`
* `horas_planificadas`
* `horas_observadas`
* `horas_benchmark`
* `fuente_horas`
* `hourly_rate`
* `costo_base`
* `costo_final`
* `horas_m2`
* `costo_m2`
* `points_count`
* `minutos_sin_cobertura`
* `numero_huecos`
* `porcentaje_cobertura`
* `nivel_confianza`
* `factor_cobertura`
* `estado_auditoria`
* `benchmarking_status`

Métricas canónicas:

* `horas_m2 = horas_benchmark / area_m2`
* `costo_m2 = costo_final / area_m2`

Notas:

* `area_m2` es la unidad canónica de área.
* La UI puede mostrar equivalentes en ha y km², pero esos valores son derivados visuales.
* La vista usa `security_invoker = true` para respetar el modelo RLS de las tablas/vistas base.
* Actualmente `tracker_positions.asignacion_id` no está poblado en Producción; por eso `fuente_horas` puede ser `PLANIFICADA`.
* Cuando el tracking móvil vincule posiciones a asignaciones, crear una vista intermedia `v_tracking_assignment_coverage_preview` y actualizar esta vista.
