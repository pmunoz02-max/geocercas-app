-- REVIEW ONLY. Target: Supabase Preview mujwsfhkocsuuahlrssn.
-- Requires explicit authorization. Additive: no activation or existing-row changes.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
ALTER TABLE public.operations_events DROP CONSTRAINT operations_events_entity_type_check;
ALTER TABLE public.operations_events ADD CONSTRAINT operations_events_entity_type_check CHECK(entity_type IN ('settings','unit','order','participant','crew'));
CREATE TABLE public.work_crews (
 id uuid PRIMARY KEY, org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
 name text NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 120),
 active boolean NOT NULL DEFAULT true, version bigint NOT NULL DEFAULT 1 CHECK(version>0),
 created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(org_id,id)
);
CREATE UNIQUE INDEX work_crews_name ON public.work_crews(org_id,lower(trim(name)));
CREATE TABLE public.work_crew_memberships (
 id uuid PRIMARY KEY, org_id uuid NOT NULL, crew_id uuid NOT NULL, personal_id uuid NOT NULL,
 joined_at timestamptz NOT NULL DEFAULT now(), left_at timestamptz,
 created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 CHECK(left_at IS NULL OR left_at>=joined_at), UNIQUE(org_id,id),
 FOREIGN KEY(org_id,crew_id) REFERENCES public.work_crews(org_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,personal_id) REFERENCES public.personal(org_id,id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX work_crew_membership_current ON public.work_crew_memberships(org_id,crew_id,personal_id) WHERE left_at IS NULL;
CREATE INDEX work_crew_membership_person ON public.work_crew_memberships(org_id,personal_id,crew_id);
CREATE INDEX work_crew_membership_page ON public.work_crew_memberships(org_id,crew_id,id);
CREATE TABLE public.work_participant_crews (
 org_id uuid NOT NULL, participant_id uuid NOT NULL, membership_id uuid NOT NULL,
 crew_name_snapshot text NOT NULL CHECK(length(trim(crew_name_snapshot)) BETWEEN 1 AND 120),
 bound_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 bound_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(org_id,participant_id),
 FOREIGN KEY(org_id,participant_id) REFERENCES public.work_order_participants(org_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,membership_id) REFERENCES public.work_crew_memberships(org_id,id) ON DELETE RESTRICT
);
CREATE INDEX work_participant_crew_membership ON public.work_participant_crews(org_id,membership_id);
ALTER TABLE public.work_crews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_crew_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_participant_crews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.work_crews,public.work_crew_memberships,public.work_participant_crews FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.save_operations_crew(p_org uuid,p_actor uuid,p_operation uuid,p_action text,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r text; h text; prior public.operations_requests%rowtype; c public.work_crews%rowtype;
 w public.work_orders%rowtype; part public.work_order_participants%rowtype; m public.work_crew_memberships%rowtype;
 iid uuid; person uuid; cid uuid; expected bigint; result jsonb; before_doc jsonb; after_doc jsonb;
 entity text; event_entity uuid; t timestamptz;
BEGIN
 r:=public.operations_actor_role(p_org,p_actor);
 IF r NOT IN ('owner','admin') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_operation IS NULL OR p_action IS NULL OR p_action NOT IN ('save_crew','set_crew_member','bind_participant_crew')
 OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR octet_length(p_data::text)>10000 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('operations:'||p_org::text,0));
 t:=clock_timestamp();
 h:=encode(extensions.digest(jsonb_build_object('scope','crew','action',p_action,'data',p_data)::text,'sha256'),'hex');
 SELECT * INTO prior FROM public.operations_requests WHERE org_id=p_org AND actor_id=p_actor AND operation_id=p_operation;
 IF FOUND THEN
  IF prior.request_hash<>h THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;
  RETURN prior.response;
 END IF;
 IF NOT coalesce((SELECT enabled FROM public.org_operations_settings WHERE org_id=p_org),false) THEN RAISE EXCEPTION 'module_disabled' USING ERRCODE='42501'; END IF;
 iid:=(p_data->>'id')::uuid;expected:=(p_data->>'expected_version')::bigint;
 IF iid IS NULL OR expected IS NULL OR expected<0 OR jsonb_typeof(p_data->'expected_version') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 IF p_action='bind_participant_crew' THEN
  IF p_data-ARRAY['id','crew_id','expected_version']<>'{}'::jsonb OR NOT p_data?'crew_id' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
  SELECT * INTO part FROM public.work_order_participants WHERE org_id=p_org AND id=iid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
  SELECT * INTO w FROM public.work_orders WHERE org_id=p_org AND id=part.work_order_id FOR UPDATE;
  IF w.version<>expected THEN RAISE EXCEPTION 'version_conflict' USING ERRCODE='PT409'; END IF;
  IF w.status<>'draft' THEN RAISE EXCEPTION 'invalid_state' USING ERRCODE='22023'; END IF;
  SELECT to_jsonb(b) INTO before_doc FROM public.work_participant_crews b WHERE org_id=p_org AND participant_id=iid;
  cid:=(p_data->>'crew_id')::uuid;
  IF cid IS NULL THEN
   DELETE FROM public.work_participant_crews WHERE org_id=p_org AND participant_id=iid;
  ELSE
   IF NOT part.active THEN RAISE EXCEPTION 'invalid_assignment' USING ERRCODE='22023'; END IF;
   PERFORM public.operations_check_participant(p_org,part.personal_id,part.assignment_id,w);
   SELECT * INTO c FROM public.work_crews WHERE org_id=p_org AND id=cid AND active FOR SHARE;
   IF NOT FOUND THEN RAISE EXCEPTION 'invalid_reference' USING ERRCODE='22023'; END IF;
   SELECT * INTO m FROM public.work_crew_memberships WHERE org_id=p_org AND crew_id=cid AND personal_id=part.personal_id AND left_at IS NULL FOR SHARE;
   IF NOT FOUND THEN RAISE EXCEPTION 'invalid_assignment' USING ERRCODE='22023'; END IF;
   INSERT INTO public.work_participant_crews(org_id,participant_id,membership_id,crew_name_snapshot,bound_by,bound_at)
   VALUES(p_org,iid,m.id,c.name,p_actor,t)
   ON CONFLICT(org_id,participant_id) DO UPDATE SET membership_id=excluded.membership_id,crew_name_snapshot=excluded.crew_name_snapshot,bound_by=excluded.bound_by,bound_at=excluded.bound_at;
  END IF;
  UPDATE public.work_orders SET version=version+1,updated_at=t WHERE org_id=p_org AND id=w.id;
  SELECT to_jsonb(b) INTO after_doc FROM public.work_participant_crews b WHERE org_id=p_org AND participant_id=iid;
  result:=jsonb_build_object('ok',true,'operation_id',p_operation,'order_id',w.id,'order_version',w.version+1,'data',after_doc);
  entity:='order';event_entity:=w.id;
 ELSE
  SELECT * INTO c FROM public.work_crews WHERE org_id=p_org AND id=iid FOR UPDATE;
  IF p_action='save_crew' THEN
   IF p_data-ARRAY['id','expected_version','name','active']<>'{}'::jsonb OR jsonb_typeof(p_data->'name') IS DISTINCT FROM 'string' OR jsonb_typeof(p_data->'active') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
   IF length(trim(p_data->>'name')) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
   IF c.id IS NULL THEN
    IF expected<>0 THEN RAISE EXCEPTION 'version_conflict' USING ERRCODE='PT409'; END IF;
    INSERT INTO public.work_crews(id,org_id,name,active,created_by) VALUES(iid,p_org,trim(p_data->>'name'),(p_data->>'active')::boolean,p_actor) RETURNING * INTO c;
   ELSE
    IF c.version<>expected THEN RAISE EXCEPTION 'version_conflict' USING ERRCODE='PT409'; END IF;
    before_doc:=to_jsonb(c);
    UPDATE public.work_crews SET name=trim(p_data->>'name'),active=(p_data->>'active')::boolean,version=version+1,updated_at=t WHERE org_id=p_org AND id=iid RETURNING * INTO c;
   END IF;
   after_doc:=to_jsonb(c);
  ELSE
   IF p_data-ARRAY['id','expected_version','personal_id','active']<>'{}'::jsonb OR jsonb_typeof(p_data->'active') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
   IF c.id IS NULL THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
   IF c.version<>expected THEN RAISE EXCEPTION 'version_conflict' USING ERRCODE='PT409'; END IF;
   person:=(p_data->>'personal_id')::uuid;
   IF person IS NULL THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
   SELECT * INTO m FROM public.work_crew_memberships WHERE org_id=p_org AND crew_id=iid AND personal_id=person AND left_at IS NULL FOR UPDATE;
   before_doc:=CASE WHEN m.id IS NULL THEN NULL ELSE to_jsonb(m) END;
   IF (p_data->>'active')::boolean THEN
    IF NOT c.active THEN RAISE EXCEPTION 'invalid_state' USING ERRCODE='22023'; END IF;
    PERFORM 1 FROM public.personal WHERE org_id=p_org AND id=person AND vigente AND NOT is_deleted FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'invalid_reference' USING ERRCODE='22023'; END IF;
    IF m.id IS NOT NULL THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;
    INSERT INTO public.work_crew_memberships(id,org_id,crew_id,personal_id,created_by,joined_at) VALUES(gen_random_uuid(),p_org,iid,person,p_actor,t) RETURNING * INTO m;
   ELSE
    IF m.id IS NULL THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
    UPDATE public.work_crew_memberships SET left_at=greatest(t,joined_at) WHERE org_id=p_org AND id=m.id RETURNING * INTO m;
   END IF;
   UPDATE public.work_crews SET version=version+1,updated_at=t WHERE org_id=p_org AND id=iid RETURNING * INTO c;
   after_doc:=to_jsonb(m);
  END IF;
  result:=jsonb_build_object('ok',true,'operation_id',p_operation,'crew_id',c.id,'crew_version',c.version,'data',after_doc);
  entity:='crew';event_entity:=c.id;
 END IF;
 INSERT INTO public.operations_requests(org_id,actor_id,operation_id,request_hash,response) VALUES(p_org,p_actor,p_operation,h,result);
 INSERT INTO public.operations_events(id,org_id,actor_id,operation_id,entity_type,entity_id,action,before_data,after_data)
 VALUES(gen_random_uuid(),p_org,p_actor,p_operation,entity,event_entity,'crew:'||p_action,before_doc,coalesce(after_doc,'null'::jsonb));
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.save_operations_crew(uuid,uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.save_operations_crew(uuid,uuid,uuid,text,jsonb) TO service_role;

CREATE FUNCTION public.read_operations_crews(p_org uuid,p_actor uuid,p_mode text,p_id uuid DEFAULT NULL,p_cursor uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r text; items jsonb; next_id uuid;
BEGIN
 r:=public.operations_actor_role(p_org,p_actor);
 IF r NOT IN ('owner','admin') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_mode IS NULL OR p_mode NOT IN ('crews','members','bindings') OR (p_mode='crews' AND p_id IS NOT NULL) OR (p_mode IN ('members','bindings') AND p_id IS NULL) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 IF p_mode='crews' THEN
  WITH page AS (SELECT c.*,row_number() OVER(ORDER BY id DESC) n FROM public.work_crews c WHERE org_id=p_org AND (p_cursor IS NULL OR id<p_cursor) ORDER BY id DESC LIMIT 101)
  SELECT coalesce(jsonb_agg(to_jsonb(p)-'n' ORDER BY id DESC) FILTER(WHERE n<=100),'[]'::jsonb),CASE WHEN count(*)>100 THEN (array_agg(id ORDER BY id DESC))[100] END INTO items,next_id FROM page p;
 ELSIF p_mode='members' THEN
  IF NOT EXISTS(SELECT 1 FROM public.work_crews WHERE org_id=p_org AND id=p_id) THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
  WITH page AS (SELECT m.*,row_number() OVER(ORDER BY id DESC) n FROM public.work_crew_memberships m WHERE org_id=p_org AND crew_id=p_id AND (p_cursor IS NULL OR id<p_cursor) ORDER BY id DESC LIMIT 101)
  SELECT coalesce(jsonb_agg(to_jsonb(p)-'n' ORDER BY id DESC) FILTER(WHERE n<=100),'[]'::jsonb),CASE WHEN count(*)>100 THEN (array_agg(id ORDER BY id DESC))[100] END INTO items,next_id FROM page p;
 ELSE
  IF NOT EXISTS(SELECT 1 FROM public.work_orders WHERE org_id=p_org AND id=p_id) THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
  WITH page AS (SELECT b.*,m.crew_id,p.personal_id,row_number() OVER(ORDER BY b.participant_id DESC) n FROM public.work_participant_crews b JOIN public.work_order_participants p ON p.org_id=b.org_id AND p.id=b.participant_id JOIN public.work_crew_memberships m ON m.org_id=b.org_id AND m.id=b.membership_id WHERE b.org_id=p_org AND p.work_order_id=p_id AND (p_cursor IS NULL OR b.participant_id<p_cursor) ORDER BY b.participant_id DESC LIMIT 101)
  SELECT coalesce(jsonb_agg(to_jsonb(p)-'n' ORDER BY participant_id DESC) FILTER(WHERE n<=100),'[]'::jsonb),CASE WHEN count(*)>100 THEN (array_agg(participant_id ORDER BY participant_id DESC))[100] END INTO items,next_id FROM page p;
 END IF;
 RETURN jsonb_build_object('items',items,'next_cursor',next_id);
END $$;
REVOKE ALL ON FUNCTION public.read_operations_crews(uuid,uuid,text,uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.read_operations_crews(uuid,uuid,text,uuid,uuid) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
