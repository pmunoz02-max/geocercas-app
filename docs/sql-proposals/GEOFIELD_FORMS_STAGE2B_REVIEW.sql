-- REVIEW ONLY. Exclusively Supabase Preview mujwsfhkocsuuahlrssn.
-- Requires stage2A and Operations through stage1E. Explicit authorization required.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
ALTER TABLE public.dynamic_form_versions ADD CONSTRAINT dynamic_version_form_reference UNIQUE(org_id,form_id,id);
ALTER TABLE public.operations_events DROP CONSTRAINT operations_events_entity_type_check;
ALTER TABLE public.operations_events ADD CONSTRAINT operations_events_entity_type_check CHECK(entity_type IN ('settings','unit','order','participant','crew','form','form_version','form_assignment','form_response'));
CREATE TABLE public.dynamic_form_assignments (
 id uuid PRIMARY KEY, org_id uuid NOT NULL, form_id uuid NOT NULL, form_version_id uuid NOT NULL, work_order_id uuid NOT NULL,
 active boolean NOT NULL DEFAULT true, revision bigint NOT NULL DEFAULT 1 CHECK(revision>0),
 created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(org_id,id),UNIQUE(org_id,id,form_version_id),UNIQUE(org_id,work_order_id,form_version_id),
 FOREIGN KEY(org_id,form_id,form_version_id) REFERENCES public.dynamic_form_versions(org_id,form_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,work_order_id) REFERENCES public.work_orders(org_id,id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX dynamic_form_one_active_assignment ON public.dynamic_form_assignments(org_id,work_order_id,form_id) WHERE active;
CREATE INDEX dynamic_form_assignment_version ON public.dynamic_form_assignments(org_id,form_id,form_version_id);
CREATE INDEX dynamic_form_assignment_order ON public.dynamic_form_assignments(org_id,work_order_id,id);
CREATE TABLE public.dynamic_form_responses (
 id uuid PRIMARY KEY,org_id uuid NOT NULL,assignment_id uuid NOT NULL,form_version_id uuid NOT NULL,
 participant_id uuid NOT NULL,actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 schema_hash text NOT NULL CHECK(schema_hash ~ '^[0-9a-f]{64}$'),
 answers jsonb NOT NULL CHECK(jsonb_typeof(answers)='object' AND octet_length(answers::text)<=65536),
 answers_hash text NOT NULL CHECK(answers_hash ~ '^[0-9a-f]{64}$'),
 captured_at timestamptz NOT NULL,received_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(org_id,id),
 FOREIGN KEY(org_id,assignment_id,form_version_id) REFERENCES public.dynamic_form_assignments(org_id,id,form_version_id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,participant_id) REFERENCES public.work_order_participants(org_id,id) ON DELETE RESTRICT
);
CREATE INDEX dynamic_form_response_assignment ON public.dynamic_form_responses(org_id,assignment_id,id);
CREATE INDEX dynamic_form_response_actor ON public.dynamic_form_responses(org_id,actor_id,id);
CREATE INDEX dynamic_form_response_participant ON public.dynamic_form_responses(org_id,participant_id);
ALTER TABLE public.dynamic_form_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dynamic_form_responses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.dynamic_form_assignments,public.dynamic_form_responses FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.guard_dynamic_assignment() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'form_history_preserved' USING ERRCODE='22023';END IF;
 IF TG_OP='UPDATE' THEN
  IF (NEW.id,NEW.org_id,NEW.form_id,NEW.form_version_id,NEW.work_order_id,NEW.created_by,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.org_id,OLD.form_id,OLD.form_version_id,OLD.work_order_id,OLD.created_by,OLD.created_at) THEN RAISE EXCEPTION 'immutable_form_identity' USING ERRCODE='22023';END IF;
  IF NEW.revision<>OLD.revision+1 THEN RAISE EXCEPTION 'version_conflict' USING ERRCODE='PT409';END IF;
 ELSE
  IF NEW.revision<>1 THEN RAISE EXCEPTION 'invalid_revision' USING ERRCODE='22023';END IF;
  NEW.created_at:=clock_timestamp();
 END IF;
 NEW.updated_at:=clock_timestamp();RETURN NEW;
END $$;
CREATE TRIGGER dynamic_assignment_guard BEFORE INSERT OR UPDATE OR DELETE ON public.dynamic_form_assignments FOR EACH ROW EXECUTE FUNCTION public.guard_dynamic_assignment();
CREATE FUNCTION public.guard_dynamic_response() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN
 RAISE EXCEPTION 'immutable_form_response' USING ERRCODE='22023';
END $$;
CREATE TRIGGER dynamic_response_guard BEFORE UPDATE OR DELETE ON public.dynamic_form_responses FOR EACH ROW EXECUTE FUNCTION public.guard_dynamic_response();
REVOKE ALL ON FUNCTION public.guard_dynamic_assignment(),public.guard_dynamic_response() FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.dynamic_form_context(p_org uuid,p_actor uuid,p_assignment uuid,p_write boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r text;a public.dynamic_form_assignments%rowtype;v public.dynamic_form_versions%rowtype;f public.dynamic_forms%rowtype;w public.work_orders%rowtype;p public.work_order_participants%rowtype;enabled boolean;eligible boolean:=false; BEGIN
 r:=public.operations_actor_role(p_org,p_actor);
 IF p_write IS NULL THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 SELECT * INTO a FROM public.dynamic_form_assignments WHERE org_id=p_org AND id=p_assignment FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002';END IF;
 SELECT * INTO v FROM public.dynamic_form_versions WHERE org_id=p_org AND id=a.form_version_id FOR SHARE;
 SELECT * INTO f FROM public.dynamic_forms WHERE org_id=p_org AND id=a.form_id FOR SHARE;
 SELECT * INTO w FROM public.work_orders WHERE org_id=p_org AND id=a.work_order_id FOR SHARE;
 SELECT pp.* INTO p FROM public.work_order_participants pp JOIN public.personal pe ON pe.org_id=pp.org_id AND pe.id=pp.personal_id WHERE pp.org_id=p_org AND pp.work_order_id=w.id AND pp.active AND pe.user_id=p_actor AND pe.vigente AND NOT pe.is_deleted FOR SHARE OF pp,pe;
 IF (r='tracker' OR p_write) AND (p.id IS NULL OR w.status IN ('draft','archived')) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 SELECT s.enabled INTO enabled FROM public.org_operations_settings s WHERE s.org_id=p_org FOR SHARE;
 IF p_write THEN
  IF NOT coalesce(enabled,false) THEN RAISE EXCEPTION 'module_disabled' USING ERRCODE='42501';END IF;
  IF NOT a.active OR NOT f.active OR v.status<>'published' OR w.status NOT IN ('ready','in_progress','paused') THEN RAISE EXCEPTION 'form_not_accepting' USING ERRCODE='22023';END IF;
  PERFORM public.operations_check_participant(p_org,p.personal_id,p.assignment_id,w);
  eligible:=true;
 ELSIF p.id IS NOT NULL THEN
  BEGIN PERFORM public.operations_check_participant(p_org,p.personal_id,p.assignment_id,w);eligible:=true;
  EXCEPTION WHEN SQLSTATE '22023' OR insufficient_privilege THEN eligible:=false;END;
 END IF;
 RETURN jsonb_build_object('assignment',to_jsonb(a),'version',to_jsonb(v),'form',to_jsonb(f),'order',jsonb_build_object('id',w.id,'title',w.title,'status',w.status),'participant_id',p.id,'can_submit',eligible AND coalesce(enabled,false) AND a.active AND f.active AND v.status='published' AND w.status IN ('ready','in_progress','paused'));
END $$;
REVOKE ALL ON FUNCTION public.dynamic_form_context(uuid,uuid,uuid,boolean) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.save_dynamic_form(p_org uuid,p_actor uuid,p_operation uuid,p_action text,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r text;h text;prior public.operations_requests%rowtype;f public.dynamic_forms%rowtype;v public.dynamic_form_versions%rowtype;a public.dynamic_form_assignments%rowtype;w public.work_orders%rowtype;
 iid uuid;fid uuid;vid uuid;aid uuid;expected bigint;n integer;ctx jsonb;t timestamptz;captured timestamptz;result jsonb;meta jsonb;before_meta jsonb;entity text;entity_id uuid; BEGIN
 r:=public.operations_actor_role(p_org,p_actor);
 IF p_action IS NULL OR p_action NOT IN ('create_form','save_form_draft','publish_form','retire_form_version','set_form_active','assign_form','submit_form_response') OR p_operation IS NULL OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR octet_length(p_data::text)>65536 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 IF p_action<>'submit_form_response' AND r NOT IN ('owner','admin') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('operations:'||p_org::text,0));t:=clock_timestamp();
 h:=encode(extensions.digest(jsonb_build_object('scope','forms','action',p_action,'data',p_data)::text,'sha256'),'hex');
 SELECT * INTO prior FROM public.operations_requests WHERE org_id=p_org AND actor_id=p_actor AND operation_id=p_operation;
 IF FOUND THEN IF prior.request_hash<>h THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409';END IF;RETURN prior.response;END IF;
 iid:=(p_data->>'id')::uuid;
 IF iid IS NULL THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 IF p_action='submit_form_response' THEN
  IF p_data-ARRAY['id','assignment_id','schema_hash','answers','captured_at']<>'{}'::jsonb OR jsonb_typeof(p_data->'answers') IS DISTINCT FROM 'object' OR jsonb_typeof(p_data->'schema_hash') IS DISTINCT FROM 'string' OR jsonb_typeof(p_data->'captured_at') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
  aid:=(p_data->>'assignment_id')::uuid;ctx:=public.dynamic_form_context(p_org,p_actor,aid,true);
  IF p_data->>'schema_hash' IS DISTINCT FROM ctx->'version'->>'schema_hash' THEN RAISE EXCEPTION 'schema_mismatch' USING ERRCODE='PT409';END IF;
  captured:=(p_data->>'captured_at')::timestamptz;
  IF captured IS NULL OR NOT isfinite(captured) OR captured<t-interval '30 days' OR captured>t+interval '5 minutes' THEN RAISE EXCEPTION 'invalid_capture_time' USING ERRCODE='22023';END IF;
  INSERT INTO public.dynamic_form_responses(id,org_id,assignment_id,form_version_id,participant_id,actor_id,schema_hash,answers,answers_hash,captured_at,received_at)
  VALUES(iid,p_org,aid,(ctx->'version'->>'id')::uuid,(ctx->>'participant_id')::uuid,p_actor,ctx->'version'->>'schema_hash',p_data->'answers',encode(extensions.digest((p_data->'answers')::text,'sha256'),'hex'),captured,t);
  meta:=jsonb_build_object('id',iid,'assignment_id',aid,'form_version_id',ctx->'version'->>'id','schema_hash',ctx->'version'->>'schema_hash','received_at',t);entity:='form_response';entity_id:=iid;
 ELSIF p_action='create_form' THEN
  IF p_data-ARRAY['id','code','version_id','definition']<>'{}'::jsonb OR jsonb_typeof(p_data->'code') IS DISTINCT FROM 'string' OR jsonb_typeof(p_data->'definition') IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
  vid:=(p_data->>'version_id')::uuid;IF vid IS NULL THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
  INSERT INTO public.dynamic_forms(id,org_id,code,created_by) VALUES(iid,p_org,p_data->>'code',p_actor) RETURNING * INTO f;
  INSERT INTO public.dynamic_form_versions(id,org_id,form_id,version_number,definition,created_by) VALUES(vid,p_org,iid,1,p_data->'definition',p_actor) RETURNING * INTO v;
  meta:=jsonb_build_object('form_id',f.id,'version_id',v.id,'revision',v.revision,'schema_hash',v.schema_hash,'status',v.status);entity:='form';entity_id:=f.id;
 ELSIF p_action='save_form_draft' THEN
  IF p_data-ARRAY['id','form_id','expected_revision','definition']<>'{}'::jsonb OR jsonb_typeof(p_data->'definition') IS DISTINCT FROM 'object' OR jsonb_typeof(p_data->'expected_revision') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
  fid:=(p_data->>'form_id')::uuid;expected:=(p_data->>'expected_revision')::bigint;
  SELECT * INTO f FROM public.dynamic_forms WHERE org_id=p_org AND id=fid FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002';END IF;
  SELECT * INTO v FROM public.dynamic_form_versions WHERE org_id=p_org AND id=iid FOR UPDATE;
  IF NOT FOUND THEN
   IF expected<>0 OR EXISTS(SELECT 1 FROM public.dynamic_form_versions WHERE org_id=p_org AND form_id=fid AND status='draft') THEN RAISE EXCEPTION 'version_conflict' USING ERRCODE='PT409';END IF;
   SELECT coalesce(max(version_number),0)+1 INTO n FROM public.dynamic_form_versions WHERE org_id=p_org AND form_id=fid;
   INSERT INTO public.dynamic_form_versions(id,org_id,form_id,version_number,definition,created_by) VALUES(iid,p_org,fid,n,p_data->'definition',p_actor) RETURNING * INTO v;
  ELSE
   IF v.form_id<>fid THEN RAISE EXCEPTION 'invalid_reference' USING ERRCODE='22023';END IF;
   IF v.status<>'draft' THEN RAISE EXCEPTION 'immutable_form_version' USING ERRCODE='22023';END IF;
   IF expected<>v.revision THEN RAISE EXCEPTION 'version_conflict' USING ERRCODE='PT409';END IF;
   before_meta:=jsonb_build_object('version_id',v.id,'revision',v.revision,'schema_hash',v.schema_hash);
   UPDATE public.dynamic_form_versions SET definition=p_data->'definition',revision=revision+1 WHERE org_id=p_org AND id=iid RETURNING * INTO v;
  END IF;
  meta:=jsonb_build_object('form_id',v.form_id,'version_id',v.id,'revision',v.revision,'schema_hash',v.schema_hash,'status',v.status);entity:='form_version';entity_id:=v.id;
 ELSIF p_action IN ('publish_form','retire_form_version') THEN
  IF p_data-ARRAY['id','expected_revision']<>'{}'::jsonb OR jsonb_typeof(p_data->'expected_revision') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
  SELECT * INTO v FROM public.dynamic_form_versions WHERE org_id=p_org AND id=iid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002';END IF;
  IF (p_data->>'expected_revision')::bigint<>v.revision THEN RAISE EXCEPTION 'version_conflict' USING ERRCODE='PT409';END IF;
  IF (p_action='publish_form' AND v.status<>'draft') OR (p_action='retire_form_version' AND v.status<>'published') THEN RAISE EXCEPTION 'invalid_version_state' USING ERRCODE='22023';END IF;
  before_meta:=jsonb_build_object('version_id',v.id,'revision',v.revision,'status',v.status,'schema_hash',v.schema_hash);
  UPDATE public.dynamic_form_versions SET status=CASE WHEN p_action='publish_form' THEN 'published' ELSE 'retired' END,revision=revision+1 WHERE org_id=p_org AND id=iid RETURNING * INTO v;
  meta:=jsonb_build_object('form_id',v.form_id,'version_id',v.id,'revision',v.revision,'status',v.status,'schema_hash',v.schema_hash);entity:='form_version';entity_id:=v.id;
 ELSIF p_action='set_form_active' THEN
  IF p_data-ARRAY['id','expected_revision','active']<>'{}'::jsonb OR jsonb_typeof(p_data->'expected_revision') IS DISTINCT FROM 'number' OR jsonb_typeof(p_data->'active') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
  SELECT * INTO f FROM public.dynamic_forms WHERE org_id=p_org AND id=iid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002';END IF;
  IF (p_data->>'expected_revision')::bigint<>f.revision THEN RAISE EXCEPTION 'version_conflict' USING ERRCODE='PT409';END IF;
  UPDATE public.dynamic_forms SET active=(p_data->>'active')::boolean,revision=revision+1 WHERE org_id=p_org AND id=iid RETURNING * INTO f;
  meta:=to_jsonb(f);entity:='form';entity_id:=f.id;
 ELSE
  IF p_data-ARRAY['id','form_version_id','work_order_id','expected_revision','active']<>'{}'::jsonb OR jsonb_typeof(p_data->'expected_revision') IS DISTINCT FROM 'number' OR jsonb_typeof(p_data->'active') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
  vid:=(p_data->>'form_version_id')::uuid;aid:=(p_data->>'work_order_id')::uuid;expected:=(p_data->>'expected_revision')::bigint;
  SELECT * INTO v FROM public.dynamic_form_versions WHERE org_id=p_org AND id=vid FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'invalid_reference' USING ERRCODE='22023';END IF;
  SELECT * INTO f FROM public.dynamic_forms WHERE org_id=p_org AND id=v.form_id FOR SHARE;
  SELECT * INTO w FROM public.work_orders WHERE org_id=p_org AND id=aid FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'invalid_reference' USING ERRCODE='22023';END IF;
  IF (p_data->>'active')::boolean AND (NOT f.active OR v.status<>'published' OR w.status NOT IN ('draft','ready','in_progress','paused') OR NOT coalesce((SELECT enabled FROM public.org_operations_settings WHERE org_id=p_org),false)) THEN RAISE EXCEPTION 'form_not_accepting' USING ERRCODE='22023';END IF;
  SELECT * INTO a FROM public.dynamic_form_assignments WHERE org_id=p_org AND id=iid FOR UPDATE;
  IF NOT FOUND THEN
   IF expected<>0 THEN RAISE EXCEPTION 'version_conflict' USING ERRCODE='PT409';END IF;
   INSERT INTO public.dynamic_form_assignments(id,org_id,form_id,form_version_id,work_order_id,active,created_by) VALUES(iid,p_org,v.form_id,vid,aid,(p_data->>'active')::boolean,p_actor) RETURNING * INTO a;
  ELSE
   IF a.form_version_id<>vid OR a.work_order_id<>aid THEN RAISE EXCEPTION 'immutable_form_identity' USING ERRCODE='22023';END IF;
   IF a.revision<>expected THEN RAISE EXCEPTION 'version_conflict' USING ERRCODE='PT409';END IF;
   UPDATE public.dynamic_form_assignments SET active=(p_data->>'active')::boolean,revision=revision+1 WHERE org_id=p_org AND id=iid RETURNING * INTO a;
  END IF;
  meta:=to_jsonb(a);entity:='form_assignment';entity_id:=a.id;
 END IF;
 result:=jsonb_build_object('ok',true,'operation_id',p_operation,'data',meta);
 INSERT INTO public.operations_requests(org_id,actor_id,operation_id,request_hash,response) VALUES(p_org,p_actor,p_operation,h,result);
 INSERT INTO public.operations_events(id,org_id,actor_id,operation_id,entity_type,entity_id,action,before_data,after_data) VALUES(gen_random_uuid(),p_org,p_actor,p_operation,entity,entity_id,'forms:'||p_action,before_meta,meta);
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.save_dynamic_form(uuid,uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.save_dynamic_form(uuid,uuid,uuid,text,jsonb) TO service_role;

CREATE FUNCTION public.read_dynamic_forms(p_org uuid,p_actor uuid,p_mode text,p_id uuid DEFAULT NULL,p_cursor uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r text;manager boolean;items jsonb;next_id uuid;ver public.dynamic_form_versions%rowtype;resp public.dynamic_form_responses%rowtype;ctx jsonb; BEGIN
 r:=public.operations_actor_role(p_org,p_actor);manager:=r IN ('owner','admin');
 IF p_mode IS NULL OR p_mode NOT IN ('catalog','versions','version','assignments','capture','responses','response') OR (p_mode='catalog' AND p_id IS NOT NULL) OR (p_mode<>'catalog' AND p_id IS NULL) OR (p_mode IN ('version','capture','response') AND p_cursor IS NOT NULL) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 IF p_mode IN ('catalog','versions','version') AND NOT manager THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 IF p_mode='capture' THEN RETURN public.dynamic_form_context(p_org,p_actor,p_id,false);END IF;
 IF p_mode='version' THEN
  SELECT * INTO ver FROM public.dynamic_form_versions WHERE org_id=p_org AND id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002';END IF;RETURN jsonb_build_object('version',to_jsonb(ver));
 END IF;
 IF p_mode='response' THEN
  SELECT * INTO resp FROM public.dynamic_form_responses WHERE org_id=p_org AND id=p_id;
  IF NOT FOUND OR (NOT manager AND resp.actor_id<>p_actor) THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002';END IF;
  ctx:=public.dynamic_form_context(p_org,p_actor,resp.assignment_id,false);
  RETURN jsonb_build_object('response',to_jsonb(resp),'version',ctx->'version','order',ctx->'order');
 END IF;
 IF p_mode IN ('assignments','responses') THEN PERFORM public.read_operations_core(p_org,p_actor,false,'order',p_id,NULL);END IF;
 IF p_mode='catalog' THEN
  WITH page AS (SELECT f.*,row_number() OVER(ORDER BY id DESC) n FROM public.dynamic_forms f WHERE org_id=p_org AND (p_cursor IS NULL OR id<p_cursor) ORDER BY id DESC LIMIT 101)
  SELECT coalesce(jsonb_agg(to_jsonb(p)-'n' ORDER BY id DESC) FILTER(WHERE n<=100),'[]'::jsonb),CASE WHEN count(*)>100 THEN (array_agg(id ORDER BY id DESC))[100] END INTO items,next_id FROM page p;
 ELSIF p_mode='versions' THEN
  IF NOT EXISTS(SELECT 1 FROM public.dynamic_forms WHERE org_id=p_org AND id=p_id) THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002';END IF;
  WITH page AS (SELECT v.id,v.form_id,v.version_number,v.revision,v.status,v.schema_hash,v.published_at,v.retired_at,v.definition->'title' AS title,row_number() OVER(ORDER BY id DESC) n FROM public.dynamic_form_versions v WHERE org_id=p_org AND form_id=p_id AND (p_cursor IS NULL OR id<p_cursor) ORDER BY id DESC LIMIT 101)
  SELECT coalesce(jsonb_agg(to_jsonb(p)-'n' ORDER BY id DESC) FILTER(WHERE n<=100),'[]'::jsonb),CASE WHEN count(*)>100 THEN (array_agg(id ORDER BY id DESC))[100] END INTO items,next_id FROM page p;
 ELSIF p_mode='assignments' THEN
  WITH page AS (SELECT a.*,f.code,f.active AS form_active,v.status AS version_status,v.version_number,v.definition->'title' AS title,row_number() OVER(ORDER BY a.id DESC) n FROM public.dynamic_form_assignments a JOIN public.dynamic_forms f ON f.org_id=a.org_id AND f.id=a.form_id JOIN public.dynamic_form_versions v ON v.org_id=a.org_id AND v.id=a.form_version_id WHERE a.org_id=p_org AND a.work_order_id=p_id AND (p_cursor IS NULL OR a.id<p_cursor) ORDER BY a.id DESC LIMIT 101)
  SELECT coalesce(jsonb_agg(to_jsonb(p)-'n' ORDER BY id DESC) FILTER(WHERE n<=100),'[]'::jsonb),CASE WHEN count(*)>100 THEN (array_agg(id ORDER BY id DESC))[100] END INTO items,next_id FROM page p;
 ELSE
  WITH page AS (SELECT e.id,e.assignment_id,e.form_version_id,e.actor_id,e.captured_at,e.received_at,e.schema_hash,e.answers_hash,row_number() OVER(ORDER BY e.id DESC) n FROM public.dynamic_form_responses e JOIN public.dynamic_form_assignments a ON a.org_id=e.org_id AND a.id=e.assignment_id WHERE e.org_id=p_org AND a.work_order_id=p_id AND (manager OR e.actor_id=p_actor) AND (p_cursor IS NULL OR e.id<p_cursor) ORDER BY e.id DESC LIMIT 101)
  SELECT coalesce(jsonb_agg(to_jsonb(p)-'n' ORDER BY id DESC) FILTER(WHERE n<=100),'[]'::jsonb),CASE WHEN count(*)>100 THEN (array_agg(id ORDER BY id DESC))[100] END INTO items,next_id FROM page p;
 END IF;
 RETURN jsonb_build_object('manager',manager,'items',items,'next_cursor',next_id);
END $$;
REVOKE ALL ON FUNCTION public.read_dynamic_forms(uuid,uuid,text,uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.read_dynamic_forms(uuid,uuid,text,uuid,uuid) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
