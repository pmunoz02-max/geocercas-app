-- REVIEW ONLY 7L-F-A. Private disabled foundation. No scheduler/executor/RPC.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
CREATE SCHEMA operation_automation_trigger_private;
REVOKE ALL ON SCHEMA operation_automation_trigger_private FROM PUBLIC,anon,authenticated,service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA operation_automation_trigger_private REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
CREATE TABLE operation_automation_trigger_private.control (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 project_ref text NOT NULL DEFAULT 'mujwsfhkocsuuahlrssn' CHECK(project_ref='mujwsfhkocsuuahlrssn'),
 version bigint NOT NULL DEFAULT 1 CHECK(version>0),
 enabled boolean NOT NULL DEFAULT false CHECK(NOT enabled),
 pilot_expires_at timestamptz,
 reason text NOT NULL CHECK(reason=btrim(reason) AND length(reason) BETWEEN 1 AND 240),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(updated_at) AND updated_at>=created_at),
 CHECK(pilot_expires_at IS NULL OR isfinite(pilot_expires_at))
);
CREATE TABLE operation_automation_trigger_private.organizations (
 org_id uuid PRIMARY KEY REFERENCES public.organizations(id) ON DELETE RESTRICT,
 version bigint NOT NULL DEFAULT 1 CHECK(version>0),
 admitted boolean NOT NULL DEFAULT false CHECK(NOT admitted),
 pilot_expires_at timestamptz,
 max_pilot_cycles smallint NOT NULL DEFAULT 2 CHECK(max_pilot_cycles BETWEEN 1 AND 2),
 max_pilot_materializations smallint NOT NULL DEFAULT 1 CHECK(max_pilot_materializations BETWEEN 0 AND 1),
 blocked boolean NOT NULL DEFAULT false,
 consecutive_failures smallint NOT NULL DEFAULT 0 CHECK(consecutive_failures BETWEEN 0 AND 3),
 reason text NOT NULL CHECK(reason=btrim(reason) AND length(reason) BETWEEN 1 AND 240),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(updated_at) AND updated_at>=created_at),
 CHECK(pilot_expires_at IS NULL OR isfinite(pilot_expires_at))
);
CREATE TABLE operation_automation_trigger_private.events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 entity text NOT NULL CHECK(entity IN ('control','organization')),
 org_id uuid REFERENCES operation_automation_trigger_private.organizations(org_id) ON DELETE RESTRICT,
 version bigint NOT NULL CHECK(version>0),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 database_role name NOT NULL DEFAULT current_user,
 snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object' AND octet_length(snapshot::text)<=4096),
 CHECK((entity='control')=(org_id IS NULL))
);
CREATE UNIQUE INDEX trigger_control_event_version ON operation_automation_trigger_private.events(version) WHERE entity='control';
CREATE UNIQUE INDEX trigger_org_event_version ON operation_automation_trigger_private.events(org_id,version) WHERE entity='organization';
CREATE TABLE operation_automation_trigger_private.ticks (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 slot_at timestamptz NOT NULL UNIQUE CHECK(isfinite(slot_at) AND slot_at=date_trunc('minute',slot_at)),
 org_id uuid REFERENCES operation_automation_trigger_private.organizations(org_id) ON DELETE RESTRICT,
 actor_id uuid,
 settings_version bigint CHECK(settings_version>0),
 cycle_id uuid,
 status text NOT NULL CHECK(status IN ('idle','skipped','completed','retry_later','needs_attention')),
 result_code text NOT NULL CHECK(result_code ~ '^[a-z][a-z0-9_]{0,63}$'),
 accepted_cycles smallint NOT NULL DEFAULT 0 CHECK(accepted_cycles BETWEEN 0 AND 1),
 materializations smallint NOT NULL DEFAULT 0 CHECK(materializations BETWEEN 0 AND 5),
 started_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(started_at)),
 finished_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(finished_at) AND finished_at>=started_at),
 UNIQUE(org_id,id),
 FOREIGN KEY(org_id,actor_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,cycle_id) REFERENCES public.operation_automation_cycles(org_id,id) ON DELETE RESTRICT,
 CHECK((actor_id IS NULL)=(settings_version IS NULL)),
 CHECK(org_id IS NOT NULL OR (actor_id IS NULL AND cycle_id IS NULL)),
 CHECK((status='completed')=(cycle_id IS NOT NULL)),
 CHECK((status='completed')=(accepted_cycles=1)),
 CHECK(materializations=0 OR status='completed'),
 CHECK(status<>'completed' OR actor_id IS NOT NULL),
 CHECK(status<>'idle' OR org_id IS NULL),
 CHECK(status NOT IN ('retry_later','needs_attention') OR org_id IS NOT NULL)
);
CREATE INDEX trigger_ticks_actor ON operation_automation_trigger_private.ticks(org_id,actor_id);
CREATE INDEX trigger_ticks_cycle ON operation_automation_trigger_private.ticks(org_id,cycle_id);
CREATE INDEX trigger_ticks_org_time ON operation_automation_trigger_private.ticks(org_id,finished_at);
CREATE TABLE operation_automation_trigger_private.position (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 revision bigint NOT NULL CHECK(revision>0),
 after_org_id uuid NOT NULL REFERENCES operation_automation_trigger_private.organizations(org_id) ON DELETE RESTRICT,
 last_tick_id uuid NOT NULL UNIQUE,
 FOREIGN KEY(after_org_id,last_tick_id) REFERENCES operation_automation_trigger_private.ticks(org_id,id) ON DELETE RESTRICT
);
CREATE INDEX trigger_position_org ON operation_automation_trigger_private.position(after_org_id);

CREATE FUNCTION operation_automation_trigger_private.reject_history_mutation() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'trigger_history_immutable' USING ERRCODE='55000'; END $$;

CREATE FUNCTION operation_automation_trigger_private.guard_config() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE moment timestamptz:=clock_timestamp();
BEGIN
 IF TG_OP='INSERT' THEN
  IF NEW.version<>1 THEN RAISE EXCEPTION 'trigger_initial_version' USING ERRCODE='22023'; END IF;
  NEW.created_at:=moment;
 ELSE
  IF NEW.created_at IS DISTINCT FROM OLD.created_at
   OR (TG_TABLE_NAME='control' AND to_jsonb(NEW)->'singleton' IS DISTINCT FROM to_jsonb(OLD)->'singleton')
   OR (TG_TABLE_NAME='organizations' AND to_jsonb(NEW)->'org_id' IS DISTINCT FROM to_jsonb(OLD)->'org_id') THEN
   RAISE EXCEPTION 'trigger_config_identity' USING ERRCODE='55000';
  END IF;
  IF NEW.version<>OLD.version+1 THEN RAISE EXCEPTION 'trigger_config_version' USING ERRCODE='PT409'; END IF;
  IF (to_jsonb(NEW)-ARRAY['version','updated_at','reason'])=(to_jsonb(OLD)-ARRAY['version','updated_at','reason']) THEN
   RAISE EXCEPTION 'trigger_config_no_change' USING ERRCODE='PT409';
  END IF;
 END IF;
 IF NEW.pilot_expires_at IS NOT NULL AND
  (TG_OP='INSERT' OR NEW.pilot_expires_at IS DISTINCT FROM OLD.pilot_expires_at) AND
  (NEW.pilot_expires_at<=moment OR NEW.pilot_expires_at>moment+interval '30 minutes') THEN
  RAISE EXCEPTION 'trigger_pilot_window' USING ERRCODE='22023';
 END IF;
 NEW.updated_at:=moment;
 RETURN NEW;
END $$;

CREATE FUNCTION operation_automation_trigger_private.audit_config() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 INSERT INTO operation_automation_trigger_private.events(entity,org_id,version,snapshot)
 VALUES(CASE WHEN TG_TABLE_NAME='control' THEN 'control' ELSE 'organization' END,
 CASE WHEN TG_TABLE_NAME='control' THEN NULL ELSE (to_jsonb(NEW)->>'org_id')::uuid END,
 NEW.version,to_jsonb(NEW));
 RETURN NEW;
END $$;

CREATE FUNCTION operation_automation_trigger_private.guard_event() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE expected jsonb;
BEGIN
 IF NEW.entity='control' THEN
  SELECT to_jsonb(c) INTO expected FROM operation_automation_trigger_private.control c WHERE singleton;
 ELSE
  SELECT to_jsonb(o) INTO expected FROM operation_automation_trigger_private.organizations o WHERE org_id=NEW.org_id;
 END IF;
 IF expected IS NULL OR NEW.snapshot IS DISTINCT FROM expected OR NEW.version<>(expected->>'version')::bigint THEN
  RAISE EXCEPTION 'trigger_event_snapshot' USING ERRCODE='22023';
 END IF;
 NEW.recorded_at:=clock_timestamp();NEW.database_role:=current_user;
 RETURN NEW;
END $$;

CREATE FUNCTION operation_automation_trigger_private.guard_tick() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 -- A is foundation only. Terminal records cannot claim execution before B.
 IF NEW.status='completed' THEN
  RAISE EXCEPTION 'trigger_executor_not_installed' USING ERRCODE='55000';
 END IF;
 IF NEW.slot_at>clock_timestamp() OR NEW.started_at<NEW.slot_at OR NEW.finished_at>clock_timestamp()
  OR NEW.started_at>NEW.slot_at+interval '1 minute' THEN
  RAISE EXCEPTION 'trigger_tick_time' USING ERRCODE='22023';
 END IF;
 RETURN NEW;
END $$;

CREATE FUNCTION operation_automation_trigger_private.guard_position() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE t operation_automation_trigger_private.ticks%ROWTYPE;
BEGIN
 IF TG_OP='INSERT' THEN
  IF NEW.revision<>1 THEN RAISE EXCEPTION 'trigger_position_version' USING ERRCODE='PT409'; END IF;
 ELSE
  IF NEW.singleton IS DISTINCT FROM OLD.singleton OR NEW.revision<>OLD.revision+1 OR NEW.last_tick_id=OLD.last_tick_id THEN
   RAISE EXCEPTION 'trigger_position_version' USING ERRCODE='PT409';
  END IF;
 END IF;
 SELECT * INTO t FROM operation_automation_trigger_private.ticks WHERE id=NEW.last_tick_id;
 IF t.id IS NULL OR t.org_id IS DISTINCT FROM NEW.after_org_id THEN
  RAISE EXCEPTION 'trigger_position_tick' USING ERRCODE='22023';
 END IF;
 IF TG_OP='UPDATE' AND t.slot_at<=(SELECT slot_at FROM operation_automation_trigger_private.ticks WHERE id=OLD.last_tick_id) THEN
  RAISE EXCEPTION 'trigger_position_order' USING ERRCODE='PT409';
 END IF;
 RETURN NEW;
END $$;

DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['control','organizations','events','ticks','position'] LOOP
  EXECUTE format('ALTER TABLE operation_automation_trigger_private.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON TABLE operation_automation_trigger_private.%I FROM PUBLIC,anon,authenticated,service_role',t);
  EXECUTE format('CREATE TRIGGER no_delete BEFORE DELETE ON operation_automation_trigger_private.%I FOR EACH ROW EXECUTE FUNCTION operation_automation_trigger_private.reject_history_mutation()',t);
  EXECUTE format('CREATE TRIGGER no_truncate BEFORE TRUNCATE ON operation_automation_trigger_private.%I FOR EACH STATEMENT EXECUTE FUNCTION operation_automation_trigger_private.reject_history_mutation()',t);
 END LOOP;
 FOREACH t IN ARRAY ARRAY['control','organizations'] LOOP
  EXECUTE format('CREATE TRIGGER config_guard BEFORE INSERT OR UPDATE ON operation_automation_trigger_private.%I FOR EACH ROW EXECUTE FUNCTION operation_automation_trigger_private.guard_config()',t);
  EXECUTE format('CREATE TRIGGER config_audit AFTER INSERT OR UPDATE ON operation_automation_trigger_private.%I FOR EACH ROW EXECUTE FUNCTION operation_automation_trigger_private.audit_config()',t);
 END LOOP;
 FOREACH t IN ARRAY ARRAY['events','ticks'] LOOP
  EXECUTE format('CREATE TRIGGER no_update BEFORE UPDATE ON operation_automation_trigger_private.%I FOR EACH ROW EXECUTE FUNCTION operation_automation_trigger_private.reject_history_mutation()',t);
 END LOOP;
END $$;
CREATE TRIGGER event_guard BEFORE INSERT ON operation_automation_trigger_private.events FOR EACH ROW EXECUTE FUNCTION operation_automation_trigger_private.guard_event();
CREATE TRIGGER tick_guard BEFORE INSERT ON operation_automation_trigger_private.ticks FOR EACH ROW EXECUTE FUNCTION operation_automation_trigger_private.guard_tick();
CREATE TRIGGER position_guard BEFORE INSERT OR UPDATE ON operation_automation_trigger_private.position FOR EACH ROW EXECUTE FUNCTION operation_automation_trigger_private.guard_position();
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA operation_automation_trigger_private FROM PUBLIC,anon,authenticated,service_role;
COMMENT ON SCHEMA operation_automation_trigger_private IS '7L-F-A disabled Preview foundation. No executor, scheduler, API grants, seeded configuration or authorization.';
COMMIT;
