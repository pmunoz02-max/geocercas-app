-- REVIEW ONLY. Preview mujwsfhkocsuuahlrssn. No source/history writes or GPS-route replacement.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
CREATE FUNCTION public.read_gps_observed_attribution(p_org uuid,p_actor uuid,p_position uuid,p_max_accuracy integer DEFAULT 50) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET timezone='UTC' SET statement_timeout='10s' AS $$
DECLARE p public.tracker_positions%ROWTYPE;catalog jsonb;a jsonb;ctx jsonb;c jsonb;matches jsonb:='[]';result jsonb;g public.operation_geofence_versions%ROWTYPE;
 assignment uuid;scanned integer:=0;unknown_assignments integer:=0;unknown_contexts integer:=0;eligible integer:=0;candidate_count integer:=0;
 state text;reason text;data jsonb;user_match boolean;period_match boolean;contains_point boolean;
BEGIN
 -- Validate service claim/current administrative memberships before revealing a position.
 IF coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb->>'role' IS DISTINCT FROM 'service_role'
 OR p_org IS NULL OR p_actor IS NULL
 OR NOT EXISTS(SELECT 1 FROM public.organizations WHERE id=p_org AND active IS DISTINCT FROM false AND NOT suspended)
 OR NOT EXISTS(SELECT 1 FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND is_active AND role IN ('owner','admin'))
 OR NOT EXISTS(SELECT 1 FROM public.memberships WHERE org_id=p_org AND user_id=p_actor AND revoked_at IS NULL AND role::text IN ('owner','admin')) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_position IS NULL OR p_max_accuracy IS NULL OR p_max_accuracy<1 OR p_max_accuracy>1000 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 SELECT * INTO p FROM public.tracker_positions WHERE id=p_position AND org_id=p_org;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
 -- Recorded time is a device declaration, never a certified observation/work time.
 IF p.created_at IS NULL THEN reason:='missing_receipt';
 ELSIF NOT isfinite(p.created_at) OR p.created_at>statement_timestamp() THEN reason:='invalid_receipt';
 ELSIF p.recorded_at IS NULL OR NOT isfinite(p.recorded_at) OR p.recorded_at>statement_timestamp() THEN reason:='invalid_declared_time';
 ELSIF p.user_id IS NULL THEN reason:='missing_user';
 ELSIF p.lat IS NULL OR p.lng IS NULL OR NOT(p.lat BETWEEN -90 AND 90) OR NOT(p.lng BETWEEN -180 AND 180) THEN reason:='invalid_coordinates';
 ELSIF p.is_mock IS TRUE OR coalesce(p.source,'') ~* '^(simulation|simulated|demo)([_: -]|$)' THEN reason:='simulated';
 ELSIF p.accuracy IS NULL OR NOT(p.accuracy BETWEEN 0 AND p_max_accuracy) THEN reason:='accuracy_excluded';
 END IF;
 IF reason IS NOT NULL THEN state:='excluded';
 ELSE
  catalog:=public.read_assignment_history(p_org,p_actor,NULL,NULL);
  FOR assignment IN SELECT (v->>'id')::uuid FROM jsonb_array_elements(catalog->'catalog') v ORDER BY v->>'id' LOOP
   scanned:=scanned+1;a:=public.read_assignment_history(p_org,p_actor,assignment,p.recorded_at);
   IF a->>'state'='unknown' THEN unknown_assignments:=unknown_assignments+1;CONTINUE; END IF;
   IF a->>'state'='deleted' THEN CONTINUE; END IF;
   data:=a#>'{version,data}';
   user_match:=coalesce((data->>'user_id')::uuid=p.user_id,false) OR coalesce((data->>'personal_user_id')::uuid=p.user_id,false);
   IF NOT user_match OR coalesce((data->>'is_deleted')::boolean,false)
    OR lower(coalesce(data->>'source_status',data->>'source_estado','active')) NOT IN ('active','activa','activo','enabled','vigente') THEN CONTINUE; END IF;
   period_match:=(data->>'start_time' IS NULL OR p.recorded_at>=(data->>'start_time')::timestamptz)
    AND (data->>'end_time' IS NULL OR p.recorded_at<=(data->>'end_time')::timestamptz)
    AND (data->>'start_date' IS NULL OR (p.recorded_at AT TIME ZONE 'UTC')::date>=(data->>'start_date')::date)
    AND (data->>'end_date' IS NULL OR (p.recorded_at AT TIME ZONE 'UTC')::date<=(data->>'end_date')::date);
   IF NOT period_match THEN CONTINUE; END IF;
   eligible:=eligible+1;ctx:=public.read_assignment_observed_context(p_org,p_actor,assignment,p.recorded_at);
   IF ctx->>'state'='partial' THEN unknown_contexts:=unknown_contexts+1; END IF;
   FOR c IN SELECT v FROM jsonb_array_elements(ctx->'candidates') v LOOP
    candidate_count:=candidate_count+1;
    IF candidate_count>128 THEN RAISE EXCEPTION 'coverage_setup_too_large' USING ERRCODE='54000'; END IF;
    IF c#>>'{geometry,state}' IS DISTINCT FROM 'known' THEN CONTINUE; END IF;
    SELECT * INTO g FROM public.operation_geofence_versions WHERE id=(c#>>'{geometry,version,id}')::uuid AND org_id=p_org AND geofence_id=(c->>'geofence_id')::uuid;
    IF NOT FOUND OR g.geom IS NULL THEN RAISE EXCEPTION 'coverage_incomplete' USING ERRCODE='55000'; END IF;
    -- Historical geometry only. Boundary points are included. No current geofence lookup.
    contains_point:=extensions.ST_Covers(g.geom,extensions.ST_SetSRID(extensions.ST_MakePoint(p.lng,p.lat),4326));
    IF contains_point IS NULL THEN RAISE EXCEPTION 'coverage_incomplete' USING ERRCODE='55000'; END IF;
    IF contains_point THEN
     matches:=matches||jsonb_build_array(jsonb_build_object('assignment_id',assignment,'assignment_version_id',a#>>'{version,id}','assignment_version',(a#>>'{version,number}')::bigint,
      'activity_id',data->'activity_id','activity_name',data->'activity_name','geofence_id',g.geofence_id,'geometry_version_id',g.id,'geometry_version',g.version,'geometry_sha256',g.geometry_sha256,'geometry_active',g.active,
      'reference_version_id',c#>>'{reference,version,id}','via_direct',(c->>'via_direct')::boolean,'via_source',(c->>'via_source')::boolean));
    END IF;
   END LOOP;
  END LOOP;
  -- Never choose a winner while an unobserved assignment/bridge/geometry could change the answer.
  IF unknown_assignments>0 OR unknown_contexts>0 THEN state:='unknown';reason:='incomplete_history';
  ELSIF jsonb_array_length(matches)=0 THEN state:='unmatched';reason:='no_observed_spatial_match';
  ELSIF jsonb_array_length(matches)>1 THEN state:='ambiguous';reason:='multiple_observed_matches';
  ELSE state:='resolved'; END IF;
 END IF;
 result:=jsonb_build_object('schema_version',1,'policy_version',1,'kind','gps_observed_attribution','org_id',p_org,'snapshot_at',statement_timestamp(),
  'time_basis','declared_recorded_at_unverified','position_sha256',encode(sha256(convert_to(to_jsonb(p)::text,'UTF8')),'hex'),'max_accuracy_m',p_max_accuracy,'state',state,'reason',reason,
  'position',jsonb_build_object('id',p.id,'user_id',p.user_id,'personal_id',p.personal_id,'declared_assignment_id',p.asignacion_id,
   'recorded_at',CASE WHEN isfinite(p.recorded_at) THEN p.recorded_at ELSE NULL END,'received_at',CASE WHEN isfinite(p.created_at) THEN p.created_at ELSE NULL END,
   'accuracy_m',CASE WHEN p.accuracy BETWEEN 0 AND 1000000 THEN p.accuracy ELSE NULL END,'mock_state_unknown',p.is_mock IS NULL),
  'scanned_assignments',scanned,'unknown_assignments',unknown_assignments,'eligible_assignments',eligible,'unknown_contexts',unknown_contexts,'inspected_geometries',candidate_count,'matches',matches);
 IF octet_length(result::text)>2500000 THEN RAISE EXCEPTION 'coverage_response_too_large' USING ERRCODE='54000'; END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.read_gps_observed_attribution(uuid,uuid,uuid,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_gps_observed_attribution(uuid,uuid,uuid,integer) TO service_role;
COMMIT;
