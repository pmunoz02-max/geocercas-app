-- REVIEW ONLY: exclusively Preview mujwsfhkocsuuahlrssn; exact approval required.
-- Schedule API and single-item dispatch only. No cron, export execution or delivery.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
CREATE INDEX operation_automation_schedules_history_idx ON public.operation_automation_schedules(org_id,created_at DESC,id DESC);
CREATE TABLE public.operation_automation_schedule_operations (
 org_id uuid NOT NULL, operation_id uuid NOT NULL, schedule_id uuid NOT NULL,
 actor_id uuid NOT NULL, event_version bigint NOT NULL CHECK(event_version>0),
 command jsonb NOT NULL CHECK(jsonb_typeof(command)='object' AND octet_length(command::text)<=4096),
 command_sha256 text NOT NULL CHECK(command_sha256 ~ '^[0-9a-f]{64}$'),
 recorded_at timestamptz NOT NULL CHECK(isfinite(recorded_at)),
 receipt jsonb NOT NULL CHECK(jsonb_typeof(receipt)='object' AND octet_length(receipt::text)<=16384),
 PRIMARY KEY(org_id,operation_id), UNIQUE(org_id,schedule_id,event_version),
 FOREIGN KEY(org_id,schedule_id,event_version) REFERENCES public.operation_automation_schedule_events(org_id,schedule_id,version) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,actor_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT
);
CREATE INDEX operation_automation_schedule_operations_actor_idx ON public.operation_automation_schedule_operations(org_id,actor_id);
ALTER TABLE public.operation_automation_schedule_operations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operation_automation_schedule_operations FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION operation_automation_private.schedule_command(c jsonb) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
DECLARE action text; key text; due timestamptz; expires timestamptz; ver bigint;
BEGIN
 IF c IS NULL OR jsonb_typeof(c) IS DISTINCT FROM 'object' OR octet_length(c::text)>4096 OR jsonb_typeof(c->'action') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'invalid_command' USING ERRCODE='22023'; END IF;
 action:=c->>'action';
 IF action='create' THEN
  IF NOT c ?& ARRAY['action','template_job_id','due_at','expires_at'] OR c-ARRAY['action','template_job_id','due_at','expires_at']<>'{}'::jsonb THEN RAISE EXCEPTION 'invalid_command' USING ERRCODE='22023'; END IF;
  IF jsonb_typeof(c->'template_job_id') IS DISTINCT FROM 'string' OR c->>'template_job_id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN RAISE EXCEPTION 'invalid_command' USING ERRCODE='22023'; END IF;
  FOREACH key IN ARRAY ARRAY['due_at','expires_at'] LOOP
   IF jsonb_typeof(c->key) IS DISTINCT FROM 'string' OR length(c->>key)>40 OR c->>key !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$' THEN RAISE EXCEPTION 'invalid_command' USING ERRCODE='22023'; END IF;
  END LOOP;
  due:=(c->>'due_at')::timestamptz;expires:=(c->>'expires_at')::timestamptz;
  IF NOT isfinite(due) OR NOT isfinite(expires) OR expires<due+interval '1 minute' OR expires>due+interval '1 day' THEN RAISE EXCEPTION 'invalid_command' USING ERRCODE='22023'; END IF;
  RETURN jsonb_build_object('action',action,'template_job_id',(c->>'template_job_id')::uuid,'due_at',to_char(due AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'expires_at',to_char(expires AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'));
 ELSIF action IN ('cancel','dispatch','expire') THEN
  IF NOT c ?& ARRAY['action','schedule_id','expected_version'] OR c-ARRAY['action','schedule_id','expected_version']<>'{}'::jsonb OR jsonb_typeof(c->'schedule_id') IS DISTINCT FROM 'string' OR c->>'schedule_id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' OR jsonb_typeof(c->'expected_version') IS DISTINCT FROM 'string' OR c->>'expected_version' !~ '^[1-9][0-9]{0,18}$' THEN RAISE EXCEPTION 'invalid_command' USING ERRCODE='22023'; END IF;
  ver:=(c->>'expected_version')::bigint;
  RETURN jsonb_build_object('action',action,'schedule_id',(c->>'schedule_id')::uuid,'expected_version',ver::text);
 END IF;
 RAISE EXCEPTION 'invalid_command' USING ERRCODE='22023';
END $$;
CREATE FUNCTION operation_automation_private.schedule_document(s public.operation_automation_schedules) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT jsonb_build_object('id',s.id,'org_id',s.org_id,'operation_id',s.operation_id,'scheduled_by',s.scheduled_by,'last_actor_id',s.last_actor_id,'template_job_id',s.template_job_id,'request_sha256',s.request_sha256,
 'due_at',to_char(s.due_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'expires_at',to_char(s.expires_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'status',s.status,'version',s.version::text,'dispatched_job_id',s.dispatched_job_id,
 'created_at',to_char(s.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'updated_at',to_char(s.updated_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
 'format',j.request->>'format','group_by',j.request->>'group_by','language',j.request->>'language','time_zone',j.request->>'time_zone','order_count',jsonb_array_length(j.request->'orders'))
 FROM public.operation_automation_jobs j WHERE j.org_id=s.org_id AND j.id=s.template_job_id
$$;
CREATE FUNCTION operation_automation_private.guard_schedule_operation() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE s public.operation_automation_schedules%ROWTYPE; canonical jsonb; expected jsonb;
BEGIN
 canonical:=operation_automation_private.schedule_command(NEW.command);
 SELECT * INTO s FROM public.operation_automation_schedules WHERE org_id=NEW.org_id AND id=NEW.schedule_id;
 IF NOT FOUND OR s.version<>NEW.event_version OR s.last_actor_id<>NEW.actor_id OR s.updated_at<>NEW.recorded_at OR canonical<>NEW.command OR NEW.command_sha256<>encode(sha256(convert_to(canonical::text,'UTF8')),'hex') THEN RAISE EXCEPTION 'invalid_schedule_operation' USING ERRCODE='55000'; END IF;
 IF canonical->>'action'='create' THEN
  IF s.version<>1 OR s.operation_id<>NEW.operation_id OR s.template_job_id<>(canonical->>'template_job_id')::uuid OR s.due_at<>(canonical->>'due_at')::timestamptz OR s.expires_at<>(canonical->>'expires_at')::timestamptz THEN RAISE EXCEPTION 'invalid_schedule_operation' USING ERRCODE='55000'; END IF;
 ELSE
  IF s.id<>(canonical->>'schedule_id')::uuid OR s.version<>(canonical->>'expected_version')::bigint+1 OR s.status<>(CASE canonical->>'action' WHEN 'cancel' THEN 'cancelled' WHEN 'dispatch' THEN 'dispatched' ELSE 'expired' END) THEN RAISE EXCEPTION 'invalid_schedule_operation' USING ERRCODE='55000'; END IF;
 END IF;
 expected:=jsonb_build_object('schema_version',1,'kind','automation_schedule_receipt','org_id',NEW.org_id,'user_id',NEW.actor_id,'operation_id',NEW.operation_id,'execution_enabled',false,'historical_receipt',true,'command',canonical,'schedule',operation_automation_private.schedule_document(s));
 IF NEW.receipt IS DISTINCT FROM expected THEN RAISE EXCEPTION 'invalid_schedule_receipt' USING ERRCODE='55000'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER operation_automation_schedule_operation_guard BEFORE INSERT ON public.operation_automation_schedule_operations FOR EACH ROW EXECUTE FUNCTION operation_automation_private.guard_schedule_operation();
CREATE TRIGGER operation_automation_schedule_operation_frozen BEFORE UPDATE OR DELETE ON public.operation_automation_schedule_operations FOR EACH ROW EXECUTE FUNCTION operation_automation_private.freeze_record();
CREATE TRIGGER operation_automation_schedule_operation_no_truncate BEFORE TRUNCATE ON public.operation_automation_schedule_operations FOR EACH STATEMENT EXECUTE FUNCTION operation_automation_private.freeze_record();

CREATE FUNCTION public.write_operation_automation_schedule(p_org uuid,p_actor uuid,p_operation uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE c jsonb; prior public.operation_automation_schedule_operations%ROWTYPE; s public.operation_automation_schedules%ROWTYPE;
 template public.operation_automation_jobs%ROWTYPE; dispatched jsonb; receipt jsonb; action text;
BEGIN
 PERFORM operation_automation_private.require_actor(p_org,p_actor);
 IF p_operation IS NULL THEN RAISE EXCEPTION 'invalid_operation' USING ERRCODE='22023'; END IF;
 c:=operation_automation_private.schedule_command(p_command);action:=c->>'action';
 PERFORM pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_operation::text,71010));
 SELECT * INTO prior FROM public.operation_automation_schedule_operations WHERE org_id=p_org AND operation_id=p_operation;
 IF FOUND THEN
  IF prior.actor_id<>p_actor OR prior.command<>c THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;
  RETURN prior.receipt;
 END IF;
 IF action='create' THEN
  INSERT INTO public.operation_automation_schedules(org_id,operation_id,scheduled_by,last_actor_id,template_job_id,due_at,expires_at,status,version)
  VALUES(p_org,p_operation,p_actor,p_actor,(c->>'template_job_id')::uuid,(c->>'due_at')::timestamptz,(c->>'expires_at')::timestamptz,'pending',1) RETURNING * INTO s;
 ELSE
  SELECT * INTO s FROM public.operation_automation_schedules WHERE org_id=p_org AND id=(c->>'schedule_id')::uuid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'schedule_not_found' USING ERRCODE='P0002'; END IF;
  IF s.version<>(c->>'expected_version')::bigint OR s.status<>'pending' THEN RAISE EXCEPTION 'schedule_version_conflict' USING ERRCODE='PT409'; END IF;
  IF action='dispatch' THEN
   IF clock_timestamp()<s.due_at OR clock_timestamp()>=s.expires_at THEN RAISE EXCEPTION 'schedule_not_due' USING ERRCODE='PT409'; END IF;
   -- The same job-operation lock used by 7B prevents preempting a schedule UUID
   -- through the manual request endpoint. A fresh dispatch must create a fresh job.
   PERFORM pg_advisory_xact_lock(hashtextextended(p_org::text||':'||s.id::text,71002));
   IF EXISTS(SELECT 1 FROM public.operation_automation_jobs WHERE org_id=p_org AND operation_id=s.id) THEN RAISE EXCEPTION 'dispatch_operation_conflict' USING ERRCODE='PT409'; END IF;
   SELECT * INTO template FROM public.operation_automation_jobs WHERE org_id=p_org AND id=s.template_job_id;
   dispatched:=public.request_operation_automation(p_org,s.scheduled_by,s.id,template.request);
  END IF;
  UPDATE public.operation_automation_schedules SET status=CASE action WHEN 'cancel' THEN 'cancelled' WHEN 'dispatch' THEN 'dispatched' ELSE 'expired' END,
   version=version+1,last_actor_id=p_actor,dispatched_job_id=CASE WHEN action='dispatch' THEN (dispatched->'job'->>'id')::uuid ELSE NULL END
   WHERE org_id=p_org AND id=s.id RETURNING * INTO s;
 END IF;
 receipt:=jsonb_build_object('schema_version',1,'kind','automation_schedule_receipt','org_id',p_org,'user_id',p_actor,'operation_id',p_operation,'execution_enabled',false,'historical_receipt',true,'command',c,'schedule',operation_automation_private.schedule_document(s));
 INSERT INTO public.operation_automation_schedule_operations(org_id,operation_id,schedule_id,actor_id,event_version,command,command_sha256,recorded_at,receipt)
 VALUES(p_org,p_operation,s.id,p_actor,s.version,c,encode(sha256(convert_to(c::text,'UTF8')),'hex'),s.updated_at,receipt);
 RETURN receipt;
END $$;
CREATE FUNCTION public.read_operation_automation_schedule(p_org uuid,p_actor uuid,p_mode text,p_id uuid DEFAULT NULL,p_cursor jsonb DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE s public.operation_automation_schedules%ROWTYPE; op public.operation_automation_schedule_operations%ROWTYPE; snap timestamptz:=statement_timestamp(); after_at timestamptz; after_id uuid; key text; result jsonb;
BEGIN
 PERFORM operation_automation_private.require_actor(p_org,p_actor);
 IF p_mode IS NULL OR p_mode NOT IN ('schedules','schedule','operation') OR (p_mode='schedules' AND p_id IS NOT NULL) OR (p_mode<>'schedules' AND (p_id IS NULL OR p_cursor IS NOT NULL)) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 IF p_mode='operation' THEN
  SELECT * INTO op FROM public.operation_automation_schedule_operations WHERE org_id=p_org AND operation_id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'schedule_operation_not_found' USING ERRCODE='P0002'; END IF;
  IF op.actor_id<>p_actor THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  RETURN op.receipt;
 ELSIF p_mode='schedule' THEN
  SELECT * INTO s FROM public.operation_automation_schedules WHERE org_id=p_org AND id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'schedule_not_found' USING ERRCODE='P0002'; END IF;
  SELECT jsonb_build_object('schema_version',1,'kind','automation_schedule','org_id',p_org,'user_id',p_actor,'execution_enabled',false,'schedule',operation_automation_private.schedule_document(s),
   'events',coalesce(jsonb_agg(jsonb_build_object('version',e.version::text,'status',e.status,'actor_id',e.actor_id,'recorded_at',to_char(e.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'request_sha256',e.request_sha256,'dispatched_job_id',e.dispatched_job_id) ORDER BY e.version),'[]'::jsonb)) INTO result
   FROM public.operation_automation_schedule_events e WHERE e.org_id=p_org AND e.schedule_id=s.id;
  RETURN result;
 END IF;
 IF p_cursor IS NOT NULL THEN
  IF jsonb_typeof(p_cursor) IS DISTINCT FROM 'object' OR NOT p_cursor ?& ARRAY['snapshot_at','after_at','after_id'] OR p_cursor-ARRAY['snapshot_at','after_at','after_id']<>'{}'::jsonb THEN RAISE EXCEPTION 'invalid_cursor' USING ERRCODE='22023'; END IF;
  FOREACH key IN ARRAY ARRAY['snapshot_at','after_at'] LOOP
   IF jsonb_typeof(p_cursor->key) IS DISTINCT FROM 'string' OR p_cursor->>key !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$' THEN RAISE EXCEPTION 'invalid_cursor' USING ERRCODE='22023'; END IF;
  END LOOP;
  IF jsonb_typeof(p_cursor->'after_id') IS DISTINCT FROM 'string' OR p_cursor->>'after_id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN RAISE EXCEPTION 'invalid_cursor' USING ERRCODE='22023'; END IF;
  snap:=(p_cursor->>'snapshot_at')::timestamptz;after_at:=(p_cursor->>'after_at')::timestamptz;after_id:=(p_cursor->>'after_id')::uuid;
  IF NOT isfinite(snap) OR NOT isfinite(after_at) OR after_at>snap OR snap>statement_timestamp() THEN RAISE EXCEPTION 'invalid_cursor' USING ERRCODE='22023'; END IF;
 END IF;
 WITH candidates AS (SELECT * FROM public.operation_automation_schedules q WHERE q.org_id=p_org AND q.created_at<=snap AND (p_cursor IS NULL OR (q.created_at,q.id)<(after_at,after_id)) ORDER BY q.created_at DESC,q.id DESC LIMIT 51),
 limited AS (SELECT * FROM candidates ORDER BY created_at DESC,id DESC LIMIT 50),last_row AS (SELECT * FROM limited ORDER BY created_at,id LIMIT 1)
 SELECT jsonb_build_object('schema_version',1,'kind','automation_schedule_list','org_id',p_org,'user_id',p_actor,'execution_enabled',false,'snapshot_at',to_char(snap AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
 'items',coalesce(jsonb_agg(operation_automation_private.schedule_document(l::public.operation_automation_schedules) ORDER BY l.created_at DESC,l.id DESC),'[]'::jsonb),'has_more',(SELECT count(*)>50 FROM candidates),
 'next_cursor',CASE WHEN (SELECT count(*)>50 FROM candidates) THEN (SELECT jsonb_build_object('snapshot_at',to_char(snap AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'after_at',to_char(created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'after_id',id) FROM last_row) ELSE NULL END)
 INTO result FROM limited l;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION operation_automation_private.schedule_command(jsonb),operation_automation_private.schedule_document(public.operation_automation_schedules),operation_automation_private.guard_schedule_operation() FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.write_operation_automation_schedule(uuid,uuid,uuid,jsonb),public.read_operation_automation_schedule(uuid,uuid,text,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.write_operation_automation_schedule(uuid,uuid,uuid,jsonb),public.read_operation_automation_schedule(uuid,uuid,text,uuid,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;



