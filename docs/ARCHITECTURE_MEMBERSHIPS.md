# Architecture: Memberships y Roles por Organización

## Objetivo
Documentar el modelo operativo real de organizaciones y roles, alineado con los paths de implementación actuales.

## Modelo operativo canónico

Un usuario normal pertenece operativamente a una sola organización propia al crear su cuenta.
El rol tracker solo se adquiere por invitación de una organización específica.
Los roles son por organización, no globales.
Nunca se permite degradación automática de rol dentro de la misma organización.

## Source of truth de activeOrgId

Fuente canónica de sesión:
- `server/auth/_session.js` (`/api/auth/session`) lee membresías activas y `get_current_org_id`.
- Si `get_current_org_id` no está disponible, usa la org por defecto de membresía.

Proyección en frontend:
- `src/context/AuthContext.jsx` expone `activeOrgId` como `currentOrg?.id`.
- La UI de tracking consume `auth.activeOrgId` (ejemplo: `src/pages/TrackerDashboard.jsx`).

Regla práctica:
- No tomar `activeOrgId` desde query params ni estado local de página como fuente principal.
- El estado local solo puede ser auxiliar; la sesión canónica manda.
- En fallback de org por defecto se aplica jerarquía de rol: `owner > admin > tracker`.

## Bootstrap owner (alta inicial)

Path real:
1. `AuthContext` detecta sesión sin contexto completo y llama `POST /api/auth/ensure-context`.
2. `server/auth/_ensure-context.js`:
   - Si ya hay membresía activa, la reutiliza.
   - Si no hay membresía, busca org propia por slug/owner.
   - Si no existe, crea org por `create_organization` y asegura membership `owner`.
   - Marca org por defecto y persiste org actual (`set_current_org`/fallbacks).
3. `AuthContext` refresca sesión (`/api/auth/session`) y publica `activeOrgId`.

Resultado:
- Usuario normal queda operativamente en una sola org propia al bootstrap.

## Invitación tracker: emisión y aceptación

### Emisión de invitación tracker

Path:
- `api/invite-tracker.js` (proxy) -> `supabase/functions/send-tracker-invite-brevo/index.ts`.

Regla de autorización:
- El emisor debe ser `owner` activo en esa `org_id`.
- Si no es owner, responde forbidden.
- La identidad del owner se valida con su JWT (`x-user-jwt`) y no se sustituye por identidad tracker en este flujo.
- El owner puede emitir invitaciones consecutivas; para el mismo `org_id + email` se mantiene cooldown de entrega sin cambiar identidad.

### Aceptación de invitación tracker

Path:
- `api/accept-tracker-invite.js` valida JWT usuario y firma HMAC.
- Reenvía a `supabase/functions/accept-tracker-invite/index.ts`.
- Edge Function valida firma y ejecuta `safeUpsertMembership(..., new_role: "tracker")`.
- Luego enlaza `tracker_org_users` y hace `set_current_org` best-effort.

## Precedencia y regla de no degradación (same-org)

Precedencia efectiva en `safeUpsertMembership` (`supabase/functions/_shared/safeMembership.ts`):
- `owner > admin > tracker`.

Regla:
- Para el mismo par `(org_id, user_id)`, solo se permite mantener o subir rol.
- Nunca bajar rol automáticamente.

Comportamiento explícito:
- Same-org: si ya es `owner` o `admin`, aceptar invitación `tracker` mantiene el rol existente.
- Cross-org: roles son independientes; ser `owner` en org A no impide ser `tracker` en org B.

## Per-org roles (no globales)

- Un usuario puede tener roles distintos en organizaciones distintas.
- Toda autorización operativa se evalúa por membresía en `org_id`.
- No existe un rol global único de negocio para todas las orgs.

## Anti-patterns (prohibidos)

1. `upsert` directo a `memberships` con `role='tracker'`.
2. Sobrescribir rol en same-org durante aceptación de invitación.
3. Exponer selector de organización a usuarios normales de una sola org.

## Notas de implementación

- `src/components/OrgSelector.jsx` no renderiza selector si `canSwitchOrganizations` es falso o hay <=1 org.
- `src/context/AuthContext.jsx` bloquea cambio de org si `canSwitchOrganizations` es falso.
- `src/components/AppHeader.jsx` solo muestra selector cuando hay más de una org disponible.

## Capas de defensa

- Capa runtime (principal): `safeUpsertMembership` y flows proxy/edge.
- Capa DB adicional (segun despliegue): RPC `set_member_role` y `accept_invitation` con logica de no degradación en same-org (`supabase/migrations/20260317000100_*`, `20260317000300_*`).
- Capa DB (preview hardening): se reemplaza el trigger legacy de downgrade por integridad explícita de owner en `memberships` con tres triggers activos: `trg_memberships_owner_integrity_insert` (BEFORE INSERT), `trg_memberships_owner_integrity_update` (BEFORE UPDATE de `org_id`, `user_id`, `role`, `revoked_at`) y `trg_memberships_owner_integrity_delete` (BEFORE DELETE), todos sobre `public.enforce_membership_owner_integrity()` (`supabase/migrations/20260725100000_emergency_membership_integrity_preview.sql`). Además, se conserva `trg_enforce_membership_limit` para control de límite de membresías.
- Permisos de funciones en Preview: `ensure_tracker_membership` (ambas firmas) queda exclusivo para `service_role`; `is_org_admin` y `rpc_claim_tracker_pairing_code` revocan `anon` y solo permiten ejecución a roles autorizados (principalmente `authenticated` y `service_role`, según función).
- RLS de `memberships` en Preview: cinco políticas administrativas/propias, por nombre: `memberships_select_own`, `memberships_select_admin`, `memberships_insert_admin`, `memberships_update_admin` y `memberships_delete_admin`.

---

## Sin membresía: NO_ORG_CONTEXT y espera de invitación

Desde 2026-05, el endpoint `/api/auth/ensure-context` **ya no crea organización automática** para usuarios autenticados sin ninguna membresía. En vez de bootstrap automático:

- Devuelve HTTP 200 con `{ ok: false, code: "NO_ORG_CONTEXT", data: ... }`.
- El frontend debe mostrar pantalla de espera de invitación (onboarding para testers: cuenta creada, espera invitación o abre el enlace recibido).
- Solo si el usuario ya tiene al menos una membresía, se resuelve contexto normal y se expone la organización activa.

Esto evita crear organizaciones basura y permite flujos de onboarding controlados para testers y usuarios invitados.


## Evolution 2B.2 - Frontera local del dominio geocercas

Las dos API de geocercas comparten el resolver acotado server/api-lib/geofence-authorization.js: JWT verificado, org exacta, org_members y memberships vigentes/coherentes, rol por org. No se elige rol maximo entre organizaciones ni se reparan proyecciones. Lecturas con JWT del usuario, sin fallback service_role; mutaciones cerradas hasta 2B.3. No cambia el resolver global de sesion/invitaciones ni el de reconciliacion FIX-02. Ver [contrato](EVOLUTION_GEOFENCE_AUTHORIZATION_CONTRACT.md). Implementacion local, no publicada; no certifica RLS remota ni revocacion atomica de escrituras.

## Evolution 2B.4 - Paquete SQL local, no instalado

RLS de geofences/geocercas/mapa exige identidad propia y rol vigente coherente por org; no se suman permisos de roles en otras organizaciones. Tracker limitado a canonicos activos default/asignados vigentes y fuentes legacy explicitas. El writer mantiene coordinacion memberships -> org_members y capacidad privada transaccional para impedir bypass por DML/helpers antiguos. Helpers de autorizacion compartidos de otros dominios no se reescriben. API sigue bloqueada. [Resultados y limites](changes/2026-12-28-evolution-2b4-geofence-rls-helpers.md).

## Evolution 2B.5A - Integracion local, sin deploy

Las dos API aplican el mismo contexto de actor/org/rol antes de llamar al writer de backend. La credencial service_role no resuelve identidad ni lee catalogos del usuario; solo invoca readiness y el contrato de escritura. El gate queda OFF hasta instalacion/verificacion y activacion Preview autorizadas. No cambia la autoridad de org_members/memberships ni se amplian roles/runtime. [Informe 2B.5A](changes/2026-12-28-evolution-2b5a-api-integration.md).
