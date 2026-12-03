-- REVIEW ONLY: exclusively Preview mujwsfhkocsuuahlrssn. Exact approval required.
-- Idempotent policy RPCs and fenced delegated coordination. No HTTP/UI, worker or cron.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
CREATE TABLE public.operation_automation_settings_operations (
 org_id uuid NOT NULL, operation_id uuid NOT NULL, actor_id uuid NOT NULL,
 event_version bigint NOT NULL CHECK(event_version>0),
 command jsonb NOT NULL CHECK(jsonb_typeof(command)='object' AND octet_length(command::text)<=4096),
 command_sha256 text NOT NULL CHECK(command_sha256 ~ '^[0-9a-f]{64}$'),
 recorded_at timestamptz NOT NULL CHECK(isfinite(recorded_at)),
 receipt jsonb NOT NULL CHECK(jsonb_typeof(receipt)='object' AND octet_length(receipt::text)<=16384),
 PRIMARY KEY(org_id,operation_id), UNIQUE(org_id,event_version),
 FOREIGN KEY(org_id,event_version) REFERENCES public.operation_automation_settings_events(org_id,version) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,actor_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT
);
CREATE INDEX operation_automation_settings_operations_actor ON public.operation_automation_settings_operations(org_id,actor_id);
CREATE TABLE public.operation_automation_delegated_cycles (
 org_id uuid NOT NULL, cycle_id uuid NOT NULL, settings_version bigint NOT NULL CHECK(settings_version>0),
 delegated_actor_id uuid NOT NULL, admitted_at timestamptz NOT NULL CHECK(isfinite(admitted_at)),
 PRIMARY KEY(org_id,cycle_id),
 FOREIGN KEY(org_id,cycle_id) REFERENCES public.operation_automation_cycles(org_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,settings_version) REFERENCES public.operation_automation_settings_events(org_id,version) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,delegated_actor_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT
);
CREATE INDEX operation_automation_delegated_cycles_time ON public.operation_automation_delegated_cycles(org_id,admitted_at DESC,cycle_id);
CREATE INDEX operation_automation_delegated_cycles_policy ON public.operation_automation_delegated_cycles(org_id,settings_version);
CREATE INDEX operation_automation_delegated_cycles_actor ON public.operation_automation_delegated_cycles(org_id,delegated_actor_id);
CREATE INDEX operation_automation_cycle_operations_budget ON public.operation_automation_cycle_operations(org_id,recorded_at,cycle_id) WHERE occurrence_id IS NOT NULL;
ALTER TABLE public.operation_automation_settings_operations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operation_automation_delegated_cycles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operation_automation_settings_operations,public.operation_automation_delegated_cycles FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION operation_automation_private.settings_command(c jsonb) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' AS $$
DECLARE a text; k text; v bigint; expiry timestamptz; delegate uuid;
BEGIN
 IF c IS NULL OR jsonb_typeof(c) IS DISTINCT FROM 'object' OR octet_length(c::text)>4096
 OR jsonb_typeof(c->'action') IS DISTINCT FROM 'string' OR jsonb_typeof(c->'reason') IS DISTINCT FROM 'string'
 OR length(c->>'reason') NOT BETWEEN 1 AND 240 OR btrim(c->>'reason')<>c->>'reason' THEN RAISE EXCEPTION 'invalid_settings_command' USING ERRCODE='22023'; END IF;
 a:=c->>'action';
 IF a='initialize' THEN
  IF c-ARRAY['action','reason']<>'{}'::jsonb THEN RAISE EXCEPTION 'invalid_settings_command' USING ERRCODE='22023'; END IF;
  RETURN c;
 END IF;
 IF a NOT IN ('configure','enable','disable','emergency_stop','clear_emergency')
 OR jsonb_typeof(c->'expected_version') IS DISTINCT FROM 'string' OR c->>'expected_version' !~ '^[1-9][0-9]{0,18}$'
 THEN RAISE EXCEPTION 'invalid_settings_command' USING ERRCODE='22023'; END IF;
 BEGIN v:=(c->>'expected_version')::bigint; EXCEPTION WHEN numeric_value_out_of_range THEN RAISE EXCEPTION 'invalid_settings_command' USING ERRCODE='22023'; END;
 IF v=9223372036854775807 THEN RAISE EXCEPTION 'invalid_settings_command' USING ERRCODE='22023'; END IF;
 IF a<>'configure' THEN
  IF c-ARRAY['action','reason','expected_version']<>'{}'::jsonb THEN RAISE EXCEPTION 'invalid_settings_command' USING ERRCODE='22023'; END IF;
  RETURN c;
 END IF;
 IF NOT c ?& ARRAY['delegated_actor_id','delegation_expires_at','min_cycle_interval_seconds','max_cycles_per_hour','max_candidates_per_cycle','max_materializations_per_utc_day']
 OR c-ARRAY['action','reason','expected_version','delegated_actor_id','delegation_expires_at','min_cycle_interval_seconds','max_cycles_per_hour','max_candidates_per_cycle','max_materializations_per_utc_day']<>'{}'::jsonb
 THEN RAISE EXCEPTION 'invalid_settings_command' USING ERRCODE='22023'; END IF;
 IF c->'delegated_actor_id'='null'::jsonb THEN
  IF c->'delegation_expires_at'<>'null'::jsonb THEN RAISE EXCEPTION 'invalid_settings_command' USING ERRCODE='22023'; END IF;
 ELSE
  IF jsonb_typeof(c->'delegated_actor_id') IS DISTINCT FROM 'string' OR c->>'delegated_actor_id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  OR jsonb_typeof(c->'delegation_expires_at') IS DISTINCT FROM 'string' OR c->>'delegation_expires_at' !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?Z$'
  THEN RAISE EXCEPTION 'invalid_settings_command' USING ERRCODE='22023'; END IF;
  BEGIN delegate:=(c->>'delegated_actor_id')::uuid; expiry:=(c->>'delegation_expires_at')::timestamptz;
  EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN RAISE EXCEPTION 'invalid_settings_command' USING ERRCODE='22023'; END;
  IF NOT isfinite(expiry) THEN RAISE EXCEPTION 'invalid_settings_command' USING ERRCODE='22023'; END IF;
 END IF;
 FOREACH k IN ARRAY ARRAY['min_cycle_interval_seconds','max_cycles_per_hour','max_candidates_per_cycle','max_materializations_per_utc_day'] LOOP
  IF jsonb_typeof(c->k) IS DISTINCT FROM 'number' OR c->>k !~ '^[1-9][0-9]{0,3}$' THEN RAISE EXCEPTION 'invalid_settings_command' USING ERRCODE='22023'; END IF;
 END LOOP;
 IF (c->>'min_cycle_interval_seconds')::int NOT BETWEEN 300 AND 3600 OR (c->>'max_cycles_per_hour')::int NOT BETWEEN 1 AND 12
 OR (c->>'max_candidates_per_cycle')::int NOT BETWEEN 1 AND 5 OR (c->>'max_materializations_per_utc_day')::int NOT BETWEEN 1 AND 100
 THEN RAISE EXCEPTION 'invalid_settings_command' USING ERRCODE='22023'; END IF;
 RETURN (c-'delegated_actor_id'-'delegation_expires_at')||jsonb_build_object('delegated_actor_id',delegate,'delegation_expires_at',CASE WHEN expiry IS NULL THEN NULL ELSE to_char(expiry AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') END);
END $$;
CREATE FUNCTION operation_automation_private.settings_document(s public.operation_automation_settings) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
 SELECT (to_jsonb(s)-'version')||jsonb_build_object('version',s.version::text)
$$;
CREATE FUNCTION operation_automation_private.settings_receipt(p_actor uuid,p_operation uuid,c jsonb,s public.operation_automation_settings) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT jsonb_build_object('schema_version',1,'kind','automation_settings_receipt','org_id',s.org_id,'user_id',p_actor,'operation_id',p_operation,
 'historical_receipt',true,'trigger_installed',false,'dispatch_enabled',false,'command',c,'settings',operation_automation_private.settings_document(s))
$$;
CREATE FUNCTION operation_automation_private.guard_settings_operation() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE s public.operation_automation_settings%ROWTYPE; c jsonb; a text;
BEGIN
 SELECT * INTO s FROM public.operation_automation_settings WHERE org_id=NEW.org_id;
 c:=operation_automation_private.settings_command(NEW.command); a:=c->>'action';
 IF s.org_id IS NULL OR s.version<>NEW.event_version OR s.last_actor_id<>NEW.actor_id OR s.updated_at<>NEW.recorded_at OR c<>NEW.command
 OR NEW.command_sha256<>encode(sha256(convert_to(c::text,'UTF8')),'hex') OR s.change_reason<>c->>'reason'
 OR (a='initialize' AND s.version<>1) OR (a<>'initialize' AND s.version<>(c->>'expected_version')::bigint+1)
 OR (a='enable' AND NOT s.periodic_enabled) OR (a='disable' AND s.periodic_enabled)
 OR (a='emergency_stop' AND (NOT s.emergency_stop OR s.periodic_enabled)) OR (a='clear_emergency' AND (s.emergency_stop OR s.periodic_enabled))
 OR (a='configure' AND (s.delegated_actor_id IS DISTINCT FROM (c->>'delegated_actor_id')::uuid OR s.delegation_expires_at IS DISTINCT FROM (c->>'delegation_expires_at')::timestamptz
 OR s.min_cycle_interval_seconds<>(c->>'min_cycle_interval_seconds')::int OR s.max_cycles_per_hour<>(c->>'max_cycles_per_hour')::int
 OR s.max_candidates_per_cycle<>(c->>'max_candidates_per_cycle')::int OR s.max_materializations_per_utc_day<>(c->>'max_materializations_per_utc_day')::int))
 OR NEW.receipt IS DISTINCT FROM operation_automation_private.settings_receipt(NEW.actor_id,NEW.operation_id,c,s)
 THEN RAISE EXCEPTION 'invalid_settings_operation' USING ERRCODE='55000'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER operation_automation_settings_operation_guard BEFORE INSERT ON public.operation_automation_settings_operations FOR EACH ROW EXECUTE FUNCTION operation_automation_private.guard_settings_operation();

CREATE FUNCTION public.write_operation_automation_settings(p_org uuid,p_actor uuid,p_operation uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE c jsonb; s public.operation_automation_settings%ROWTYPE; op public.operation_automation_settings_operations%ROWTYPE; result jsonb;
BEGIN
 PERFORM operation_automation_private.require_actor(p_org,p_actor);
 c:=operation_automation_private.settings_command(p_command);
 IF c->>'action'<>'emergency_stop' THEN PERFORM operation_automation_private.require_automation_settings_owner(p_org,p_actor); END IF;
 IF p_operation IS NULL THEN RAISE EXCEPTION 'invalid_operation' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_org::text||':policy',71040));
 SELECT * INTO op FROM public.operation_automation_settings_operations WHERE org_id=p_org AND operation_id=p_operation;
 IF FOUND THEN
  IF op.actor_id<>p_actor OR op.command<>c THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;
  RETURN op.receipt;
 END IF;
 IF c->>'action'='initialize' THEN
  IF EXISTS(SELECT 1 FROM public.operation_automation_settings WHERE org_id=p_org) THEN RAISE EXCEPTION 'settings_already_initialized' USING ERRCODE='PT409'; END IF;
  INSERT INTO public.operation_automation_settings(org_id,version,created_by,last_actor_id,change_reason)
  VALUES(p_org,1,p_actor,p_actor,c->>'reason') RETURNING * INTO s;
 ELSE
  SELECT * INTO s FROM public.operation_automation_settings WHERE org_id=p_org FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'settings_not_found' USING ERRCODE='P0002'; END IF;
  IF s.version<>(c->>'expected_version')::bigint THEN RAISE EXCEPTION 'automation_settings_version_conflict' USING ERRCODE='PT409'; END IF;
  IF c->>'action'='configure' THEN
   UPDATE public.operation_automation_settings SET delegated_actor_id=(c->>'delegated_actor_id')::uuid,delegation_expires_at=(c->>'delegation_expires_at')::timestamptz,
    min_cycle_interval_seconds=(c->>'min_cycle_interval_seconds')::int,max_cycles_per_hour=(c->>'max_cycles_per_hour')::smallint,
    max_candidates_per_cycle=(c->>'max_candidates_per_cycle')::smallint,max_materializations_per_utc_day=(c->>'max_materializations_per_utc_day')::smallint,
    version=version+1,last_actor_id=p_actor,change_reason=c->>'reason' WHERE org_id=p_org RETURNING * INTO s;
  ELSE
   UPDATE public.operation_automation_settings SET periodic_enabled=CASE WHEN c->>'action'='enable' THEN true WHEN c->>'action' IN ('disable','emergency_stop') THEN false ELSE periodic_enabled END,
    emergency_stop=CASE WHEN c->>'action'='emergency_stop' THEN true WHEN c->>'action'='clear_emergency' THEN false ELSE emergency_stop END,
    version=version+1,last_actor_id=p_actor,change_reason=c->>'reason' WHERE org_id=p_org RETURNING * INTO s;
  END IF;
 END IF;
 result:=operation_automation_private.settings_receipt(p_actor,p_operation,c,s);
 INSERT INTO public.operation_automation_settings_operations VALUES(p_org,p_operation,p_actor,s.version,c,encode(sha256(convert_to(c::text,'UTF8')),'hex'),s.updated_at,result);
 RETURN result;
END $$;
CREATE FUNCTION public.read_operation_automation_settings(p_org uuid,p_actor uuid,p_operation uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE s public.operation_automation_settings%ROWTYPE; op public.operation_automation_settings_operations%ROWTYPE; active boolean:=false;
BEGIN
 PERFORM operation_automation_private.require_recurrence_reader(p_org,p_actor);
 IF p_operation IS NOT NULL THEN
  SELECT * INTO op FROM public.operation_automation_settings_operations WHERE org_id=p_org AND operation_id=p_operation;
  IF NOT FOUND THEN RAISE EXCEPTION 'settings_operation_not_found' USING ERRCODE='P0002'; END IF;
  IF op.actor_id<>p_actor THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  IF op.command->>'action'<>'emergency_stop' THEN
   IF NOT EXISTS(SELECT 1 FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND role='owner') OR NOT EXISTS(SELECT 1 FROM public.memberships WHERE org_id=p_org AND user_id=p_actor AND role='owner') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  END IF;
  RETURN op.receipt;
 END IF;
 SELECT * INTO s FROM public.operation_automation_settings WHERE org_id=p_org;
 IF FOUND THEN
  active:=s.periodic_enabled AND NOT s.emergency_stop AND s.delegation_expires_at>statement_timestamp()
   AND EXISTS(SELECT 1 FROM public.org_members WHERE org_id=p_org AND user_id=s.delegated_actor_id AND is_active IS TRUE AND role IN ('owner','admin'))
   AND EXISTS(SELECT 1 FROM public.memberships WHERE org_id=p_org AND user_id=s.delegated_actor_id AND revoked_at IS NULL AND role IN ('owner','admin'));
 END IF;
 RETURN jsonb_build_object('schema_version',1,'kind','automation_settings_detail','org_id',p_org,'user_id',p_actor,'states_as_of_query',true,
  'configured',s.org_id IS NOT NULL,'effective_periodic_enabled',coalesce(active,false),'trigger_installed',false,'dispatch_enabled',false,
  'settings',CASE WHEN s.org_id IS NULL THEN NULL ELSE operation_automation_private.settings_document(s) END);
END $$;

CREATE FUNCTION operation_automation_private.assert_delegated_policy(s public.operation_automation_settings,p_actor uuid,p_version bigint) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF p_version IS NULL OR p_version<=0 OR s.org_id IS NULL OR s.version<>p_version OR NOT s.periodic_enabled OR s.emergency_stop
 OR s.delegated_actor_id IS DISTINCT FROM p_actor OR s.delegation_expires_at<=clock_timestamp() THEN
  RAISE EXCEPTION 'automation_policy_conflict' USING ERRCODE='PT409';
 END IF;
END $$;
CREATE FUNCTION operation_automation_private.guard_delegated_cycle() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE s public.operation_automation_settings%ROWTYPE; c public.operation_automation_cycles%ROWTYPE;
BEGIN
 SELECT * INTO s FROM public.operation_automation_settings WHERE org_id=NEW.org_id FOR UPDATE;
 PERFORM operation_automation_private.assert_delegated_policy(s,NEW.delegated_actor_id,NEW.settings_version);
 SELECT * INTO c FROM public.operation_automation_cycles WHERE org_id=NEW.org_id AND id=NEW.cycle_id;
 IF c.id IS NULL OR c.version<>1 OR c.created_by<>NEW.delegated_actor_id OR c.status<>'running' OR c.created_at<>NEW.admitted_at THEN RAISE EXCEPTION 'invalid_delegated_cycle' USING ERRCODE='55000'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER operation_automation_delegated_cycle_guard BEFORE INSERT ON public.operation_automation_delegated_cycles FOR EACH ROW EXECUTE FUNCTION operation_automation_private.guard_delegated_cycle();
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['operation_automation_settings_operations','operation_automation_delegated_cycles'] LOOP
  EXECUTE format('CREATE TRIGGER record_frozen BEFORE UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION operation_automation_private.freeze_record()',t);
  EXECUTE format('CREATE TRIGGER truncate_frozen BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION operation_automation_private.freeze_record()',t);
 END LOOP;
END $$;
