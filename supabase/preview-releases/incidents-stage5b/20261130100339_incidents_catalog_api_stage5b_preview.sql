-- PROPOSAL ONLY. Exact authorization required for Preview mujwsfhkocsuuahlrssn.
-- Catalog RPCs only. Does not alter incidents, legacy writers, GPS or module settings.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='20s';
CREATE SCHEMA incident_catalog_private;
REVOKE ALL ON SCHEMA incident_catalog_private FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE public.incident_catalog_operations (
 org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
 operation_id uuid NOT NULL,
 actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 entity text NOT NULL CHECK(entity IN ('category','subcategory')),
 category_id uuid,
 subcategory_id uuid,
 payload_hash text NOT NULL CHECK(payload_hash ~ '^[a-f0-9]{64}$'),
 response jsonb NOT NULL CHECK(jsonb_typeof(response)='object'),
 received_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp() CHECK(isfinite(received_at)),
 PRIMARY KEY(org_id,operation_id),
 CHECK((entity='category' AND category_id IS NOT NULL AND subcategory_id IS NULL) OR (entity='subcategory' AND category_id IS NULL AND subcategory_id IS NOT NULL)),
 FOREIGN KEY(org_id,category_id) REFERENCES public.incident_categories(org_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,subcategory_id) REFERENCES public.incident_subcategories(org_id,id) ON DELETE RESTRICT
);
CREATE TABLE public.incident_catalog_events (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 org_id uuid NOT NULL,
 operation_id uuid NOT NULL,
 actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 entity text NOT NULL CHECK(entity IN ('category','subcategory')),
 category_id uuid,
 subcategory_id uuid,
 action text NOT NULL CHECK(action IN ('create','update','set_active')),
 version bigint NOT NULL CHECK(version>0),
 reason text NOT NULL CHECK(length(reason)<=1000),
 before_state jsonb CHECK(before_state IS NULL OR jsonb_typeof(before_state)='object'),
 after_state jsonb NOT NULL CHECK(jsonb_typeof(after_state)='object'),
 received_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp() CHECK(isfinite(received_at)),
 UNIQUE(org_id,operation_id),
 UNIQUE NULLS NOT DISTINCT(org_id,entity,category_id,subcategory_id,version),
 CHECK((entity='category' AND category_id IS NOT NULL AND subcategory_id IS NULL) OR (entity='subcategory' AND category_id IS NULL AND subcategory_id IS NOT NULL)),
 FOREIGN KEY(org_id,operation_id) REFERENCES public.incident_catalog_operations(org_id,operation_id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,category_id) REFERENCES public.incident_categories(org_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,subcategory_id) REFERENCES public.incident_subcategories(org_id,id) ON DELETE RESTRICT
);
ALTER TABLE public.incident_catalog_operations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incident_catalog_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.incident_catalog_operations,public.incident_catalog_events FROM PUBLIC,anon,authenticated,service_role;
CREATE INDEX incident_catalog_operations_actor_idx ON public.incident_catalog_operations(actor_id);
CREATE INDEX incident_catalog_operations_category_idx ON public.incident_catalog_operations(org_id,category_id) WHERE category_id IS NOT NULL;
CREATE INDEX incident_catalog_operations_subcategory_idx ON public.incident_catalog_operations(org_id,subcategory_id) WHERE subcategory_id IS NOT NULL;
CREATE INDEX incident_catalog_events_actor_idx ON public.incident_catalog_events(actor_id);
CREATE FUNCTION incident_catalog_private.authorize(p_org uuid,p_actor uuid,p_write boolean) RETURNS boolean
 LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE actor_role text; manager boolean;
BEGIN
 IF p_org IS NULL OR p_actor IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='forbidden'; END IF;
 PERFORM 1 FROM public.organizations WHERE id=p_org AND active IS DISTINCT FROM false AND NOT suspended FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='forbidden'; END IF;
 SELECT role INTO actor_role FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND is_active FOR SHARE;
 IF NOT FOUND OR actor_role NOT IN ('owner','admin','tracker') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='forbidden'; END IF;
 manager:=actor_role IN ('owner','admin');
 PERFORM 1 FROM public.memberships WHERE org_id=p_org AND user_id=p_actor AND revoked_at IS NULL
  AND ((manager AND role::text IN ('owner','admin')) OR (NOT manager AND role::text='tracker')) FOR SHARE;
 IF NOT FOUND OR (p_write AND NOT manager) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='forbidden'; END IF;
 IF p_write OR NOT manager THEN
  PERFORM 1 FROM public.org_incident_settings WHERE org_id=p_org AND enabled FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='module_disabled'; END IF;
 END IF;
 RETURN manager;
END;
$$;
REVOKE ALL ON FUNCTION incident_catalog_private.authorize(uuid,uuid,boolean) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.save_incident_catalog(p_org uuid,p_actor uuid,p_operation uuid,p_entity text,p_action text,p_data jsonb) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE c public.incident_categories%ROWTYPE; s public.incident_subcategories%ROWTYPE;
 op public.incident_catalog_operations%ROWTYPE; target uuid; parent uuid; expected bigint; allowed text[];
 old_state jsonb; new_state jsonb; result jsonb; request_hash text; event_reason text:=''; k text;
BEGIN
 PERFORM incident_catalog_private.authorize(p_org,p_actor,true);
 IF p_operation IS NULL OR p_entity IS NULL OR p_entity NOT IN ('category','subcategory') OR p_action IS NULL OR p_action NOT IN ('create','update','set_active')
  OR p_data IS NULL OR jsonb_typeof(p_data)<>'object' OR octet_length(p_data::text)>8192 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_request'; END IF;
 allowed:=ARRAY['id'];
 IF p_action IN ('create','update') THEN allowed:=allowed||ARRAY['label_es','label_en','label_fr']; END IF;
 IF p_action='create' THEN allowed:=allowed||ARRAY['code'];IF p_entity='subcategory' THEN allowed:=allowed||ARRAY['category_id'];END IF;
 ELSE allowed:=allowed||ARRAY['expected_version','reason']; END IF;
 IF p_action='set_active' THEN allowed:=allowed||ARRAY['active']; END IF;
 IF p_data-allowed<>'{}'::jsonb OR jsonb_typeof(p_data->'id') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_request'; END IF;
 target:=(p_data->>'id')::uuid;
 IF p_action<>'create' THEN
  IF jsonb_typeof(p_data->'expected_version') IS DISTINCT FROM 'number' OR (p_data->>'expected_version') !~ '^[1-9][0-9]{0,14}$'
   OR jsonb_typeof(p_data->'reason') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_request'; END IF;
  expected:=(p_data->>'expected_version')::bigint;event_reason:=btrim(p_data->>'reason');
  IF length(event_reason) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='reason_required'; END IF;
 END IF;
 IF p_action IN ('create','update') THEN
  IF jsonb_typeof(p_data->'label_es') IS DISTINCT FROM 'string' OR length(btrim(p_data->>'label_es')) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_request'; END IF;
  FOREACH k IN ARRAY ARRAY['label_en','label_fr'] LOOP
   IF p_data ? k AND jsonb_typeof(p_data->k)<>'null' AND (jsonb_typeof(p_data->k)<>'string' OR length(btrim(p_data->>k)) NOT BETWEEN 1 AND 120) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_request'; END IF;
  END LOOP;
 END IF;
 IF p_action='create' THEN
  IF jsonb_typeof(p_data->'code') IS DISTINCT FROM 'string' OR (p_data->>'code') !~ '^[a-z][a-z0-9_]{0,63}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_request'; END IF;
  IF p_entity='subcategory' THEN
   IF jsonb_typeof(p_data->'category_id') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_request'; END IF;
   parent:=(p_data->>'category_id')::uuid;
  END IF;
 END IF;
 IF p_action='set_active' AND jsonb_typeof(p_data->'active') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_request'; END IF;
 request_hash:=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(jsonb_build_object('actor',p_actor,'entity',p_entity,'action',p_action,'data',p_data)::text,'UTF8')),'hex');
 -- Catalog writes are rare; one organization lock serializes parent/child and replay races.
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('incident-catalog:'||p_org::text,0));
 SELECT * INTO op FROM public.incident_catalog_operations WHERE org_id=p_org AND operation_id=p_operation;
 IF FOUND THEN
  IF op.actor_id<>p_actor OR op.payload_hash<>request_hash THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='operation_conflict'; END IF;
  RETURN op.response;
 END IF;
 IF p_entity='category' THEN
  IF p_action='create' THEN
   INSERT INTO public.incident_categories(id,org_id,code,label_es,label_en,label_fr,created_by)
    VALUES(target,p_org,p_data->>'code',btrim(p_data->>'label_es'),btrim(p_data->>'label_en'),btrim(p_data->>'label_fr'),p_actor) RETURNING * INTO c;
  ELSE
   SELECT * INTO c FROM public.incident_categories WHERE org_id=p_org AND id=target FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0002',MESSAGE='not_found'; END IF;
   IF c.version<>expected THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='version_conflict'; END IF;
   IF c.version>=999999999999999 THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='version_conflict'; END IF;
   old_state:=to_jsonb(c);
   IF p_action='set_active' THEN
    IF c.active=(p_data->>'active')::boolean THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='invalid_state'; END IF;
    IF NOT (p_data->>'active')::boolean AND EXISTS(SELECT 1 FROM public.incident_subcategories WHERE org_id=p_org AND category_id=target AND active) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='active_children'; END IF;
    UPDATE public.incident_categories SET active=(p_data->>'active')::boolean,version=version+1,updated_at=pg_catalog.clock_timestamp() WHERE org_id=p_org AND id=target RETURNING * INTO c;
   ELSE
    UPDATE public.incident_categories SET label_es=btrim(p_data->>'label_es'),label_en=btrim(p_data->>'label_en'),label_fr=btrim(p_data->>'label_fr'),version=version+1,updated_at=pg_catalog.clock_timestamp() WHERE org_id=p_org AND id=target RETURNING * INTO c;
   END IF;
  END IF;
  new_state:=to_jsonb(c);
 ELSE
  IF p_action='create' THEN
   PERFORM 1 FROM public.incident_categories WHERE org_id=p_org AND id=parent AND active FOR SHARE;
   IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='parent_unavailable'; END IF;
   INSERT INTO public.incident_subcategories(id,org_id,category_id,code,label_es,label_en,label_fr,created_by)
    VALUES(target,p_org,parent,p_data->>'code',btrim(p_data->>'label_es'),btrim(p_data->>'label_en'),btrim(p_data->>'label_fr'),p_actor) RETURNING * INTO s;
  ELSE
   SELECT * INTO s FROM public.incident_subcategories WHERE org_id=p_org AND id=target FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0002',MESSAGE='not_found'; END IF;
   IF s.version<>expected OR s.version>=999999999999999 THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='version_conflict'; END IF;
   old_state:=to_jsonb(s);
   IF p_action='set_active' THEN
    IF s.active=(p_data->>'active')::boolean THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='invalid_state'; END IF;
    IF (p_data->>'active')::boolean THEN
     PERFORM 1 FROM public.incident_categories WHERE org_id=p_org AND id=s.category_id AND active FOR SHARE;
     IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='parent_unavailable'; END IF;
    END IF;
    UPDATE public.incident_subcategories SET active=(p_data->>'active')::boolean,version=version+1,updated_at=pg_catalog.clock_timestamp() WHERE org_id=p_org AND id=target RETURNING * INTO s;
   ELSE
    UPDATE public.incident_subcategories SET label_es=btrim(p_data->>'label_es'),label_en=btrim(p_data->>'label_en'),label_fr=btrim(p_data->>'label_fr'),version=version+1,updated_at=pg_catalog.clock_timestamp() WHERE org_id=p_org AND id=target RETURNING * INTO s;
   END IF;
  END IF;
  new_state:=to_jsonb(s);
 END IF;
 result:=jsonb_build_object('schema_version',1,'kind','incident_catalog','entity',p_entity,'item',new_state,'operation_id',p_operation);
 INSERT INTO public.incident_catalog_operations(org_id,operation_id,actor_id,entity,category_id,subcategory_id,payload_hash,response)
  VALUES(p_org,p_operation,p_actor,p_entity,CASE WHEN p_entity='category' THEN target END,CASE WHEN p_entity='subcategory' THEN target END,request_hash,result);
 INSERT INTO public.incident_catalog_events(org_id,operation_id,actor_id,entity,category_id,subcategory_id,action,version,reason,before_state,after_state)
  VALUES(p_org,p_operation,p_actor,p_entity,CASE WHEN p_entity='category' THEN target END,CASE WHEN p_entity='subcategory' THEN target END,p_action,(new_state->>'version')::bigint,event_reason,old_state,new_state);
 RETURN result;
EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='catalog_conflict';
END;
$$;
CREATE FUNCTION public.read_incident_catalog(p_org uuid,p_actor uuid,p_entity text,p_mode text DEFAULT 'list',p_id uuid DEFAULT NULL,p_category uuid DEFAULT NULL,p_after uuid DEFAULT NULL,p_before_version bigint DEFAULT NULL,p_limit integer DEFAULT 100) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE manager boolean; rows jsonb; item jsonb; more boolean:=false; cursor jsonb;
BEGIN
 manager:=incident_catalog_private.authorize(p_org,p_actor,false);
 IF p_entity IS NULL OR p_entity NOT IN ('category','subcategory') OR p_mode IS NULL OR p_mode NOT IN ('list','detail','events') OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_request'; END IF;
 IF p_mode='list' THEN
  IF p_id IS NOT NULL OR p_before_version IS NOT NULL OR (p_entity='subcategory' AND p_category IS NULL) OR (p_entity='category' AND p_category IS NOT NULL) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_request'; END IF;
 ELSE
  IF p_id IS NULL OR p_category IS NOT NULL OR p_after IS NOT NULL OR (p_mode='detail' AND p_before_version IS NOT NULL) OR (p_before_version IS NOT NULL AND p_before_version<1) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_request'; END IF;
 END IF;
 IF p_mode='events' AND NOT manager THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='forbidden'; END IF;
 IF p_mode<>'list' THEN
  IF p_entity='category' THEN SELECT to_jsonb(c) INTO item FROM public.incident_categories c WHERE org_id=p_org AND id=p_id AND (manager OR active);
  ELSE SELECT to_jsonb(s) INTO item FROM public.incident_subcategories s JOIN public.incident_categories c ON c.org_id=s.org_id AND c.id=s.category_id WHERE s.org_id=p_org AND s.id=p_id AND (manager OR (s.active AND c.active));END IF;
  IF item IS NULL THEN RAISE EXCEPTION USING ERRCODE='P0002',MESSAGE='not_found'; END IF;
 END IF;
 IF p_mode='detail' THEN RETURN jsonb_build_object('schema_version',1,'kind','incident_catalog','manager',manager,'entity',p_entity,'item',CASE WHEN manager THEN item ELSE item-'created_by' END); END IF;
 IF p_mode='events' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY e.version DESC),'[]'::jsonb) INTO rows FROM
   (SELECT * FROM public.incident_catalog_events WHERE org_id=p_org AND entity=p_entity AND (CASE WHEN p_entity='category' THEN category_id ELSE subcategory_id END)=p_id AND (p_before_version IS NULL OR version<p_before_version) ORDER BY version DESC LIMIT p_limit+1)e;
 ELSIF p_entity='category' THEN
  SELECT coalesce(jsonb_agg(CASE WHEN manager THEN to_jsonb(c) ELSE to_jsonb(c)-'created_by' END ORDER BY c.id),'[]'::jsonb) INTO rows FROM
   (SELECT * FROM public.incident_categories WHERE org_id=p_org AND (manager OR active) AND (p_after IS NULL OR id>p_after) ORDER BY id LIMIT p_limit+1)c;
 ELSE
  SELECT coalesce(jsonb_agg(CASE WHEN manager THEN to_jsonb(s) ELSE to_jsonb(s)-'created_by' END ORDER BY s.id),'[]'::jsonb) INTO rows FROM
   (SELECT s.* FROM public.incident_subcategories s JOIN public.incident_categories c ON c.org_id=s.org_id AND c.id=s.category_id WHERE s.org_id=p_org AND s.category_id=p_category AND (manager OR (s.active AND c.active)) AND (p_after IS NULL OR s.id>p_after) ORDER BY s.id LIMIT p_limit+1)s;
 END IF;
 more:=jsonb_array_length(rows)>p_limit;
 IF more THEN rows:=rows-p_limit;cursor:=CASE WHEN p_mode='events' THEN jsonb_build_object('before_version',(rows->-1->>'version')::bigint) ELSE jsonb_build_object('after',rows->-1->>'id') END;END IF;
 RETURN jsonb_build_object('schema_version',1,'kind','incident_catalog','manager',manager,'entity',p_entity,'items',rows,'has_more',more,'next_cursor',cursor);
END;
$$;
REVOKE ALL ON FUNCTION public.save_incident_catalog(uuid,uuid,uuid,text,text,jsonb),public.read_incident_catalog(uuid,uuid,text,text,uuid,uuid,uuid,bigint,integer) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.save_incident_catalog(uuid,uuid,uuid,text,text,jsonb),public.read_incident_catalog(uuid,uuid,text,text,uuid,uuid,uuid,bigint,integer) TO service_role;
COMMIT;
