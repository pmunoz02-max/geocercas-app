-- GPS privacy protection. LOCAL / NOT APPLIED. Preview mujwsfhkocsuuahlrssn only.
BEGIN;
SET LOCAL lock_timeout='2s'; SET LOCAL statement_timeout='30s';
DO $pre$ BEGIN
 IF current_user<>'postgres' THEN RAISE EXCEPTION 'postgres_operator_required';END IF;
 IF current_setting('geofield.preview_project_ref',true) IS DISTINCT FROM 'mujwsfhkocsuuahlrssn' THEN RAISE EXCEPTION 'preview_target_confirmation_required';END IF;
 IF to_regnamespace('gps_privacy_private') IS NOT NULL THEN RAISE EXCEPTION 'gps_privacy_already_installed';END IF;
 IF to_regprocedure('public.ingest_tracker_observation_preview(text,jsonb)') IS NULL OR to_regprocedure('auth.uid()') IS NULL
 OR to_regclass('public.tracker_device_bindings') IS NULL OR to_regclass('public.trackers') IS NULL OR to_regclass('public.tracker_devices') IS NULL OR to_regclass('public.org_members') IS NULL THEN RAISE EXCEPTION 'privacy_prerequisites_missing';END IF;
 IF (SELECT md5(replace(prosrc,E'\r\n',E'\n')) FROM pg_proc WHERE oid='public.ingest_tracker_observation_preview(text,jsonb)'::regprocedure) IS DISTINCT FROM 'bd6e06ffe8897ea32e99e2e25ec2ec69' THEN RAISE EXCEPTION 'gps_ingestion_revision_changed';END IF;
 IF EXISTS(SELECT 1 FROM gps_ingestion_private.org_policy WHERE enabled) THEN RAISE EXCEPTION 'gps_3b_must_remain_off';END IF;
 IF EXISTS(SELECT 1 FROM information_schema.columns c WHERE c.table_schema='public' AND c.column_name IN('lat','latitude') AND c.table_name LIKE 'tracker_%'
 AND c.table_name NOT IN('tracker_positions','tracker_logs','tracker_latest','tracker_locations','tracker_geofence_events','tracker_positions_legacy')) THEN RAISE EXCEPTION 'unreviewed_tracking_store';END IF;
END $pre$;
CREATE SCHEMA gps_privacy_private AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA gps_privacy_private FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE gps_privacy_private.installation_state(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),block_all boolean NOT NULL DEFAULT false,original_rpc text NOT NULL,installed_at timestamptz NOT NULL DEFAULT now());
INSERT INTO gps_privacy_private.installation_state(original_rpc) SELECT pg_get_functiondef('public.ingest_tracker_observation_preview(text,jsonb)'::regprocedure);
CREATE TABLE gps_privacy_private.subjects(
 org_id uuid NOT NULL REFERENCES public.organizations(id),subject_kind text NOT NULL CHECK(subject_kind IN('user','hardware')),subject_id uuid NOT NULL,
 modality text NOT NULL DEFAULT 'person' CHECK(modality IN('person','fleet')),person_user_id uuid,asset_id uuid,device_id uuid,active boolean NOT NULL DEFAULT true,
 PRIMARY KEY(org_id,subject_kind,subject_id),FOREIGN KEY(org_id,asset_id) REFERENCES public.trackers(org_id,id),FOREIGN KEY(org_id,device_id) REFERENCES public.tracker_devices(org_id,id),
 CHECK(subject_kind<>'user' OR person_user_id IS NULL OR person_user_id=subject_id),CHECK(subject_kind<>'hardware' OR asset_id IS NULL OR asset_id=subject_id),
 CHECK(modality<>'fleet' OR(asset_id IS NOT NULL AND device_id IS NOT NULL)));
CREATE TABLE gps_privacy_private.exterior_authorizations(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),org_id uuid NOT NULL,subject_kind text NOT NULL,subject_id uuid NOT NULL,
 asset_id uuid NOT NULL,device_id uuid NOT NULL,runtime_session_id uuid REFERENCES public.tracker_runtime_sessions(id),
 valid_from timestamptz NOT NULL,valid_until timestamptz NOT NULL,authorization_reference text NOT NULL CHECK(length(btrim(authorization_reference)) BETWEEN 1 AND 1000),
 approved_by uuid NOT NULL,approved_at timestamptz NOT NULL DEFAULT now(),revoked_at timestamptz,revoked_by uuid,
 FOREIGN KEY(org_id,subject_kind,subject_id) REFERENCES gps_privacy_private.subjects(org_id,subject_kind,subject_id),
 FOREIGN KEY(org_id,asset_id) REFERENCES public.trackers(org_id,id),FOREIGN KEY(org_id,device_id) REFERENCES public.tracker_devices(org_id,id),
 CHECK(valid_from<valid_until AND isfinite(valid_from) AND isfinite(valid_until)),CHECK(subject_kind<>'user' OR runtime_session_id IS NOT NULL),CHECK((revoked_at IS NULL)=(revoked_by IS NULL)));
CREATE TABLE gps_privacy_private.decisions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),source text NOT NULL,before_row jsonb,after_row jsonb,at timestamptz NOT NULL DEFAULT clock_timestamp(),operator_name text NOT NULL);
CREATE TABLE gps_privacy_private.protected_stores(schema_name text NOT NULL,table_name text NOT NULL,PRIMARY KEY(schema_name,table_name));
CREATE FUNCTION gps_privacy_private.audit_decision() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $audit$
BEGIN
 IF TG_TABLE_NAME='exterior_authorizations' THEN
  IF TG_OP='INSERT' AND NOT EXISTS(SELECT 1 FROM public.memberships m JOIN public.org_members om USING(org_id,user_id)
   WHERE m.org_id=NEW.org_id AND m.user_id=NEW.approved_by AND m.revoked_at IS NULL AND m.role::text IN('owner','admin') AND om.is_active IS TRUE AND lower(om.role) IN('owner','admin')) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
  IF TG_OP='UPDATE' AND ((to_jsonb(OLD)-ARRAY['revoked_at','revoked_by']) IS DISTINCT FROM(to_jsonb(NEW)-ARRAY['revoked_at','revoked_by']) OR OLD.revoked_at IS NOT NULL OR NEW.revoked_at IS NULL) THEN RAISE EXCEPTION 'authorization_immutable' USING ERRCODE='55000';END IF;
 END IF;
 INSERT INTO gps_privacy_private.decisions(source,before_row,after_row,operator_name) VALUES(TG_TABLE_NAME,CASE WHEN TG_OP='UPDATE' THEN to_jsonb(OLD) ELSE NULL END,to_jsonb(NEW),session_user);
 RETURN NEW;
END $audit$;
CREATE TRIGGER audit_subject BEFORE INSERT OR UPDATE ON gps_privacy_private.subjects FOR EACH ROW EXECUTE FUNCTION gps_privacy_private.audit_decision();
CREATE TRIGGER audit_authorization BEFORE INSERT OR UPDATE ON gps_privacy_private.exterior_authorizations FOR EACH ROW EXECUTE FUNCTION gps_privacy_private.audit_decision();
CREATE FUNCTION gps_privacy_private.assert_point(p_org uuid,p_kind text,p_subject uuid,p_lat float8,p_lng float8,p_at timestamptz,p_device uuid DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' AS $point$
DECLARE cfg gps_privacy_private.subjects%ROWTYPE;grant_row gps_privacy_private.exterior_authorizations%ROWTYPE;f public.geofences%ROWTYPE;a public.asignaciones%ROWTYPE;
 actor uuid;inside boolean;distance float8;now_at timestamptz:=clock_timestamp();membership_found boolean:=false;
BEGIN
 IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'privacy_requires_read_committed' USING ERRCODE='PT503';END IF;
 IF (SELECT block_all FROM gps_privacy_private.installation_state) THEN RAISE EXCEPTION 'gps_privacy_unavailable' USING ERRCODE='PT503';END IF;
 IF p_org IS NULL OR p_subject IS NULL OR p_kind NOT IN('user','hardware') OR p_at IS NULL OR NOT isfinite(p_at) OR p_at>now_at
 OR p_lat IS NULL OR p_lng IS NULL OR NOT(p_lat BETWEEN -90 AND 90 AND p_lng BETWEEN -180 AND 180) THEN RAISE EXCEPTION 'gps_privacy_restricted' USING ERRCODE='PT422';END IF;
 PERFORM 1 FROM public.organizations WHERE id=p_org AND active IS TRUE AND suspended IS FALSE FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 SELECT * INTO cfg FROM gps_privacy_private.subjects WHERE org_id=p_org AND subject_kind=p_kind AND subject_id=p_subject FOR SHARE;
 IF FOUND AND NOT cfg.active THEN RAISE EXCEPTION 'gps_privacy_restricted' USING ERRCODE='PT422';END IF;
 actor:=CASE WHEN p_kind='user' THEN p_subject ELSE cfg.person_user_id END;
 IF current_setting('role') NOT IN('none','postgres','service_role') AND(current_setting('role')<>'authenticated' OR auth.uid() IS NULL OR p_kind<>'user' OR auth.uid()<>p_subject) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 IF actor IS NOT NULL THEN
  PERFORM 1 FROM public.memberships WHERE org_id=p_org AND user_id=actor AND revoked_at IS NULL AND role::text='tracker' FOR SHARE;
  membership_found:=FOUND;IF NOT membership_found THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 END IF;
 p_device:=coalesce(p_device,CASE WHEN p_kind='hardware' THEN cfg.device_id ELSE NULL END);
 IF p_kind='hardware' THEN
  PERFORM 1 FROM public.trackers t JOIN public.tracker_devices d ON d.org_id=t.org_id
  JOIN public.tracker_device_bindings b ON b.org_id=t.org_id AND b.tracker_id=t.id AND b.device_id=d.id
  WHERE t.org_id=p_org AND t.id=p_subject AND t.active IS TRUE AND d.id=p_device AND d.active IS TRUE
  AND b.started_at<=p_at AND (b.ended_at IS NULL OR b.ended_at>now_at) FOR SHARE OF t,d,b;
  IF NOT FOUND THEN RAISE EXCEPTION 'gps_privacy_restricted' USING ERRCODE='PT422';END IF;
 END IF;
 IF cfg.modality='fleet' AND cfg.asset_id IS NOT NULL AND cfg.device_id IS NOT NULL AND (p_device IS NULL OR p_device=cfg.device_id) THEN
  PERFORM 1 FROM public.trackers WHERE org_id=p_org AND id=cfg.asset_id AND active IS TRUE AND asset_kind IN('vehicle','equipment') FOR SHARE;
  IF FOUND THEN
   PERFORM 1 FROM public.tracker_devices WHERE org_id=p_org AND id=cfg.device_id AND active IS TRUE FOR SHARE;
   IF FOUND THEN
    PERFORM 1 FROM public.tracker_device_bindings WHERE org_id=p_org AND tracker_id=cfg.asset_id AND device_id=cfg.device_id AND started_at<=p_at AND(ended_at IS NULL OR ended_at>now_at) FOR SHARE;
    IF FOUND THEN
    FOR grant_row IN SELECT * FROM gps_privacy_private.exterior_authorizations WHERE org_id=p_org AND subject_kind=p_kind AND subject_id=p_subject
     AND asset_id=cfg.asset_id AND device_id=cfg.device_id AND revoked_at IS NULL AND approved_at<=p_at AND valid_from<=p_at AND valid_from<=now_at AND valid_until>=now_at AND valid_until>=p_at ORDER BY id FOR SHARE LOOP
     IF p_kind='hardware' THEN RETURN;END IF;
     PERFORM 1 FROM public.tracker_runtime_sessions WHERE id=grant_row.runtime_session_id AND org_id=p_org AND tracker_user_id=p_subject AND active IS TRUE AND revoked_at IS NULL AND expires_at>clock_timestamp() FOR SHARE;
     IF FOUND THEN RETURN;END IF;
    END LOOP;
    END IF;
   END IF;
  END IF;
 END IF;
 IF actor IS NULL OR NOT membership_found THEN RAISE EXCEPTION 'gps_privacy_restricted' USING ERRCODE='PT422';END IF;
 -- Lock authoritative membership links before evaluating explicit canonical assignments.
 PERFORM 1 FROM public.personal WHERE org_id=p_org AND user_id=actor ORDER BY id FOR SHARE;
 FOR a IN SELECT * FROM public.asignaciones WHERE org_id=p_org AND(user_id=actor OR personal_id IN(SELECT id FROM public.personal WHERE org_id=p_org AND user_id=actor)) ORDER BY id FOR SHARE LOOP
  IF a.is_deleted IS TRUE OR (nullif(trim(a.status::text),'') IS NULL AND nullif(trim(a.estado::text),'') IS NULL) OR (nullif(trim(a.status::text),'') IS NOT NULL AND lower(trim(a.status::text)) NOT IN('active','activa','activo','enabled','vigente')) OR (nullif(trim(a.estado::text),'') IS NOT NULL AND lower(trim(a.estado::text)) NOT IN('active','activa','activo','enabled','vigente'))
   OR(a.start_time IS NOT NULL AND(a.start_time>p_at OR a.start_time>now_at)) OR(a.end_time IS NOT NULL AND(a.end_time<p_at OR a.end_time<now_at))
   OR(a.start_date IS NOT NULL AND(a.start_date>p_at::date OR a.start_date>now_at::date)) OR(a.end_date IS NOT NULL AND(a.end_date<p_at::date OR a.end_date<now_at::date)) THEN CONTINUE;END IF;
  FOR f IN SELECT * FROM public.geofences WHERE org_id=p_org AND active IS TRUE AND((a.geofence_id IS NOT NULL AND id=a.geofence_id) OR(a.geofence_id IS NULL AND source_geocerca_id=a.geocerca_id)) ORDER BY id FOR SHARE LOOP
   SELECT m.inside,m.boundary_m INTO inside,distance FROM gps_ingestion_private.measure_fence(f,extensions.ST_SetSRID(extensions.ST_MakePoint(p_lng,p_lat),4326)) m;
   IF inside IS TRUE THEN RETURN;END IF;
  END LOOP;
 END LOOP;
 RAISE EXCEPTION 'gps_privacy_restricted' USING ERRCODE='PT422';
END $point$;
CREATE FUNCTION gps_privacy_private.guard_store() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' AS $guard$
DECLARE j jsonb:=to_jsonb(NEW);org uuid;subject uuid;kind text:='user';lat float8;lng float8;at_time timestamptz;device uuid;geometry extensions.geometry;
BEGIN
 IF TG_OP='UPDATE' AND NEW IS NOT DISTINCT FROM OLD THEN RETURN NEW;END IF;
 org:=(j->>'org_id')::uuid;
 IF j->>'tenant_id' IS NOT NULL AND (j->>'tenant_id')::uuid IS DISTINCT FROM org THEN RAISE EXCEPTION 'gps_privacy_restricted' USING ERRCODE='PT422';END IF;
 lat:=coalesce(j->>'lat',j->>'latitude')::float8;lng:=coalesce(j->>'lng',j->>'longitude')::float8;
 IF (j->>'lat' IS NOT NULL AND j->>'latitude' IS NOT NULL AND(j->>'lat')::float8<>(j->>'latitude')::float8)
 OR(j->>'lng' IS NOT NULL AND j->>'longitude' IS NOT NULL AND(j->>'lng')::float8<>(j->>'longitude')::float8) THEN RAISE EXCEPTION 'gps_privacy_restricted' USING ERRCODE='PT422';END IF;
 IF TG_TABLE_NAME='tracker_geofence_events' AND lat IS NULL AND lng IS NULL AND j->>'geom' IS NULL THEN RETURN NEW;END IF;
 IF TG_TABLE_NAME='hardware_observations' AND j->>'fix_valid'='false' AND lat IS NULL AND lng IS NULL THEN RETURN NEW;END IF;
 IF j->>'user_id' IS NOT NULL THEN subject:=(j->>'user_id')::uuid;
 ELSIF j->>'tracker_user_id' IS NOT NULL THEN subject:=(j->>'tracker_user_id')::uuid;
 ELSE subject:=(j->>'tracker_id')::uuid;kind:='hardware';END IF;
 IF j->>'user_id' IS NOT NULL AND j->>'tracker_user_id' IS NOT NULL AND(j->>'user_id')::uuid<>(j->>'tracker_user_id')::uuid THEN RAISE EXCEPTION 'gps_privacy_restricted' USING ERRCODE='PT422';END IF;
 device:=(j->>'device_id')::uuid;at_time:=coalesce(j->>'gps_recorded_at',j->>'recorded_at',j->>'ts',j->>'created_at')::timestamptz;
 IF j->>'geom' IS NOT NULL THEN
  EXECUTE format('SELECT ($1::%s).geom::extensions.geometry',TG_RELID::regclass) INTO geometry USING NEW;
  IF geometry IS NOT NULL AND(extensions.ST_GeometryType(geometry)<>'ST_Point' OR extensions.ST_SRID(geometry)<>4326 OR abs(extensions.ST_X(geometry)-lng)>0.000000001 OR abs(extensions.ST_Y(geometry)-lat)>0.000000001) THEN RAISE EXCEPTION 'gps_privacy_restricted' USING ERRCODE='PT422';END IF;
 END IF;
 PERFORM gps_privacy_private.assert_point(org,kind,subject,lat,lng,at_time,device);RETURN NEW;
EXCEPTION WHEN invalid_text_representation OR datetime_field_overflow OR invalid_datetime_format THEN RAISE EXCEPTION 'gps_privacy_restricted' USING ERRCODE='PT422';
END $guard$;
CREATE FUNCTION gps_privacy_private.guard_receipt() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $receipt$
DECLARE p public.tracker_positions%ROWTYPE;at_time timestamptz;lat float8;lng float8;
BEGIN
 IF TG_OP='UPDATE' THEN
  IF ROW(NEW.id,NEW.org_id,NEW.user_id,NEW.position_id,NEW.request_key,NEW.raw_payload,NEW.created_at) IS DISTINCT FROM ROW(OLD.id,OLD.org_id,OLD.user_id,OLD.position_id,OLD.request_key,OLD.raw_payload,OLD.created_at) THEN RAISE EXCEPTION 'privacy_receipt_immutable' USING ERRCODE='55000';END IF;
 ELSE
  SELECT * INTO p FROM public.tracker_positions WHERE id=NEW.position_id AND org_id=NEW.org_id AND user_id=NEW.user_id FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'gps_privacy_restricted' USING ERRCODE='PT422';END IF;
  lat:=coalesce(NEW.raw_payload->>'lat',NEW.raw_payload->>'latitude')::float8;lng:=coalesce(NEW.raw_payload->>'lng',NEW.raw_payload->>'longitude')::float8;
  at_time:=coalesce(NEW.raw_payload->>'recorded_at',NEW.raw_payload->>'recordedAt',NEW.raw_payload->>'timestamp',NEW.raw_payload->>'at')::timestamptz;
  IF(NEW.raw_payload->>'lat' IS NOT NULL AND NEW.raw_payload->>'latitude' IS NOT NULL AND(NEW.raw_payload->>'lat')::float8<>(NEW.raw_payload->>'latitude')::float8)
  OR(NEW.raw_payload->>'lng' IS NOT NULL AND NEW.raw_payload->>'longitude' IS NOT NULL AND(NEW.raw_payload->>'lng')::float8<>(NEW.raw_payload->>'longitude')::float8)
  OR(NEW.raw_payload->>'org_id' IS NOT NULL AND(NEW.raw_payload->>'org_id')::uuid<>NEW.org_id)
  OR(NEW.raw_payload->>'user_id' IS NOT NULL AND(NEW.raw_payload->>'user_id')::uuid<>NEW.user_id)
  OR(NEW.raw_payload->>'tracker_user_id' IS NOT NULL AND(NEW.raw_payload->>'tracker_user_id')::uuid<>NEW.user_id) THEN RAISE EXCEPTION 'gps_privacy_restricted' USING ERRCODE='PT422';END IF;
  IF lat IS DISTINCT FROM p.lat OR lng IS DISTINCT FROM p.lng OR at_time IS DISTINCT FROM p.recorded_at THEN RAISE EXCEPTION 'gps_privacy_restricted' USING ERRCODE='PT422';END IF;
  PERFORM gps_privacy_private.assert_point(NEW.org_id,'user',NEW.user_id,lat,lng,at_time,NULL);
 END IF;
 IF NEW.response->>'kind' IS DISTINCT FROM 'tracker_ingest_receipt' OR NEW.response->'schema_version' IS DISTINCT FROM '1'::jsonb OR NEW.response->'ok' IS DISTINCT FROM 'true'::jsonb OR NEW.response->'stored' IS DISTINCT FROM 'true'::jsonb OR(NEW.response->>'receipt_id')::uuid IS DISTINCT FROM NEW.id OR NEW.response->>'recorded_at' IS DISTINCT FROM coalesce(NEW.raw_payload->>'recorded_at',NEW.raw_payload->>'recordedAt',NEW.raw_payload->>'timestamp',NEW.raw_payload->>'at') THEN RAISE EXCEPTION 'gps_privacy_restricted' USING ERRCODE='PT422';END IF;
 IF(NEW.response->>'org_id')::uuid IS DISTINCT FROM NEW.org_id OR(NEW.response->>'user_id')::uuid IS DISTINCT FROM NEW.user_id OR(NEW.response->>'position_id')::uuid IS DISTINCT FROM NEW.position_id THEN RAISE EXCEPTION 'gps_privacy_restricted' USING ERRCODE='PT422';END IF;
 RETURN NEW;
EXCEPTION WHEN invalid_text_representation OR datetime_field_overflow OR invalid_datetime_format THEN RAISE EXCEPTION 'gps_privacy_restricted' USING ERRCODE='PT422';
END $receipt$;
CREATE TRIGGER gps_privacy_receipt BEFORE INSERT OR UPDATE ON gps_ingestion_private.receipts FOR EACH ROW EXECUTE FUNCTION gps_privacy_private.guard_receipt();
ALTER TABLE gps_ingestion_private.receipts ENABLE ALWAYS TRIGGER gps_privacy_receipt;
DO $install$ DECLARE t text;obj regclass;kind char;BEGIN
 FOREACH t IN ARRAY ARRAY['tracker_positions','positions','tracker_logs','tracker_latest','tracker_locations','hardware_observations','tracker_geofence_events','tracker_positions_legacy'] LOOP
  obj:=to_regclass('public.'||t);IF obj IS NULL THEN CONTINUE;END IF;
  SELECT relkind INTO kind FROM pg_class WHERE oid=obj;
  IF kind<>'r' THEN RAISE EXCEPTION 'unsupported_tracking_store_%',t;END IF;
  EXECUTE format('CREATE TRIGGER gps_privacy_store BEFORE INSERT OR UPDATE ON %s FOR EACH ROW EXECUTE FUNCTION gps_privacy_private.guard_store()',obj);
  EXECUTE format('ALTER TABLE %s ENABLE ALWAYS TRIGGER gps_privacy_store',obj);
  EXECUTE format('REVOKE INSERT,UPDATE ON %s FROM PUBLIC,anon,authenticated',obj);
  EXECUTE format('CREATE POLICY gps_privacy_no_direct_insert ON %s AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK(false)',obj);
  EXECUTE format('CREATE POLICY gps_privacy_no_direct_update ON %s AS RESTRICTIVE FOR UPDATE TO authenticated USING(false) WITH CHECK(false)',obj);
  INSERT INTO gps_privacy_private.protected_stores VALUES('public',t);
 END LOOP;
END $install$;
ALTER TABLE gps_ingestion_private.org_policy ALTER COLUMN capture_mode SET DEFAULT 'inside_only';
CREATE OR REPLACE FUNCTION public.ingest_tracker_observation_preview(p_access_hash text,p_sample jsonb) RETURNS jsonb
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
 -- Mandatory privacy authority, independent of org full_route or event profiles.
 PERFORM gps_privacy_private.assert_point(s.org_id,'user',s.tracker_user_id,lat,lng,at_time,NULL);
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

DO $secure$ DECLARE t text;p record;BEGIN
 FOREACH t IN ARRAY ARRAY['installation_state','subjects','exterior_authorizations','decisions','protected_stores'] LOOP
  EXECUTE format('ALTER TABLE gps_privacy_private.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE gps_privacy_private.%I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON gps_privacy_private.%I FROM PUBLIC,anon,authenticated,service_role',t);
 END LOOP;
 FOR p IN SELECT oid::regprocedure::text AS signature FROM pg_proc WHERE pronamespace='gps_privacy_private'::regnamespace LOOP
  EXECUTE 'REVOKE ALL ON FUNCTION '||p.signature||' FROM PUBLIC,anon,authenticated,service_role';
 END LOOP;
END $secure$;
NOTIFY pgrst,'reload schema';
COMMIT;
