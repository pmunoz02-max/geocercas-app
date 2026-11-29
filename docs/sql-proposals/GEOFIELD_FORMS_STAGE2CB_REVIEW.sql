-- REVIEW ONLY. Supabase Preview mujwsfhkocsuuahlrssn exclusively.
-- Requires authorized 2C-A. No client table or Storage policy grants.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
CREATE FUNCTION public.dynamic_photo_context(p_org uuid,p_actor uuid,p_response uuid,p_write boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE ctx jsonb;
BEGIN
 IF p_write IS NULL THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 ctx:=public.read_dynamic_forms(p_org,p_actor,'response',p_response,NULL);
 IF p_write THEN
  IF (ctx->'response'->>'actor_id')::uuid<>p_actor THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
  IF NOT coalesce((SELECT enabled FROM public.org_operations_settings WHERE org_id=p_org FOR SHARE),false) THEN RAISE EXCEPTION 'module_disabled' USING ERRCODE='42501';END IF;
 END IF;
 RETURN ctx;
END $$;
REVOKE ALL ON FUNCTION public.dynamic_photo_context(uuid,uuid,uuid,boolean) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.reserve_dynamic_form_photo(p_org uuid,p_actor uuid,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r public.dynamic_form_photos%rowtype;i uuid;e uuid;ctx jsonb;payload jsonb;
BEGIN
 PERFORM public.operations_actor_role(p_org,p_actor);
 IF jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR p_data-ARRAY['id','response_id','field_id','mime_type','byte_size','sha256']<>'{}'::jsonb THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 i:=(p_data->>'id')::uuid;e:=(p_data->>'response_id')::uuid;
 IF i IS NULL OR e IS NULL OR jsonb_typeof(p_data->'byte_size') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('operations:'||p_org::text,0));
 ctx:=public.dynamic_photo_context(p_org,p_actor,e,true);
 SELECT * INTO r FROM public.dynamic_form_photos WHERE org_id=p_org AND id=i FOR UPDATE;
 IF FOUND THEN
  payload:=jsonb_build_object('id',r.id,'response_id',r.response_id,'field_id',r.field_id,'mime_type',r.mime_type,'byte_size',r.byte_size,'sha256',r.sha256);
  IF payload IS DISTINCT FROM p_data THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409';END IF;
 ELSE
  INSERT INTO public.dynamic_form_photos(id,org_id,response_id,field_id,actor_id,mime_type,byte_size,sha256,object_path)
   VALUES(i,p_org,e,p_data->>'field_id',p_actor,p_data->>'mime_type',(p_data->>'byte_size')::integer,p_data->>'sha256',p_org::text||'/'||e::text||'/'||(p_data->>'field_id')||'/'||i::text) RETURNING * INTO r;
 END IF;
 RETURN to_jsonb(r);
END $$;
REVOKE ALL ON FUNCTION public.reserve_dynamic_form_photo(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.reserve_dynamic_form_photo(uuid,uuid,jsonb) TO service_role;

CREATE FUNCTION public.confirm_dynamic_form_photo(p_org uuid,p_actor uuid,p_operation uuid,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r public.dynamic_form_photos%rowtype;prior public.operations_requests%rowtype;h text;result jsonb;i uuid;e uuid;ctx jsonb;payload jsonb;
BEGIN
 PERFORM public.operations_actor_role(p_org,p_actor);
 IF p_operation IS NULL OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR p_data-ARRAY['id','response_id','field_id','mime_type','byte_size','sha256']<>'{}'::jsonb THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 i:=(p_data->>'id')::uuid;e:=(p_data->>'response_id')::uuid;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('operations:'||p_org::text,0));
 ctx:=public.dynamic_photo_context(p_org,p_actor,e,true);
 h:=encode(extensions.digest(jsonb_build_object('scope','forms','action','attach_form_photo','data',p_data)::text,'sha256'),'hex');
 SELECT * INTO prior FROM public.operations_requests WHERE org_id=p_org AND actor_id=p_actor AND operation_id=p_operation;
 IF FOUND THEN IF prior.request_hash<>h THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409';END IF;RETURN prior.response;END IF;
 SELECT * INTO r FROM public.dynamic_form_photos WHERE org_id=p_org AND id=i FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002';END IF;
 payload:=jsonb_build_object('id',r.id,'response_id',r.response_id,'field_id',r.field_id,'mime_type',r.mime_type,'byte_size',r.byte_size,'sha256',r.sha256);
 IF payload IS DISTINCT FROM p_data THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409';END IF;
 -- The API additionally downloads and verifies the original bytes before this RPC.
 IF NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='dynamic-form-evidence-preview' AND name=r.object_path
  AND (metadata->>'size')::bigint=r.byte_size AND metadata->>'mimetype'=r.mime_type) THEN RAISE EXCEPTION 'photo_not_uploaded' USING ERRCODE='22023';END IF;
 IF r.state='reserved' THEN UPDATE public.dynamic_form_photos SET state='ready' WHERE org_id=p_org AND id=i RETURNING * INTO r;END IF;
 result:=jsonb_build_object('ok',true,'operation_id',p_operation,'data',jsonb_build_object('id',r.id,'response_id',r.response_id,'state',r.state,'confirmed_at',r.confirmed_at));
 INSERT INTO public.operations_requests(org_id,actor_id,operation_id,request_hash,response) VALUES(p_org,p_actor,p_operation,h,result);
 INSERT INTO public.operations_events(id,org_id,actor_id,operation_id,entity_type,entity_id,action,after_data)
  VALUES(gen_random_uuid(),p_org,p_actor,p_operation,'form_response',e,'forms:attach_form_photo',result->'data');
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.confirm_dynamic_form_photo(uuid,uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.confirm_dynamic_form_photo(uuid,uuid,uuid,jsonb) TO service_role;

CREATE FUNCTION public.read_dynamic_form_photos(p_org uuid,p_actor uuid,p_response uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM public.dynamic_photo_context(p_org,p_actor,p_response,false);
 RETURN jsonb_build_object('items',coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.id) FROM public.dynamic_form_photos p WHERE p.org_id=p_org AND p.response_id=p_response),'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.read_dynamic_form_photos(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.read_dynamic_form_photos(uuid,uuid,uuid) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
