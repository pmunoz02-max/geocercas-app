-- REVIEW ONLY. Exact authorization required: Preview mujwsfhkocsuuahlrssn.
-- Configuration only. No response capture, existing-row edits or grants on tables.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
CREATE TABLE public.incident_form_binding_events (
 org_id uuid NOT NULL, binding_id uuid NOT NULL, revision bigint NOT NULL CHECK(revision>0),
 actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT, operation_id uuid NOT NULL,
 before_state jsonb NOT NULL CHECK(jsonb_typeof(before_state)='object'),
 after_state jsonb NOT NULL CHECK(jsonb_typeof(after_state)='object'),
 reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 2000),
 received_at timestamptz NOT NULL CHECK(isfinite(received_at)),
 PRIMARY KEY(org_id,binding_id,revision), UNIQUE(org_id,actor_id,operation_id),
 FOREIGN KEY(org_id,binding_id) REFERENCES public.incident_form_bindings(org_id,id) ON DELETE RESTRICT
);
CREATE INDEX incident_form_events_actor ON public.incident_form_binding_events(actor_id);
CREATE TABLE public.incident_form_binding_operations (
 org_id uuid NOT NULL, actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 operation_id uuid NOT NULL, binding_id uuid NOT NULL,
 request_hash text NOT NULL CHECK(request_hash ~ '^[0-9a-f]{64}$'),
 response jsonb NOT NULL CHECK(jsonb_typeof(response)='object'),
 received_at timestamptz NOT NULL CHECK(isfinite(received_at)),
 PRIMARY KEY(org_id,actor_id,operation_id),
 FOREIGN KEY(org_id,binding_id) REFERENCES public.incident_form_bindings(org_id,id) ON DELETE RESTRICT
);
CREATE INDEX incident_form_operations_binding ON public.incident_form_binding_operations(org_id,binding_id);
CREATE INDEX incident_form_operations_actor ON public.incident_form_binding_operations(actor_id);
ALTER TABLE public.incident_form_binding_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incident_form_binding_operations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.incident_form_binding_events,public.incident_form_binding_operations FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION incident_forms_private.immutable_history() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'incident_form_history_preserved' USING ERRCODE='22023'; END $$;
REVOKE ALL ON FUNCTION incident_forms_private.immutable_history() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER incident_form_events_immutable BEFORE UPDATE OR DELETE ON public.incident_form_binding_events FOR EACH ROW EXECUTE FUNCTION incident_forms_private.immutable_history();
CREATE TRIGGER incident_form_operations_immutable BEFORE UPDATE OR DELETE ON public.incident_form_binding_operations FOR EACH ROW EXECUTE FUNCTION incident_forms_private.immutable_history();

-- Narrow service-only boundary: actor supplied exclusively by verified HTTP session.
-- Rechecks canonical membership/org/module in the same transaction; tables stay closed.
CREATE FUNCTION public.save_incident_form_binding(p_org uuid,p_actor uuid,p_operation uuid,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE prior public.incident_form_binding_operations%rowtype; old public.incident_form_bindings%rowtype; saved public.incident_form_bindings%rowtype;
 bid uuid; cid uuid; sid uuid; fid uuid; vid uuid; expected bigint; digest text; result jsonb; previous jsonb; reason_value text;
BEGIN
 PERFORM incident_triage_private.authorize_manager(p_org,p_actor,false);
 IF p_operation IS NULL OR p_data IS NULL OR jsonb_typeof(p_data)<>'object' OR octet_length(p_data::text)>16384 OR
  NOT (p_data ?& ARRAY['id','category_id','subcategory_id','form_id','form_version_id','schema_hash','expected_revision','active','reason']) OR
  p_data-ARRAY['id','category_id','subcategory_id','form_id','form_version_id','schema_hash','expected_revision','active','reason']<>'{}'::jsonb OR
  jsonb_typeof(p_data->'id')<>'string' OR jsonb_typeof(p_data->'category_id')<>'string' OR
  jsonb_typeof(p_data->'subcategory_id') NOT IN ('null','string') OR jsonb_typeof(p_data->'form_id')<>'string' OR
  jsonb_typeof(p_data->'form_version_id')<>'string' OR jsonb_typeof(p_data->'schema_hash')<>'string' OR
  (p_data->>'schema_hash') !~ '^[0-9a-f]{64}$' OR jsonb_typeof(p_data->'expected_revision')<>'number' OR
  (p_data->>'expected_revision') !~ '^(0|[1-9][0-9]{0,14})$' OR jsonb_typeof(p_data->'active')<>'boolean' OR
  jsonb_typeof(p_data->'reason')<>'string' OR length(btrim(p_data->>'reason')) NOT BETWEEN 1 AND 2000
 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 bid:=(p_data->>'id')::uuid; cid:=(p_data->>'category_id')::uuid; sid:=(p_data->>'subcategory_id')::uuid;
 fid:=(p_data->>'form_id')::uuid; vid:=(p_data->>'form_version_id')::uuid; expected:=(p_data->>'expected_revision')::bigint; reason_value:=btrim(p_data->>'reason');
 digest:=encode(sha256(convert_to(p_data::text,'UTF8')),'hex');
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('incident-form-operation:'||p_org::text||':'||p_actor::text||':'||p_operation::text,0));
 SELECT * INTO prior FROM public.incident_form_binding_operations WHERE org_id=p_org AND actor_id=p_actor AND operation_id=p_operation;
 IF FOUND THEN
  IF prior.request_hash<>digest THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;
  RETURN prior.response;
 END IF;
 PERFORM incident_triage_private.authorize_manager(p_org,p_actor,true);
 PERFORM incident_triage_private.authorize_manager(p_org,p_actor,true);
 -- Serialize competing configurations for a category; unique indexes also guard privileged writers.
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('incident-form-scope:'||p_org::text||':'||cid::text,0));
 SELECT * INTO old FROM public.incident_form_bindings WHERE org_id=p_org AND id=bid FOR UPDATE;
 IF coalesce(old.revision,0)<>expected THEN RAISE EXCEPTION 'incident_form_revision_conflict' USING ERRCODE='PT409'; END IF;
 IF old.id IS NULL AND EXISTS(SELECT FROM public.incident_form_bindings WHERE id=bid) THEN RAISE EXCEPTION 'binding_unavailable' USING ERRCODE='42501'; END IF;
 IF old.id IS NOT NULL AND (old.category_id,old.subcategory_id,old.form_id,old.form_version_id,old.schema_hash) IS DISTINCT FROM
  (cid,sid,fid,vid,p_data->>'schema_hash') THEN RAISE EXCEPTION 'incident_form_identity_immutable' USING ERRCODE='22023'; END IF;
 IF old.id IS NOT NULL AND old.active=(p_data->>'active')::boolean THEN RAISE EXCEPTION 'binding_unchanged' USING ERRCODE='22023'; END IF;
 IF old.id IS NULL THEN
  previous:='{}'::jsonb;
  INSERT INTO public.incident_form_bindings(id,org_id,category_id,subcategory_id,form_id,form_version_id,schema_hash,active,created_by)
  VALUES(bid,p_org,cid,sid,fid,vid,p_data->>'schema_hash',(p_data->>'active')::boolean,p_actor) RETURNING * INTO saved;
 ELSE
  previous:=to_jsonb(old);
  UPDATE public.incident_form_bindings SET active=(p_data->>'active')::boolean,revision=old.revision+1 WHERE org_id=p_org AND id=bid RETURNING * INTO saved;
 END IF;
 result:=jsonb_build_object('ok',true,'operation_id',p_operation,'binding',to_jsonb(saved));
 INSERT INTO public.incident_form_binding_events(org_id,binding_id,revision,actor_id,operation_id,before_state,after_state,reason,received_at)
 VALUES(p_org,bid,saved.revision,p_actor,p_operation,previous,to_jsonb(saved),reason_value,saved.updated_at);
 INSERT INTO public.incident_form_binding_operations(org_id,actor_id,operation_id,binding_id,request_hash,response,received_at)
 VALUES(p_org,p_actor,p_operation,bid,digest,result,saved.updated_at);
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.save_incident_form_binding(uuid,uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_incident_form_binding(uuid,uuid,uuid,jsonb) TO service_role;

CREATE FUNCTION public.read_incident_form_bindings(p_org uuid,p_actor uuid,p_mode text DEFAULT 'list',p_id uuid DEFAULT NULL,p_after uuid DEFAULT NULL,p_before_revision bigint DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE rows jsonb; state jsonb; more boolean; cursor_id uuid; cursor_revision bigint;
BEGIN
 PERFORM incident_triage_private.authorize_manager(p_org,p_actor,false);
 IF p_mode IS NULL OR p_mode NOT IN ('list','detail') OR
  (p_mode='list' AND (p_id IS NOT NULL OR p_before_revision IS NOT NULL)) OR
  (p_mode='detail' AND (p_id IS NULL OR p_after IS NOT NULL OR p_before_revision<1))
 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 IF p_mode='list' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(b) ORDER BY id),'[]'::jsonb) INTO rows FROM (
   SELECT * FROM public.incident_form_bindings WHERE org_id=p_org AND (p_after IS NULL OR id>p_after) ORDER BY id LIMIT 101
  ) b;
  more:=jsonb_array_length(rows)>100;
  IF more THEN cursor_id:=(rows->99->>'id')::uuid;rows:=rows-100; END IF;
  RETURN jsonb_build_object('items',rows,'has_more',more,'next_id',cursor_id);
 END IF;
 SELECT to_jsonb(b) INTO state FROM public.incident_form_bindings b WHERE org_id=p_org AND id=p_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'binding_unavailable' USING ERRCODE='42501'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY revision DESC),'[]'::jsonb) INTO rows FROM (
  SELECT * FROM public.incident_form_binding_events WHERE org_id=p_org AND binding_id=p_id AND (p_before_revision IS NULL OR revision<p_before_revision) ORDER BY revision DESC LIMIT 101
 ) e;
 more:=jsonb_array_length(rows)>100;
 IF more THEN cursor_revision:=(rows->99->>'revision')::bigint;rows:=rows-100; END IF;
 RETURN jsonb_build_object('state',state,'events',rows,'has_more',more,'next_revision',cursor_revision);
END $$;
REVOKE ALL ON FUNCTION public.read_incident_form_bindings(uuid,uuid,text,uuid,uuid,bigint) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_incident_form_bindings(uuid,uuid,text,uuid,uuid,bigint) TO service_role;
COMMIT;
