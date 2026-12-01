-- REVIEW ONLY. Exclusively Preview mujwsfhkocsuuahlrssn; exact approval required.
BEGIN;
SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='30s';
DO $$ BEGIN IF EXISTS(SELECT 1 FROM storage.buckets WHERE id='automation-artifacts-preview') THEN RAISE EXCEPTION 'automation_bucket_already_exists';END IF;END $$;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types) VALUES('automation-artifacts-preview','automation-artifacts-preview',false,2097152,ARRAY['text/csv','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
CREATE POLICY automation_artifacts_no_client_access ON storage.objects AS RESTRICTIVE FOR ALL TO PUBLIC USING(bucket_id<>'automation-artifacts-preview') WITH CHECK(bucket_id<>'automation-artifacts-preview');
CREATE TABLE public.operation_automation_sources (
 org_id uuid NOT NULL,job_id uuid NOT NULL,attempt smallint NOT NULL CHECK(attempt BETWEEN 1 AND 3),lease_id uuid NOT NULL,
 source jsonb NOT NULL CHECK(jsonb_typeof(source)='object' AND octet_length(source::text)<=2000000),
 source_sha256 text NOT NULL CHECK(source_sha256~'^[0-9a-f]{64}$'),captured_at timestamptz NOT NULL CHECK(isfinite(captured_at)),
 PRIMARY KEY(org_id,job_id,attempt),UNIQUE(org_id,job_id,attempt,lease_id),
 FOREIGN KEY(org_id,job_id) REFERENCES public.operation_automation_executions(org_id,job_id) ON DELETE RESTRICT
);
CREATE TABLE public.operation_automation_artifacts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),org_id uuid NOT NULL,job_id uuid NOT NULL,attempt smallint NOT NULL,lease_id uuid NOT NULL,
 operation_id uuid NOT NULL,actor_id uuid NOT NULL,format text NOT NULL CHECK(format IN ('csv','xlsx')),
 object_path text NOT NULL UNIQUE,byte_size integer NOT NULL CHECK(byte_size BETWEEN 1 AND 2097152),
 sha256 text NOT NULL CHECK(sha256~'^[0-9a-f]{64}$'),source_sha256 text NOT NULL CHECK(source_sha256~'^[0-9a-f]{64}$'),
 verified_at timestamptz NOT NULL CHECK(isfinite(verified_at)),UNIQUE(org_id,job_id),
 FOREIGN KEY(org_id,job_id,attempt,lease_id) REFERENCES public.operation_automation_sources(org_id,job_id,attempt,lease_id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,operation_id) REFERENCES public.operation_automation_execution_operations(org_id,operation_id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,actor_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT
);
CREATE INDEX operation_automation_artifacts_actor_idx ON public.operation_automation_artifacts(org_id,actor_id);
ALTER TABLE public.operation_automation_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operation_automation_artifacts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operation_automation_sources,public.operation_automation_artifacts FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER automation_sources_freeze BEFORE UPDATE OR DELETE ON public.operation_automation_sources FOR EACH ROW EXECUTE FUNCTION operation_automation_private.freeze_record();
CREATE TRIGGER automation_sources_no_truncate BEFORE TRUNCATE ON public.operation_automation_sources FOR EACH STATEMENT EXECUTE FUNCTION operation_automation_private.freeze_record();
CREATE TRIGGER automation_artifacts_freeze BEFORE UPDATE OR DELETE ON public.operation_automation_artifacts FOR EACH ROW EXECUTE FUNCTION operation_automation_private.freeze_record();
CREATE TRIGGER automation_artifacts_no_truncate BEFORE TRUNCATE ON public.operation_automation_artifacts FOR EACH STATEMENT EXECUTE FUNCTION operation_automation_private.freeze_record();
ALTER TABLE public.operation_automation_executions DROP CONSTRAINT operation_automation_executions_state_check;
ALTER TABLE public.operation_automation_executions ADD CONSTRAINT operation_automation_executions_state_check CHECK(state IN ('ready','reserved','retry_wait','exhausted','conflict','cancelled','failed','succeeded'));

CREATE FUNCTION operation_automation_private.live_lease(p_org uuid,p_actor uuid,p_job uuid,p_worker uuid,p_lease uuid,p_fence text) RETURNS public.operation_automation_executions
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE e public.operation_automation_executions%ROWTYPE; requester uuid;
BEGIN
 PERFORM operation_automation_private.require_actor(p_org,p_actor);
 SELECT requested_by INTO requester FROM public.operation_automation_jobs WHERE org_id=p_org AND id=p_job;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002';END IF;
 PERFORM operation_automation_private.require_actor(p_org,requester);
 IF p_worker IS NULL OR p_lease IS NULL OR p_fence IS NULL OR p_fence !~ '^[1-3]$' THEN RAISE EXCEPTION 'invalid_lease' USING ERRCODE='22023';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_job::text,71004));
 SELECT * INTO e FROM public.operation_automation_executions WHERE org_id=p_org AND job_id=p_job FOR UPDATE;
 IF NOT FOUND OR e.state<>'reserved' OR e.worker_id IS DISTINCT FROM p_worker OR e.lease_id IS DISTINCT FROM p_lease OR e.attempts::text<>p_fence OR e.lease_until<=clock_timestamp() THEN RAISE EXCEPTION 'stale_lease' USING ERRCODE='PT409';END IF;
 RETURN e;
END $$;
CREATE FUNCTION public.prepare_operation_automation_artifact(p_org uuid,p_actor uuid,p_job uuid,p_worker uuid,p_lease uuid,p_fence text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE e public.operation_automation_executions%ROWTYPE;j public.operation_automation_jobs%ROWTYPE;s public.operation_automation_sources%ROWTYPE;doc jsonb;ids uuid[];
BEGIN
 e:=operation_automation_private.live_lease(p_org,p_actor,p_job,p_worker,p_lease,p_fence);
 PERFORM 1 FROM storage.buckets WHERE id='automation-artifacts-preview' AND public IS FALSE FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'private_bucket_required' USING ERRCODE='42501';END IF;
 SELECT * INTO j FROM public.operation_automation_jobs WHERE org_id=p_org AND id=p_job;
 IF NOT operation_automation_private.sources_current(p_org,p_job) THEN RAISE EXCEPTION 'source_version_conflict' USING ERRCODE='40001';END IF;
 SELECT * INTO s FROM public.operation_automation_sources WHERE org_id=p_org AND job_id=p_job AND attempt=e.attempts;
 IF FOUND THEN
  IF s.lease_id<>p_lease THEN RAISE EXCEPTION 'stale_lease' USING ERRCODE='PT409';END IF;
 ELSE
  SELECT array_agg(work_order_id ORDER BY work_order_id) INTO ids FROM public.operation_automation_job_orders WHERE org_id=p_org AND job_id=p_job;
  doc:=public.read_operations_productivity_source(p_org,j.requested_by,ids);
  INSERT INTO public.operation_automation_sources(org_id,job_id,attempt,lease_id,source,source_sha256,captured_at)
  VALUES(p_org,p_job,e.attempts,p_lease,doc,encode(sha256(convert_to((doc->'reports')::text,'UTF8')),'hex'),clock_timestamp()) RETURNING * INTO s;
 END IF;
 RETURN jsonb_build_object('schema_version',1,'kind','automation_artifact_source','org_id',p_org,'user_id',p_actor,'job',operation_automation_private.request_document(j,p_actor),'source',s.source,'source_sha256',s.source_sha256,'lease',operation_automation_private.execution_document(e),'bucket','automation-artifacts-preview','object_path',p_org::text||'/'||p_job::text||'/'||e.attempts::text||'/'||p_lease::text||'.'||(j.request->>'format'));
END $$;
CREATE FUNCTION public.finish_operation_automation_artifact(p_org uuid,p_actor uuid,p_job uuid,p_operation uuid,p_worker uuid,p_lease uuid,p_fence text,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE e public.operation_automation_executions%ROWTYPE;j public.operation_automation_jobs%ROWTYPE;s public.operation_automation_sources%ROWTYPE;a public.operation_automation_artifacts%ROWTYPE;prior public.operation_automation_execution_operations%ROWTYPE;
 command jsonb;current_doc jsonb;ids uuid[];moment timestamptz;path text;mime text;bytes integer;response jsonb;changed boolean;metadata jsonb;
BEGIN
 PERFORM operation_automation_private.require_actor(p_org,p_actor);
 SELECT * INTO j FROM public.operation_automation_jobs WHERE org_id=p_org AND id=p_job;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002';END IF;
 PERFORM operation_automation_private.require_actor(p_org,j.requested_by);
 IF p_operation IS NULL OR p_worker IS NULL OR p_lease IS NULL OR p_fence IS NULL OR p_fence !~ '^[1-3]$' OR p_data IS NULL OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR
 NOT p_data ?& ARRAY['sha256','source_sha256','byte_size'] OR p_data-ARRAY['sha256','source_sha256','byte_size']<>'{}'::jsonb OR
 jsonb_typeof(p_data->'sha256') IS DISTINCT FROM 'string' OR p_data->>'sha256' !~ '^[0-9a-f]{64}$' OR jsonb_typeof(p_data->'source_sha256') IS DISTINCT FROM 'string' OR p_data->>'source_sha256' !~ '^[0-9a-f]{64}$' OR
 jsonb_typeof(p_data->'byte_size') IS DISTINCT FROM 'number' OR p_data->>'byte_size' !~ '^[1-9][0-9]{0,6}$' THEN RAISE EXCEPTION 'invalid_manifest' USING ERRCODE='22023';END IF;
 bytes:=(p_data->>'byte_size')::integer;
 IF bytes>2097152 THEN RAISE EXCEPTION 'artifact_limit' USING ERRCODE='54000';END IF;
 command:=jsonb_build_object('action','complete','worker_id',p_worker,'lease_id',p_lease,'fence',p_fence,'data',p_data);
 PERFORM pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_operation::text,71003));
 SELECT * INTO prior FROM public.operation_automation_execution_operations WHERE org_id=p_org AND operation_id=p_operation;
 IF FOUND THEN
  IF prior.job_id<>p_job OR prior.actor_id<>p_actor OR prior.command IS DISTINCT FROM command THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409';END IF;
  RETURN prior.receipt;
 END IF;
 e:=operation_automation_private.live_lease(p_org,p_actor,p_job,p_worker,p_lease,p_fence);
 SELECT * INTO s FROM public.operation_automation_sources WHERE org_id=p_org AND job_id=p_job AND attempt=e.attempts AND lease_id=p_lease;
 IF NOT FOUND THEN RAISE EXCEPTION 'source_snapshot_required' USING ERRCODE='22023';END IF;
 IF s.source_sha256<>p_data->>'source_sha256' THEN RAISE EXCEPTION 'source_hash_conflict' USING ERRCODE='PT409';END IF;
 changed:=NOT operation_automation_private.sources_current(p_org,p_job);
 IF NOT changed THEN
  SELECT array_agg(work_order_id ORDER BY work_order_id) INTO ids FROM public.operation_automation_job_orders WHERE org_id=p_org AND job_id=p_job;
  current_doc:=public.read_operations_productivity_source(p_org,j.requested_by,ids);
  changed:=s.source_sha256<>encode(sha256(convert_to((current_doc->'reports')::text,'UTF8')),'hex');
 END IF;
 moment:=clock_timestamp();
 IF e.lease_until<=moment THEN RAISE EXCEPTION 'stale_lease' USING ERRCODE='PT409';END IF;
 path:=p_org::text||'/'||p_job::text||'/'||e.attempts::text||'/'||p_lease::text||'.'||(j.request->>'format');
 mime:=CASE WHEN j.request->>'format'='csv' THEN 'text/csv' ELSE 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' END;
 IF NOT changed THEN
  PERFORM 1 FROM storage.buckets WHERE id='automation-artifacts-preview' AND public IS FALSE FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'private_bucket_required' USING ERRCODE='42501';END IF;
  SELECT o.metadata INTO metadata FROM storage.objects o WHERE o.bucket_id='automation-artifacts-preview' AND o.name=path FOR SHARE;
  IF NOT FOUND OR metadata->>'size' IS NULL OR metadata->>'size' !~ '^[0-9]{1,8}$' OR (metadata->>'size')::bigint<>bytes OR metadata->>'mimetype' IS DISTINCT FROM mime THEN RAISE EXCEPTION 'artifact_not_uploaded' USING ERRCODE='22023';END IF;
 END IF;
 moment:=clock_timestamp();
 IF e.lease_until<=moment THEN RAISE EXCEPTION 'stale_lease' USING ERRCODE='PT409';END IF;
 e.state:=CASE WHEN changed THEN 'conflict' ELSE 'succeeded' END;e.reason:=CASE WHEN changed THEN 'source_version_conflict' ELSE NULL END;
 e.worker_id:=NULL;e.lease_id:=NULL;e.attempt_started_at:=NULL;e.lease_until:=NULL;e.next_attempt_at:=NULL;e.version:=e.version+1;e.updated_at:=moment;
 UPDATE public.operation_automation_executions SET state=e.state,reason=e.reason,worker_id=NULL,lease_id=NULL,attempt_started_at=NULL,lease_until=NULL,next_attempt_at=NULL,version=e.version,updated_at=moment WHERE org_id=p_org AND job_id=p_job;
 response:=jsonb_build_object('schema_version',1,'kind','automation_artifact_result','org_id',p_org,'user_id',p_actor,'job_id',p_job,'operation_id',p_operation,'state',e.state,'artifact',CASE WHEN changed THEN NULL ELSE jsonb_build_object('id',gen_random_uuid(),'org_id',p_org,'job_id',p_job,'attempt',e.attempts,'format',j.request->>'format','bucket','automation-artifacts-preview','object_path',path,'byte_size',bytes,'sha256',p_data->>'sha256','source_sha256',s.source_sha256,'verified_at',to_char(moment AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')) END);
 INSERT INTO public.operation_automation_execution_operations(org_id,operation_id,job_id,actor_id,command,event_version,recorded_at,receipt) VALUES(p_org,p_operation,p_job,p_actor,command,e.version,moment,response);
 IF NOT changed THEN
  INSERT INTO public.operation_automation_artifacts(id,org_id,job_id,attempt,lease_id,operation_id,actor_id,format,object_path,byte_size,sha256,source_sha256,verified_at)
  VALUES((response->'artifact'->>'id')::uuid,p_org,p_job,e.attempts,p_lease,p_operation,p_actor,j.request->>'format',path,bytes,p_data->>'sha256',s.source_sha256,moment);
 END IF;
 RETURN response;
END $$;
CREATE FUNCTION public.read_operation_automation_artifact(p_org uuid,p_actor uuid,p_job uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE a public.operation_automation_artifacts%ROWTYPE;
BEGIN
 PERFORM operation_automation_private.require_actor(p_org,p_actor);
 PERFORM 1 FROM storage.buckets WHERE id='automation-artifacts-preview' AND public IS FALSE FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'private_bucket_required' USING ERRCODE='42501';END IF;
 SELECT t.* INTO a FROM public.operation_automation_artifacts t JOIN public.operation_automation_executions e USING(org_id,job_id) WHERE t.org_id=p_org AND t.job_id=p_job AND e.state='succeeded';
 IF NOT FOUND THEN RAISE EXCEPTION 'artifact_not_found' USING ERRCODE='P0002';END IF;
 RETURN jsonb_build_object('schema_version',1,'kind','automation_artifact','org_id',p_org,'user_id',p_actor,'job_id',p_job,'artifact',jsonb_build_object('id',a.id,'org_id',a.org_id,'job_id',a.job_id,'attempt',a.attempt,'format',a.format,'bucket','automation-artifacts-preview','object_path',a.object_path,'byte_size',a.byte_size,'sha256',a.sha256,'source_sha256',a.source_sha256,'verified_at',to_char(a.verified_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')));
END $$;
CREATE OR REPLACE FUNCTION public.control_operation_automation(p_org uuid,p_actor uuid,p_job uuid,p_operation uuid,p_command jsonb) RETURNS jsonb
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
 IF e.state IN ('exhausted','conflict','cancelled','failed','succeeded') THEN RAISE EXCEPTION 'terminal_state' USING ERRCODE='PT409'; END IF;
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
CREATE OR REPLACE FUNCTION public.read_operation_automation_execution(p_org uuid,p_actor uuid,p_job uuid) RETURNS jsonb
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
 RETURN jsonb_build_object('schema_version',1,'kind','automation_execution','org_id',p_org,'user_id',p_actor,'job_id',p_job,'artifact_execution_enabled',true,'execution',state_doc,'latest_events',journal,'history_truncated',coalesce(e.version>50,false));
END $$;

REVOKE ALL ON FUNCTION operation_automation_private.live_lease(uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.prepare_operation_automation_artifact(uuid,uuid,uuid,uuid,uuid,text),public.finish_operation_automation_artifact(uuid,uuid,uuid,uuid,uuid,uuid,text,jsonb),public.read_operation_automation_artifact(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_operation_automation_artifact(uuid,uuid,uuid,uuid,uuid,text),public.finish_operation_automation_artifact(uuid,uuid,uuid,uuid,uuid,uuid,text,jsonb),public.read_operation_automation_artifact(uuid,uuid,uuid) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
