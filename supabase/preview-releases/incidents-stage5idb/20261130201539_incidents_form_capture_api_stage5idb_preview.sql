-- REVIEW ONLY. Exact authorization required: Preview mujwsfhkocsuuahlrssn.
-- Service-only capture boundary. Existing responses/incidents/RPCs stay intact.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
CREATE TABLE public.incident_form_response_operations (
 org_id uuid NOT NULL,actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 operation_id uuid NOT NULL,response_id uuid NOT NULL,
 request_hash text NOT NULL CHECK(request_hash ~ '^[0-9a-f]{64}$'),
 response jsonb NOT NULL CHECK(jsonb_typeof(response)='object'),
 received_at timestamptz NOT NULL CHECK(isfinite(received_at)),
 PRIMARY KEY(org_id,actor_id,operation_id),
 FOREIGN KEY(org_id,response_id) REFERENCES public.incident_form_responses(org_id,id) ON DELETE RESTRICT
);
CREATE INDEX incident_form_response_operations_response ON public.incident_form_response_operations(org_id,response_id);
CREATE INDEX incident_form_response_operations_actor ON public.incident_form_response_operations(actor_id);
ALTER TABLE public.incident_form_response_operations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.incident_form_response_operations FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER incident_form_response_operations_immutable BEFORE UPDATE OR DELETE ON public.incident_form_response_operations FOR EACH ROW EXECUTE FUNCTION incident_forms_private.immutable_history();

CREATE FUNCTION incident_forms_private.authorize_incident(p_org uuid,p_actor uuid,p_incident uuid,p_write boolean) RETURNS public.incidents
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE item public.incidents%rowtype;r text;
BEGIN
 PERFORM incident_catalog_private.authorize_capture(p_org,p_actor,p_write);
 SELECT role INTO r FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND is_active;
 SELECT * INTO item FROM public.incidents WHERE org_id=p_org AND id=p_incident FOR SHARE;
 IF NOT FOUND OR (r='tracker' AND item.author_id<>p_actor) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 RETURN item;
END $$;
REVOKE ALL ON FUNCTION incident_forms_private.authorize_incident(uuid,uuid,uuid,boolean) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION incident_forms_private.response_digest(p_operation uuid,p_data jsonb) RETURNS text
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE k text;value_time timestamptz;
BEGIN
 IF p_operation IS NULL OR p_data IS NULL OR jsonb_typeof(p_data)<>'object' OR octet_length(p_data::text)>65536 OR
  NOT(p_data ?& ARRAY['id','incident_id','incident_version','binding_id','binding_revision','form_id','form_version_id','schema_hash','answers','captured_at']) OR
  p_data-ARRAY['id','incident_id','incident_version','binding_id','binding_revision','form_id','form_version_id','schema_hash','answers','captured_at']<>'{}'::jsonb
 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 FOREACH k IN ARRAY ARRAY['id','incident_id','binding_id','form_id','form_version_id'] LOOP
  IF jsonb_typeof(p_data->k)<>'string' OR (p_data->>k)::uuid IS NULL THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 END LOOP;
 FOREACH k IN ARRAY ARRAY['incident_version','binding_revision'] LOOP
  IF jsonb_typeof(p_data->k)<>'number' OR p_data->>k !~ '^[1-9][0-9]{0,14}$' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 END LOOP;
 IF jsonb_typeof(p_data->'schema_hash')<>'string' OR p_data->>'schema_hash' !~ '^[0-9a-f]{64}$' OR
  jsonb_typeof(p_data->'answers')<>'object' OR octet_length((p_data->'answers')::text)>65536 OR
  jsonb_typeof(p_data->'captured_at')<>'string' OR p_data->>'captured_at' !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$'
 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 value_time:=(p_data->>'captured_at')::timestamptz;
 IF NOT isfinite(value_time) THEN RAISE EXCEPTION 'invalid_capture_time' USING ERRCODE='22023'; END IF;
 RETURN encode(sha256(convert_to(p_data::text,'UTF8')),'hex');
END $$;
REVOKE ALL ON FUNCTION incident_forms_private.response_digest(uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION incident_forms_private.capture_context(p_org uuid,p_actor uuid,p_incident uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE item public.incidents%rowtype;selection public.incident_catalog_selections%rowtype;b public.incident_form_bindings%rowtype;
 f public.dynamic_forms%rowtype;v public.dynamic_form_versions%rowtype;
BEGIN
 item:=incident_forms_private.authorize_incident(p_org,p_actor,p_incident,true);
 IF item.status='closed' THEN RAISE EXCEPTION 'incident_closed' USING ERRCODE='22023'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('incident-catalog:'||p_org::text,0));
 SELECT * INTO selection FROM public.incident_catalog_selections WHERE org_id=p_org AND incident_id=p_incident FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'incident_classification_required' USING ERRCODE='22023'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('incident-form-scope:'||p_org::text||':'||selection.category_id::text,0));
 PERFORM 1 FROM public.incident_categories WHERE org_id=p_org AND id=selection.category_id AND active FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'incident_form_not_accepting' USING ERRCODE='22023'; END IF;
 IF selection.subcategory_id IS NOT NULL THEN
  PERFORM 1 FROM public.incident_subcategories WHERE org_id=p_org AND category_id=selection.category_id AND id=selection.subcategory_id AND active FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'incident_form_not_accepting' USING ERRCODE='22023'; END IF;
 END IF;
 SELECT x.* INTO b FROM public.incident_form_bindings x WHERE x.org_id=p_org AND x.category_id=selection.category_id AND x.active
  AND (x.subcategory_id IS NULL OR x.subcategory_id=selection.subcategory_id) ORDER BY (x.subcategory_id IS NOT NULL) DESC LIMIT 1 FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'incident_form_unavailable' USING ERRCODE='22023'; END IF;
 SELECT * INTO f FROM public.dynamic_forms WHERE org_id=p_org AND id=b.form_id FOR SHARE;
 SELECT * INTO v FROM public.dynamic_form_versions WHERE org_id=p_org AND form_id=b.form_id AND id=b.form_version_id FOR SHARE;
 IF f.id IS NULL OR NOT f.active OR v.id IS NULL OR v.status<>'published' OR v.schema_hash<>b.schema_hash THEN RAISE EXCEPTION 'incident_form_not_accepting' USING ERRCODE='22023'; END IF;
 RETURN jsonb_build_object('incident',jsonb_build_object('id',item.id,'version',item.version,'status',item.status),
  'binding',to_jsonb(b),'version',to_jsonb(v),'photos_supported',false);
END $$;
REVOKE ALL ON FUNCTION incident_forms_private.capture_context(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION incident_forms_private.check_response_context(p_org uuid,p_actor uuid,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE context jsonb;
BEGIN
 context:=incident_forms_private.capture_context(p_org,p_actor,(p_data->>'incident_id')::uuid);
 IF (p_data->>'incident_version')::bigint<>(context->'incident'->>'version')::bigint THEN RAISE EXCEPTION 'incident_version_conflict' USING ERRCODE='PT409'; END IF;
 IF p_data->>'binding_id'<>context->'binding'->>'id' OR (p_data->>'binding_revision')::bigint<>(context->'binding'->>'revision')::bigint THEN RAISE EXCEPTION 'incident_form_binding_conflict' USING ERRCODE='PT409'; END IF;
 IF p_data->>'form_id'<>context->'binding'->>'form_id' OR p_data->>'form_version_id'<>context->'version'->>'id' OR p_data->>'schema_hash'<>context->'version'->>'schema_hash' THEN RAISE EXCEPTION 'incident_form_version_conflict' USING ERRCODE='PT409'; END IF;
 IF (p_data->>'captured_at')::timestamptz>clock_timestamp()+interval '5 minutes' THEN RAISE EXCEPTION 'invalid_capture_time' USING ERRCODE='22023'; END IF;
 RETURN context;
END $$;
REVOKE ALL ON FUNCTION incident_forms_private.check_response_context(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;

-- Service-only RPCs: the HTTP layer verifies session and validates original definition/answers.
CREATE FUNCTION public.prepare_incident_form_response(p_org uuid,p_actor uuid,p_operation uuid,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE saved public.incident_form_response_operations%rowtype;digest text;
BEGIN
 PERFORM incident_forms_private.authorize_incident(p_org,p_actor,(p_data->>'incident_id')::uuid,false);
 digest:=incident_forms_private.response_digest(p_operation,p_data);
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('incident-form-response:'||p_org::text||':'||p_actor::text||':'||p_operation::text,0));
 SELECT * INTO saved FROM public.incident_form_response_operations WHERE org_id=p_org AND actor_id=p_actor AND operation_id=p_operation;
 IF FOUND THEN
  IF saved.request_hash<>digest THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;
  RETURN jsonb_build_object('replay',true,'result',saved.response);
 END IF;
 RETURN jsonb_build_object('replay',false,'context',incident_forms_private.check_response_context(p_org,p_actor,p_data));
END $$;
REVOKE ALL ON FUNCTION public.prepare_incident_form_response(uuid,uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_incident_form_response(uuid,uuid,uuid,jsonb) TO service_role;

CREATE FUNCTION public.save_incident_form_response(p_org uuid,p_actor uuid,p_operation uuid,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE prior public.incident_form_response_operations%rowtype;saved public.incident_form_responses%rowtype;digest text;result jsonb;
BEGIN
 PERFORM incident_forms_private.authorize_incident(p_org,p_actor,(p_data->>'incident_id')::uuid,false);
 digest:=incident_forms_private.response_digest(p_operation,p_data);
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('incident-form-response:'||p_org::text||':'||p_actor::text||':'||p_operation::text,0));
 SELECT * INTO prior FROM public.incident_form_response_operations WHERE org_id=p_org AND actor_id=p_actor AND operation_id=p_operation;
 IF FOUND THEN
  IF prior.request_hash<>digest THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;
  RETURN prior.response;
 END IF;
 PERFORM incident_forms_private.check_response_context(p_org,p_actor,p_data);
 INSERT INTO public.incident_form_responses(id,org_id,incident_id,incident_version,binding_id,binding_revision,form_id,form_version_id,schema_hash,actor_id,operation_id,answers,captured_at)
 VALUES((p_data->>'id')::uuid,p_org,(p_data->>'incident_id')::uuid,(p_data->>'incident_version')::bigint,(p_data->>'binding_id')::uuid,(p_data->>'binding_revision')::bigint,
  (p_data->>'form_id')::uuid,(p_data->>'form_version_id')::uuid,p_data->>'schema_hash',p_actor,p_operation,p_data->'answers',(p_data->>'captured_at')::timestamptz) RETURNING * INTO saved;
 result:=jsonb_build_object('ok',true,'operation_id',p_operation,'response',to_jsonb(saved));
 INSERT INTO public.incident_form_response_operations(org_id,actor_id,operation_id,response_id,request_hash,response,received_at)
 VALUES(p_org,p_actor,p_operation,saved.id,digest,result,saved.received_at);
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.save_incident_form_response(uuid,uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_incident_form_response(uuid,uuid,uuid,jsonb) TO service_role;

CREATE FUNCTION public.read_incident_form_capture(p_org uuid,p_actor uuid,p_incident uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
BEGIN RETURN incident_forms_private.capture_context(p_org,p_actor,p_incident); END $$;
REVOKE ALL ON FUNCTION public.read_incident_form_capture(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_incident_form_capture(uuid,uuid,uuid) TO service_role;

CREATE FUNCTION public.read_incident_form_responses(p_org uuid,p_actor uuid,p_incident uuid,p_id uuid DEFAULT NULL,p_before timestamptz DEFAULT NULL,p_before_id uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE saved public.incident_form_responses%rowtype;version public.dynamic_form_versions%rowtype;items jsonb;more boolean;cursor_time timestamptz;cursor_id uuid;
BEGIN
 PERFORM incident_forms_private.authorize_incident(p_org,p_actor,p_incident,false);
 IF (p_before IS NULL)<>(p_before_id IS NULL) OR (p_before IS NOT NULL AND NOT isfinite(p_before)) OR (p_id IS NOT NULL AND p_before IS NOT NULL) THEN RAISE EXCEPTION 'invalid_cursor' USING ERRCODE='22023'; END IF;
 IF p_id IS NOT NULL THEN
  SELECT * INTO saved FROM public.incident_form_responses WHERE org_id=p_org AND incident_id=p_incident AND id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'response_unavailable' USING ERRCODE='42501'; END IF;
  SELECT * INTO version FROM public.dynamic_form_versions WHERE org_id=p_org AND id=saved.form_version_id;
  RETURN jsonb_build_object('response',to_jsonb(saved),'version',to_jsonb(version));
 END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(r)-ARRAY['answers','binding_snapshot','classification_snapshot'] ORDER BY received_at DESC,id DESC),'[]'::jsonb) INTO items FROM (
  SELECT * FROM public.incident_form_responses WHERE org_id=p_org AND incident_id=p_incident AND (p_before IS NULL OR (received_at,id)<(p_before,p_before_id)) ORDER BY received_at DESC,id DESC LIMIT 101
 ) r;
 more:=jsonb_array_length(items)>100;
 IF more THEN cursor_time:=(items->99->>'received_at')::timestamptz;cursor_id:=(items->99->>'id')::uuid;items:=items-100;END IF;
 RETURN jsonb_build_object('items',items,'has_more',more,'next',CASE WHEN more THEN jsonb_build_object('before',cursor_time,'before_id',cursor_id) ELSE NULL END);
END $$;
REVOKE ALL ON FUNCTION public.read_incident_form_responses(uuid,uuid,uuid,uuid,timestamptz,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_incident_form_responses(uuid,uuid,uuid,uuid,timestamptz,uuid) TO service_role;
COMMIT;
