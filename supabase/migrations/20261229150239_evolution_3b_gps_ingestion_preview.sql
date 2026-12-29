-- Evolution 3B. LOCAL PROPOSAL ONLY. Never installed by this task.
-- Runtime must target Preview mujwsfhkocsuuahlrssn; enablement is separate.
BEGIN;
DO $pre$ BEGIN
 IF to_regclass('public.tracker_positions') IS NULL OR to_regclass('public.tracker_runtime_sessions') IS NULL
 OR to_regclass('public.tracker_geofence_events') IS NULL
 OR to_regprocedure('public.read_geofence_write_contract()') IS NULL
 THEN RAISE EXCEPTION 'gps_prerequisites_missing';END IF;
 IF (public.read_geofence_write_contract()->>'ready')::boolean IS DISTINCT FROM true THEN RAISE EXCEPTION 'geofence_contract_unavailable';END IF;
 IF EXISTS(SELECT 1 FROM (VALUES
 ('tracker_positions','id'),('tracker_positions','org_id'),('tracker_positions','user_id'),('tracker_positions','lat'),('tracker_positions','lng'),('tracker_positions','accuracy'),('tracker_positions','speed'),('tracker_positions','heading'),('tracker_positions','recorded_at'),('tracker_positions','created_at'),('tracker_positions','source'),('tracker_positions','client_position_id'),
 ('tracker_runtime_sessions','access_token_hash'),('tracker_runtime_sessions','revoked_at'),('tracker_runtime_sessions','expires_at'),('tracker_runtime_sessions','tracker_user_id'),
 ('asignaciones','user_id'),('asignaciones','personal_id'),('asignaciones','status'),('asignaciones','estado'),('asignaciones','is_deleted'),('asignaciones','start_time'),('asignaciones','end_time'),('asignaciones','start_date'),('asignaciones','end_date'),('asignaciones','geocerca_id'),('asignaciones','geofence_id'),
 ('tracker_geofence_events','geocerca_id'),('tracker_geofence_events','geocerca_nombre'),('geofences','geom'),('geofences','source_geocerca_id')) required(tab,col)
 WHERE NOT EXISTS(SELECT 1 FROM information_schema.columns c WHERE c.table_schema='public' AND c.table_name=required.tab AND c.column_name=required.col)) THEN RAISE EXCEPTION 'gps_schema_contract_mismatch';END IF;
 IF to_regnamespace('gps_ingestion_private') IS NOT NULL THEN RAISE EXCEPTION 'gps_ingestion_already_installed';END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_index WHERE indrelid='public.tracker_positions'::regclass AND indisunique AND pg_get_indexdef(indexrelid) LIKE '%(org_id, user_id, client_position_id)%') THEN RAISE EXCEPTION 'gps_identity_index_missing';END IF;
END $pre$;
CREATE SCHEMA gps_ingestion_private AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA gps_ingestion_private FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE gps_ingestion_private.org_policy(
 org_id uuid PRIMARY KEY REFERENCES public.organizations(id),enabled boolean NOT NULL DEFAULT false,
 capture_mode text NOT NULL DEFAULT 'full_route' CHECK(capture_mode IN ('full_route','inside_only')),
 confirmations integer NOT NULL DEFAULT 2 CHECK(confirmations BETWEEN 1 AND 100),
 dwell_seconds integer NOT NULL DEFAULT 0 CHECK(dwell_seconds BETWEEN 0 AND 86400));
CREATE TABLE gps_ingestion_private.tracker_policy(
 org_id uuid NOT NULL REFERENCES gps_ingestion_private.org_policy(org_id),user_id uuid NOT NULL,
 profile text NOT NULL CHECK(profile IN ('worker','machinery','fleet','custom')),
 confirmations integer NOT NULL CHECK(confirmations BETWEEN 1 AND 100),
 dwell_seconds integer NOT NULL CHECK(dwell_seconds BETWEEN 0 AND 86400),PRIMARY KEY(org_id,user_id));
CREATE TABLE gps_ingestion_private.receipts(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),org_id uuid NOT NULL,user_id uuid NOT NULL,
 request_key text NOT NULL,raw_payload jsonb NOT NULL,position_id uuid NOT NULL REFERENCES public.tracker_positions(id),
 response jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(org_id,user_id,request_key));
CREATE TABLE gps_ingestion_private.cursor_state(
 org_id uuid NOT NULL,user_id uuid NOT NULL,last_at timestamptz,PRIMARY KEY(org_id,user_id));
CREATE TABLE gps_ingestion_private.fence_state(
 org_id uuid NOT NULL,user_id uuid NOT NULL,geofence_id uuid NOT NULL REFERENCES public.geofences(id),
 context_hash text NOT NULL,stable_inside boolean,pending_inside boolean,pending_since timestamptz,
 pending_count integer NOT NULL DEFAULT 0,last_at timestamptz NOT NULL,PRIMARY KEY(org_id,user_id,geofence_id));
ALTER TABLE public.tracker_geofence_events ADD COLUMN gps_receipt_id uuid REFERENCES gps_ingestion_private.receipts(id),
 ADD COLUMN gps_position_id uuid REFERENCES public.tracker_positions(id),ADD COLUMN gps_recorded_at timestamptz,
 ADD COLUMN gps_rule text,ADD COLUMN gps_context_hash text;
CREATE UNIQUE INDEX gps_event_receipt_fence_type_uq ON public.tracker_geofence_events(gps_receipt_id,geocerca_id,event_type) WHERE gps_receipt_id IS NOT NULL;
DO $secure$ DECLARE t text;BEGIN
 FOREACH t IN ARRAY ARRAY['org_policy','tracker_policy','receipts','cursor_state','fence_state'] LOOP
 EXECUTE format('ALTER TABLE gps_ingestion_private.%I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('ALTER TABLE gps_ingestion_private.%I FORCE ROW LEVEL SECURITY',t);
 EXECUTE format('REVOKE ALL ON TABLE gps_ingestion_private.%I FROM PUBLIC,anon,authenticated,service_role',t);
 END LOOP;
END $secure$;
CREATE FUNCTION gps_ingestion_private.measure_fence(f public.geofences,point extensions.geometry)
RETURNS TABLE(inside boolean,boundary_m double precision) LANGUAGE plpgsql STABLE SET search_path='' AS $measure$
DECLARE props jsonb;dlat float8;dlng float8;radius float8;center extensions.geometry;
BEGIN
 dlat:=f.lat;dlng:=f.lng;radius:=f.radius_m;
 props:=CASE WHEN f.geojson->>'type'='Feature' THEN f.geojson->'properties' WHEN f.geojson->>'type'='FeatureCollection' AND jsonb_array_length(f.geojson->'features')=1 THEN f.geojson->'features'->0->'properties' ELSE NULL END;
 IF props->>'shape'='circle' THEN dlat:=(props->'center'->>'lat')::float8;dlng:=(props->'center'->>'lng')::float8;radius:=(props->>'radius_m')::float8;END IF;
 IF dlat IS NOT NULL AND dlng IS NOT NULL AND radius>0 THEN
  center:=extensions.ST_SetSRID(extensions.ST_MakePoint(dlng,dlat),4326);
  inside:=extensions.ST_DWithin(center::extensions.geography,point::extensions.geography,radius);
  boundary_m:=abs(extensions.ST_Distance(center::extensions.geography,point::extensions.geography)-radius);
 ELSE
  inside:=extensions.ST_Covers(f.geom,point);
  boundary_m:=extensions.ST_Distance(point::extensions.geography,extensions.ST_Boundary(f.geom)::extensions.geography);
 END IF;
 RETURN NEXT;
END $measure$;
REVOKE ALL ON FUNCTION gps_ingestion_private.measure_fence(public.geofences,extensions.geometry) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.ingest_tracker_observation_preview(p_access_hash text,p_sample jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s'
AS $ingest$
<<gps_ingest>>
DECLARE s public.tracker_runtime_sessions%ROWTYPE; policy gps_ingestion_private.org_policy%ROWTYPE;
 previous gps_ingestion_private.receipts%ROWTYPE; f public.geofences%ROWTYPE; st gps_ingestion_private.fence_state%ROWTYPE;
 at_text text; at_time timestamptz; lat float8;lng float8;acc float8;sp float8;hd float8;client_id uuid;
 key text;pos_id uuid;receipt_id uuid:=gen_random_uuid();reply jsonb;now_at timestamptz:=statement_timestamp();
 watermark timestamptz;inside boolean;uncertain boolean;point extensions.geometry;boundary_m float8; center extensions.geometry;
 cnt integer;dwell integer;context text;props jsonb; assignment_ids uuid[];fence_ids uuid[];eid uuid;
 events integer:=0;has_inside boolean:=false;fresh boolean;ev text;dlat float8;dlng float8;radius float8;
BEGIN
 IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'read_committed_required' USING ERRCODE='PT409';END IF;
 IF p_access_hash IS NULL OR p_access_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'invalid_runtime_session' USING ERRCODE='PT401';END IF;
 IF jsonb_typeof(p_sample) IS DISTINCT FROM 'object' OR octet_length(p_sample::text)>65536 THEN RAISE EXCEPTION 'invalid_gps_sample' USING ERRCODE='22023';END IF;
 SELECT * INTO s FROM public.tracker_runtime_sessions WHERE access_token_hash=p_access_hash AND active IS TRUE;
 IF NOT FOUND THEN RAISE EXCEPTION 'invalid_runtime_session' USING ERRCODE='PT401';END IF;
 -- Same lock order for every request: organization, membership, runtime, cursor.
 PERFORM 1 FROM public.organizations WHERE id=s.org_id AND active IS TRUE AND suspended IS FALSE FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='PT403';END IF;
 PERFORM 1 FROM public.memberships WHERE org_id=s.org_id AND user_id=s.tracker_user_id AND role::text='tracker' AND revoked_at IS NULL FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='PT403';END IF;
 SELECT * INTO s FROM public.tracker_runtime_sessions WHERE id=s.id AND active IS TRUE AND revoked_at IS NULL AND expires_at>clock_timestamp() FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'invalid_runtime_session' USING ERRCODE='PT401';END IF;
 SELECT * INTO policy FROM gps_ingestion_private.org_policy WHERE org_id=s.org_id AND enabled IS TRUE FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'gps_ingestion_disabled' USING ERRCODE='PT503';END IF;
 IF (p_sample->>'org_id' IS NOT NULL AND (p_sample->>'org_id')::uuid<>s.org_id)
 OR (p_sample->>'user_id' IS NOT NULL AND (p_sample->>'user_id')::uuid<>s.tracker_user_id) THEN RAISE EXCEPTION 'session_identity_mismatch' USING ERRCODE='PT409';END IF;
 IF coalesce(jsonb_typeof(coalesce(p_sample->'lat',p_sample->'latitude')) IN ('number','string'),false) IS NOT TRUE OR coalesce(jsonb_typeof(coalesce(p_sample->'lng',p_sample->'longitude')) IN ('number','string'),false) IS NOT TRUE THEN RAISE EXCEPTION 'invalid_coordinates' USING ERRCODE='22023';END IF;
 lat:=coalesce(p_sample->>'lat',p_sample->>'latitude')::float8;lng:=coalesce(p_sample->>'lng',p_sample->>'longitude')::float8;
 IF NOT(lat BETWEEN -90 AND 90 AND lng BETWEEN -180 AND 180) THEN RAISE EXCEPTION 'invalid_coordinates' USING ERRCODE='22023';END IF;
 acc:=(p_sample->>'accuracy')::float8;sp:=(p_sample->>'speed')::float8;hd:=(p_sample->>'heading')::float8;
 IF acc<0 OR acc='NaN'::float8 OR acc='Infinity'::float8 OR sp<0 OR sp='NaN'::float8 OR sp='Infinity'::float8 OR NOT(hd>=0 AND hd<360) THEN RAISE EXCEPTION 'invalid_telemetry' USING ERRCODE='22023';END IF;
 at_text:=coalesce(p_sample->>'recorded_at',p_sample->>'recordedAt',p_sample->>'timestamp',p_sample->>'at');
 IF at_text IS NULL THEN RAISE EXCEPTION 'stable_capture_time_required' USING ERRCODE='22023';END IF;
 IF length(at_text)>80 OR at_text !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$' THEN RAISE EXCEPTION 'invalid_recorded_at' USING ERRCODE='22023';END IF;
 at_time:=at_text::timestamptz;client_id:=(p_sample->>'client_position_id')::uuid;
 key:=CASE WHEN client_id IS NOT NULL THEN 'uuid:'||client_id::text ELSE 'legacy:'||encode(sha256(convert_to(p_sample::text,'UTF8')),'hex') END;
 INSERT INTO gps_ingestion_private.cursor_state(org_id,user_id) VALUES(s.org_id,s.tracker_user_id) ON CONFLICT DO NOTHING;
 SELECT last_at INTO watermark FROM gps_ingestion_private.cursor_state WHERE org_id=s.org_id AND user_id=s.tracker_user_id FOR UPDATE;
 SELECT * INTO previous FROM gps_ingestion_private.receipts WHERE org_id=s.org_id AND user_id=s.tracker_user_id AND request_key=key;
 IF FOUND THEN
  IF previous.raw_payload IS DISTINCT FROM p_sample THEN RAISE EXCEPTION 'position_idempotency_conflict' USING ERRCODE='PT409';END IF;
  RETURN previous.response||jsonb_build_object('duplicate',true,'events_created',0);
 END IF;
 -- Do not silently duplicate or adopt historical rows without a verifiable receipt.
 IF EXISTS(SELECT 1 FROM public.tracker_positions p WHERE p.org_id=s.org_id AND p.user_id=s.tracker_user_id AND
   ((client_id IS NOT NULL AND p.client_position_id=client_id) OR (client_id IS NULL AND p.recorded_at=at_time AND p.lat=gps_ingest.lat AND p.lng=gps_ingest.lng))) THEN
  RAISE EXCEPTION 'historical_position_unverified' USING ERRCODE='PT409';END IF;
 cnt:=policy.confirmations;dwell:=policy.dwell_seconds;
 SELECT coalesce(tp.confirmations,policy.confirmations),coalesce(tp.dwell_seconds,policy.dwell_seconds) INTO cnt,dwell
 FROM (SELECT 1) x LEFT JOIN gps_ingestion_private.tracker_policy tp ON tp.org_id=s.org_id AND tp.user_id=s.tracker_user_id;
 -- Lock only current authorized assignments. No historical reassignment is inferred.
 PERFORM 1 FROM public.asignaciones a WHERE a.org_id=s.org_id AND (a.user_id=s.tracker_user_id OR a.personal_id IN(SELECT p.id FROM public.personal p WHERE p.org_id=s.org_id AND p.user_id=s.tracker_user_id)) ORDER BY a.id FOR SHARE;
 SELECT array_agg(a.id ORDER BY a.id),array_agg(DISTINCT g.id) INTO assignment_ids,fence_ids
 FROM public.asignaciones a JOIN public.geofences g ON g.org_id=a.org_id AND (g.id=a.geofence_id OR g.source_geocerca_id=a.geocerca_id) AND g.active IS TRUE
 WHERE a.org_id=s.org_id AND (a.user_id=s.tracker_user_id OR a.personal_id IN(SELECT p.id FROM public.personal p WHERE p.org_id=s.org_id AND p.user_id=s.tracker_user_id))
 AND a.is_deleted IS DISTINCT FROM true AND coalesce(nullif(lower(trim(a.status::text)),''),nullif(lower(trim(a.estado::text)),''),'active') IN ('active','activa','activo','enabled','vigente')
 AND (a.start_time IS NULL OR a.start_time<=now_at) AND (a.end_time IS NULL OR a.end_time>=now_at)
 AND (a.start_date IS NULL OR a.start_date<=(now_at AT TIME ZONE 'UTC')::date) AND (a.end_date IS NULL OR a.end_date>=(now_at AT TIME ZONE 'UTC')::date);
 IF cardinality(fence_ids)>1000 THEN RAISE EXCEPTION 'gps_candidate_limit' USING ERRCODE='PT503';END IF;
 point:=extensions.ST_SetSRID(extensions.ST_MakePoint(lng,lat),4326);
 -- Inside-only remains an explicit per-org choice; full_route stores outside samples.
 IF policy.capture_mode='inside_only' THEN
  SELECT EXISTS(SELECT 1 FROM public.geofences g WHERE g.id=ANY(fence_ids) AND g.org_id=s.org_id AND EXISTS(SELECT 1 FROM gps_ingestion_private.measure_fence(g,point) m WHERE m.inside IS TRUE)) INTO has_inside;
  IF NOT has_inside THEN RETURN jsonb_build_object('ok',true,'stored',false,'reason','outside_assigned_geofence');END IF;
 END IF;
 INSERT INTO public.tracker_positions(org_id,user_id,lat,lng,accuracy,speed,heading,recorded_at,source,created_at,client_position_id)
 VALUES(s.org_id,s.tracker_user_id,lat,lng,acc,sp,hd,at_time,coalesce(p_sample->>'source','tracker-native-android'),now_at,client_id) RETURNING id INTO pos_id;
 fresh:=(watermark IS NULL OR at_time>watermark) AND at_time<=now_at;
 reply:=jsonb_build_object('schema_version',1,'kind','tracker_ingest_receipt','ok',true,'stored',true,'duplicate',false,'receipt_id',receipt_id,'position_id',pos_id,'org_id',s.org_id,'user_id',s.tracker_user_id,'recorded_at',at_text,'idempotency',CASE WHEN client_id IS NULL THEN 'legacy_exact_payload' ELSE 'client_uuid' END,'evaluation',CASE WHEN at_time>now_at THEN 'future_time_unverified' WHEN fresh THEN 'processing_time_context' ELSE 'late_or_equal_time' END);
 INSERT INTO gps_ingestion_private.receipts(id,org_id,user_id,request_key,raw_payload,position_id,response) VALUES(receipt_id,s.org_id,s.tracker_user_id,key,p_sample,pos_id,reply);
 IF fresh THEN
 FOR f IN SELECT * FROM public.geofences WHERE org_id=s.org_id AND id=ANY(fence_ids) ORDER BY id FOR SHARE LOOP
  SELECT m.inside,m.boundary_m INTO inside,boundary_m FROM gps_ingestion_private.measure_fence(f,point) m;
  uncertain:=acc IS NULL OR boundary_m<=acc OR coalesce((p_sample->>'is_mock')::boolean,false) OR coalesce(p_sample->>'source','')~*'^(simulation|simulated|demo)([_: -]|$)';
  context:=encode(sha256(convert_to(jsonb_build_array(f.id,f.geom::text,f.geojson,f.lat,f.lng,f.radius_m,f.active,assignment_ids,cnt,dwell)::text,'UTF8')),'hex');
  SELECT * INTO st FROM gps_ingestion_private.fence_state WHERE org_id=s.org_id AND user_id=s.tracker_user_id AND geofence_id=f.id;
  IF NOT FOUND OR st.context_hash IS DISTINCT FROM context THEN
   INSERT INTO gps_ingestion_private.fence_state(org_id,user_id,geofence_id,context_hash,stable_inside,last_at)
   VALUES(s.org_id,s.tracker_user_id,f.id,context,CASE WHEN uncertain THEN NULL ELSE inside END,at_time)
   ON CONFLICT(org_id,user_id,geofence_id) DO UPDATE SET context_hash=excluded.context_hash,stable_inside=excluded.stable_inside,pending_inside=NULL,pending_since=NULL,pending_count=0,last_at=excluded.last_at;
   CONTINUE;
  END IF;
  IF uncertain THEN st.pending_inside:=NULL;st.pending_since:=NULL;st.pending_count:=0;
  ELSIF st.stable_inside IS NULL THEN st.stable_inside:=inside;st.pending_count:=0;st.pending_inside:=NULL;st.pending_since:=NULL;
  ELSIF inside=st.stable_inside THEN st.pending_inside:=NULL;st.pending_since:=NULL;st.pending_count:=0;
  ELSE
   IF st.pending_inside IS DISTINCT FROM inside THEN st.pending_inside:=inside;st.pending_since:=at_time;st.pending_count:=1;ELSE st.pending_count:=st.pending_count+1;END IF;
   IF st.pending_count>=cnt AND extract(epoch FROM at_time-st.pending_since)>=dwell THEN
    ev:=CASE WHEN inside THEN 'ENTER' ELSE 'EXIT' END;
    INSERT INTO public.tracker_geofence_events(org_id,user_id,geocerca_id,geocerca_nombre,event_type,lat,lng,source,created_at,gps_receipt_id,gps_position_id,gps_recorded_at,gps_rule,gps_context_hash)
    VALUES(s.org_id,s.tracker_user_id,f.id,f.name,ev,lat,lng,'gps-observed-v1',now_at,receipt_id,pos_id,at_time,'accuracy-context-v1',context);
    events:=events+1;st.stable_inside:=inside;st.pending_inside:=NULL;st.pending_since:=NULL;st.pending_count:=0;
   END IF;
  END IF;
  UPDATE gps_ingestion_private.fence_state SET stable_inside=st.stable_inside,pending_inside=st.pending_inside,pending_since=st.pending_since,pending_count=st.pending_count,last_at=at_time WHERE org_id=s.org_id AND user_id=s.tracker_user_id AND geofence_id=f.id;
 END LOOP;
 UPDATE gps_ingestion_private.cursor_state SET last_at=at_time WHERE org_id=s.org_id AND user_id=s.tracker_user_id;
 END IF;
 reply:=reply||jsonb_build_object('events_created',events);
 UPDATE gps_ingestion_private.receipts SET response=reply WHERE id=receipt_id;
 RETURN reply;
EXCEPTION WHEN invalid_text_representation OR datetime_field_overflow OR invalid_datetime_format OR numeric_value_out_of_range THEN
 RAISE EXCEPTION 'invalid_gps_sample' USING ERRCODE='22023';
END $ingest$;
ALTER FUNCTION public.ingest_tracker_observation_preview(text,jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.ingest_tracker_observation_preview(text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ingest_tracker_observation_preview(text,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
