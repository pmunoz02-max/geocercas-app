-- REVIEW ONLY. NOT APPLIED. Target: Supabase Preview mujwsfhkocsuuahlrssn.
-- Stage 1A: closed foundation. No API, RPC, seed data, billing or GPS changes.
-- Execute only after explicit authorization; transaction must be atomic.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

-- Existing id primary keys guarantee uniqueness. Composite references enforce
-- organization consistency and prevent moving historical referenced records.
ALTER TABLE public.activities ADD CONSTRAINT operations_activities_org_id_unique UNIQUE (org_id, id);
ALTER TABLE public.personal ADD CONSTRAINT operations_personal_org_id_unique UNIQUE (org_id, id);
ALTER TABLE public.asignaciones ADD CONSTRAINT operations_assignments_org_id_unique UNIQUE (org_id, id);
ALTER TABLE public.planning_items ADD CONSTRAINT operations_planning_org_id_unique UNIQUE (org_id, id);
-- geofences already has UNIQUE(org_id,id): geofences_incident_org_id_unique.

CREATE TABLE public.org_operations_settings (
  org_id uuid PRIMARY KEY REFERENCES public.organizations(id) ON DELETE RESTRICT,
  enabled boolean NOT NULL DEFAULT false,
  timezone text NOT NULL DEFAULT 'UTC' CHECK (length(timezone) BETWEEN 1 AND 100),
  updated_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.operation_units (
  id uuid PRIMARY KEY,
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  code text NOT NULL CHECK (code ~ '^[a-z][a-z0-9_]{0,39}$'),
  label text NOT NULL CHECK (length(trim(label)) BETWEEN 1 AND 80),
  symbol text NOT NULL CHECK (length(trim(symbol)) BETWEEN 1 AND 20),
  dimension text NOT NULL CHECK (dimension IN ('count','length','area','mass','time','custom')),
  decimal_places smallint NOT NULL DEFAULT 0 CHECK (decimal_places BETWEEN 0 AND 6),
  active boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id,id),
  UNIQUE (org_id,code)
);

CREATE TABLE public.work_orders (
  id uuid PRIMARY KEY,
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  activity_id uuid NOT NULL,
  geofence_id uuid,
  planning_item_id uuid,
  unit_id uuid NOT NULL,
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 160),
  notes text NOT NULL DEFAULT '' CHECK (length(notes) <= 4000),
  target_quantity numeric(20,6) NOT NULL CHECK (target_quantity > 0 AND target_quantity < 100000000000000),
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high','urgent')),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','ready','in_progress','paused','completed','cancelled','archived')),
  scheduled_start timestamptz,
  scheduled_end timestamptz,
  version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz,
  UNIQUE (org_id,id),
  CHECK (scheduled_start IS NULL OR scheduled_end IS NULL OR scheduled_end >= scheduled_start),
  CHECK ((status = 'archived') = (archived_at IS NOT NULL)),
  FOREIGN KEY (org_id,activity_id) REFERENCES public.activities(org_id,id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  FOREIGN KEY (org_id,geofence_id) REFERENCES public.geofences(org_id,id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  FOREIGN KEY (org_id,planning_item_id) REFERENCES public.planning_items(org_id,id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  FOREIGN KEY (org_id,unit_id) REFERENCES public.operation_units(org_id,id) ON UPDATE RESTRICT ON DELETE RESTRICT
);

CREATE TABLE public.work_order_participants (
  id uuid PRIMARY KEY,
  org_id uuid NOT NULL,
  work_order_id uuid NOT NULL,
  personal_id uuid NOT NULL,
  assignment_id uuid,
  active boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id,id),
  UNIQUE (org_id,work_order_id,personal_id),
  FOREIGN KEY (org_id,work_order_id) REFERENCES public.work_orders(org_id,id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  FOREIGN KEY (org_id,personal_id) REFERENCES public.personal(org_id,id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  FOREIGN KEY (org_id,assignment_id) REFERENCES public.asignaciones(org_id,id) ON UPDATE RESTRICT ON DELETE RESTRICT
);

CREATE INDEX work_orders_org_status_start ON public.work_orders(org_id,status,scheduled_start,id);
CREATE INDEX work_orders_activity ON public.work_orders(org_id,activity_id);
CREATE INDEX work_orders_geofence ON public.work_orders(org_id,geofence_id) WHERE geofence_id IS NOT NULL;
CREATE INDEX work_orders_planning ON public.work_orders(org_id,planning_item_id) WHERE planning_item_id IS NOT NULL;
CREATE INDEX work_orders_unit ON public.work_orders(org_id,unit_id);
CREATE INDEX work_order_participants_person ON public.work_order_participants(org_id,personal_id,work_order_id);
CREATE INDEX work_order_participants_assignment ON public.work_order_participants(org_id,assignment_id) WHERE assignment_id IS NOT NULL;

ALTER TABLE public.org_operations_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operation_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_order_participants ENABLE ROW LEVEL SECURITY;

-- Stage 1A is intentionally inaccessible to all application roles, including
-- service_role. Stage 1B will introduce reviewed transactional RPCs and grants.
REVOKE ALL ON public.org_operations_settings,public.operation_units,public.work_orders,public.work_order_participants
  FROM PUBLIC,anon,authenticated,service_role;

COMMENT ON TABLE public.org_operations_settings IS 'Operations foundation stage 1A. Closed access; no organizations enabled by installation.';
COMMENT ON TABLE public.operation_units IS 'Organization-specific units. No implicit conversion between units.';
COMMENT ON TABLE public.work_orders IS 'Execution orders separate from planning and GPS. Stage 1A closed foundation, no writable client contract.';
COMMENT ON TABLE public.work_order_participants IS 'Existing personnel references; assignment consistency beyond organization requires stage 1B validation.';

COMMIT;
