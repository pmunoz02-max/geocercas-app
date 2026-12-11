-- REVIEW ONLY. Read-only RPC, Preview mujwsfhkocsuuahlrssn.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
CREATE FUNCTION public.read_geofence_reference_history(p_org uuid,p_actor uuid,p_geofence uuid DEFAULT NULL,p_at timestamptz DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET timezone='UTC' SET statement_timeout='10s' AS $$
DECLARE activation operation_geofence_reference_private.activation%ROWTYPE;
 v public.operation_geofence_reference_versions%ROWTYPE;first_at timestamptz;next_at timestamptz;catalog jsonb;result jsonb;state text;reason text;n integer;
BEGIN
 IF coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb->>'role' IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_org IS NULL OR p_actor IS NULL OR NOT EXISTS(SELECT 1 FROM public.organizations WHERE id=p_org AND active IS DISTINCT FROM false AND NOT suspended)
 OR NOT EXISTS(SELECT 1 FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND is_active AND role IN ('owner','admin'))
 OR NOT EXISTS(SELECT 1 FROM public.memberships WHERE org_id=p_org AND user_id=p_actor AND revoked_at IS NULL AND role::text IN ('owner','admin')) THEN
  RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';
 END IF;
 IF (p_geofence IS NULL)<>(p_at IS NULL) OR (p_at IS NOT NULL AND (NOT isfinite(p_at) OR p_at>statement_timestamp())) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 SELECT * INTO activation FROM operation_geofence_reference_private.activation WHERE singleton;
 IF NOT FOUND THEN RAISE EXCEPTION 'history_not_ready' USING ERRCODE='55000'; END IF;
 result:=jsonb_build_object('schema_version',1,'kind','geofence_reference_observation_history','org_id',p_org,'snapshot_at',statement_timestamp(),
  'activation',jsonb_build_object('activated_at',activation.activated_at,'stopped_at',activation.stopped_at));
 IF p_geofence IS NULL THEN
  SELECT count(*) INTO n FROM (SELECT DISTINCT geofence_id FROM public.operation_geofence_reference_versions WHERE org_id=p_org LIMIT 2001) x;
  IF n>2000 THEN RAISE EXCEPTION 'coverage_setup_too_large' USING ERRCODE='54000'; END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',h.geofence_id,'source_geocerca_id',h.source_geocerca_id,'source_created_at',h.source_created_at,'last_event',h.event_kind,'latest_version',h.version,'first_observed_at',f.observed_at,'last_observed_at',h.observed_at) ORDER BY h.geofence_id),'[]'::jsonb)
  INTO catalog FROM (SELECT DISTINCT ON (geofence_id) * FROM public.operation_geofence_reference_versions WHERE org_id=p_org ORDER BY geofence_id,version DESC) h
  JOIN public.operation_geofence_reference_versions f ON f.org_id=h.org_id AND f.geofence_id=h.geofence_id AND f.version=1;
  result:=result||jsonb_build_object('catalog',catalog);
 ELSE
  SELECT observed_at INTO first_at FROM public.operation_geofence_reference_versions WHERE org_id=p_org AND geofence_id=p_geofence AND version=1;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
  SELECT * INTO v FROM public.operation_geofence_reference_versions WHERE org_id=p_org AND geofence_id=p_geofence AND observed_at<=p_at ORDER BY version DESC LIMIT 1;
  IF p_at<first_at OR v.id IS NULL THEN state:='unknown';reason:='before_first_observation';
  ELSIF activation.stopped_at IS NOT NULL AND p_at>=activation.stopped_at THEN state:='unknown';reason:='capture_stopped';
  ELSIF v.event_kind='deleted' THEN state:='deleted';
  ELSE state:='known'; END IF;
  IF v.id IS NOT NULL THEN SELECT observed_at INTO next_at FROM public.operation_geofence_reference_versions WHERE org_id=p_org AND geofence_id=p_geofence AND version=v.version+1; END IF;
  -- Server observation boundaries, not effective task time or reconstructed GPS attribution.
  result:=result||jsonb_build_object('geofence_id',p_geofence,'requested_at',p_at,'state',state,'unknown_reason',reason,'first_observed_at',first_at,
   'version',CASE WHEN state='unknown' THEN NULL ELSE jsonb_build_object('id',v.id,'number',v.version,'event_kind',v.event_kind,'observed_at',v.observed_at,'next_observed_at',next_at,'content_sha256',v.content_sha256,'data',jsonb_build_object('source_geocerca_id',v.source_geocerca_id,'source_created_at',v.source_created_at)) END);
 END IF;
 IF octet_length(result::text)>2500000 THEN RAISE EXCEPTION 'coverage_response_too_large' USING ERRCODE='54000'; END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.read_geofence_reference_history(uuid,uuid,uuid,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_geofence_reference_history(uuid,uuid,uuid,timestamptz) TO service_role;


-- A single STABLE statement composes saved observations. No source tables or GPS are consulted.
CREATE FUNCTION public.read_assignment_observed_context(p_org uuid,p_actor uuid,p_assignment uuid,p_at timestamptz) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET timezone='UTC' SET statement_timeout='10s' AS $$
DECLARE a jsonb;refs jsonb;ref jsonb;geom jsonb;result jsonb;candidates jsonb:='[]';
 activation operation_geofence_reference_private.activation%ROWTYPE;
 direct_id uuid;source_id uuid;ids uuid[]:=ARRAY[]::uuid[];source_ids uuid[]:=ARRAY[]::uuid[];
 fence uuid;scanned integer:=0;unknown_count integer:=0;n integer;required boolean:=false;ref_state text:='not_required';ref_reason text;state text;partial boolean:=false;
BEGIN
 IF p_assignment IS NULL OR p_at IS NULL THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 -- Existing reader checks the service claim, active organization and BOTH administrative memberships.
 a:=public.read_assignment_history(p_org,p_actor,p_assignment,p_at);
 IF a->>'state'='unknown' THEN state:='assignment_unknown';
 ELSIF a->>'state'='deleted' THEN state:='assignment_deleted';
 ELSE
  direct_id:=(a#>>'{version,data,geofence_id}')::uuid;source_id:=(a#>>'{version,data,geocerca_id}')::uuid;
  IF direct_id IS NOT NULL THEN ids:=array_append(ids,direct_id); END IF;
  required:=source_id IS NOT NULL;
  IF required THEN
   SELECT * INTO activation FROM operation_geofence_reference_private.activation WHERE singleton;
   IF NOT FOUND THEN RAISE EXCEPTION 'history_not_ready' USING ERRCODE='55000'; END IF;
   ref_state:='known';
   IF p_at<activation.activated_at THEN ref_state:='unknown';ref_reason:='before_reference_activation';
   ELSIF activation.stopped_at IS NOT NULL AND p_at>=activation.stopped_at THEN ref_state:='unknown';ref_reason:='reference_capture_stopped';
   ELSE
    SELECT count(*) INTO n FROM (SELECT geofence_id FROM public.operation_geofence_versions WHERE org_id=p_org UNION SELECT geofence_id FROM public.operation_geofence_reference_versions WHERE org_id=p_org) u;
    IF n>2000 THEN RAISE EXCEPTION 'coverage_setup_too_large' USING ERRCODE='54000'; END IF;
    FOR fence IN SELECT geofence_id FROM public.operation_geofence_versions WHERE org_id=p_org UNION SELECT geofence_id FROM public.operation_geofence_reference_versions WHERE org_id=p_org ORDER BY 1 LOOP
     scanned:=scanned+1;ref:=NULL;
     BEGIN ref:=public.read_geofence_reference_history(p_org,p_actor,fence,p_at); EXCEPTION WHEN no_data_found THEN NULL; END;
     IF ref IS NULL OR ref->>'state'='unknown' THEN unknown_count:=unknown_count+1;
     ELSIF ref->>'state'='known' AND (ref#>>'{version,data,source_geocerca_id}')::uuid=source_id THEN
      source_ids:=array_append(source_ids,fence);ids:=array_append(ids,fence);
     END IF;
    END LOOP;
    IF unknown_count>0 THEN ref_state:='unknown';ref_reason:='unobserved_reference_rows'; END IF;
   END IF;
  END IF;
  partial:=ref_state='unknown';
  SELECT coalesce(array_agg(DISTINCT x ORDER BY x),ARRAY[]::uuid[]) INTO ids FROM unnest(ids) x;
  IF cardinality(ids)>32 THEN RAISE EXCEPTION 'coverage_setup_too_large' USING ERRCODE='54000'; END IF;
  FOREACH fence IN ARRAY ids LOOP
   ref:=NULL;geom:=NULL;
   IF required THEN BEGIN ref:=public.read_geofence_reference_history(p_org,p_actor,fence,p_at); EXCEPTION WHEN no_data_found THEN NULL; END; END IF;
   BEGIN geom:=public.read_geofence_history(p_org,p_actor,fence,p_at); EXCEPTION WHEN no_data_found THEN NULL; END;
   IF geom IS NULL OR geom->>'state'<>'known' THEN partial:=true; END IF;
   candidates:=candidates||jsonb_build_array(jsonb_build_object('geofence_id',fence,'via_direct',coalesce(fence=direct_id,false),'via_source',fence=ANY(source_ids),'reference',ref,'geometry',geom));
   IF octet_length(candidates::text)>2500000 THEN RAISE EXCEPTION 'coverage_response_too_large' USING ERRCODE='54000'; END IF;
  END LOOP;
  state:=CASE WHEN partial THEN 'partial' WHEN direct_id IS NULL AND source_id IS NULL THEN 'no_spatial_reference' WHEN cardinality(ids)=0 THEN 'no_candidates' ELSE 'complete' END;
 END IF;
 refs:=jsonb_build_object('required',required,'state',ref_state,'reason',ref_reason,'activation',CASE WHEN required THEN jsonb_build_object('activated_at',activation.activated_at,'stopped_at',activation.stopped_at) ELSE NULL END,'scanned',scanned,'unknown',unknown_count);
 result:=jsonb_build_object('schema_version',1,'kind','assignment_observed_context','org_id',p_org,'assignment_id',p_assignment,'requested_at',p_at,'snapshot_at',statement_timestamp(),'assignment',a,'references',refs,'candidates',candidates,'state',state);
 IF octet_length(result::text)>2500000 THEN RAISE EXCEPTION 'coverage_response_too_large' USING ERRCODE='54000'; END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.read_assignment_observed_context(uuid,uuid,uuid,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_assignment_observed_context(uuid,uuid,uuid,timestamptz) TO service_role;
COMMIT;
