-- PROPOSAL ONLY. Not authorized/applied remotely. Target Preview mujwsfhkocsuuahlrssn.
-- Requires stage 1A (20261127230339). No organization is enabled by installation.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';

CREATE TABLE public.operations_requests (
 org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
 actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 operation_id uuid NOT NULL,
 request_hash text NOT NULL CHECK (request_hash ~ '^[0-9a-f]{64}$'),
 response jsonb NOT NULL CHECK (jsonb_typeof(response)='object'),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(org_id,actor_id,operation_id)
);
CREATE TABLE public.operations_events (
 id uuid PRIMARY KEY,
 org_id uuid NOT NULL,
 actor_id uuid NOT NULL,
 operation_id uuid NOT NULL,
 entity_type text NOT NULL CHECK(entity_type IN ('settings','unit','order','participant')),
 entity_id uuid NOT NULL,
 action text NOT NULL,
 before_data jsonb,
 after_data jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(org_id,actor_id,operation_id) REFERENCES public.operations_requests(org_id,actor_id,operation_id) ON DELETE RESTRICT
);
CREATE INDEX operations_events_entity ON public.operations_events(org_id,entity_type,entity_id,id);
ALTER TABLE public.operations_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operations_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operations_requests,public.operations_events FROM PUBLIC,anon,authenticated,service_role;

-- Internal helper: no direct application EXECUTE. Locks serialize revocation with writes.
CREATE FUNCTION public.operations_actor_role(p_org uuid,p_actor uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r text;
BEGIN
 PERFORM 1 FROM public.organizations WHERE id=p_org AND active IS TRUE AND suspended IS FALSE FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 SELECT role INTO r FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND is_active IS TRUE FOR SHARE;
 IF NOT FOUND OR r NOT IN ('owner','admin','tracker') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.operations_actor_role(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.operations_check_participant(p_org uuid,p_person uuid,p_assignment uuid,p_order public.work_orders)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE pe public.personal%rowtype; a public.asignaciones%rowtype; tz text;
BEGIN
 SELECT * INTO pe FROM public.personal WHERE org_id=p_org AND id=p_person AND vigente IS TRUE AND coalesce(is_deleted,false)=false FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'invalid_reference' USING ERRCODE='22023'; END IF;
 IF p_assignment IS NULL THEN RETURN; END IF;
 SELECT timezone INTO tz FROM public.org_operations_settings WHERE org_id=p_org;
 SELECT * INTO a FROM public.asignaciones WHERE org_id=p_org AND id=p_assignment AND personal_id=p_person AND activity_id=p_order.activity_id
  AND geofence_id IS NOT DISTINCT FROM p_order.geofence_id AND coalesce(is_deleted,false)=false
  AND lower(coalesce(status,estado,'')) IN ('active','activa','activo','enabled','vigente') FOR SHARE;
 IF NOT FOUND OR (a.user_id IS NOT NULL AND a.user_id IS DISTINCT FROM pe.user_id)
  OR (a.start_time IS NOT NULL AND (p_order.scheduled_start IS NULL OR p_order.scheduled_start<a.start_time))
  OR (a.end_time IS NOT NULL AND (p_order.scheduled_end IS NULL OR p_order.scheduled_end>a.end_time))
  OR ((a.start_date IS NOT NULL OR a.end_date IS NOT NULL) AND (p_order.scheduled_start IS NULL OR p_order.scheduled_end IS NULL))
  OR (a.start_date IS NOT NULL AND (p_order.scheduled_start AT TIME ZONE tz)::date<a.start_date)
  OR (a.end_date IS NOT NULL AND (p_order.scheduled_end AT TIME ZONE tz)::date>a.end_date)
 THEN RAISE EXCEPTION 'invalid_assignment' USING ERRCODE='22023'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.operations_check_participant(uuid,uuid,uuid,public.work_orders) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.save_operations_core(p_org uuid,p_actor uuid,p_operation uuid,p_action text,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 r text; digest text; prior public.operations_requests%rowtype; w public.work_orders%rowtype;
 u public.operation_units%rowtype; pe public.personal%rowtype; a public.asignaciones%rowtype;
 pl public.planning_items%rowtype; part public.work_order_participants%rowtype;
 iid uuid; aid uuid; gid uuid; pid uuid; uid uuid; person uuid; assignment uuid;
 expected bigint; quantity numeric; start_ts timestamptz; end_ts timestamptz;
 result jsonb; before_doc jsonb; after_doc jsonb; entity text; event_id uuid;
BEGIN
 r:=public.operations_actor_role(p_org,p_actor);
 IF r NOT IN ('owner','admin') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_operation IS NULL OR p_action IS NULL OR p_action NOT IN ('configure','create_unit','save_order','set_participant','publish','cancel','archive')
 OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR octet_length(p_data::text)>60000 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('operations:'||p_org::text,0));
 digest:=encode(extensions.digest(jsonb_build_object('action',p_action,'data',p_data)::text,'sha256'),'hex');
 SELECT * INTO prior FROM public.operations_requests WHERE org_id=p_org AND actor_id=p_actor AND operation_id=p_operation;
 IF FOUND THEN
  IF prior.request_hash<>digest THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='40001'; END IF;
  RETURN prior.response;
 END IF;
 IF p_action='configure' THEN
  IF p_data-ARRAY['enabled','timezone']<>'{}'::jsonb OR jsonb_typeof(p_data->'enabled') IS DISTINCT FROM 'boolean'
  OR jsonb_typeof(p_data->'timezone') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name=p_data->>'timezone') THEN RAISE EXCEPTION 'invalid_timezone' USING ERRCODE='22023'; END IF;
  SELECT to_jsonb(s) INTO before_doc FROM public.org_operations_settings s WHERE org_id=p_org;
  INSERT INTO public.org_operations_settings(org_id,enabled,timezone,updated_by) VALUES(p_org,(p_data->>'enabled')::boolean,p_data->>'timezone',p_actor)
  ON CONFLICT(org_id) DO UPDATE SET enabled=excluded.enabled,timezone=excluded.timezone,updated_by=p_actor,updated_at=now()
  RETURNING to_jsonb(org_operations_settings) INTO after_doc;
  entity:='settings'; iid:=p_org;
 ELSE
  IF NOT coalesce((SELECT enabled FROM public.org_operations_settings WHERE org_id=p_org),false) THEN RAISE EXCEPTION 'module_disabled' USING ERRCODE='42501'; END IF;
  iid:=(p_data->>'id')::uuid;
  IF iid IS NULL THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
  IF p_action='create_unit' THEN
   IF p_data-ARRAY['id','code','label','symbol','dimension','decimal_places']<>'{}'::jsonb
   OR jsonb_typeof(p_data->'code') IS DISTINCT FROM 'string' OR jsonb_typeof(p_data->'label') IS DISTINCT FROM 'string'
   OR jsonb_typeof(p_data->'symbol') IS DISTINCT FROM 'string' OR jsonb_typeof(p_data->'dimension') IS DISTINCT FROM 'string'
   OR jsonb_typeof(p_data->'decimal_places') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
   INSERT INTO public.operation_units(id,org_id,code,label,symbol,dimension,decimal_places,created_by)
   VALUES(iid,p_org,p_data->>'code',trim(p_data->>'label'),trim(p_data->>'symbol'),p_data->>'dimension',(p_data->>'decimal_places')::smallint,p_actor)
   RETURNING to_jsonb(operation_units) INTO after_doc;
   entity:='unit';
  ELSE
   IF p_action='save_order' THEN
    IF p_data-ARRAY['id','expected_version','activity_id','geofence_id','planning_item_id','unit_id','title','notes','target_quantity','priority','scheduled_start','scheduled_end']<>'{}'::jsonb
    OR jsonb_typeof(p_data->'title') IS DISTINCT FROM 'string' OR jsonb_typeof(p_data->'target_quantity') IS DISTINCT FROM 'number'
    OR (p_data?'notes' AND jsonb_typeof(p_data->'notes') IS DISTINCT FROM 'string')
    OR (p_data?'priority' AND jsonb_typeof(p_data->'priority') IS DISTINCT FROM 'string') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
   ELSIF p_action='set_participant' THEN
    IF p_data-ARRAY['id','expected_version','participant_id','personal_id','assignment_id','active']<>'{}'::jsonb
    OR jsonb_typeof(p_data->'active') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
   ELSE
    IF p_data-ARRAY['id','expected_version']<>'{}'::jsonb THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
   END IF;
   SELECT * INTO w FROM public.work_orders WHERE org_id=p_org AND id=iid FOR UPDATE;
   before_doc:=CASE WHEN FOUND THEN to_jsonb(w) ELSE NULL END;
   expected:=(p_data->>'expected_version')::bigint;
   IF before_doc IS NULL THEN
    IF p_action<>'save_order' THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
    IF expected IS NOT NULL THEN RAISE EXCEPTION 'version_conflict' USING ERRCODE='40001'; END IF;
   ELSE
    IF expected IS DISTINCT FROM w.version THEN RAISE EXCEPTION 'version_conflict' USING ERRCODE='40001'; END IF;
   END IF;
   IF p_action='save_order' THEN
    IF before_doc IS NOT NULL AND w.status<>'draft' THEN RAISE EXCEPTION 'invalid_state' USING ERRCODE='22023'; END IF;
    aid:=(p_data->>'activity_id')::uuid;gid:=(p_data->>'geofence_id')::uuid;pid:=(p_data->>'planning_item_id')::uuid;uid:=(p_data->>'unit_id')::uuid;
    quantity:=(p_data->>'target_quantity')::numeric;
    SELECT * INTO u FROM public.operation_units WHERE org_id=p_org AND id=uid AND active IS TRUE FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'invalid_reference' USING ERRCODE='22023'; END IF;
    IF quantity<=0 OR quantity>=100000000000000 OR quantity<>round(quantity,u.decimal_places) THEN RAISE EXCEPTION 'invalid_quantity' USING ERRCODE='22023'; END IF;
    PERFORM 1 FROM public.activities WHERE id=aid AND org_id=p_org AND active IS TRUE FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'invalid_reference' USING ERRCODE='22023'; END IF;
    IF gid IS NOT NULL THEN
     PERFORM 1 FROM public.geofences WHERE org_id=p_org AND id=gid AND active IS TRUE FOR SHARE;
     IF NOT FOUND THEN RAISE EXCEPTION 'invalid_reference' USING ERRCODE='22023'; END IF;
    END IF;
    IF pid IS NOT NULL THEN
     SELECT * INTO pl FROM public.planning_items WHERE org_id=p_org AND id=pid AND archived_at IS NULL FOR SHARE;
     IF NOT FOUND OR pl.activity_id<>aid OR pl.geofence_id IS DISTINCT FROM gid THEN RAISE EXCEPTION 'invalid_reference' USING ERRCODE='22023'; END IF;
    END IF;
    start_ts:=(p_data->>'scheduled_start')::timestamptz;end_ts:=(p_data->>'scheduled_end')::timestamptz;
    IF (start_ts IS NOT NULL AND NOT isfinite(start_ts)) OR (end_ts IS NOT NULL AND NOT isfinite(end_ts)) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
    IF before_doc IS NULL THEN
     INSERT INTO public.work_orders(id,org_id,activity_id,geofence_id,planning_item_id,unit_id,title,notes,target_quantity,priority,scheduled_start,scheduled_end,created_by)
     VALUES(iid,p_org,aid,gid,pid,uid,trim(p_data->>'title'),coalesce(p_data->>'notes',''),quantity,coalesce(p_data->>'priority','normal'),start_ts,end_ts,p_actor);
    ELSE
     -- Changing assignment context requires removing participants in a separate versioned request.
     IF (w.activity_id<>aid OR w.geofence_id IS DISTINCT FROM gid OR w.scheduled_start IS DISTINCT FROM start_ts OR w.scheduled_end IS DISTINCT FROM end_ts)
      AND EXISTS(SELECT 1 FROM public.work_order_participants WHERE org_id=p_org AND work_order_id=iid AND active) THEN RAISE EXCEPTION 'invalid_assignment' USING ERRCODE='22023'; END IF;
     UPDATE public.work_orders SET activity_id=aid,geofence_id=gid,planning_item_id=pid,unit_id=uid,title=trim(p_data->>'title'),notes=coalesce(p_data->>'notes',''),target_quantity=quantity,priority=coalesce(p_data->>'priority','normal'),scheduled_start=start_ts,scheduled_end=end_ts,version=version+1,updated_at=now() WHERE org_id=p_org AND id=iid;
    END IF;
   ELSIF p_action='set_participant' THEN
    IF w.status<>'draft' THEN RAISE EXCEPTION 'invalid_state' USING ERRCODE='22023'; END IF;
    person:=(p_data->>'personal_id')::uuid;assignment:=(p_data->>'assignment_id')::uuid;event_id:=(p_data->>'participant_id')::uuid;
    IF event_id IS NULL OR person IS NULL THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
    SELECT * INTO pe FROM public.personal WHERE org_id=p_org AND id=person FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'invalid_reference' USING ERRCODE='22023'; END IF;
    IF (p_data->>'active')::boolean THEN PERFORM public.operations_check_participant(p_org,person,assignment,w); END IF;
    IF NOT EXISTS(SELECT 1 FROM public.work_order_participants WHERE org_id=p_org AND work_order_id=iid AND personal_id=person)
     AND (SELECT count(*) FROM public.work_order_participants WHERE org_id=p_org AND work_order_id=iid)>=200 THEN RAISE EXCEPTION 'participant_limit' USING ERRCODE='22023'; END IF;
    SELECT * INTO part FROM public.work_order_participants WHERE org_id=p_org AND work_order_id=iid AND personal_id=person FOR UPDATE;
    IF FOUND AND part.id<>event_id THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='40001'; END IF;
    INSERT INTO public.work_order_participants(id,org_id,work_order_id,personal_id,assignment_id,active,created_by)
    VALUES(event_id,p_org,iid,person,assignment,(p_data->>'active')::boolean,p_actor)
    ON CONFLICT(org_id,work_order_id,personal_id) DO UPDATE SET assignment_id=excluded.assignment_id,active=excluded.active;
    UPDATE public.work_orders SET version=version+1,updated_at=now() WHERE org_id=p_org AND id=iid;
   ELSIF p_action='publish' THEN
    IF w.status<>'draft' THEN RAISE EXCEPTION 'invalid_state' USING ERRCODE='22023'; END IF;
    IF NOT EXISTS(SELECT 1 FROM public.work_order_participants WHERE org_id=p_org AND work_order_id=iid AND active) THEN RAISE EXCEPTION 'invalid_assignment' USING ERRCODE='22023'; END IF;
    PERFORM 1 FROM public.activities WHERE org_id=p_org AND id=w.activity_id AND active IS TRUE FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'invalid_reference' USING ERRCODE='22023'; END IF;
    PERFORM 1 FROM public.operation_units WHERE org_id=p_org AND id=w.unit_id AND active IS TRUE FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'invalid_reference' USING ERRCODE='22023'; END IF;
    IF w.geofence_id IS NOT NULL THEN
     PERFORM 1 FROM public.geofences WHERE org_id=p_org AND id=w.geofence_id AND active IS TRUE FOR SHARE;
     IF NOT FOUND THEN RAISE EXCEPTION 'invalid_reference' USING ERRCODE='22023'; END IF;
    END IF;
    IF w.planning_item_id IS NOT NULL THEN
     PERFORM 1 FROM public.planning_items WHERE org_id=p_org AND id=w.planning_item_id AND archived_at IS NULL AND activity_id=w.activity_id AND geofence_id IS NOT DISTINCT FROM w.geofence_id FOR SHARE;
     IF NOT FOUND THEN RAISE EXCEPTION 'invalid_reference' USING ERRCODE='22023'; END IF;
    END IF;
    FOR part IN SELECT * FROM public.work_order_participants WHERE org_id=p_org AND work_order_id=iid AND active LOOP
     PERFORM public.operations_check_participant(p_org,part.personal_id,part.assignment_id,w);
    END LOOP;
    -- Publication freezes current draft configuration; phase 1C owns execution.
    UPDATE public.work_orders SET status='ready',version=version+1,updated_at=now() WHERE org_id=p_org AND id=iid;
   ELSIF p_action='cancel' THEN
    IF w.status NOT IN ('draft','ready') THEN RAISE EXCEPTION 'invalid_state' USING ERRCODE='22023'; END IF;
    UPDATE public.work_orders SET status='cancelled',version=version+1,updated_at=now() WHERE org_id=p_org AND id=iid;
   ELSIF p_action='archive' THEN
    IF w.status NOT IN ('draft','cancelled') THEN RAISE EXCEPTION 'invalid_state' USING ERRCODE='22023'; END IF;
    UPDATE public.work_orders SET status='archived',archived_at=now(),version=version+1,updated_at=now() WHERE org_id=p_org AND id=iid;
   END IF;
   SELECT to_jsonb(wo) INTO after_doc FROM public.work_orders wo WHERE org_id=p_org AND id=iid;
   IF p_action='set_participant' THEN
    before_doc:=jsonb_build_object('order',before_doc,'participant',CASE WHEN part.id IS NULL THEN NULL ELSE to_jsonb(part) END);
    after_doc:=jsonb_build_object('order',after_doc,'participant',(SELECT to_jsonb(pp) FROM public.work_order_participants pp WHERE org_id=p_org AND id=event_id));
   END IF;
   entity:='order';
  END IF;
 END IF;
 result:=jsonb_build_object('ok',true,'operation_id',p_operation,'entity',entity,'id',iid,'data',after_doc);
 INSERT INTO public.operations_requests(org_id,actor_id,operation_id,request_hash,response) VALUES(p_org,p_actor,p_operation,digest,result);
 INSERT INTO public.operations_events(id,org_id,actor_id,operation_id,entity_type,entity_id,action,before_data,after_data)
 VALUES(gen_random_uuid(),p_org,p_actor,p_operation,entity,iid,p_action,before_doc,after_doc);
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.save_operations_core(uuid,uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.save_operations_core(uuid,uuid,uuid,text,jsonb) TO service_role;

CREATE FUNCTION public.read_operations_core(p_org uuid,p_actor uuid,p_runtime boolean DEFAULT false,p_mode text DEFAULT 'orders',p_id uuid DEFAULT NULL,p_cursor uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r text; manager boolean; w public.work_orders%rowtype; items jsonb; next_id uuid; settings jsonb;
BEGIN
 r:=public.operations_actor_role(p_org,p_actor);manager:=r IN ('owner','admin') AND NOT coalesce(p_runtime,true);
 IF p_runtime IS NULL OR (p_runtime AND r<>'tracker') OR p_mode IS NULL OR p_mode NOT IN ('orders','order','units','events')
 OR (p_mode IN ('order','events') AND p_id IS NULL) OR (p_mode='order' AND p_cursor IS NOT NULL)
 OR (p_mode IN ('orders','units') AND p_id IS NOT NULL) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 IF p_mode IN ('units','events') AND NOT manager THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 SELECT jsonb_build_object('enabled',s.enabled,'timezone',s.timezone) INTO settings FROM public.org_operations_settings s WHERE org_id=p_org;
 settings:=coalesce(settings,jsonb_build_object('enabled',false,'timezone','UTC'));
 IF p_mode='order' OR p_mode='events' THEN
  SELECT * INTO w FROM public.work_orders wo WHERE wo.org_id=p_org AND wo.id=p_id AND
   (manager OR (wo.status NOT IN ('draft','archived') AND EXISTS(SELECT 1 FROM public.work_order_participants pp JOIN public.personal pe ON pe.id=pp.personal_id AND pe.org_id=pp.org_id WHERE pp.org_id=p_org AND pp.work_order_id=wo.id AND pp.active AND pe.user_id=p_actor AND pe.vigente AND coalesce(pe.is_deleted,false)=false)));
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
  IF p_mode='order' THEN
   SELECT coalesce(jsonb_agg(to_jsonb(pp)-'created_by' ORDER BY pp.id),'[]'::jsonb) INTO items FROM public.work_order_participants pp JOIN public.personal pe ON pe.org_id=pp.org_id AND pe.id=pp.personal_id WHERE pp.org_id=p_org AND pp.work_order_id=p_id AND (manager OR (pp.active AND pe.user_id=p_actor));
   RETURN jsonb_build_object('settings',settings,'manager',manager,'order',to_jsonb(w)-'created_by','participants',items,'unit',(SELECT jsonb_build_object('id',u.id,'label',u.label,'symbol',u.symbol,'dimension',u.dimension,'decimal_places',u.decimal_places) FROM public.operation_units u WHERE u.org_id=p_org AND u.id=w.unit_id));
  END IF;
 END IF;
 IF p_mode='orders' THEN
  WITH page AS (SELECT wo.* FROM public.work_orders wo WHERE wo.org_id=p_org AND (p_cursor IS NULL OR wo.id<p_cursor)
   AND (manager OR (wo.status NOT IN ('draft','archived') AND EXISTS(SELECT 1 FROM public.work_order_participants pp JOIN public.personal pe ON pe.id=pp.personal_id AND pe.org_id=pp.org_id WHERE pp.org_id=p_org AND pp.work_order_id=wo.id AND pp.active AND pe.user_id=p_actor AND pe.vigente AND coalesce(pe.is_deleted,false)=false))) ORDER BY wo.id DESC LIMIT 101)
  SELECT coalesce(jsonb_agg(to_jsonb(x)-'created_by'-'n' ORDER BY x.id DESC) FILTER(WHERE x.n<=100),'[]'::jsonb),CASE WHEN count(*)>100 THEN (array_agg(x.id ORDER BY x.id DESC))[100] END INTO items,next_id FROM (SELECT page.*,row_number() OVER(ORDER BY id DESC) n FROM page) x;
 ELSIF p_mode='units' THEN
  WITH page AS (SELECT * FROM public.operation_units WHERE org_id=p_org AND (p_cursor IS NULL OR id<p_cursor) ORDER BY id DESC LIMIT 101)
  SELECT coalesce(jsonb_agg(to_jsonb(x)-'created_by'-'n' ORDER BY x.id DESC) FILTER(WHERE x.n<=100),'[]'::jsonb),CASE WHEN count(*)>100 THEN (array_agg(x.id ORDER BY x.id DESC))[100] END INTO items,next_id FROM (SELECT page.*,row_number() OVER(ORDER BY id DESC) n FROM page) x;
 ELSE
  WITH page AS (SELECT * FROM public.operations_events WHERE org_id=p_org AND entity_type='order' AND entity_id=p_id AND (p_cursor IS NULL OR id<p_cursor) ORDER BY id DESC LIMIT 101)
  SELECT coalesce(jsonb_agg(to_jsonb(x)-'n' ORDER BY x.id DESC) FILTER(WHERE x.n<=100),'[]'::jsonb),CASE WHEN count(*)>100 THEN (array_agg(x.id ORDER BY x.id DESC))[100] END INTO items,next_id FROM (SELECT page.*,row_number() OVER(ORDER BY id DESC) n FROM page) x;
 END IF;
 RETURN jsonb_build_object('settings',settings,'manager',manager,'items',items,'next_cursor',next_id);
END $$;
REVOKE ALL ON FUNCTION public.read_operations_core(uuid,uuid,boolean,text,uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.read_operations_core(uuid,uuid,boolean,text,uuid,uuid) TO service_role;
COMMIT;
