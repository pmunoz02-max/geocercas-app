-- REVIEW ONLY: exact approval required for Preview mujwsfhkocsuuahlrssn.
-- Closed foundation. No RPC, grants, seed, backfill or changes to legacy incidents.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
CREATE SCHEMA incident_actions_private;
REVOKE ALL ON SCHEMA incident_actions_private FROM PUBLIC,anon,authenticated,service_role;

CREATE TABLE public.incident_corrective_actions (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 org_id uuid NOT NULL,
 incident_id uuid NOT NULL,
 title text NOT NULL CHECK(title=btrim(title) AND length(title) BETWEEN 1 AND 200),
 description text NOT NULL DEFAULT '' CHECK(length(description)<=4000),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','in_progress','completed','cancelled')),
 responsible_id uuid REFERENCES public.personal(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 responsible_snapshot jsonb,
 due_at timestamptz CHECK(isfinite(due_at)),
 due_timezone text,
 resolution_note text NOT NULL DEFAULT '' CHECK(length(resolution_note)<=4000),
 finished_at timestamptz CHECK(isfinite(finished_at)),
 version bigint NOT NULL DEFAULT 1 CHECK(version>0),
 created_by uuid NOT NULL REFERENCES auth.users(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 updated_by uuid NOT NULL REFERENCES auth.users(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 created_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp() CHECK(isfinite(created_at)),
 updated_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp() CHECK(isfinite(updated_at)),
 UNIQUE(org_id,incident_id,id),
 FOREIGN KEY(org_id,incident_id) REFERENCES public.incidents(org_id,id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 CHECK((responsible_id IS NULL AND responsible_snapshot IS NULL) OR
  (responsible_id IS NOT NULL AND responsible_snapshot IS NOT NULL AND jsonb_typeof(responsible_snapshot)='object')),
 CHECK((due_at IS NULL AND due_timezone IS NULL) OR (due_at IS NOT NULL AND due_timezone IS NOT NULL)),
 CHECK((status IN ('pending','in_progress') AND finished_at IS NULL AND resolution_note='') OR
  (status IN ('completed','cancelled') AND finished_at IS NOT NULL AND length(btrim(resolution_note))>0)),
 CHECK(updated_at>=created_at),
 CHECK(finished_at IS NULL OR finished_at>=created_at)
);
CREATE INDEX incident_corrective_actions_list_idx ON public.incident_corrective_actions(org_id,incident_id,created_at DESC,id DESC);
CREATE INDEX incident_corrective_actions_due_idx ON public.incident_corrective_actions(org_id,due_at,id) WHERE status IN ('pending','in_progress');
CREATE INDEX incident_corrective_actions_person_idx ON public.incident_corrective_actions(responsible_id) WHERE responsible_id IS NOT NULL;
CREATE INDEX incident_corrective_actions_creator_idx ON public.incident_corrective_actions(created_by);
CREATE INDEX incident_corrective_actions_updater_idx ON public.incident_corrective_actions(updated_by);

CREATE TABLE public.incident_corrective_action_events (
 org_id uuid NOT NULL,
 incident_id uuid NOT NULL,
 action_id uuid NOT NULL,
 version bigint NOT NULL CHECK(version>0),
 operation_id uuid NOT NULL,
 actor_id uuid NOT NULL REFERENCES auth.users(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 before_state jsonb NOT NULL CHECK(jsonb_typeof(before_state)='object'),
 after_state jsonb NOT NULL CHECK(jsonb_typeof(after_state)='object'),
 reason text NOT NULL CHECK(reason=btrim(reason) AND length(reason) BETWEEN 1 AND 2000),
 received_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp() CHECK(isfinite(received_at)),
 PRIMARY KEY(org_id,action_id,version),
 UNIQUE(org_id,actor_id,operation_id),
 FOREIGN KEY(org_id,incident_id,action_id) REFERENCES public.incident_corrective_actions(org_id,incident_id,id) ON UPDATE RESTRICT ON DELETE RESTRICT
);
CREATE INDEX incident_corrective_action_events_list_idx ON public.incident_corrective_action_events(org_id,incident_id,action_id,version);
CREATE INDEX incident_corrective_action_events_actor_idx ON public.incident_corrective_action_events(actor_id);

CREATE TABLE public.incident_corrective_action_operations (
 org_id uuid NOT NULL,
 incident_id uuid NOT NULL,
 action_id uuid NOT NULL,
 actor_id uuid NOT NULL REFERENCES auth.users(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 operation_id uuid NOT NULL,
 request_hash text NOT NULL CHECK(request_hash ~ '^[0-9a-f]{64}$'),
 response jsonb NOT NULL CHECK(jsonb_typeof(response)='object'),
 received_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp() CHECK(isfinite(received_at)),
 PRIMARY KEY(org_id,actor_id,operation_id),
 FOREIGN KEY(org_id,incident_id,action_id) REFERENCES public.incident_corrective_actions(org_id,incident_id,id) ON UPDATE RESTRICT ON DELETE RESTRICT
);
CREATE INDEX incident_corrective_action_operations_action_idx ON public.incident_corrective_action_operations(org_id,incident_id,action_id);
CREATE INDEX incident_corrective_action_operations_actor_idx ON public.incident_corrective_action_operations(actor_id);

ALTER TABLE public.incident_corrective_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incident_corrective_action_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incident_corrective_action_operations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.incident_corrective_actions,public.incident_corrective_action_events,public.incident_corrective_action_operations FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION incident_actions_private.guard_action() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE person public.personal%rowtype; stamp timestamptz:=pg_catalog.clock_timestamp();
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'action_delete_forbidden' USING ERRCODE='22023'; END IF;
 IF TG_OP='INSERT' THEN
  IF NEW.version<>1 OR NEW.status<>'pending' OR NEW.created_by<>NEW.updated_by THEN
   RAISE EXCEPTION 'invalid_initial_action' USING ERRCODE='22023'; END IF;
  NEW.created_at:=stamp; NEW.updated_at:=stamp; NEW.finished_at:=NULL;
 ELSE
  IF NEW.id<>OLD.id OR NEW.org_id<>OLD.org_id OR NEW.incident_id<>OLD.incident_id OR NEW.created_by<>OLD.created_by OR NEW.created_at<>OLD.created_at THEN
   RAISE EXCEPTION 'action_identity_immutable' USING ERRCODE='22023'; END IF;
  IF OLD.status IN ('completed','cancelled') THEN RAISE EXCEPTION 'action_terminal' USING ERRCODE='22023'; END IF;
  IF NEW.version<>OLD.version+1 THEN RAISE EXCEPTION 'action_version_conflict' USING ERRCODE='40001'; END IF;
  IF OLD.status='in_progress' AND NEW.status='pending' THEN RAISE EXCEPTION 'invalid_action_transition' USING ERRCODE='22023'; END IF;
  NEW.updated_at:=stamp;
  NEW.finished_at:=CASE WHEN NEW.status IN ('completed','cancelled') THEN stamp ELSE NULL END;
 END IF;
 IF NEW.due_timezone IS NOT NULL AND NOT EXISTS(SELECT FROM pg_catalog.pg_timezone_names WHERE name=NEW.due_timezone) THEN
  RAISE EXCEPTION 'invalid_due_timezone' USING ERRCODE='22023'; END IF;
 IF NEW.responsible_id IS NULL THEN NEW.responsible_snapshot:=NULL;
 ELSIF TG_OP='INSERT' OR NEW.responsible_id IS DISTINCT FROM OLD.responsible_id THEN
  SELECT * INTO person FROM public.personal WHERE id=NEW.responsible_id AND org_id=NEW.org_id FOR SHARE;
  IF NOT FOUND OR person.vigente IS DISTINCT FROM true OR person.activo IS FALSE THEN
   RAISE EXCEPTION 'invalid_action_responsible' USING ERRCODE='22023'; END IF;
  NEW.responsible_snapshot:=pg_catalog.jsonb_build_object('id',person.id,'nombre',person.nombre,'apellido',person.apellido);
 ELSE NEW.responsible_snapshot:=OLD.responsible_snapshot;
 END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION incident_actions_private.immutable_history() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'action_history_immutable' USING ERRCODE='22023'; END $$;
REVOKE ALL ON FUNCTION incident_actions_private.guard_action(),incident_actions_private.immutable_history() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER incident_corrective_actions_guard BEFORE INSERT OR UPDATE OR DELETE ON public.incident_corrective_actions FOR EACH ROW EXECUTE FUNCTION incident_actions_private.guard_action();
CREATE TRIGGER incident_corrective_action_events_immutable BEFORE UPDATE OR DELETE ON public.incident_corrective_action_events FOR EACH ROW EXECUTE FUNCTION incident_actions_private.immutable_history();
CREATE TRIGGER incident_corrective_action_operations_immutable BEFORE UPDATE OR DELETE ON public.incident_corrective_action_operations FOR EACH ROW EXECUTE FUNCTION incident_actions_private.immutable_history();
COMMENT ON TABLE public.incident_corrective_actions IS '5G-A closed foundation. Independent corrective tasks; completing a task does not close its incident. No API writer until atomic audit/idempotency RPC is installed.';
COMMENT ON TABLE public.incident_corrective_action_events IS 'Immutable corrective action revisions. Future trusted writer must insert action, audit and journal atomically.';
COMMENT ON TABLE public.incident_corrective_action_operations IS 'Immutable response journal scoped by org, actor and operation. No direct service_role access.';
COMMIT;
