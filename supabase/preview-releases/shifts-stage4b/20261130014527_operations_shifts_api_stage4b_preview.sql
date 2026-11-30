-- PROPOSAL ONLY: Preview mujwsfhkocsuuahlrssn. Requires exact authorization.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='20s';
ALTER TABLE public.operation_shift_plans ADD COLUMN published_at timestamptz, ADD COLUMN published_context jsonb;
ALTER TABLE public.operation_shift_plans ADD CONSTRAINT operation_shift_publication_context CHECK (
 (published_at IS NULL AND published_context IS NULL AND status<>'published') OR
 (published_at IS NOT NULL AND isfinite(published_at) AND jsonb_typeof(published_context)='object' AND status IN ('published','cancelled')));
CREATE TABLE public.operation_shift_operations (
 org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
 operation_id uuid NOT NULL,
 actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 shift_id uuid NOT NULL,
 payload_hash text NOT NULL CHECK(payload_hash ~ '^[a-f0-9]{64}$'),
 response jsonb NOT NULL CHECK(jsonb_typeof(response)='object'),
 received_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp(),
 PRIMARY KEY(org_id,operation_id),
 FOREIGN KEY(org_id,shift_id) REFERENCES public.operation_shift_plans(org_id,id) ON DELETE RESTRICT
);
CREATE TABLE public.operation_shift_events (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 org_id uuid NOT NULL,
 shift_id uuid NOT NULL,
 operation_id uuid NOT NULL,
 actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 action text NOT NULL CHECK(action IN ('create','update','publish','cancel')),
 version bigint NOT NULL CHECK(version>0),
 reason text NOT NULL CHECK(length(reason)<=1000),
 before_state jsonb,
 after_state jsonb NOT NULL CHECK(jsonb_typeof(after_state)='object'),
 received_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp(),
 UNIQUE(org_id,shift_id,version),
 UNIQUE(org_id,operation_id),
 FOREIGN KEY(org_id,shift_id) REFERENCES public.operation_shift_plans(org_id,id) ON DELETE RESTRICT
);
ALTER TABLE public.operation_shift_operations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operation_shift_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operation_shift_operations,public.operation_shift_events FROM PUBLIC,anon,authenticated,service_role;
CREATE INDEX operation_shift_published_interval_idx ON public.operation_shift_plans(org_id,personal_id,planned_start,planned_end) WHERE status='published';
-- Internal invoker helpers: no schema usage or EXECUTE for client/service roles.
CREATE FUNCTION operation_shifts_private.authorize(p_org uuid,p_actor uuid,p_write boolean) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF p_org IS NULL OR p_actor IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='forbidden'; END IF;
 PERFORM 1 FROM public.organizations WHERE id=p_org AND active IS DISTINCT FROM false AND NOT suspended FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='forbidden'; END IF;
 PERFORM 1 FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND is_active AND role IN ('owner','admin') FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='forbidden'; END IF;
 PERFORM 1 FROM public.memberships WHERE org_id=p_org AND user_id=p_actor AND revoked_at IS NULL AND role::text IN ('owner','admin') FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='forbidden'; END IF;
 IF p_write THEN
  PERFORM 1 FROM public.org_operations_settings WHERE org_id=p_org AND enabled FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='module_disabled'; END IF;
 END IF;
END;
$$;
CREATE FUNCTION public.save_shift_plan(p_org uuid,p_actor uuid,p_operation uuid,p_action text,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE
 s public.operation_shift_plans%ROWTYPE; old_state jsonb; candidate public.operation_shift_plans%ROWTYPE;
 person public.personal%ROWTYPE; wo public.work_orders%ROWTYPE; member_id uuid;
 op public.operation_shift_operations%ROWTYPE; payload_hash text; response jsonb; allowed text[];
 shift_id uuid; person_id uuid; event_reason text:=''; expected bigint; start_day date; end_day date;
BEGIN
 PERFORM operation_shifts_private.authorize(p_org,p_actor,true);
 IF p_operation IS NULL OR p_action IS NULL OR p_action NOT IN ('create','update','publish','cancel') OR p_data IS NULL OR jsonb_typeof(p_data)<>'object' OR octet_length(p_data::text)>16384 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_request';
 END IF;
 allowed:=CASE WHEN p_action IN ('create','update') THEN ARRAY['id','personal_id','work_order_id','title','time_zone','planned_start','planned_end','planned_break_minutes','late_grace_minutes'] ELSE ARRAY['id'] END;
 IF p_action<>'create' THEN allowed:=allowed||ARRAY['expected_version','reason']; END IF;
 IF (p_data-allowed)<>'{}'::jsonb OR jsonb_typeof(p_data->'id') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_request'; END IF;
 shift_id:=(p_data->>'id')::uuid;
 IF shift_id IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_request'; END IF;
 IF p_action<>'create' THEN
  IF jsonb_typeof(p_data->'expected_version') IS DISTINCT FROM 'number' OR (p_data->>'expected_version') !~ '^[1-9][0-9]{0,14}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_request'; END IF;
  expected:=(p_data->>'expected_version')::bigint;
  IF p_data ? 'reason' AND jsonb_typeof(p_data->'reason') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_request'; END IF;
  event_reason:=btrim(coalesce(p_data->>'reason',''));
  IF length(event_reason)>1000 OR (p_action IN ('update','cancel') AND length(event_reason)<1) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='reason_required'; END IF;
 END IF;
 payload_hash:=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(jsonb_build_object('actor',p_actor,'action',p_action,'data',p_data)::text,'UTF8')),'hex');
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('shift-operation:'||p_org::text||':'||p_operation::text,0));
 SELECT * INTO op FROM public.operation_shift_operations WHERE org_id=p_org AND operation_id=p_operation;
 IF FOUND THEN
  IF op.payload_hash<>payload_hash OR op.actor_id<>p_actor THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='operation_conflict'; END IF;
  RETURN op.response;
 END IF;
 IF p_action IN ('create','update') THEN
  IF EXISTS(SELECT FROM unnest(ARRAY['personal_id','title','time_zone','planned_start','planned_end']) k WHERE jsonb_typeof(p_data->k) IS DISTINCT FROM 'string')
   OR EXISTS(SELECT FROM unnest(ARRAY['planned_break_minutes','late_grace_minutes']) k WHERE p_data ? k AND (jsonb_typeof(p_data->k) IS DISTINCT FROM 'number' OR (p_data->>k)!~ '^(0|[1-9][0-9]{0,3})$'))
   OR (p_data ? 'work_order_id' AND jsonb_typeof(p_data->'work_order_id') NOT IN ('null','string'))
   OR (p_data->>'planned_start')!~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$'
   OR (p_data->>'planned_end')!~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_request'; END IF;
  candidate:=jsonb_populate_record(NULL::public.operation_shift_plans,p_data-ARRAY['expected_version','reason']);
  candidate.title:=btrim(candidate.title);candidate.planned_break_minutes:=coalesce(candidate.planned_break_minutes,0);candidate.late_grace_minutes:=coalesce(candidate.late_grace_minutes,0);
  person_id:=candidate.personal_id;
 ELSE
  SELECT personal_id INTO person_id FROM public.operation_shift_plans WHERE org_id=p_org AND id=shift_id;
 END IF;
 IF person_id IS NULL THEN RAISE EXCEPTION USING ERRCODE='P0002',MESSAGE='not_found'; END IF;
 -- All writers lock the same stable person; personal_id cannot be edited in place.
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('shift-person:'||p_org::text||':'||person_id::text,0));
 SELECT * INTO s FROM public.operation_shift_plans WHERE org_id=p_org AND id=shift_id FOR UPDATE;
 IF p_action='create' THEN
  IF FOUND OR EXISTS(SELECT FROM public.operation_shift_plans WHERE id=shift_id) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='shift_conflict'; END IF;
  s:=candidate;s.org_id:=p_org;s.status:='draft';s.version:=1;s.created_by:=p_actor;s.created_at:=clock_timestamp();s.updated_at:=s.created_at;
 ELSE
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0002',MESSAGE='not_found'; END IF;
  IF s.version<>expected THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='version_conflict'; END IF;
  old_state:=to_jsonb(s);
  IF p_action='update' THEN
   IF s.status<>'draft' THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='invalid_state'; END IF;
   IF s.personal_id<>candidate.personal_id THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='person_immutable'; END IF;
   s.work_order_id:=candidate.work_order_id;s.title:=candidate.title;s.time_zone:=candidate.time_zone;s.planned_start:=candidate.planned_start;s.planned_end:=candidate.planned_end;s.planned_break_minutes:=candidate.planned_break_minutes;s.late_grace_minutes:=candidate.late_grace_minutes;
  ELSIF p_action='publish' AND s.status<>'draft' OR p_action='cancel' AND s.status NOT IN ('draft','published') THEN
   RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='invalid_state';
  END IF;
  s.version:=s.version+1;s.updated_at:=clock_timestamp();
 END IF;
 IF p_action<>'cancel' THEN
  SELECT * INTO person FROM public.personal WHERE org_id=p_org AND id=s.personal_id AND vigente AND NOT is_deleted FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_person'; END IF;
  IF s.work_order_id IS NOT NULL THEN
   SELECT * INTO wo FROM public.work_orders WHERE org_id=p_org AND id=s.work_order_id AND status NOT IN ('cancelled','archived','completed') FOR SHARE;
   IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_order'; END IF;
  END IF;
 END IF;
 IF p_action='publish' THEN
  -- Lock the current references while freezing the publication snapshot.
  start_day:=(s.planned_start AT TIME ZONE s.time_zone)::date;
  end_day:=((s.planned_end-interval '1 microsecond') AT TIME ZONE s.time_zone)::date;
  IF (person.fecha_inicio IS NOT NULL AND person.fecha_inicio>start_day) OR (person.fecha_fin IS NOT NULL AND person.fecha_fin<end_day) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_person'; END IF;
  IF person.user_id IS NOT NULL THEN
   PERFORM 1 FROM public.org_members WHERE org_id=p_org AND user_id=person.user_id AND is_active AND role IN ('owner','admin','tracker') FOR SHARE;
   IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_person'; END IF;
   PERFORM 1 FROM public.memberships WHERE org_id=p_org AND user_id=person.user_id AND revoked_at IS NULL AND role::text IN ('owner','admin','tracker') FOR SHARE;
   IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_person'; END IF;
  END IF;
  IF s.work_order_id IS NOT NULL THEN
   IF wo.status NOT IN ('ready','in_progress','paused') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_order'; END IF;
   SELECT id INTO member_id FROM public.work_order_participants WHERE org_id=p_org AND work_order_id=s.work_order_id AND personal_id=s.personal_id AND active FOR SHARE;
   IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_participant'; END IF;
  END IF;
  IF EXISTS(SELECT FROM public.operation_shift_plans other WHERE other.org_id=p_org AND other.personal_id=s.personal_id AND other.id<>s.id AND other.status='published' AND tstzrange(other.planned_start,other.planned_end,'[)') && tstzrange(s.planned_start,s.planned_end,'[)')) THEN
   RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='schedule_overlap';
  END IF;
  s.status:='published';s.published_at:=clock_timestamp();
  s.published_context:=jsonb_build_object('schema_version',1,'org_id',p_org,'personal_id',person.id,'capture_user_id',person.user_id,'person_name',concat_ws(' ',person.nombre,person.apellido),'work_order_id',s.work_order_id,'work_order_title',wo.title,'work_order_version',wo.version,'activity_id',wo.activity_id,'geofence_id',wo.geofence_id,'participant_id',member_id,'time_zone',s.time_zone,'planned_start',s.planned_start,'planned_end',s.planned_end,'planned_break_minutes',s.planned_break_minutes,'late_grace_minutes',s.late_grace_minutes,'source','planned_schedule_only');
 ELSIF p_action='cancel' THEN s.status:='cancelled';
 END IF;
 IF p_action='create' THEN INSERT INTO public.operation_shift_plans SELECT s.*;
 ELSE UPDATE public.operation_shift_plans SET work_order_id=s.work_order_id,title=s.title,time_zone=s.time_zone,planned_start=s.planned_start,planned_end=s.planned_end,planned_break_minutes=s.planned_break_minutes,late_grace_minutes=s.late_grace_minutes,status=s.status,version=s.version,updated_at=s.updated_at,published_at=s.published_at,published_context=s.published_context WHERE org_id=p_org AND id=s.id;
 END IF;
 response:=jsonb_build_object('schema_version',1,'kind','planned_schedule_only','shift',to_jsonb(s));
 INSERT INTO public.operation_shift_operations(org_id,operation_id,actor_id,shift_id,payload_hash,response) VALUES(p_org,p_operation,p_actor,s.id,payload_hash,response);
 INSERT INTO public.operation_shift_events(org_id,shift_id,operation_id,actor_id,action,version,reason,before_state,after_state) VALUES(p_org,s.id,p_operation,p_actor,p_action,s.version,event_reason,old_state,to_jsonb(s));
 RETURN response;
END;
$$;
CREATE FUNCTION public.read_shift_plans(p_org uuid,p_actor uuid,p_mode text DEFAULT 'plans',p_id uuid DEFAULT NULL,p_cursor text DEFAULT NULL,p_person uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE rows jsonb; page jsonb; n integer; last_cursor text; after_id uuid; after_version bigint;
BEGIN
 PERFORM operation_shifts_private.authorize(p_org,p_actor,false);
 IF p_mode IS NULL OR p_mode NOT IN ('plans','plan','events') OR (p_mode='plans' AND p_id IS NOT NULL) OR (p_mode<>'plans' AND (p_id IS NULL OR p_person IS NOT NULL)) OR (p_mode='plan' AND p_cursor IS NOT NULL) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_request'; END IF;
 IF p_mode='plan' THEN
  SELECT to_jsonb(s) INTO rows FROM public.operation_shift_plans s WHERE org_id=p_org AND id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0002',MESSAGE='not_found'; END IF;
  RETURN jsonb_build_object('schema_version',1,'kind','planned_schedule_only','shift',rows);
 ELSIF p_mode='plans' THEN
  after_id:=p_cursor::uuid;
  SELECT coalesce(jsonb_agg(to_jsonb(s) ORDER BY s.id),'[]'::jsonb) INTO rows FROM (SELECT * FROM public.operation_shift_plans WHERE org_id=p_org AND (p_person IS NULL OR personal_id=p_person) AND (after_id IS NULL OR id>after_id) ORDER BY id LIMIT 101)s;
 ELSE
  IF NOT EXISTS(SELECT FROM public.operation_shift_plans WHERE org_id=p_org AND id=p_id) THEN RAISE EXCEPTION USING ERRCODE='P0002',MESSAGE='not_found'; END IF;
  IF p_cursor IS NOT NULL AND p_cursor !~ '^[1-9][0-9]{0,14}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_request'; END IF;
  after_version:=p_cursor::bigint;
  SELECT coalesce(jsonb_agg(to_jsonb(s) ORDER BY s.version),'[]'::jsonb) INTO rows FROM (SELECT * FROM public.operation_shift_events WHERE org_id=p_org AND shift_id=p_id AND (after_version IS NULL OR version>after_version) ORDER BY version LIMIT 101)s;
 END IF;
 n:=jsonb_array_length(rows);page:=CASE WHEN n>100 THEN rows-100 ELSE rows END;
 last_cursor:=CASE WHEN n>100 THEN CASE WHEN p_mode='plans' THEN page->99->>'id' ELSE page->99->>'version' END ELSE NULL END;
 RETURN jsonb_build_object('schema_version',1,'kind','planned_schedule_only','items',page,'has_more',n>100,'next_cursor',last_cursor);
END;
$$;
REVOKE ALL ON FUNCTION operation_shifts_private.authorize(uuid,uuid,boolean) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.save_shift_plan(uuid,uuid,uuid,text,jsonb),public.read_shift_plans(uuid,uuid,text,uuid,text,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.save_shift_plan(uuid,uuid,uuid,text,jsonb),public.read_shift_plans(uuid,uuid,text,uuid,text,uuid) TO service_role;
-- Preserve direct-access closure for the original foundation as well.
REVOKE ALL ON public.operation_shift_plans FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
