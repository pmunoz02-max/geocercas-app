-- REVIEW ONLY: exclusively Preview mujwsfhkocsuuahlrssn; exact approval required.
-- One reviewed future occurrence -> one pending schedule. No dispatch, job, cron or worker.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
CREATE TABLE public.operation_automation_occurrences (
 id uuid PRIMARY KEY, org_id uuid NOT NULL, operation_id uuid NOT NULL, actor_id uuid NOT NULL,
 recurrence_id uuid NOT NULL, recurrence_version bigint NOT NULL CHECK(recurrence_version>0),
 local_date date NOT NULL CHECK(isfinite(local_date)),
 due_at timestamptz NOT NULL CHECK(isfinite(due_at)), expires_at timestamptz NOT NULL CHECK(isfinite(expires_at)),
 schedule_id uuid NOT NULL, recorded_at timestamptz NOT NULL CHECK(isfinite(recorded_at)),
 command jsonb NOT NULL CHECK(jsonb_typeof(command)='object' AND octet_length(command::text)<=2048),
 command_sha256 text NOT NULL CHECK(command_sha256 ~ '^[0-9a-f]{64}$'),
 recurrence_snapshot jsonb NOT NULL CHECK(jsonb_typeof(recurrence_snapshot)='object'),
 schedule_receipt jsonb NOT NULL CHECK(jsonb_typeof(schedule_receipt)='object'),
 receipt jsonb NOT NULL CHECK(jsonb_typeof(receipt)='object' AND octet_length(receipt::text)<=32768),
 UNIQUE(org_id,id), UNIQUE(org_id,operation_id), UNIQUE(org_id,recurrence_id,local_date), UNIQUE(org_id,schedule_id),
 CHECK(expires_at>=due_at+interval '1 minute' AND expires_at<=due_at+interval '1 day'),
 FOREIGN KEY(org_id,recurrence_id,recurrence_version) REFERENCES public.operation_automation_recurrence_events(org_id,recurrence_id,version) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,schedule_id) REFERENCES public.operation_automation_schedules(org_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,actor_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,id) REFERENCES public.operation_automation_schedule_operations(org_id,operation_id) ON DELETE RESTRICT
);
CREATE INDEX operation_automation_occurrences_actor_idx ON public.operation_automation_occurrences(org_id,actor_id);
CREATE INDEX operation_automation_occurrences_history_idx ON public.operation_automation_occurrences(org_id,recorded_at DESC,id DESC);
ALTER TABLE public.operation_automation_occurrences ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operation_automation_occurrences FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION operation_automation_private.occurrence_command(c jsonb) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' AS $$
DECLARE v bigint; d date; t timestamptz;
BEGIN
 IF c IS NULL OR jsonb_typeof(c) IS DISTINCT FROM 'object' OR octet_length(c::text)>2048
 OR NOT c ?& ARRAY['action','recurrence_id','expected_version','local_date','expected_due_at']
 OR c-ARRAY['action','recurrence_id','expected_version','local_date','expected_due_at']<>'{}'::jsonb
 OR c->>'action' IS DISTINCT FROM 'materialize'
 OR jsonb_typeof(c->'recurrence_id') IS DISTINCT FROM 'string' OR c->>'recurrence_id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 OR jsonb_typeof(c->'expected_version') IS DISTINCT FROM 'string' OR c->>'expected_version' !~ '^[1-9][0-9]{0,18}$'
 OR jsonb_typeof(c->'local_date') IS DISTINCT FROM 'string' OR c->>'local_date' !~ '^\d{4}-\d{2}-\d{2}$'
 OR jsonb_typeof(c->'expected_due_at') IS DISTINCT FROM 'string' OR c->>'expected_due_at' !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?Z$'
 THEN RAISE EXCEPTION 'invalid_occurrence_command' USING ERRCODE='22023'; END IF;
 BEGIN
  v:=(c->>'expected_version')::bigint; d:=(c->>'local_date')::date; t:=(c->>'expected_due_at')::timestamptz;
 EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow OR numeric_value_out_of_range THEN
  RAISE EXCEPTION 'invalid_occurrence_command' USING ERRCODE='22023';
 END;
 IF d<date '2000-01-01' OR d>=date '2101-01-01' OR NOT isfinite(t) OR (t AT TIME ZONE 'UTC')::date NOT BETWEEN d-1 AND d+1 THEN RAISE EXCEPTION 'invalid_occurrence_command' USING ERRCODE='22023'; END IF;
 RETURN jsonb_build_object('action','materialize','recurrence_id',(c->>'recurrence_id')::uuid,'expected_version',v::text,'local_date',d::text,'expected_due_at',to_char(t AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'));
END $$;

CREATE FUNCTION operation_automation_private.occurrence_receipt(o public.operation_automation_occurrences) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' AS $$
 SELECT jsonb_build_object('schema_version',1,'kind','automation_occurrence_receipt','org_id',o.org_id,'user_id',o.actor_id,'operation_id',o.operation_id,
 'historical_receipt',true,'execution_enabled',false,'dispatch_required',true,'command',o.command,
 'occurrence',jsonb_build_object('id',o.id,'recurrence_id',o.recurrence_id,'recurrence_version',o.recurrence_version::text,'local_date',o.local_date::text,
 'due_at',to_char(o.due_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'expires_at',to_char(o.expires_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
 'recorded_at',to_char(o.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'schedule_id',o.schedule_id),
 'recurrence_snapshot',(o.recurrence_snapshot-'version')||jsonb_build_object('version',o.recurrence_version::text),'schedule_receipt',o.schedule_receipt)
$$;

CREATE FUNCTION operation_automation_private.guard_occurrence() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' AS $$
DECLARE r public.operation_automation_recurrences%ROWTYPE; s public.operation_automation_schedules%ROWTYPE;
 op public.operation_automation_schedule_operations%ROWTYPE; c jsonb; due timestamptz; moment timestamptz;
BEGIN
 PERFORM operation_automation_private.require_actor(NEW.org_id,NEW.actor_id);
 SELECT * INTO r FROM public.operation_automation_recurrences WHERE org_id=NEW.org_id AND id=NEW.recurrence_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'recurrence_not_found' USING ERRCODE='P0002'; END IF;
 c:=operation_automation_private.occurrence_command(NEW.command);
 IF r.status<>'active' OR r.version<>NEW.recurrence_version OR r.version<>(c->>'expected_version')::bigint THEN RAISE EXCEPTION 'recurrence_version_conflict' USING ERRCODE='PT409'; END IF;
 PERFORM operation_automation_private.require_actor(r.org_id,r.created_by);
 IF NOT operation_automation_private.sources_current(r.org_id,r.template_job_id) THEN RAISE EXCEPTION 'source_version_conflict' USING ERRCODE='40001'; END IF;
 IF c<>NEW.command OR NEW.command_sha256<>encode(sha256(convert_to(c::text,'UTF8')),'hex') OR r.id<>(c->>'recurrence_id')::uuid
 OR NEW.local_date<>(c->>'local_date')::date OR NEW.local_date NOT BETWEEN r.starts_on AND r.ends_on
 OR (r.cadence='weekly' AND extract(isodow FROM NEW.local_date)<>r.iso_weekday)
 OR r.dst_policy<>'skip_gap_once_earlier' OR r.missed_policy<>'skip' OR NEW.recurrence_snapshot IS DISTINCT FROM to_jsonb(r)
 THEN RAISE EXCEPTION 'invalid_occurrence' USING ERRCODE='55000'; END IF;
 due:=operation_automation_private.recurrence_local_instant(NEW.local_date+r.local_time,r.time_zone);
 IF due IS NULL OR due IS DISTINCT FROM NEW.due_at OR due IS DISTINCT FROM (c->>'expected_due_at')::timestamptz OR NEW.expires_at<>due+r.window_minutes*interval '1 minute' THEN RAISE EXCEPTION 'occurrence_resolution_conflict' USING ERRCODE='PT409'; END IF;
 SELECT * INTO s FROM public.operation_automation_schedules WHERE org_id=NEW.org_id AND id=NEW.schedule_id;
 SELECT * INTO op FROM public.operation_automation_schedule_operations WHERE org_id=NEW.org_id AND operation_id=NEW.id;
 IF s.id IS NULL OR op.operation_id IS NULL OR s.operation_id<>NEW.id OR s.status<>'pending' OR s.version<>1 OR s.scheduled_by<>NEW.actor_id
 OR s.template_job_id<>r.template_job_id OR s.request_sha256<>r.request_sha256 OR s.due_at<>due OR s.expires_at<>NEW.expires_at
 OR op.schedule_id<>s.id OR op.actor_id<>NEW.actor_id OR op.event_version<>1 OR op.receipt IS DISTINCT FROM NEW.schedule_receipt
 OR op.command IS DISTINCT FROM operation_automation_private.schedule_command(jsonb_build_object('action','create','template_job_id',r.template_job_id,'due_at',c->>'expected_due_at','expires_at',to_char(NEW.expires_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')))
 THEN RAISE EXCEPTION 'invalid_occurrence_schedule' USING ERRCODE='55000'; END IF;
 moment:=clock_timestamp();
 IF due<moment+interval '1 minute' OR due>moment+interval '7 days' OR NEW.recorded_at<s.created_at OR NEW.recorded_at>moment THEN RAISE EXCEPTION 'occurrence_window_conflict' USING ERRCODE='PT409'; END IF;
 IF NEW.receipt IS DISTINCT FROM operation_automation_private.occurrence_receipt(NEW) THEN RAISE EXCEPTION 'invalid_occurrence_receipt' USING ERRCODE='55000'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER operation_automation_occurrence_guard BEFORE INSERT ON public.operation_automation_occurrences FOR EACH ROW EXECUTE FUNCTION operation_automation_private.guard_occurrence();
CREATE TRIGGER operation_automation_occurrence_frozen BEFORE UPDATE OR DELETE ON public.operation_automation_occurrences FOR EACH ROW EXECUTE FUNCTION operation_automation_private.freeze_record();
CREATE TRIGGER operation_automation_occurrence_no_truncate BEFORE TRUNCATE ON public.operation_automation_occurrences FOR EACH STATEMENT EXECUTE FUNCTION operation_automation_private.freeze_record();

CREATE FUNCTION public.materialize_operation_automation_occurrence(p_org uuid,p_actor uuid,p_operation uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE c jsonb; r public.operation_automation_recurrences%ROWTYPE; o public.operation_automation_occurrences%ROWTYPE; due timestamptz; moment timestamptz;
BEGIN
 PERFORM operation_automation_private.require_actor(p_org,p_actor);
 IF p_operation IS NULL THEN RAISE EXCEPTION 'invalid_operation' USING ERRCODE='22023'; END IF;
 c:=operation_automation_private.occurrence_command(p_command);
 PERFORM pg_advisory_xact_lock(hashtextextended(p_org::text||':occurrence-operation:'||p_operation::text,71022));
 SELECT * INTO o FROM public.operation_automation_occurrences WHERE org_id=p_org AND operation_id=p_operation;
 IF FOUND THEN
  IF o.actor_id<>p_actor OR o.command<>c THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;
  RETURN o.receipt;
 END IF;
 SELECT * INTO r FROM public.operation_automation_recurrences WHERE org_id=p_org AND id=(c->>'recurrence_id')::uuid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'recurrence_not_found' USING ERRCODE='P0002'; END IF;
 IF r.status<>'active' OR r.version<>(c->>'expected_version')::bigint THEN RAISE EXCEPTION 'recurrence_version_conflict' USING ERRCODE='PT409'; END IF;
 PERFORM operation_automation_private.require_actor(r.org_id,r.created_by);
 IF NOT operation_automation_private.sources_current(r.org_id,r.template_job_id) THEN RAISE EXCEPTION 'source_version_conflict' USING ERRCODE='40001'; END IF;
 o.local_date:=(c->>'local_date')::date;
 IF o.local_date NOT BETWEEN r.starts_on AND r.ends_on OR (r.cadence='weekly' AND extract(isodow FROM o.local_date)<>r.iso_weekday) THEN RAISE EXCEPTION 'invalid_occurrence_date' USING ERRCODE='22023'; END IF;
 IF EXISTS(SELECT 1 FROM public.operation_automation_occurrences WHERE org_id=p_org AND recurrence_id=r.id AND local_date=o.local_date) THEN RAISE EXCEPTION 'occurrence_already_materialized' USING ERRCODE='PT409'; END IF;
 due:=operation_automation_private.recurrence_local_instant(o.local_date+r.local_time,r.time_zone);
 IF due IS NULL OR due IS DISTINCT FROM (c->>'expected_due_at')::timestamptz THEN RAISE EXCEPTION 'occurrence_resolution_conflict' USING ERRCODE='PT409'; END IF;
 moment:=clock_timestamp();
 -- Future only; revalidation in guard occurs after schedule insertion as well.
 IF due<moment+interval '1 minute' OR due>moment+interval '7 days' THEN RAISE EXCEPTION 'occurrence_window_conflict' USING ERRCODE='PT409'; END IF;
 o.id:=gen_random_uuid();o.org_id:=p_org;o.operation_id:=p_operation;o.actor_id:=p_actor;o.recurrence_id:=r.id;o.recurrence_version:=r.version;
 o.due_at:=due;o.expires_at:=due+r.window_minutes*interval '1 minute';o.command:=c;o.command_sha256:=encode(sha256(convert_to(c::text,'UTF8')),'hex');o.recurrence_snapshot:=to_jsonb(r);
 -- The internal schedule operation uses the new occurrence UUID, never a client schedule id.
 o.schedule_receipt:=public.write_operation_automation_schedule(p_org,p_actor,o.id,jsonb_build_object('action','create','template_job_id',r.template_job_id,'due_at',c->>'expected_due_at','expires_at',to_char(o.expires_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')));
 o.schedule_id:=(o.schedule_receipt->'schedule'->>'id')::uuid;o.recorded_at:=clock_timestamp();o.receipt:=operation_automation_private.occurrence_receipt(o);
 INSERT INTO public.operation_automation_occurrences SELECT (o).*;
 RETURN o.receipt;
END $$;
CREATE FUNCTION public.read_operation_automation_occurrence_operation(p_org uuid,p_actor uuid,p_operation uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE o public.operation_automation_occurrences%ROWTYPE;
BEGIN
 PERFORM operation_automation_private.require_recurrence_reader(p_org,p_actor);
 IF p_operation IS NULL THEN RAISE EXCEPTION 'invalid_operation' USING ERRCODE='22023'; END IF;
 SELECT * INTO o FROM public.operation_automation_occurrences WHERE org_id=p_org AND operation_id=p_operation;
 IF NOT FOUND THEN RAISE EXCEPTION 'occurrence_operation_not_found' USING ERRCODE='P0002'; END IF;
 IF o.actor_id<>p_actor THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 RETURN o.receipt;
END $$;
REVOKE ALL ON FUNCTION operation_automation_private.occurrence_command(jsonb),operation_automation_private.occurrence_receipt(public.operation_automation_occurrences),operation_automation_private.guard_occurrence() FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.materialize_operation_automation_occurrence(uuid,uuid,uuid,jsonb),public.read_operation_automation_occurrence_operation(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.materialize_operation_automation_occurrence(uuid,uuid,uuid,jsonb),public.read_operation_automation_occurrence_operation(uuid,uuid,uuid) TO service_role;
COMMENT ON TABLE public.operation_automation_occurrences IS '7J-F-A immutable materialization receipts: one reviewed future local date per rule, across all versions. Pending schedules only; pause does not cancel already materialized schedules. No automatic dispatch, jobs, exports or cron.';
NOTIFY pgrst,'reload schema';
COMMIT;
