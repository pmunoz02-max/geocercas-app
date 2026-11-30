-- REVIEW ONLY. Exact authorization required: Supabase Preview mujwsfhkocsuuahlrssn.
-- 5I-E-B. Service-only photo reservation/confirmation; no client table/Storage policies.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
DO $$ BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='incident_forms_private.capture_context(uuid,uuid,uuid)'::regprocedure
  AND md5(replace(prosrc,chr(13),''))='91b2484568a6a5759e1f59006c7f238e' AND NOT prosecdef AND proconfig=ARRAY['search_path=""']) THEN
  RAISE EXCEPTION 'photo_api_prerequisite_changed';END IF;
 IF NOT EXISTS(SELECT FROM storage.buckets WHERE id='incident-form-evidence-preview' AND NOT public AND file_size_limit=2097152 AND allowed_mime_types=ARRAY['image/jpeg','image/png']) THEN
  RAISE EXCEPTION 'photo_api_bucket_not_ready';END IF;
END $$;
CREATE TABLE public.incident_form_photo_operations (
 org_id uuid NOT NULL,actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 operation_id uuid NOT NULL,photo_id uuid NOT NULL,
 request_hash text NOT NULL CHECK(request_hash ~ '^[0-9a-f]{64}$'),
 received_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(received_at)),
 PRIMARY KEY(org_id,actor_id,operation_id),UNIQUE(org_id,photo_id),
 FOREIGN KEY(org_id,photo_id) REFERENCES public.incident_form_photos(org_id,id) ON DELETE RESTRICT
);
CREATE INDEX incident_form_photo_operations_actor ON public.incident_form_photo_operations(actor_id);
ALTER TABLE public.incident_form_photo_operations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.incident_form_photo_operations FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER incident_form_photo_operations_immutable BEFORE UPDATE OR DELETE ON public.incident_form_photo_operations FOR EACH ROW EXECUTE FUNCTION incident_forms_private.immutable_history();

CREATE FUNCTION incident_forms_private.photo_digest(p_operation uuid,p_data jsonb) RETURNS text
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE k text;
BEGIN
 IF p_operation IS NULL OR p_data IS NULL OR jsonb_typeof(p_data)<>'object' OR octet_length(p_data::text)>2000 OR
 NOT(p_data ?& ARRAY['id','incident_id','response_id','field_id','mime_type','byte_size','sha256']) OR
 p_data-ARRAY['id','incident_id','response_id','field_id','mime_type','byte_size','sha256']<>'{}'::jsonb THEN
 RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 FOREACH k IN ARRAY ARRAY['id','incident_id','response_id'] LOOP
 IF jsonb_typeof(p_data->k) IS DISTINCT FROM 'string' OR (p_data->>k)::uuid IS NULL THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;END LOOP;
 IF jsonb_typeof(p_data->'field_id') IS DISTINCT FROM 'string' OR p_data->>'field_id' !~ '^[a-z][a-z0-9_]{0,39}$' OR
 jsonb_typeof(p_data->'mime_type') IS DISTINCT FROM 'string' OR p_data->>'mime_type' NOT IN ('image/jpeg','image/png') OR
 jsonb_typeof(p_data->'byte_size') IS DISTINCT FROM 'number' OR p_data->>'byte_size' !~ '^[1-9][0-9]{0,6}$' OR (p_data->>'byte_size')::bigint>2097152 OR
 jsonb_typeof(p_data->'sha256') IS DISTINCT FROM 'string' OR p_data->>'sha256' !~ '^[0-9a-f]{64}$' THEN
 RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 RETURN encode(sha256(convert_to(p_data::text,'UTF8')),'hex');
END $$;
REVOKE ALL ON FUNCTION incident_forms_private.photo_digest(uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION incident_forms_private.photo_response(p_org uuid,p_actor uuid,p_incident uuid,p_response uuid,p_write boolean) RETURNS public.incident_form_responses
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE r public.incident_form_responses%rowtype;
BEGIN
 IF p_write IS NULL THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 PERFORM incident_forms_private.authorize_incident(p_org,p_actor,p_incident,false);
 SELECT * INTO r FROM public.incident_form_responses WHERE org_id=p_org AND incident_id=p_incident AND id=p_response FOR SHARE;
 IF NOT FOUND OR (p_write AND r.actor_id<>p_actor) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 RETURN r;
END $$;
REVOKE ALL ON FUNCTION incident_forms_private.photo_response(uuid,uuid,uuid,uuid,boolean) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.reserve_incident_form_photo(p_org uuid,p_actor uuid,p_operation uuid,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE h text;prior public.incident_form_photo_operations%rowtype;p public.incident_form_photos%rowtype;r public.incident_form_responses%rowtype;item public.incidents%rowtype;
BEGIN
 h:=incident_forms_private.photo_digest(p_operation,p_data);
 r:=incident_forms_private.photo_response(p_org,p_actor,(p_data->>'incident_id')::uuid,(p_data->>'response_id')::uuid,true);
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('incident-form-photo:'||p_org::text||':'||p_actor::text||':'||p_operation::text,0));
 SELECT * INTO prior FROM public.incident_form_photo_operations WHERE org_id=p_org AND actor_id=p_actor AND operation_id=p_operation;
 IF FOUND THEN
  IF prior.request_hash<>h THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409';END IF;
  SELECT * INTO p FROM public.incident_form_photos WHERE org_id=p_org AND id=prior.photo_id;
 ELSE
  -- Only an existing reservation may recover after closure/module disablement. Revocation always blocks.
  item:=incident_forms_private.authorize_incident(p_org,p_actor,r.incident_id,true);
  IF item.status='closed' THEN RAISE EXCEPTION 'incident_closed' USING ERRCODE='22023';END IF;
  INSERT INTO public.incident_form_photos(id,org_id,response_id,field_id,actor_id,mime_type,byte_size,sha256,object_path)
  VALUES((p_data->>'id')::uuid,p_org,r.id,p_data->>'field_id',p_actor,p_data->>'mime_type',(p_data->>'byte_size')::integer,p_data->>'sha256',
   p_org::text||'/'||r.incident_id::text||'/'||r.id::text||'/'||(p_data->>'field_id')||'/'||(p_data->>'id')) RETURNING * INTO p;
  INSERT INTO public.incident_form_photo_operations(org_id,actor_id,operation_id,photo_id,request_hash) VALUES(p_org,p_actor,p_operation,p.id,h);
 END IF;
 RETURN jsonb_build_object('ok',true,'operation_id',p_operation,'photo',to_jsonb(p));
END $$;
REVOKE ALL ON FUNCTION public.reserve_incident_form_photo(uuid,uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.reserve_incident_form_photo(uuid,uuid,uuid,jsonb) TO service_role;

CREATE FUNCTION public.confirm_incident_form_photo(p_org uuid,p_actor uuid,p_operation uuid,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE h text;prior public.incident_form_photo_operations%rowtype;p public.incident_form_photos%rowtype;
BEGIN
 h:=incident_forms_private.photo_digest(p_operation,p_data);
 PERFORM incident_forms_private.photo_response(p_org,p_actor,(p_data->>'incident_id')::uuid,(p_data->>'response_id')::uuid,true);
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('incident-form-photo:'||p_org::text||':'||p_actor::text||':'||p_operation::text,0));
 SELECT * INTO prior FROM public.incident_form_photo_operations WHERE org_id=p_org AND actor_id=p_actor AND operation_id=p_operation;
 IF NOT FOUND THEN RAISE EXCEPTION 'photo_reservation_required' USING ERRCODE='22023';END IF;
 IF prior.request_hash<>h THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409';END IF;
 SELECT * INTO p FROM public.incident_form_photos WHERE org_id=p_org AND id=prior.photo_id FOR UPDATE;
 IF p.state='reserved' THEN UPDATE public.incident_form_photos SET state='ready' WHERE org_id=p_org AND id=p.id RETURNING * INTO p;END IF;
 RETURN jsonb_build_object('ok',true,'operation_id',p_operation,'photo',to_jsonb(p));
END $$;
REVOKE ALL ON FUNCTION public.confirm_incident_form_photo(uuid,uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.confirm_incident_form_photo(uuid,uuid,uuid,jsonb) TO service_role;

CREATE FUNCTION public.read_incident_form_photos(p_org uuid,p_actor uuid,p_incident uuid,p_response uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
BEGIN
 PERFORM incident_forms_private.photo_response(p_org,p_actor,p_incident,p_response,false);
 RETURN jsonb_build_object('items',coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.id) FROM public.incident_form_photos p WHERE org_id=p_org AND response_id=p_response),'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.read_incident_form_photos(uuid,uuid,uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.read_incident_form_photos(uuid,uuid,uuid,uuid) TO service_role;
CREATE OR REPLACE FUNCTION incident_forms_private.capture_context(p_org uuid,p_actor uuid,p_incident uuid) RETURNS jsonb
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
  'binding',to_jsonb(b),'version',to_jsonb(v),'photos_supported',true);
END $$;
REVOKE ALL ON FUNCTION incident_forms_private.capture_context(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;

COMMIT;
