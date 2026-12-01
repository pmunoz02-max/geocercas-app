-- REVIEW ONLY. Exclusively Supabase Preview mujwsfhkocsuuahlrssn; exact approval required.
-- Closed request foundation. No RPC, worker, scheduler, bucket, email or external delivery.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
CREATE SCHEMA operation_automation_private;
REVOKE ALL ON SCHEMA operation_automation_private FROM PUBLIC,anon,authenticated,service_role;

CREATE TABLE public.operation_automation_jobs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
 operation_id uuid NOT NULL,
 requested_by uuid NOT NULL,
 kind text NOT NULL CHECK(kind='productivity_export'),
 request jsonb NOT NULL CHECK(jsonb_typeof(request)='object' AND octet_length(request::text)<=65536),
 request_sha256 text NOT NULL CHECK(request_sha256 ~ '^[0-9a-f]{64}$'),
 requested_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(requested_at)),
 UNIQUE(org_id,id), UNIQUE(org_id,operation_id),
 FOREIGN KEY(org_id,requested_by) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT
);
CREATE TABLE public.operation_automation_job_orders (
 org_id uuid NOT NULL,
 job_id uuid NOT NULL,
 work_order_id uuid NOT NULL,
 expected_version bigint NOT NULL CHECK(expected_version>0),
 PRIMARY KEY(org_id,job_id,work_order_id),
 FOREIGN KEY(org_id,job_id) REFERENCES public.operation_automation_jobs(org_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,work_order_id) REFERENCES public.work_orders(org_id,id) ON DELETE RESTRICT
);
CREATE TABLE public.operation_automation_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 org_id uuid NOT NULL,
 job_id uuid NOT NULL,
 event_version smallint NOT NULL CHECK(event_version=1),
 event_type text NOT NULL CHECK(event_type='requested'),
 actor_id uuid NOT NULL,
 recorded_at timestamptz NOT NULL CHECK(isfinite(recorded_at)),
 request_sha256 text NOT NULL CHECK(request_sha256 ~ '^[0-9a-f]{64}$'),
 UNIQUE(org_id,job_id,event_version),
 FOREIGN KEY(org_id,job_id) REFERENCES public.operation_automation_jobs(org_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,actor_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT
);
CREATE INDEX operation_automation_jobs_org_time_idx ON public.operation_automation_jobs(org_id,requested_at DESC,id DESC);
CREATE INDEX operation_automation_jobs_actor_idx ON public.operation_automation_jobs(org_id,requested_by);
CREATE INDEX operation_automation_job_orders_source_idx ON public.operation_automation_job_orders(org_id,work_order_id);
CREATE INDEX operation_automation_events_actor_idx ON public.operation_automation_events(org_id,actor_id);

CREATE FUNCTION operation_automation_private.guard_request() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
DECLARE r jsonb; item jsonb; normalized jsonb:='[]'::jsonb; ids uuid[]:='{}'::uuid[];
 key text; oid uuid; ver bigint; live_ver bigint; start_at timestamptz; end_at timestamptz;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.organizations o JOIN public.org_members m ON m.org_id=o.id
  JOIN public.memberships l ON l.org_id=m.org_id AND l.user_id=m.user_id
  WHERE o.id=NEW.org_id AND o.active IS TRUE AND o.suspended IS FALSE AND m.user_id=NEW.requested_by
  AND m.is_active IS TRUE AND m.role IN ('owner','admin') AND l.revoked_at IS NULL AND l.role IN ('owner','admin')) THEN
  RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';
 END IF;
 r:=NEW.request;
 IF r IS NULL OR jsonb_typeof(r) IS DISTINCT FROM 'object' OR octet_length(r::text)>65536 THEN
  RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';
 END IF;
 IF NOT r ?& ARRAY['schema_version','format','group_by','language','time_zone','from','to','orders'] OR
    r-ARRAY['schema_version','format','group_by','language','time_zone','from','to','orders']<>'{}'::jsonb OR
    r->'schema_version' IS DISTINCT FROM '1'::jsonb THEN
  RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';
 END IF;
 FOREACH key IN ARRAY ARRAY['format','group_by','language','time_zone'] LOOP
  IF jsonb_typeof(r->key) IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 END LOOP;
 IF r->>'format' NOT IN ('csv','xlsx') OR r->>'group_by' NOT IN ('order','person','crew','activity','geofence') OR
    r->>'language' NOT IN ('es','en','fr') OR NOT EXISTS(SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name=r->>'time_zone') THEN
  RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';
 END IF;
 IF (r->'from'='null'::jsonb)<>(r->'to'='null'::jsonb) THEN RAISE EXCEPTION 'invalid_period' USING ERRCODE='22023'; END IF;
 IF r->'from'<>'null'::jsonb THEN
  FOREACH key IN ARRAY ARRAY['from','to'] LOOP
   IF jsonb_typeof(r->key) IS DISTINCT FROM 'string' OR length(r->>key)>40 OR
      r->>key !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$' THEN
    RAISE EXCEPTION 'invalid_period' USING ERRCODE='22023';
   END IF;
  END LOOP;
  start_at:=(r->>'from')::timestamptz;end_at:=(r->>'to')::timestamptz;
  IF NOT isfinite(start_at) OR NOT isfinite(end_at) OR start_at>=end_at THEN RAISE EXCEPTION 'invalid_period' USING ERRCODE='22023'; END IF;
  r:=jsonb_set(jsonb_set(r,'{from}',to_jsonb(to_char(start_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))),'{to}',to_jsonb(to_char(end_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')));
 END IF;
 IF jsonb_typeof(r->'orders') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'invalid_orders' USING ERRCODE='22023'; END IF;
 IF jsonb_array_length(r->'orders') NOT BETWEEN 1 AND 50 THEN RAISE EXCEPTION 'invalid_orders' USING ERRCODE='22023'; END IF;
 -- Validate all references before canonical sorting and row locks.
 FOR item IN SELECT value FROM jsonb_array_elements(r->'orders') LOOP
  IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR NOT item ?& ARRAY['id','version'] OR item-ARRAY['id','version']<>'{}'::jsonb OR
     jsonb_typeof(item->'id') IS DISTINCT FROM 'string' OR jsonb_typeof(item->'version') IS DISTINCT FROM 'string' OR
     item->>'id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' OR
     item->>'version' !~ '^[1-9][0-9]{0,18}$' THEN RAISE EXCEPTION 'invalid_orders' USING ERRCODE='22023'; END IF;
  oid:=(item->>'id')::uuid;ver:=(item->>'version')::bigint;
  IF oid=ANY(ids) THEN RAISE EXCEPTION 'duplicate_order' USING ERRCODE='22023'; END IF;
  ids:=array_append(ids,oid);normalized:=normalized||jsonb_build_array(jsonb_build_object('id',oid,'version',ver::text));
 END LOOP;
 SELECT jsonb_agg(value ORDER BY value->>'id') INTO normalized FROM jsonb_array_elements(normalized);
 FOR item IN SELECT value FROM jsonb_array_elements(normalized) LOOP
  SELECT version INTO live_ver FROM public.work_orders WHERE org_id=NEW.org_id AND id=(item->>'id')::uuid FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  IF live_ver<>(item->>'version')::bigint THEN RAISE EXCEPTION 'source_version_conflict' USING ERRCODE='40001'; END IF;
 END LOOP;
 r:=jsonb_set(r,'{orders}',normalized);
 NEW.request:=r;
 NEW.request_sha256:=encode(sha256(convert_to(jsonb_build_object('org_id',NEW.org_id,'requested_by',NEW.requested_by,'kind',NEW.kind,'request',r)::text,'UTF8')),'hex');
 NEW.requested_at:=clock_timestamp();
 RETURN NEW;
END $$;
CREATE FUNCTION operation_automation_private.seed_request() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 INSERT INTO public.operation_automation_job_orders(org_id,job_id,work_order_id,expected_version)
 SELECT NEW.org_id,NEW.id,(value->>'id')::uuid,(value->>'version')::bigint FROM jsonb_array_elements(NEW.request->'orders');
 INSERT INTO public.operation_automation_events(org_id,job_id,event_version,event_type,actor_id,recorded_at,request_sha256)
 VALUES(NEW.org_id,NEW.id,1,'requested',NEW.requested_by,NEW.requested_at,NEW.request_sha256);
 RETURN NEW;
END $$;
CREATE FUNCTION operation_automation_private.guard_child() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE job public.operation_automation_jobs%ROWTYPE;
BEGIN
 SELECT * INTO job FROM public.operation_automation_jobs WHERE org_id=NEW.org_id AND id=NEW.job_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'invalid_job_reference' USING ERRCODE='23503'; END IF;
 IF TG_TABLE_NAME='operation_automation_job_orders' THEN
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(job.request->'orders') x WHERE (x->>'id')::uuid=NEW.work_order_id AND (x->>'version')::bigint=NEW.expected_version) THEN
   RAISE EXCEPTION 'invalid_source_reference' USING ERRCODE='23514';
  END IF;
 ELSE
  IF NEW.actor_id IS DISTINCT FROM job.requested_by OR NEW.recorded_at IS DISTINCT FROM job.requested_at OR NEW.request_sha256 IS DISTINCT FROM job.request_sha256 THEN
   RAISE EXCEPTION 'invalid_request_event' USING ERRCODE='23514';
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION operation_automation_private.freeze_record() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'immutable_automation_record' USING ERRCODE='42501'; END $$;
CREATE TRIGGER automation_request_guard BEFORE INSERT ON public.operation_automation_jobs FOR EACH ROW EXECUTE FUNCTION operation_automation_private.guard_request();
CREATE TRIGGER automation_request_seed AFTER INSERT ON public.operation_automation_jobs FOR EACH ROW EXECUTE FUNCTION operation_automation_private.seed_request();
CREATE TRIGGER automation_order_guard BEFORE INSERT ON public.operation_automation_job_orders FOR EACH ROW EXECUTE FUNCTION operation_automation_private.guard_child();
CREATE TRIGGER automation_event_guard BEFORE INSERT ON public.operation_automation_events FOR EACH ROW EXECUTE FUNCTION operation_automation_private.guard_child();
DO $$ DECLARE table_name text; BEGIN
 FOREACH table_name IN ARRAY ARRAY['operation_automation_jobs','operation_automation_job_orders','operation_automation_events'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',table_name);
  EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC,anon,authenticated,service_role',table_name);
  EXECUTE format('CREATE TRIGGER automation_record_frozen BEFORE UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION operation_automation_private.freeze_record()',table_name);
  EXECUTE format('CREATE TRIGGER automation_truncate_frozen BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION operation_automation_private.freeze_record()',table_name);
 END LOOP;
END $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA operation_automation_private FROM PUBLIC,anon,authenticated,service_role;
COMMENT ON TABLE public.operation_automation_jobs IS 'Stage7A closed immutable requests, NOT an executable queue. No public RPC or delivery.';
COMMENT ON TABLE public.operation_automation_job_orders IS 'Original source order versions; scoped FK, no automatic rebase.';
COMMENT ON TABLE public.operation_automation_events IS 'Stage7A append-only requested event, not proof of execution or delivery.';
COMMIT;
