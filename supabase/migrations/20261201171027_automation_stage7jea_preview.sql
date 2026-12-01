-- REVIEW ONLY: exclusively Preview mujwsfhkocsuuahlrssn; exact approval required.
-- Idempotent definition writes only. No occurrence, schedule, dispatch or cron.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
CREATE TABLE public.operation_automation_recurrence_operations (
 org_id uuid NOT NULL, operation_id uuid NOT NULL, recurrence_id uuid NOT NULL,
 actor_id uuid NOT NULL, event_version bigint NOT NULL CHECK(event_version>0),
 command jsonb NOT NULL CHECK(jsonb_typeof(command)='object' AND octet_length(command::text)<=4096),
 command_sha256 text NOT NULL CHECK(command_sha256 ~ '^[0-9a-f]{64}$'),
 recorded_at timestamptz NOT NULL CHECK(isfinite(recorded_at)),
 receipt jsonb NOT NULL CHECK(jsonb_typeof(receipt)='object' AND octet_length(receipt::text)<=16384),
 PRIMARY KEY(org_id,operation_id), UNIQUE(org_id,recurrence_id,event_version),
 FOREIGN KEY(org_id,recurrence_id,event_version) REFERENCES public.operation_automation_recurrence_events(org_id,recurrence_id,version) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,actor_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT
);
CREATE INDEX operation_automation_recurrence_operations_actor_idx ON public.operation_automation_recurrence_operations(org_id,actor_id);
ALTER TABLE public.operation_automation_recurrence_operations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operation_automation_recurrence_operations FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION operation_automation_private.recurrence_command(c jsonb) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
DECLARE action text; key text; ver bigint; start_date date; end_date date; weekday integer; minutes integer;
BEGIN
 IF c IS NULL OR jsonb_typeof(c) IS DISTINCT FROM 'object' OR octet_length(c::text)>4096 OR jsonb_typeof(c->'action') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'invalid_command' USING ERRCODE='22023'; END IF;
 action:=c->>'action';
 IF action='create' THEN
  IF NOT c ?& ARRAY['action','template_job_id','cadence','iso_weekday','time_zone','local_time','starts_on','ends_on','window_minutes','dst_policy','missed_policy'] OR c-ARRAY['action','template_job_id','cadence','iso_weekday','time_zone','local_time','starts_on','ends_on','window_minutes','dst_policy','missed_policy']<>'{}'::jsonb THEN RAISE EXCEPTION 'invalid_command' USING ERRCODE='22023'; END IF;
  FOREACH key IN ARRAY ARRAY['template_job_id','cadence','time_zone','local_time','starts_on','ends_on','dst_policy','missed_policy'] LOOP
   IF jsonb_typeof(c->key) IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'invalid_command' USING ERRCODE='22023'; END IF;
  END LOOP;
  IF c->>'template_job_id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' OR c->>'cadence' NOT IN ('daily','weekly') OR c->>'local_time' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$' OR c->>'starts_on' !~ '^\d{4}-\d{2}-\d{2}$' OR c->>'ends_on' !~ '^\d{4}-\d{2}-\d{2}$' OR c->>'dst_policy'<>'skip_gap_once_earlier' OR c->>'missed_policy'<>'skip' OR jsonb_typeof(c->'window_minutes') IS DISTINCT FROM 'number' OR c->>'window_minutes' !~ '^[1-9][0-9]{0,3}$' THEN RAISE EXCEPTION 'invalid_command' USING ERRCODE='22023'; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name=c->>'time_zone' AND (name='UTC' OR name LIKE '%/%') AND name NOT LIKE 'posix/%' AND name NOT LIKE 'right/%') THEN RAISE EXCEPTION 'invalid_time_zone' USING ERRCODE='22023'; END IF;
  IF c->>'cadence'='daily' THEN
   IF c->'iso_weekday'<>'null'::jsonb THEN RAISE EXCEPTION 'invalid_command' USING ERRCODE='22023'; END IF;
  ELSE
   IF jsonb_typeof(c->'iso_weekday') IS DISTINCT FROM 'number' OR c->>'iso_weekday' !~ '^[1-7]$' THEN RAISE EXCEPTION 'invalid_command' USING ERRCODE='22023'; END IF;
   weekday:=(c->>'iso_weekday')::integer;
  END IF;
  start_date:=(c->>'starts_on')::date;end_date:=(c->>'ends_on')::date;minutes:=(c->>'window_minutes')::integer;
  IF NOT isfinite(start_date) OR NOT isfinite(end_date) OR end_date<start_date OR end_date>start_date+366 OR minutes NOT BETWEEN 1 AND 1440 THEN RAISE EXCEPTION 'invalid_command' USING ERRCODE='22023'; END IF;
  RETURN jsonb_build_object('action',action,'template_job_id',(c->>'template_job_id')::uuid,'cadence',c->>'cadence','iso_weekday',weekday,'time_zone',c->>'time_zone','local_time',c->>'local_time','starts_on',start_date::text,'ends_on',end_date::text,'window_minutes',minutes,'dst_policy',c->>'dst_policy','missed_policy',c->>'missed_policy');
 ELSIF action IN ('activate','pause','retire') THEN
  IF NOT c ?& ARRAY['action','recurrence_id','expected_version'] OR c-ARRAY['action','recurrence_id','expected_version']<>'{}'::jsonb OR jsonb_typeof(c->'recurrence_id') IS DISTINCT FROM 'string' OR c->>'recurrence_id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' OR jsonb_typeof(c->'expected_version') IS DISTINCT FROM 'string' OR c->>'expected_version' !~ '^[1-9][0-9]{0,18}$' THEN RAISE EXCEPTION 'invalid_command' USING ERRCODE='22023'; END IF;
  ver:=(c->>'expected_version')::bigint;
  IF ver=9223372036854775807 THEN RAISE EXCEPTION 'invalid_command' USING ERRCODE='22023'; END IF;
  RETURN jsonb_build_object('action',action,'recurrence_id',(c->>'recurrence_id')::uuid,'expected_version',ver::text);
 END IF;
 RAISE EXCEPTION 'invalid_command' USING ERRCODE='22023';
END $$;
CREATE FUNCTION operation_automation_private.recurrence_receipt(p_org uuid,p_actor uuid,p_operation uuid,c jsonb,r public.operation_automation_recurrences) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
 SELECT jsonb_build_object('schema_version',1,'kind','automation_recurrence_receipt','org_id',p_org,'user_id',p_actor,'operation_id',p_operation,'execution_enabled',false,'historical_receipt',true,'command',c,'recurrence',operation_automation_private.recurrence_document(r))
$$;
CREATE FUNCTION operation_automation_private.guard_recurrence_operation() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
DECLARE r public.operation_automation_recurrences%ROWTYPE; c jsonb;
BEGIN
 c:=operation_automation_private.recurrence_command(NEW.command);
 SELECT * INTO r FROM public.operation_automation_recurrences WHERE org_id=NEW.org_id AND id=NEW.recurrence_id;
 IF NOT FOUND OR r.version<>NEW.event_version OR r.last_actor_id<>NEW.actor_id OR r.updated_at<>NEW.recorded_at OR c<>NEW.command OR NEW.command_sha256<>encode(sha256(convert_to(c::text,'UTF8')),'hex') THEN RAISE EXCEPTION 'invalid_recurrence_operation' USING ERRCODE='55000'; END IF;
 IF c->>'action'='create' THEN
  IF r.version<>1 OR r.status<>'paused' OR r.operation_id<>NEW.operation_id OR r.created_by<>NEW.actor_id OR r.template_job_id<>(c->>'template_job_id')::uuid OR r.cadence<>c->>'cadence' OR r.iso_weekday IS DISTINCT FROM (c->>'iso_weekday')::smallint OR r.time_zone<>c->>'time_zone' OR r.local_time<>(c->>'local_time')::time OR r.starts_on<>(c->>'starts_on')::date OR r.ends_on<>(c->>'ends_on')::date OR r.window_minutes<>(c->>'window_minutes')::integer OR r.dst_policy<>c->>'dst_policy' OR r.missed_policy<>c->>'missed_policy' THEN RAISE EXCEPTION 'invalid_recurrence_operation' USING ERRCODE='55000'; END IF;
 ELSE
  IF r.id<>(c->>'recurrence_id')::uuid OR r.version<>(c->>'expected_version')::bigint+1 OR r.status<>(CASE c->>'action' WHEN 'activate' THEN 'active' WHEN 'pause' THEN 'paused' ELSE 'retired' END) THEN RAISE EXCEPTION 'invalid_recurrence_operation' USING ERRCODE='55000'; END IF;
 END IF;
 IF NEW.receipt IS DISTINCT FROM operation_automation_private.recurrence_receipt(NEW.org_id,NEW.actor_id,NEW.operation_id,c,r) THEN RAISE EXCEPTION 'invalid_recurrence_receipt' USING ERRCODE='55000'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER operation_automation_recurrence_operation_guard BEFORE INSERT ON public.operation_automation_recurrence_operations FOR EACH ROW EXECUTE FUNCTION operation_automation_private.guard_recurrence_operation();
CREATE TRIGGER operation_automation_recurrence_operation_frozen BEFORE UPDATE OR DELETE ON public.operation_automation_recurrence_operations FOR EACH ROW EXECUTE FUNCTION operation_automation_private.freeze_record();
CREATE TRIGGER operation_automation_recurrence_operation_no_truncate BEFORE TRUNCATE ON public.operation_automation_recurrence_operations FOR EACH STATEMENT EXECUTE FUNCTION operation_automation_private.freeze_record();
CREATE FUNCTION public.write_operation_automation_recurrence(p_org uuid,p_actor uuid,p_operation uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE c jsonb; prior public.operation_automation_recurrence_operations%ROWTYPE; r public.operation_automation_recurrences%ROWTYPE; receipt jsonb;
BEGIN
 PERFORM operation_automation_private.require_actor(p_org,p_actor);
 IF p_operation IS NULL THEN RAISE EXCEPTION 'invalid_operation' USING ERRCODE='22023'; END IF;
 c:=operation_automation_private.recurrence_command(p_command);
 PERFORM pg_advisory_xact_lock(hashtextextended(p_org::text||':recurrence-operation:'||p_operation::text,71021));
 SELECT * INTO prior FROM public.operation_automation_recurrence_operations WHERE org_id=p_org AND operation_id=p_operation;
 IF FOUND THEN
  IF prior.actor_id<>p_actor OR prior.command<>c THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;
  RETURN prior.receipt;
 END IF;
 IF c->>'action'='create' THEN
  INSERT INTO public.operation_automation_recurrences(org_id,operation_id,created_by,last_actor_id,template_job_id,cadence,iso_weekday,time_zone,local_time,starts_on,ends_on,window_minutes,dst_policy,missed_policy,status,version)
  VALUES(p_org,p_operation,p_actor,p_actor,(c->>'template_job_id')::uuid,c->>'cadence',(c->>'iso_weekday')::smallint,c->>'time_zone',(c->>'local_time')::time,(c->>'starts_on')::date,(c->>'ends_on')::date,(c->>'window_minutes')::integer,c->>'dst_policy',c->>'missed_policy','paused',1) RETURNING * INTO r;
 ELSE
  SELECT * INTO r FROM public.operation_automation_recurrences WHERE org_id=p_org AND id=(c->>'recurrence_id')::uuid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'recurrence_not_found' USING ERRCODE='P0002'; END IF;
  IF r.version<>(c->>'expected_version')::bigint OR r.status='retired' THEN RAISE EXCEPTION 'recurrence_version_conflict' USING ERRCODE='PT409'; END IF;
  UPDATE public.operation_automation_recurrences SET status=CASE c->>'action' WHEN 'activate' THEN 'active' WHEN 'pause' THEN 'paused' ELSE 'retired' END,version=version+1,last_actor_id=p_actor WHERE org_id=p_org AND id=r.id RETURNING * INTO r;
 END IF;
 receipt:=operation_automation_private.recurrence_receipt(p_org,p_actor,p_operation,c,r);
 INSERT INTO public.operation_automation_recurrence_operations(org_id,operation_id,recurrence_id,actor_id,event_version,command,command_sha256,recorded_at,receipt)
 VALUES(p_org,p_operation,r.id,p_actor,r.version,c,encode(sha256(convert_to(c::text,'UTF8')),'hex'),r.updated_at,receipt);
 RETURN receipt;
END $$;
CREATE FUNCTION public.read_operation_automation_recurrence_operation(p_org uuid,p_actor uuid,p_operation uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE prior public.operation_automation_recurrence_operations%ROWTYPE;
BEGIN
 PERFORM operation_automation_private.require_recurrence_reader(p_org,p_actor);
 IF p_operation IS NULL THEN RAISE EXCEPTION 'invalid_operation' USING ERRCODE='22023'; END IF;
 SELECT * INTO prior FROM public.operation_automation_recurrence_operations WHERE org_id=p_org AND operation_id=p_operation;
 IF NOT FOUND THEN RAISE EXCEPTION 'recurrence_operation_not_found' USING ERRCODE='P0002'; END IF;
 IF prior.actor_id<>p_actor THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 RETURN prior.receipt;
END $$;
REVOKE ALL ON FUNCTION operation_automation_private.recurrence_command(jsonb),operation_automation_private.recurrence_receipt(uuid,uuid,uuid,jsonb,public.operation_automation_recurrences),operation_automation_private.guard_recurrence_operation() FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.write_operation_automation_recurrence(uuid,uuid,uuid,jsonb),public.read_operation_automation_recurrence_operation(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.write_operation_automation_recurrence(uuid,uuid,uuid,jsonb),public.read_operation_automation_recurrence_operation(uuid,uuid,uuid) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
