-- REVIEW ONLY. Exclusively Preview mujwsfhkocsuuahlrssn; exact approval required.
-- Reservation state machine only. No export, success assertion, artifact or scheduler.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
CREATE TABLE public.operation_automation_executions (
 org_id uuid NOT NULL, job_id uuid NOT NULL, PRIMARY KEY(org_id,job_id),
 state text NOT NULL CHECK(state IN ('ready','reserved','retry_wait','exhausted','conflict','cancelled','failed')),
 version bigint NOT NULL CHECK(version>=0), attempts smallint NOT NULL CHECK(attempts BETWEEN 0 AND 3),
 worker_id uuid, lease_id uuid, attempt_started_at timestamptz, lease_until timestamptz,
 next_attempt_at timestamptz, reason text CHECK(reason IN ('lease_expired','transient_timeout','transient_storage','permanent_invalid_source','source_version_conflict','cancelled')),
 updated_at timestamptz NOT NULL CHECK(isfinite(updated_at)),
 FOREIGN KEY(org_id,job_id) REFERENCES public.operation_automation_jobs(org_id,id) ON DELETE RESTRICT,
 CHECK((state='reserved')=(worker_id IS NOT NULL AND lease_id IS NOT NULL AND attempt_started_at IS NOT NULL AND lease_until IS NOT NULL)),
 CHECK(state='reserved' OR (worker_id IS NULL AND lease_id IS NULL AND attempt_started_at IS NULL AND lease_until IS NULL)),
 CHECK(state<>'reserved' OR (attempts>0 AND isfinite(attempt_started_at) AND isfinite(lease_until) AND lease_until>attempt_started_at AND lease_until<=attempt_started_at+interval '5 minutes')),
 CHECK((state='retry_wait')=(next_attempt_at IS NOT NULL)),
 CHECK(next_attempt_at IS NULL OR isfinite(next_attempt_at)),
 CHECK(state<>'exhausted' OR attempts=3)
);
CREATE TABLE public.operation_automation_execution_operations (
 org_id uuid NOT NULL, operation_id uuid NOT NULL, job_id uuid NOT NULL, actor_id uuid NOT NULL,
 command jsonb NOT NULL CHECK(jsonb_typeof(command)='object' AND octet_length(command::text)<=2048),
 event_version bigint NOT NULL CHECK(event_version>0), recorded_at timestamptz NOT NULL CHECK(isfinite(recorded_at)),
 receipt jsonb NOT NULL CHECK(jsonb_typeof(receipt)='object'),
 PRIMARY KEY(org_id,operation_id), UNIQUE(org_id,job_id,event_version),
 FOREIGN KEY(org_id,job_id) REFERENCES public.operation_automation_executions(org_id,job_id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,actor_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT
);
CREATE INDEX operation_automation_execution_operations_actor_idx ON public.operation_automation_execution_operations(org_id,actor_id);
CREATE INDEX operation_automation_executions_eligibility_idx ON public.operation_automation_executions(org_id,state,next_attempt_at,job_id);
ALTER TABLE public.operation_automation_executions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operation_automation_execution_operations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operation_automation_executions,public.operation_automation_execution_operations FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER automation_execution_operations_freeze BEFORE UPDATE OR DELETE ON public.operation_automation_execution_operations FOR EACH ROW EXECUTE FUNCTION operation_automation_private.freeze_record();
CREATE TRIGGER automation_execution_operations_no_truncate BEFORE TRUNCATE ON public.operation_automation_execution_operations FOR EACH STATEMENT EXECUTE FUNCTION operation_automation_private.freeze_record();

CREATE FUNCTION operation_automation_private.execution_document(e public.operation_automation_executions) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
 SELECT jsonb_build_object('org_id',e.org_id,'job_id',e.job_id,'state',e.state,'version',e.version::text,'attempts',e.attempts,'max_attempts',3,
 'worker_id',e.worker_id,'lease_id',e.lease_id,'fence',e.attempts::text,
 'attempt_started_at',to_char(e.attempt_started_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
 'lease_until',to_char(e.lease_until AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
 'next_attempt_at',to_char(e.next_attempt_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
 'updated_at',to_char(e.updated_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'reason',e.reason)
$$;
CREATE FUNCTION operation_automation_private.sources_current(p_org uuid,p_job uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE ref record; live bigint; valid boolean:=true; seen integer:=0;
BEGIN
 FOR ref IN SELECT work_order_id,expected_version FROM public.operation_automation_job_orders WHERE org_id=p_org AND job_id=p_job ORDER BY work_order_id LOOP
  seen:=seen+1;
  SELECT version INTO live FROM public.work_orders WHERE org_id=p_org AND id=ref.work_order_id FOR SHARE;
  IF NOT FOUND OR live IS DISTINCT FROM ref.expected_version THEN valid:=false; END IF;
 END LOOP;
 RETURN seen BETWEEN 1 AND 50 AND valid;
END $$;
CREATE FUNCTION public.control_operation_automation(p_org uuid,p_actor uuid,p_job uuid,p_operation uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE j public.operation_automation_jobs%ROWTYPE; e public.operation_automation_executions%ROWTYPE;
 prior public.operation_automation_execution_operations%ROWTYPE; action text; worker uuid; token uuid; fence smallint;
 canonical jsonb; moment timestamptz; response jsonb; delay interval;
BEGIN
 PERFORM operation_automation_private.require_actor(p_org,p_actor);
 IF p_job IS NULL OR p_operation IS NULL OR p_command IS NULL OR jsonb_typeof(p_command) IS DISTINCT FROM 'object' OR octet_length(p_command::text)>2048 OR
 NOT p_command ?& ARRAY['action','worker_id','lease_id','fence','failure_code'] OR p_command-ARRAY['action','worker_id','lease_id','fence','failure_code']<>'{}'::jsonb OR jsonb_typeof(p_command->'action') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'invalid_command' USING ERRCODE='22023'; END IF;
 action:=p_command->>'action';
 IF action NOT IN ('claim','renew','fail','cancel') THEN RAISE EXCEPTION 'invalid_command' USING ERRCODE='22023'; END IF;
 IF action='cancel' THEN
  IF p_command->'worker_id'<>'null'::jsonb OR p_command->'lease_id'<>'null'::jsonb OR p_command->'fence'<>'null'::jsonb OR p_command->'failure_code'<>'null'::jsonb THEN RAISE EXCEPTION 'invalid_command' USING ERRCODE='22023'; END IF;
 ELSE
  IF jsonb_typeof(p_command->'worker_id') IS DISTINCT FROM 'string' OR p_command->>'worker_id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN RAISE EXCEPTION 'invalid_command' USING ERRCODE='22023'; END IF;
  worker:=(p_command->>'worker_id')::uuid;
  IF action='claim' THEN
   IF p_command->'lease_id'<>'null'::jsonb OR p_command->'fence'<>'null'::jsonb OR p_command->'failure_code'<>'null'::jsonb THEN RAISE EXCEPTION 'invalid_command' USING ERRCODE='22023'; END IF;
  ELSE
   IF jsonb_typeof(p_command->'lease_id') IS DISTINCT FROM 'string' OR p_command->>'lease_id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' OR jsonb_typeof(p_command->'fence') IS DISTINCT FROM 'string' OR p_command->>'fence' !~ '^[1-3]$' THEN RAISE EXCEPTION 'invalid_command' USING ERRCODE='22023'; END IF;
   token:=(p_command->>'lease_id')::uuid; fence:=(p_command->>'fence')::smallint;
   IF (action='renew' AND p_command->'failure_code'<>'null'::jsonb) OR (action='fail' AND (jsonb_typeof(p_command->'failure_code') IS DISTINCT FROM 'string' OR p_command->>'failure_code' NOT IN ('transient_timeout','transient_storage','permanent_invalid_source'))) THEN RAISE EXCEPTION 'invalid_command' USING ERRCODE='22023'; END IF;
  END IF;
 END IF;
 canonical:=jsonb_build_object('action',action,'worker_id',worker,'lease_id',token,'fence',CASE WHEN fence IS NULL THEN NULL ELSE fence::text END,'failure_code',p_command->'failure_code');
 SELECT * INTO j FROM public.operation_automation_jobs WHERE org_id=p_org AND id=p_job;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
 -- Current requester authorization is required before permitting new work or its replay.
 IF action IN ('claim','renew') THEN PERFORM operation_automation_private.require_actor(p_org,j.requested_by); END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_operation::text,71003));
 SELECT * INTO prior FROM public.operation_automation_execution_operations WHERE org_id=p_org AND operation_id=p_operation;
 IF FOUND THEN
  IF prior.job_id<>p_job OR prior.actor_id<>p_actor OR prior.command IS DISTINCT FROM canonical THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;
  RETURN prior.receipt;
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_job::text,71004));
 INSERT INTO public.operation_automation_executions(org_id,job_id,state,version,attempts,updated_at) VALUES(p_org,p_job,'ready',0,0,clock_timestamp()) ON CONFLICT DO NOTHING;
 SELECT * INTO e FROM public.operation_automation_executions WHERE org_id=p_org AND job_id=p_job FOR UPDATE;
 moment:=clock_timestamp(); delay:=CASE WHEN e.attempts<=1 THEN interval '30 seconds' ELSE interval '120 seconds' END;
 IF e.state IN ('exhausted','conflict','cancelled','failed') THEN RAISE EXCEPTION 'terminal_state' USING ERRCODE='PT409'; END IF;
 IF action='cancel' THEN
  e.state:='cancelled'; e.reason:='cancelled';
 ELSIF action='claim' THEN
  IF e.state='reserved' AND e.lease_until>moment THEN RAISE EXCEPTION 'lease_busy' USING ERRCODE='PT409'; END IF;
  IF e.state='reserved' AND e.attempts=3 THEN e.state:='exhausted'; e.reason:='lease_expired';
  ELSE
   IF (e.state='reserved' AND e.lease_until+delay>moment) OR (e.state='retry_wait' AND e.next_attempt_at>moment) THEN RAISE EXCEPTION 'retry_not_due' USING ERRCODE='PT409'; END IF;
   IF NOT operation_automation_private.sources_current(p_org,p_job) THEN e.state:='conflict';e.reason:='source_version_conflict';
   ELSE
    e.state:='reserved';e.attempts:=e.attempts+1;e.worker_id:=worker;e.lease_id:=gen_random_uuid();e.attempt_started_at:=moment;e.lease_until:=moment+interval '60 seconds';e.reason:=NULL;
   END IF;
  END IF;
 ELSE
  IF e.state<>'reserved' OR e.worker_id IS DISTINCT FROM worker OR e.lease_id IS DISTINCT FROM token OR e.attempts IS DISTINCT FROM fence OR e.lease_until<=moment THEN RAISE EXCEPTION 'stale_lease' USING ERRCODE='PT409'; END IF;
  IF action='renew' THEN
   IF NOT operation_automation_private.sources_current(p_org,p_job) THEN e.state:='conflict';e.reason:='source_version_conflict';
   ELSE
    e.lease_until:=least(moment+interval '60 seconds',e.attempt_started_at+interval '5 minutes');
    IF e.lease_until<=moment THEN RAISE EXCEPTION 'attempt_deadline' USING ERRCODE='PT409'; END IF;
   END IF;
  ELSE
   e.reason:=p_command->>'failure_code';
   IF e.reason='permanent_invalid_source' THEN e.state:='failed';
   ELSIF e.attempts=3 THEN e.state:='exhausted';
   ELSE e.state:='retry_wait';e.next_attempt_at:=moment+delay;
   END IF;
  END IF;
 END IF;
 IF e.state<>'reserved' THEN e.worker_id:=NULL;e.lease_id:=NULL;e.attempt_started_at:=NULL;e.lease_until:=NULL; END IF;
 IF e.state<>'retry_wait' THEN e.next_attempt_at:=NULL; END IF;
 e.version:=e.version+1;e.updated_at:=moment;
 UPDATE public.operation_automation_executions SET state=e.state,version=e.version,attempts=e.attempts,worker_id=e.worker_id,lease_id=e.lease_id,attempt_started_at=e.attempt_started_at,lease_until=e.lease_until,next_attempt_at=e.next_attempt_at,reason=e.reason,updated_at=e.updated_at WHERE org_id=p_org AND job_id=p_job;
 response:=jsonb_build_object('schema_version',1,'kind','automation_control_receipt','org_id',p_org,'user_id',p_actor,'operation_id',p_operation,'action',action,'artifact_execution_enabled',false,'execution',operation_automation_private.execution_document(e));
 INSERT INTO public.operation_automation_execution_operations(org_id,operation_id,job_id,actor_id,command,event_version,recorded_at,receipt) VALUES(p_org,p_operation,p_job,p_actor,canonical,e.version,moment,response);
 RETURN response;
END $$;
CREATE FUNCTION public.read_operation_automation_execution(p_org uuid,p_actor uuid,p_job uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE e public.operation_automation_executions%ROWTYPE; state_doc jsonb; journal jsonb;
BEGIN
 PERFORM operation_automation_private.require_actor(p_org,p_actor);
 PERFORM 1 FROM public.operation_automation_jobs WHERE org_id=p_org AND id=p_job;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
 -- SHARE holds state/journal consistent until both are read; brief SQL-only transaction.
 PERFORM pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_job::text,71004));
 SELECT * INTO e FROM public.operation_automation_executions WHERE org_id=p_org AND job_id=p_job FOR SHARE;
 IF FOUND THEN state_doc:=operation_automation_private.execution_document(e)-'lease_id'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('operation_id',a.operation_id,'actor_id',a.actor_id,'version',a.event_version::text,'action',a.action,'recorded_at',a.recorded_at) ORDER BY a.event_version DESC),'[]') INTO journal FROM (
  SELECT operation_id,actor_id,event_version,command->>'action' action,to_char(recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') recorded_at FROM public.operation_automation_execution_operations WHERE org_id=p_org AND job_id=p_job ORDER BY event_version DESC LIMIT 50
 ) a;
 RETURN jsonb_build_object('schema_version',1,'kind','automation_execution','org_id',p_org,'user_id',p_actor,'job_id',p_job,'artifact_execution_enabled',false,'execution',state_doc,'latest_events',journal,'history_truncated',coalesce(e.version>50,false));
END $$;
REVOKE ALL ON FUNCTION operation_automation_private.execution_document(public.operation_automation_executions),operation_automation_private.sources_current(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.control_operation_automation(uuid,uuid,uuid,uuid,jsonb),public.read_operation_automation_execution(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.control_operation_automation(uuid,uuid,uuid,uuid,jsonb),public.read_operation_automation_execution(uuid,uuid,uuid) TO service_role;
COMMENT ON FUNCTION public.control_operation_automation(uuid,uuid,uuid,uuid,jsonb) IS 'Preview7C: closed service-only reservation control; historical replay is not a live lease; no export execution or success transition.';
NOTIFY pgrst,'reload schema';
COMMIT;
