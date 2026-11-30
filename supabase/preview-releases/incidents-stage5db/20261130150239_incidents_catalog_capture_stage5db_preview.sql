-- PROPOSAL ONLY: exact authorization required for Preview mujwsfhkocsuuahlrssn.
-- Additive RPCs. Legacy writers/readers, tables, grants and existing rows stay intact.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='20s';
CREATE FUNCTION incident_catalog_private.authorize_capture(p_org uuid,p_actor uuid,p_write boolean) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE r text;
BEGIN
 IF p_org IS NULL OR p_actor IS NULL OR p_write IS NULL THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.organizations WHERE id=p_org AND active AND NOT suspended FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 SELECT role INTO r FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND is_active FOR SHARE;
 IF NOT FOUND OR r NOT IN ('owner','admin','tracker') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.memberships WHERE org_id=p_org AND user_id=p_actor AND revoked_at IS NULL
  AND ((r IN ('owner','admin') AND role::text IN ('owner','admin')) OR (r='tracker' AND role::text='tracker')) FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_write THEN
  PERFORM 1 FROM public.org_incident_settings WHERE org_id=p_org AND enabled FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'module_disabled' USING ERRCODE='42501'; END IF;
 END IF;
END $$;
REVOKE ALL ON FUNCTION incident_catalog_private.authorize_capture(uuid,uuid,boolean) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.create_incident_with_catalog(p_org uuid,p_actor uuid,p_operation uuid,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE selection jsonb; prior public.incident_operations%rowtype; result jsonb; snapshot jsonb; digest text; k text;
BEGIN
 PERFORM incident_catalog_private.authorize_capture(p_org,p_actor,false);
 IF p_operation IS NULL OR p_data IS NULL OR jsonb_typeof(p_data)<>'object' OR octet_length(p_data::text)>16384
  OR p_data-ARRAY['id','geofence_id','visit_id','title','category','severity','lat','lng','accuracy_m','location_source','captured_at','observed_at','note','catalog_selection']<>'{}'::jsonb
 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 FOREACH k IN ARRAY ARRAY['id','geofence_id','title','category','severity','location_source','captured_at','observed_at'] LOOP
  IF jsonb_typeof(p_data->k) IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 END LOOP;
 IF p_data->>'category'<>'other' OR p_data->>'severity' NOT IN ('unknown','low','medium','high')
  OR jsonb_typeof(p_data->'lat') IS DISTINCT FROM 'number' OR jsonb_typeof(p_data->'lng') IS DISTINCT FROM 'number'
 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 FOREACH k IN ARRAY ARRAY['visit_id','accuracy_m'] LOOP
  IF p_data ? k AND jsonb_typeof(p_data->k)<>'null' AND jsonb_typeof(p_data->k)<>(CASE WHEN k='visit_id' THEN 'string' ELSE 'number' END)
  THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 END LOOP;
 IF p_data ? 'note' AND jsonb_typeof(p_data->'note') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 selection:=p_data->'catalog_selection';
 IF selection IS NULL OR jsonb_typeof(selection)<>'object'
  OR selection-ARRAY['category_id','category_version','subcategory_id','subcategory_version']<>'{}'::jsonb
  OR jsonb_typeof(selection->'category_id') IS DISTINCT FROM 'string'
  OR jsonb_typeof(selection->'category_version') IS DISTINCT FROM 'number'
  OR (selection->>'category_version') !~ '^[1-9][0-9]{0,14}$'
 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 IF nullif(selection->'subcategory_id','null'::jsonb) IS NOT NULL THEN
  IF jsonb_typeof(selection->'subcategory_id')<>'string' OR jsonb_typeof(selection->'subcategory_version') IS DISTINCT FROM 'number'
   OR (selection->>'subcategory_version') !~ '^[1-9][0-9]{0,14}$' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 ELSIF nullif(selection->'subcategory_version','null'::jsonb) IS NOT NULL THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';
 END IF;
 -- Same action/body digest as legacy, but including the original catalog selection.
 digest:=encode(extensions.digest(jsonb_build_object('action','create','body',p_data)::text,'sha256'),'hex');
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('incidents:'||p_org::text,0));
 -- Legacy configure takes the incident lock before updating module settings.
 -- Take the module SHARE lock in that same order, and reauthorize before replay.
 PERFORM incident_catalog_private.authorize_capture(p_org,p_actor,true);
 SELECT * INTO prior FROM public.incident_operations WHERE org_id=p_org AND actor_id=p_actor AND operation_id=p_operation;
 IF FOUND THEN
  IF prior.request_hash<>digest THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;
  RETURN prior.response;
 END IF;
 -- Existing core enforces GPS, current assignment, visit and geofence permissions.
 -- Its incident/observation/event/journal and the selection below commit atomically.
 result:=public.save_incident_core(p_org,p_actor,p_operation,'create',p_data-'catalog_selection');
 INSERT INTO public.incident_catalog_selections(incident_id,org_id,category_id,category_version,subcategory_id,subcategory_version)
 VALUES((p_data->>'id')::uuid,p_org,(selection->>'category_id')::uuid,(selection->>'category_version')::bigint,
  (selection->>'subcategory_id')::uuid,(selection->>'subcategory_version')::bigint);
 SELECT jsonb_build_object('category',category_snapshot,'subcategory',subcategory_snapshot,'received_at',received_at)
 INTO snapshot FROM public.incident_catalog_selections WHERE org_id=p_org AND incident_id=(p_data->>'id')::uuid;
 result:=result||jsonb_build_object('catalog_selection',snapshot);
 UPDATE public.incident_operations SET request_hash=digest,response=result WHERE org_id=p_org AND actor_id=p_actor AND operation_id=p_operation;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.create_incident_with_catalog(uuid,uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_incident_with_catalog(uuid,uuid,uuid,jsonb) TO service_role;

CREATE FUNCTION public.read_incident_with_catalog(p_org uuid,p_actor uuid,p_id uuid DEFAULT NULL,p_before timestamptz DEFAULT NULL,p_before_id uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE result jsonb; rows jsonb; snapshot jsonb; manager boolean;
BEGIN
 PERFORM incident_catalog_private.authorize_capture(p_org,p_actor,false);
 IF (p_before IS NULL)<>(p_before_id IS NULL) OR (p_before IS NOT NULL AND NOT isfinite(p_before)) THEN RAISE EXCEPTION 'invalid_cursor' USING ERRCODE='22023'; END IF;
 IF p_id IS NOT NULL THEN
  result:=public.read_incident_core(p_org,p_actor,p_id,p_before,p_before_id);
  SELECT jsonb_build_object('category',category_snapshot,'subcategory',subcategory_snapshot,'received_at',received_at) INTO snapshot
   FROM public.incident_catalog_selections WHERE org_id=p_org AND incident_id=p_id;
  RETURN jsonb_set(result,'{incident}',(result->'incident')||jsonb_build_object('catalog_selection',snapshot));
 END IF;
 manager:=public.incident_actor_role(p_org,p_actor) IN ('owner','admin');
 -- Both sort components descend, matching the exclusive tuple cursor even for ties.
 SELECT coalesce(jsonb_agg(to_jsonb(i)||jsonb_build_object('catalog_selection',CASE WHEN s.incident_id IS NULL THEN NULL ELSE
  jsonb_build_object('category',s.category_snapshot,'subcategory',s.subcategory_snapshot,'received_at',s.received_at) END)
  ORDER BY i.received_at DESC,i.id DESC),'[]'::jsonb)
 INTO rows FROM (
  SELECT * FROM public.incidents WHERE org_id=p_org AND (manager OR author_id=p_actor)
   AND (p_before IS NULL OR (received_at,id)<(p_before,p_before_id)) ORDER BY received_at DESC,id DESC LIMIT 100
 ) i LEFT JOIN public.incident_catalog_selections s ON s.org_id=p_org AND s.incident_id=i.id;
 RETURN jsonb_build_object('items',rows,'enabled',coalesce((SELECT enabled FROM public.org_incident_settings WHERE org_id=p_org),false),'manager',manager);
END $$;
REVOKE ALL ON FUNCTION public.read_incident_with_catalog(uuid,uuid,uuid,timestamptz,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_incident_with_catalog(uuid,uuid,uuid,timestamptz,uuid) TO service_role;
COMMIT;
