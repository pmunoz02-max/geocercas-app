-- LOCAL CANDIDATE. Preview mujwsfhkocsuuahlrssn ONLY. No remote execution authorized here.
BEGIN;
SET LOCAL lock_timeout='2s'; SET LOCAL statement_timeout='30s';
DO $pre$ BEGIN
 IF current_user<>'postgres' OR current_setting('geofield.preview_project_ref',true) IS DISTINCT FROM 'mujwsfhkocsuuahlrssn' THEN RAISE EXCEPTION 'preview_operator_required'; END IF;
 IF to_regprocedure('public.authorize_tracker_capture_preview(text,jsonb)') IS NOT NULL THEN RAISE EXCEPTION 'capture_authorization_already_exists'; END IF;
 IF to_regprocedure('gps_privacy_private.assert_point(uuid,text,uuid,double precision,double precision,timestamptz,uuid)') IS NULL
 OR to_regprocedure('gps_retirement_private.check_sample(uuid,uuid,jsonb)') IS NULL
 OR to_regprocedure('gps_ingestion_private.measure_fence(public.geofences,extensions.geometry)') IS NULL
 OR public.read_geofence_write_contract()->>'authority_revision' IS DISTINCT FROM 'evolution-2d1-v1' THEN RAISE EXCEPTION 'canonical_privacy_contract_required'; END IF;
 IF EXISTS(SELECT 1 FROM gps_ingestion_private.org_policy WHERE enabled OR lifecycle_mode<>'disabled') THEN RAISE EXCEPTION 'gps_lifecycle_must_remain_off'; END IF;
END $pre$;
CREATE FUNCTION public.authorize_tracker_capture_preview(p_access_hash text,p_sample jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='5s'
AS $capture$
DECLARE s public.tracker_runtime_sessions%ROWTYPE; a public.asignaciones%ROWTYPE; f public.geofences%ROWTYPE;
 c uuid; t timestamptz; lat float8; lng float8; now_at timestamptz; until_at timestamptz;
 shape jsonb; props jsonb; dlat float8; dlng float8; radius float8; inside boolean; offline jsonb;
BEGIN
 IF current_setting('role') NOT IN ('none','postgres','service_role') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='PT403'; END IF;
 IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'capture_authorization_unavailable' USING ERRCODE='PT503'; END IF;
 IF p_access_hash IS NULL OR p_access_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'invalid_runtime_session' USING ERRCODE='PT401'; END IF;
 IF jsonb_typeof(p_sample) IS DISTINCT FROM 'object' OR octet_length(p_sample::text)>8192 THEN RAISE EXCEPTION 'invalid_capture' USING ERRCODE='PT422'; END IF;
 SELECT * INTO s FROM public.tracker_runtime_sessions WHERE access_token_hash=p_access_hash AND active IS TRUE;
 IF NOT FOUND THEN RAISE EXCEPTION 'invalid_runtime_session' USING ERRCODE='PT401'; END IF;
 -- Same lock order as receiver: org, membership, runtime, then privacy/assignment/fence.
 PERFORM 1 FROM public.organizations WHERE id=s.org_id AND active IS TRUE AND suspended IS FALSE FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='PT403'; END IF;
 PERFORM 1 FROM public.memberships WHERE org_id=s.org_id AND user_id=s.tracker_user_id AND role::text='tracker' AND revoked_at IS NULL FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='PT403'; END IF;
 PERFORM 1 FROM public.org_members WHERE org_id=s.org_id AND user_id=s.tracker_user_id AND is_active IS TRUE AND lower(role::text)='tracker' FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='PT403'; END IF;
 SELECT * INTO s FROM public.tracker_runtime_sessions WHERE id=s.id AND org_id=s.org_id AND tracker_user_id=s.tracker_user_id AND access_token_hash=p_access_hash AND active IS TRUE AND revoked_at IS NULL AND expires_at>clock_timestamp() FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'invalid_runtime_session' USING ERRCODE='PT401'; END IF;
 IF (p_sample->>'org_id')::uuid IS DISTINCT FROM s.org_id OR (p_sample->>'user_id')::uuid IS DISTINCT FROM s.tracker_user_id THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='PT403'; END IF;
 c:=(p_sample->>'client_position_id')::uuid; t:=(p_sample->>'recorded_at')::timestamptz;
 lat:=(p_sample->>'lat')::float8; lng:=(p_sample->>'lng')::float8;
 IF c IS NULL OR t IS NULL OR NOT isfinite(t) OR lat IS NULL OR lng IS NULL OR NOT(lat BETWEEN -90 AND 90 AND lng BETWEEN -180 AND 180) THEN RAISE EXCEPTION 'invalid_capture' USING ERRCODE='PT422'; END IF;
 -- Never grants fleet exterior: in addition to the common guard, require an assigned interior below.
 PERFORM 1 FROM gps_privacy_private.installation_state WHERE singleton AND block_all IS FALSE FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'capture_authorization_unavailable' USING ERRCODE='PT503'; END IF;
 PERFORM gps_privacy_private.assert_point(s.org_id,'user',s.tracker_user_id,lat,lng,t,NULL);
 PERFORM gps_retirement_private.check_sample(s.org_id,s.tracker_user_id,p_sample);
 now_at:=clock_timestamp();
 FOR a IN SELECT * FROM public.asignaciones WHERE org_id=s.org_id AND(user_id=s.tracker_user_id OR personal_id IN(SELECT id FROM public.personal WHERE org_id=s.org_id AND user_id=s.tracker_user_id)) ORDER BY id FOR SHARE LOOP
  IF a.is_deleted IS TRUE OR (nullif(trim(a.status::text),'') IS NULL AND nullif(trim(a.estado::text),'') IS NULL)
   OR(nullif(trim(a.status::text),'') IS NOT NULL AND lower(trim(a.status::text)) NOT IN('active','activa','activo','enabled','vigente'))
   OR(nullif(trim(a.estado::text),'') IS NOT NULL AND lower(trim(a.estado::text)) NOT IN('active','activa','activo','enabled','vigente'))
   OR(a.start_time IS NOT NULL AND(a.start_time>t OR a.start_time>now_at)) OR(a.end_time IS NOT NULL AND(a.end_time<t OR a.end_time<=now_at))
   OR(a.start_date IS NOT NULL AND(a.start_date>t::date OR a.start_date>now_at::date)) OR(a.end_date IS NOT NULL AND(a.end_date<t::date OR a.end_date<now_at::date)) THEN CONTINUE; END IF;
  FOR f IN SELECT * FROM public.geofences WHERE org_id=s.org_id AND active IS TRUE AND((a.geofence_id IS NOT NULL AND id=a.geofence_id) OR(a.geofence_id IS NULL AND source_geocerca_id=a.geocerca_id)) ORDER BY id FOR SHARE LOOP
   SELECT m.inside INTO inside FROM gps_ingestion_private.measure_fence(f,extensions.ST_SetSRID(extensions.ST_MakePoint(lng,lat),4326)) m;
   IF inside IS DISTINCT FROM true THEN CONTINUE; END IF;
   dlat:=f.lat;dlng:=f.lng;radius:=f.radius_m;
   props:=CASE WHEN f.geojson->>'type'='Feature' THEN f.geojson->'properties' WHEN f.geojson->>'type'='FeatureCollection' AND jsonb_array_length(f.geojson->'features')=1 THEN f.geojson->'features'->0->'properties' ELSE NULL END;
   IF props->>'shape'='circle' THEN dlat:=(props->'center'->>'lat')::float8;dlng:=(props->'center'->>'lng')::float8;radius:=(props->>'radius_m')::float8; END IF;
   IF dlat IS NOT NULL AND dlng IS NOT NULL AND radius>0 THEN
    -- An unsupported circle MUST NOT fall back to its polygon approximation.
    shape:=CASE WHEN dlat BETWEEN -90 AND 90 AND dlng BETWEEN -180 AND 180 AND radius BETWEEN 0.001 AND 999999.999
     THEN jsonb_build_object('type','Circle','lat',dlat,'lng',dlng,'radius_m',radius) ELSE NULL END;
   ELSIF f.geom IS NOT NULL AND extensions.ST_IsValid(f.geom) AND extensions.ST_SRID(f.geom)=4326 AND extensions.ST_NPoints(f.geom)<=4096 AND extensions.ST_GeometryType(f.geom) IN('ST_Polygon','ST_MultiPolygon')
    AND extensions.ST_NumGeometries(f.geom)<=16 AND extensions.ST_XMax(f.geom::extensions.box3d)-extensions.ST_XMin(f.geom::extensions.box3d)<=180
    AND NOT EXISTS(SELECT 1 FROM extensions.ST_Dump(f.geom) d WHERE extensions.ST_NumInteriorRings(d.geom)>63) THEN
    shape:=extensions.ST_AsGeoJSON(f.geom,15,0)::jsonb;
   ELSE shape:=NULL; END IF;
   until_at:=least(now_at+interval '5 minutes',s.expires_at,coalesce(a.end_time,'infinity'::timestamptz),coalesce((a.end_date+1)::timestamptz,'infinity'::timestamptz));
   IF until_at<=now_at+interval '1 millisecond' THEN CONTINUE; END IF;
   -- Oversized/unsupported offline geometry does not weaken the online one-capture authorization.
   IF shape IS NOT NULL AND octet_length(shape::text)<=48000 AND until_at>now_at THEN
    offline:=jsonb_build_object('schema_version',1,'kind','gps_territorial_lease','org_id',s.org_id,'user_id',s.tracker_user_id,
     'runtime_session_id',s.id,'geofence_id',f.id,'assignment_id',a.id,
     'geometry_revision',encode(sha256(convert_to(to_jsonb(f)::text,'UTF8')),'hex'),
     'assignment_revision',encode(sha256(convert_to(to_jsonb(a)::text,'UTF8')),'hex'),
     'issued_at_ms',floor(extract(epoch FROM now_at)*1000)::bigint,'expires_at_ms',floor(extract(epoch FROM until_at)*1000)::bigint,
     'max_age_ms',floor(extract(epoch FROM until_at-now_at)*1000)::integer,'geometry',shape);
   END IF;
   RETURN jsonb_build_object('schema_version',1,'kind','gps_capture_authorization','ok',true,'stored',false,
    'org_id',s.org_id,'user_id',s.tracker_user_id,'client_position_id',p_sample->>'client_position_id','recorded_at',p_sample->>'recorded_at',
    'decision','inside','reason',NULL,'valid_for_ms',least(5000,floor(extract(epoch FROM until_at-now_at)*1000)::integer),'offline_lease',offline);
  END LOOP;
 END LOOP;
 RAISE EXCEPTION 'gps_privacy_restricted' USING ERRCODE='PT422';
EXCEPTION WHEN insufficient_privilege THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='PT403';
 WHEN invalid_text_representation OR datetime_field_overflow OR invalid_datetime_format OR numeric_value_out_of_range THEN RAISE EXCEPTION 'invalid_capture' USING ERRCODE='PT422';
END $capture$;
ALTER FUNCTION public.authorize_tracker_capture_preview(text,jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.authorize_tracker_capture_preview(text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.authorize_tracker_capture_preview(text,jsonb) TO postgres,service_role;
COMMIT;
