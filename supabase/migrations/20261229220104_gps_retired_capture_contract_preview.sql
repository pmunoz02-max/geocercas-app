-- Preview ONLY. Local implementation; not applied remotely.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='30s';SET LOCAL timezone='UTC';
DO $pre$ BEGIN
 IF current_user<>'postgres' OR current_setting('geofield.preview_project_ref',true) IS DISTINCT FROM 'mujwsfhkocsuuahlrssn' THEN RAISE EXCEPTION 'preview_operator_required';END IF;
 IF to_regnamespace('gps_retirement_private') IS NOT NULL THEN RAISE EXCEPTION 'retirement_already_installed';END IF;
 IF to_regprocedure('extensions.hmac(bytea,bytea,text)') IS NULL OR to_regprocedure('extensions.gen_random_bytes(integer)') IS NULL THEN RAISE EXCEPTION 'pgcrypto_required';END IF;
 IF to_regnamespace('gps_privacy_private') IS NULL OR EXISTS(SELECT 1 FROM gps_ingestion_private.org_policy WHERE enabled OR lifecycle_mode<>'disabled') THEN RAISE EXCEPTION 'privacy_required_gps_lifecycle_off';END IF;
 IF (SELECT md5(replace(prosrc,E'\r\n',E'\n')) FROM pg_proc WHERE oid='public.ingest_tracker_observation_preview(text,jsonb)'::regprocedure) IS DISTINCT FROM '29ceeab3f8c07a6a8f369491299a5ee8' THEN RAISE EXCEPTION 'ingest_revision_changed';END IF;
END $pre$;
CREATE SCHEMA gps_retirement_private AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA gps_retirement_private FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE gps_retirement_private.installation(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),original_rpc text NOT NULL);
INSERT INTO gps_retirement_private.installation(original_rpc) SELECT pg_get_functiondef('public.ingest_tracker_observation_preview(text,jsonb)'::regprocedure);
CREATE TABLE gps_retirement_private.identity_key(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),secret bytea NOT NULL CHECK(octet_length(secret)=32));
INSERT INTO gps_retirement_private.identity_key(secret) VALUES(extensions.gen_random_bytes(32));
CREATE TABLE gps_retirement_private.batches(id uuid PRIMARY KEY,org_id uuid NOT NULL,user_id uuid NOT NULL,approved_by uuid NOT NULL,operator_name text NOT NULL,reason text NOT NULL CHECK(reason IN('privacy_pilot','privacy_request')),manifest_digest text NOT NULL,withdrawn_at timestamptz NOT NULL DEFAULT clock_timestamp(),position_count integer NOT NULL,receipt_count integer NOT NULL,cursor_count integer NOT NULL,fence_count integer NOT NULL);
CREATE TABLE gps_retirement_private.samples(batch_id uuid NOT NULL REFERENCES gps_retirement_private.batches(id),org_id uuid NOT NULL,user_id uuid NOT NULL,position_id uuid NOT NULL,receipt_id uuid,client_position_id uuid,request_key text NOT NULL,capture_mac bytea NOT NULL CHECK(octet_length(capture_mac)=32),PRIMARY KEY(org_id,user_id,position_id),UNIQUE(org_id,user_id,receipt_id),UNIQUE(org_id,user_id,request_key));
CREATE UNIQUE INDEX retired_client_uuid_uq ON gps_retirement_private.samples(org_id,user_id,client_position_id) WHERE client_position_id IS NOT NULL;
CREATE INDEX retired_capture_mac_idx ON gps_retirement_private.samples(org_id,user_id,capture_mac);
CREATE FUNCTION gps_retirement_private.immutable() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$BEGIN RAISE EXCEPTION 'retirement_evidence_immutable' USING ERRCODE='55000';END$$;
CREATE TRIGGER immutable_key BEFORE UPDATE OR DELETE ON gps_retirement_private.identity_key FOR EACH ROW EXECUTE FUNCTION gps_retirement_private.immutable();
CREATE TRIGGER immutable_sample BEFORE UPDATE OR DELETE ON gps_retirement_private.samples FOR EACH ROW EXECUTE FUNCTION gps_retirement_private.immutable();
CREATE TRIGGER immutable_batch BEFORE UPDATE OR DELETE ON gps_retirement_private.batches FOR EACH ROW EXECUTE FUNCTION gps_retirement_private.immutable();
CREATE FUNCTION gps_retirement_private.capture_mac(o uuid,u uuid,at_time timestamptz,lat float8,lng float8) RETURNS bytea LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET extra_float_digits='3' AS $$
DECLARE k bytea;BEGIN
 IF o IS NULL OR u IS NULL OR at_time IS NULL OR NOT isfinite(at_time) OR lat IS NULL OR lng IS NULL OR NOT(lat BETWEEN -90 AND 90 AND lng BETWEEN -180 AND 180) THEN RAISE EXCEPTION 'stable_capture_identity_required' USING ERRCODE='22023';END IF;
 SELECT secret INTO STRICT k FROM gps_retirement_private.identity_key;
 RETURN extensions.hmac(convert_to(jsonb_build_array(o,u,at_time,CASE WHEN lat=0 THEN 0::float8 ELSE lat END,CASE WHEN lng=0 THEN 0::float8 ELSE lng END)::text,'UTF8'),k,'sha256');
END$$;
CREATE FUNCTION gps_retirement_private.lock_subject(o uuid,u uuid) RETURNS void LANGUAGE plpgsql SET search_path='' SET lock_timeout='2s' AS $$BEGIN
 IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'retirement_read_committed_required' USING ERRCODE='PT503';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('gps-retired:'||o::text||':'||u::text,481));
END$$;
CREATE FUNCTION gps_retirement_private.assert_open(o uuid,u uuid,c uuid,k text,t timestamptz,lat float8,lng float8,p uuid DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE mac bytea;BEGIN
 PERFORM gps_retirement_private.lock_subject(o,u);
 IF t IS NOT NULL THEN mac:=gps_retirement_private.capture_mac(o,u,t,lat,lng);END IF;
 IF EXISTS(SELECT 1 FROM gps_retirement_private.samples s WHERE s.org_id=o AND s.user_id=u AND((c IS NOT NULL AND s.client_position_id=c) OR(k IS NOT NULL AND s.request_key=k) OR(mac IS NOT NULL AND s.capture_mac=mac) OR(p IS NOT NULL AND s.position_id=p))) THEN RAISE EXCEPTION 'gps_position_withdrawn' USING ERRCODE='PT410';END IF;
END$$;
CREATE FUNCTION gps_retirement_private.check_sample(o uuid,u uuid,b jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' AS $$
DECLARE c uuid;k text;t timestamptz;ts text;lat float8;lng float8;BEGIN
 IF jsonb_typeof(b) IS DISTINCT FROM 'object' OR octet_length(b::text)>65536 THEN RAISE EXCEPTION 'invalid_gps_sample' USING ERRCODE='22023';END IF;
 IF(b->>'org_id' IS NOT NULL AND(b->>'org_id')::uuid<>o) OR(b->>'user_id' IS NOT NULL AND(b->>'user_id')::uuid<>u) THEN RAISE EXCEPTION 'session_identity_mismatch' USING ERRCODE='PT409';END IF;
 c:=(b->>'client_position_id')::uuid;
 k:=CASE WHEN c IS NOT NULL THEN 'uuid:'||c::text ELSE 'legacy:'||encode(sha256(convert_to(b::text,'UTF8')),'hex') END;
 ts:=coalesce(b->>'recorded_at',b->>'recordedAt',b->>'timestamp',b->>'at');
 -- Retired UUID stays retired even if a client alters or removes other fields.
 PERFORM gps_retirement_private.assert_open(o,u,c,k,NULL,NULL,NULL);
 IF ts IS NULL THEN RAISE EXCEPTION 'stable_capture_time_required' USING ERRCODE='22023';END IF;
 IF length(ts)>80 OR ts !~* '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$' THEN RAISE EXCEPTION 'invalid_recorded_at' USING ERRCODE='22023';END IF;
 t:=ts::timestamptz;lat:=coalesce(b->>'lat',b->>'latitude')::float8;lng:=coalesce(b->>'lng',b->>'longitude')::float8;
 PERFORM gps_retirement_private.assert_open(o,u,c,k,t,lat,lng);
EXCEPTION WHEN invalid_text_representation OR datetime_field_overflow OR invalid_datetime_format OR numeric_value_out_of_range THEN RAISE EXCEPTION 'invalid_gps_sample' USING ERRCODE='22023';END$$;
CREATE FUNCTION public.read_tracker_withdrawal_preview(p_access_hash text,p_sample jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET lock_timeout='2s' SET statement_timeout='10s' AS $$
DECLARE s public.tracker_runtime_sessions%ROWTYPE;BEGIN
 IF current_setting('role') NOT IN('none','postgres','service_role') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='PT403';END IF;
 IF p_access_hash IS NULL OR p_access_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'invalid_runtime_session' USING ERRCODE='PT401';END IF;
 SELECT * INTO s FROM public.tracker_runtime_sessions WHERE access_token_hash=p_access_hash AND active IS TRUE;
 IF NOT FOUND THEN RAISE EXCEPTION 'invalid_runtime_session' USING ERRCODE='PT401';END IF;
 PERFORM 1 FROM public.organizations WHERE id=s.org_id AND active IS TRUE AND suspended IS FALSE FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='PT403';END IF;
 PERFORM 1 FROM public.memberships WHERE org_id=s.org_id AND user_id=s.tracker_user_id AND revoked_at IS NULL AND role::text='tracker' FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='PT403';END IF;
 SELECT * INTO s FROM public.tracker_runtime_sessions WHERE id=s.id AND active IS TRUE AND revoked_at IS NULL AND expires_at>clock_timestamp() FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'invalid_runtime_session' USING ERRCODE='PT401';END IF;
 PERFORM gps_retirement_private.check_sample(s.org_id,s.tracker_user_id,p_sample);
 RETURN jsonb_build_object('schema_version',1,'kind','gps_withdrawal_check','org_id',s.org_id,'user_id',s.tracker_user_id,'withdrawn',false);
END$$;
CREATE FUNCTION gps_retirement_private.guard_store() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' AS $$
DECLARE j jsonb:=to_jsonb(NEW);o uuid;u uuid;c uuid;t timestamptz;lat float8;lng float8;pid uuid;BEGIN
 IF TG_OP='UPDATE' AND NEW IS NOT DISTINCT FROM OLD THEN RETURN NEW;END IF;
 o:=(j->>'org_id')::uuid;u:=coalesce(j->>'user_id',j->>'tracker_user_id',j->>'tracker_id')::uuid;
 lat:=coalesce(j->>'lat',j->>'latitude')::float8;lng:=coalesce(j->>'lng',j->>'longitude')::float8;
 IF lat IS NULL AND lng IS NULL THEN RETURN NEW;END IF;
 t:=coalesce(j->>'gps_recorded_at',j->>'recorded_at',j->>'device_recorded_at',j->>'ts',j->>'created_at')::timestamptz;c:=(j->>'client_position_id')::uuid;
 IF TG_TABLE_NAME='tracker_positions' THEN pid:=(j->>'id')::uuid;END IF;
 PERFORM gps_retirement_private.assert_open(o,u,c,CASE WHEN c IS NOT NULL THEN 'uuid:'||c::text END,t,lat,lng,pid);
 RETURN NEW;
END$$;
CREATE FUNCTION gps_retirement_private.guard_receipt() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$BEGIN
 PERFORM gps_retirement_private.check_sample(NEW.org_id,NEW.user_id,NEW.raw_payload);RETURN NEW;
END$$;
DO $install$ DECLARE x record;BEGIN
 FOR x IN SELECT * FROM gps_privacy_private.protected_stores ORDER BY table_name LOOP
  IF NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=format('%I.%I',x.schema_name,x.table_name)::regclass AND tgname='gps_privacy_store' AND tgenabled='A') THEN RAISE EXCEPTION 'privacy_trigger_required';END IF;
  EXECUTE format('CREATE TRIGGER gps_retirement_store BEFORE INSERT OR UPDATE ON %I.%I FOR EACH ROW EXECUTE FUNCTION gps_retirement_private.guard_store()',x.schema_name,x.table_name);
  EXECUTE format('ALTER TABLE %I.%I ENABLE ALWAYS TRIGGER gps_retirement_store',x.schema_name,x.table_name);
 END LOOP;
END $install$;
CREATE TRIGGER gps_retirement_receipt BEFORE INSERT OR UPDATE ON gps_ingestion_private.receipts FOR EACH ROW EXECUTE FUNCTION gps_retirement_private.guard_receipt();
ALTER TABLE gps_ingestion_private.receipts ENABLE ALWAYS TRIGGER gps_retirement_receipt;
DO $patch$ DECLARE original text;patched text;needle text:=' INSERT INTO gps_ingestion_private.cursor_state(org_id,user_id)';BEGIN
 SELECT pg_get_functiondef('public.ingest_tracker_observation_preview(text,jsonb)'::regprocedure) INTO original;
 IF position(needle IN original)=0 THEN RAISE EXCEPTION 'ingest_patch_anchor_missing';END IF;
 patched:=replace(original,needle,' PERFORM gps_retirement_private.assert_open(s.org_id,s.tracker_user_id,client_id,key,at_time,lat,lng);'||E'\n'||needle);
 EXECUTE patched;
END $patch$;
CREATE FUNCTION gps_retirement_private.guard_delete() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE j jsonb:=to_jsonb(OLD);pid uuid;rid uuid;BEGIN
 pid:=CASE WHEN TG_TABLE_NAME='receipts' THEN(j->>'position_id')::uuid ELSE(j->>'id')::uuid END;
 IF TG_TABLE_NAME='receipts' THEN rid:=(j->>'id')::uuid;END IF;
 IF NOT EXISTS(SELECT 1 FROM gps_retirement_private.samples s WHERE s.org_id=(j->>'org_id')::uuid AND s.user_id=(j->>'user_id')::uuid AND s.position_id=pid AND(rid IS NULL OR s.receipt_id=rid)) THEN RAISE EXCEPTION 'approved_retirement_manifest_required' USING ERRCODE='55000';END IF;
 RETURN OLD;
END$$;
CREATE TRIGGER gps_retirement_delete BEFORE DELETE ON public.tracker_positions FOR EACH ROW EXECUTE FUNCTION gps_retirement_private.guard_delete();
ALTER TABLE public.tracker_positions ENABLE ALWAYS TRIGGER gps_retirement_delete;
CREATE TRIGGER gps_retirement_delete BEFORE DELETE ON gps_ingestion_private.receipts FOR EACH ROW EXECUTE FUNCTION gps_retirement_private.guard_delete();
ALTER TABLE gps_ingestion_private.receipts ENABLE ALWAYS TRIGGER gps_retirement_delete;
CREATE FUNCTION gps_retirement_private.retire_samples(o uuid,u uuid,admin_actor uuid,decision uuid,m jsonb,projection jsonb DEFAULT '{}'::jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='30s' AS $$
DECLARE item jsonb;pos public.tracker_positions%ROWTYPE;r gps_ingestion_private.receipts%ROWTYPE;b gps_retirement_private.batches%ROWTYPE;
 digest text;mac bytea;k text;rid uuid;nc integer:=0;nr integer:=0;cc integer:=0;fc integer:=0;n integer;keep_before text;keep_after text;fitem jsonb;expected text;
BEGIN
 IF current_setting('role') NOT IN('none','postgres') OR current_setting('geofield.preview_project_ref',true) IS DISTINCT FROM 'mujwsfhkocsuuahlrssn' OR current_setting('geofield.gps_retirement_approval',true) IS DISTINCT FROM decision::text THEN RAISE EXCEPTION 'explicit_postgres_approval_required' USING ERRCODE='42501';END IF;
 IF jsonb_typeof(m) IS DISTINCT FROM 'array' OR jsonb_array_length(m) NOT BETWEEN 1 AND 1000 OR octet_length(m::text)>524288 OR jsonb_typeof(projection) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'invalid_retirement_manifest' USING ERRCODE='22023';END IF;
 IF EXISTS(SELECT 1 FROM jsonb_object_keys(projection) x WHERE x NOT IN('cursor_md5','fences')) THEN RAISE EXCEPTION 'invalid_projection_manifest' USING ERRCODE='22023';END IF;
 IF EXISTS(SELECT 1 FROM gps_ingestion_private.org_policy WHERE enabled OR lifecycle_mode<>'disabled') THEN RAISE EXCEPTION 'gps_and_lifecycle_must_remain_off' USING ERRCODE='55000';END IF;
 PERFORM 1 FROM public.organizations WHERE id=o AND active IS TRUE AND suspended IS FALSE FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM public.memberships WHERE org_id=o AND user_id=admin_actor AND revoked_at IS NULL AND role::text IN('owner','admin') FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM public.org_members WHERE org_id=o AND user_id=admin_actor AND is_active IS TRUE AND lower(role) IN('owner','admin') FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 IF EXISTS(SELECT 1 FROM gps_privacy_private.protected_stores ps WHERE NOT EXISTS(SELECT 1 FROM pg_trigger t WHERE t.tgrelid=format('%I.%I',ps.schema_name,ps.table_name)::regclass AND t.tgname='gps_retirement_store' AND t.tgenabled='A' AND t.tgfoid='gps_retirement_private.guard_store()'::regprocedure)) OR NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='gps_ingestion_private.receipts'::regclass AND tgname='gps_retirement_receipt' AND tgenabled='A' AND tgfoid='gps_retirement_private.guard_receipt()'::regprocedure) THEN RAISE EXCEPTION 'retirement_guard_not_ready' USING ERRCODE='55000';END IF;
 IF (SELECT count(*) FROM pg_trigger WHERE tgname='gps_retirement_delete' AND tgenabled='A' AND tgfoid='gps_retirement_private.guard_delete()'::regprocedure AND tgrelid IN('public.tracker_positions'::regclass,'gps_ingestion_private.receipts'::regclass))<>2 THEN RAISE EXCEPTION 'retirement_delete_guards_not_ready' USING ERRCODE='55000';END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid='public.ingest_tracker_observation_preview(text,jsonb)'::regprocedure AND strpos(prosrc,'PERFORM gps_retirement_private.assert_open(')>0 AND strpos(prosrc,'PERFORM gps_retirement_private.assert_open(')<strpos(prosrc,'INSERT INTO gps_ingestion_private.cursor_state')) THEN RAISE EXCEPTION 'retirement_receipt_path_not_ready' USING ERRCODE='55000';END IF;
 PERFORM gps_retirement_private.lock_subject(o,u);
 SELECT encode(extensions.hmac(convert_to(jsonb_build_array(m,projection)::text,'UTF8'),secret,'sha256'),'hex') INTO digest FROM gps_retirement_private.identity_key;
 SELECT * INTO b FROM gps_retirement_private.batches WHERE id=decision;
 IF FOUND THEN
  IF b.org_id<>o OR b.user_id<>u OR b.manifest_digest<>digest THEN RAISE EXCEPTION 'retirement_operation_conflict' USING ERRCODE='PT409';END IF;
  RETURN jsonb_build_object('schema_version',1,'kind','gps_retirement_receipt','decision_id',decision,'stored',false,'withdrawn',true,'duplicate',true,'positions',b.position_count,'receipts',b.receipt_count,'cursors',b.cursor_count,'fences',b.fence_count);
 END IF;
 IF (SELECT count(DISTINCT(value->>'position_id')::uuid) FROM jsonb_array_elements(m))<>jsonb_array_length(m) THEN RAISE EXCEPTION 'duplicate_manifest_identity' USING ERRCODE='22023';END IF;
 -- Same lock order as the receiver: subject, cursor/state, position, receipt.
 PERFORM 1 FROM gps_ingestion_private.cursor_state WHERE org_id=o AND user_id=u FOR UPDATE;
 PERFORM 1 FROM gps_ingestion_private.fence_state WHERE org_id=o AND user_id=u ORDER BY geofence_id FOR UPDATE;
 PERFORM 1 FROM public.tracker_positions WHERE org_id=o AND user_id=u AND id IN(SELECT(value->>'position_id')::uuid FROM jsonb_array_elements(m)) ORDER BY id FOR UPDATE;
 PERFORM 1 FROM gps_ingestion_private.receipts WHERE org_id=o AND user_id=u AND position_id IN(SELECT(value->>'position_id')::uuid FROM jsonb_array_elements(m)) ORDER BY id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM public.tracker_geofence_events WHERE gps_position_id IN(SELECT(value->>'position_id')::uuid FROM jsonb_array_elements(m)) OR gps_receipt_id IN(SELECT(value->>'receipt_id')::uuid FROM jsonb_array_elements(m))) THEN RAISE EXCEPTION 'event_dependency_requires_review' USING ERRCODE='55000';END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(m) LOOP
  IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(item) x WHERE x NOT IN('position_id','receipt_id','client_position_id','request_key','position_md5','receipt_md5')) THEN RAISE EXCEPTION 'invalid_retirement_manifest' USING ERRCODE='22023';END IF;
  SELECT * INTO pos FROM public.tracker_positions WHERE id=(item->>'position_id')::uuid AND org_id=o AND user_id=u;
  IF NOT FOUND OR md5(to_jsonb(pos)::text) IS DISTINCT FROM item->>'position_md5' OR pos.client_position_id IS DISTINCT FROM(item->>'client_position_id')::uuid THEN RAISE EXCEPTION 'retirement_manifest_changed' USING ERRCODE='PT409';END IF;
  SELECT * INTO r FROM gps_ingestion_private.receipts WHERE position_id=pos.id;
  IF FOUND THEN
   IF r.org_id<>o OR r.user_id<>u OR r.id IS DISTINCT FROM(item->>'receipt_id')::uuid OR md5(to_jsonb(r)::text) IS DISTINCT FROM item->>'receipt_md5' OR r.request_key IS DISTINCT FROM item->>'request_key' OR (SELECT count(*) FROM gps_ingestion_private.receipts WHERE position_id=pos.id)<>1 THEN RAISE EXCEPTION 'receipt_manifest_changed' USING ERRCODE='PT409';END IF;
   nr:=nr+1;
  ELSIF item->>'receipt_id' IS NOT NULL OR item->>'receipt_md5' IS NOT NULL OR item->>'request_key' IS NOT NULL THEN RAISE EXCEPTION 'receipt_manifest_changed' USING ERRCODE='PT409';END IF;
  nc:=nc+1;
 END LOOP;
 IF jsonb_typeof(coalesce(projection->'fences','[]'::jsonb)) IS DISTINCT FROM 'array' OR jsonb_array_length(coalesce(projection->'fences','[]'::jsonb))>1000 THEN RAISE EXCEPTION 'invalid_projection_manifest' USING ERRCODE='22023';END IF;
 IF projection->>'cursor_md5' IS NOT NULL THEN
  IF NOT EXISTS(SELECT 1 FROM gps_ingestion_private.cursor_state c WHERE org_id=o AND user_id=u AND md5(to_jsonb(c)::text)=projection->>'cursor_md5' AND last_at IN(SELECT tp.recorded_at FROM public.tracker_positions tp WHERE id IN(SELECT(value->>'position_id')::uuid FROM jsonb_array_elements(m)))) THEN RAISE EXCEPTION 'cursor_projection_changed' USING ERRCODE='PT409';END IF;cc:=1;
 ELSIF EXISTS(SELECT 1 FROM gps_ingestion_private.cursor_state c WHERE org_id=o AND user_id=u AND last_at IN(SELECT tp.recorded_at FROM public.tracker_positions tp WHERE id IN(SELECT(value->>'position_id')::uuid FROM jsonb_array_elements(m)))) THEN RAISE EXCEPTION 'cursor_manifest_required' USING ERRCODE='55000';END IF;
 IF (SELECT count(DISTINCT(value->>'geofence_id')::uuid) FROM jsonb_array_elements(coalesce(projection->'fences','[]'::jsonb)))<>jsonb_array_length(coalesce(projection->'fences','[]'::jsonb)) THEN RAISE EXCEPTION 'duplicate_projection_identity' USING ERRCODE='22023';END IF;
 FOR fitem IN SELECT value FROM jsonb_array_elements(coalesce(projection->'fences','[]'::jsonb)) LOOP
  IF EXISTS(SELECT 1 FROM jsonb_object_keys(fitem) x WHERE x NOT IN('geofence_id','row_md5')) OR NOT EXISTS(SELECT 1 FROM gps_ingestion_private.fence_state f WHERE org_id=o AND user_id=u AND geofence_id=(fitem->>'geofence_id')::uuid AND md5(to_jsonb(f)::text)=fitem->>'row_md5' AND last_at IN(SELECT tp.recorded_at FROM public.tracker_positions tp WHERE id IN(SELECT(value->>'position_id')::uuid FROM jsonb_array_elements(m)))) THEN RAISE EXCEPTION 'fence_projection_changed' USING ERRCODE='PT409';END IF;fc:=fc+1;
 END LOOP;
 IF EXISTS(SELECT 1 FROM gps_ingestion_private.fence_state f WHERE org_id=o AND user_id=u AND last_at IN(SELECT tp.recorded_at FROM public.tracker_positions tp WHERE id IN(SELECT(value->>'position_id')::uuid FROM jsonb_array_elements(m))) AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(projection->'fences','[]'::jsonb)) x WHERE(x->>'geofence_id')::uuid=f.geofence_id)) THEN RAISE EXCEPTION 'fence_manifest_required' USING ERRCODE='55000';END IF;
 IF (cc>0 OR fc>0) AND EXISTS(SELECT 1 FROM public.tracker_positions p WHERE org_id=o AND user_id=u AND id NOT IN(SELECT(value->>'position_id')::uuid FROM jsonb_array_elements(m))) THEN RAISE EXCEPTION 'projection_has_retained_positions' USING ERRCODE='55000';END IF;
 PERFORM gps_retirement_private.assert_no_projection_copy(o,u,m);
 SELECT md5(coalesce(jsonb_agg(to_jsonb(keep_point) ORDER BY keep_point.id)::text,'[]')) INTO keep_before FROM public.tracker_positions keep_point WHERE org_id=o AND user_id=u AND id NOT IN(SELECT(value->>'position_id')::uuid FROM jsonb_array_elements(m));
 INSERT INTO gps_retirement_private.batches(id,org_id,user_id,approved_by,operator_name,reason,manifest_digest,position_count,receipt_count,cursor_count,fence_count) VALUES(decision,o,u,admin_actor,session_user,'privacy_pilot',digest,nc,nr,cc,fc);
 FOR item IN SELECT value FROM jsonb_array_elements(m) LOOP
  SELECT * INTO STRICT pos FROM public.tracker_positions WHERE id=(item->>'position_id')::uuid AND org_id=o AND user_id=u;
  SELECT * INTO r FROM gps_ingestion_private.receipts WHERE position_id=pos.id AND org_id=o AND user_id=u;
  mac:=gps_retirement_private.capture_mac(o,u,pos.recorded_at,pos.lat,pos.lng);
  k:=coalesce(r.request_key,CASE WHEN pos.client_position_id IS NOT NULL THEN 'uuid:'||pos.client_position_id::text ELSE 'capture:'||encode(mac,'hex') END);
  INSERT INTO gps_retirement_private.samples(batch_id,org_id,user_id,position_id,receipt_id,client_position_id,request_key,capture_mac) VALUES(decision,o,u,pos.id,r.id,pos.client_position_id,k,mac);
 END LOOP;
 DELETE FROM gps_ingestion_private.receipts WHERE org_id=o AND user_id=u AND position_id IN(SELECT(value->>'position_id')::uuid FROM jsonb_array_elements(m));GET DIAGNOSTICS n=ROW_COUNT;IF n<>nr THEN RAISE EXCEPTION 'receipt_count_changed';END IF;
 DELETE FROM public.tracker_positions WHERE org_id=o AND user_id=u AND id IN(SELECT(value->>'position_id')::uuid FROM jsonb_array_elements(m));GET DIAGNOSTICS n=ROW_COUNT;IF n<>nc THEN RAISE EXCEPTION 'position_count_changed';END IF;
 IF cc=1 THEN DELETE FROM gps_ingestion_private.cursor_state WHERE org_id=o AND user_id=u;GET DIAGNOSTICS n=ROW_COUNT;IF n<>1 THEN RAISE EXCEPTION 'cursor_count_changed';END IF;END IF;
 FOR fitem IN SELECT value FROM jsonb_array_elements(coalesce(projection->'fences','[]'::jsonb)) LOOP DELETE FROM gps_ingestion_private.fence_state WHERE org_id=o AND user_id=u AND geofence_id=(fitem->>'geofence_id')::uuid;GET DIAGNOSTICS n=ROW_COUNT;IF n<>1 THEN RAISE EXCEPTION 'fence_count_changed';END IF;END LOOP;
 SELECT md5(coalesce(jsonb_agg(to_jsonb(keep_point) ORDER BY keep_point.id)::text,'[]')) INTO keep_after FROM public.tracker_positions keep_point WHERE org_id=o AND user_id=u;
 IF keep_after IS DISTINCT FROM keep_before THEN RAISE EXCEPTION 'retained_positions_changed';END IF;
 RETURN jsonb_build_object('schema_version',1,'kind','gps_retirement_receipt','decision_id',decision,'stored',false,'withdrawn',true,'duplicate',false,'positions',nc,'receipts',nr,'cursors',cc,'fences',fc);
END$$;
CREATE FUNCTION gps_retirement_private.assert_no_projection_copy(o uuid,u uuid,m jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' AS $$
DECLARE store text;identity_col text;j jsonb;t timestamptz;lat float8;lng float8;mac bytea;BEGIN
 FOREACH store IN ARRAY ARRAY['tracker_positions','positions','tracker_logs','tracker_latest','tracker_locations'] LOOP
  IF to_regclass('public.'||store) IS NULL THEN CONTINUE;END IF;
  identity_col:=CASE WHEN store='tracker_locations' THEN 'tracker_id' ELSE 'user_id' END;
  FOR j IN EXECUTE format('SELECT to_jsonb(x) FROM public.%I x WHERE org_id=$1 AND %I::text=$2',store,identity_col) USING o,u::text LOOP
   IF store='tracker_positions' AND EXISTS(SELECT 1 FROM jsonb_array_elements(m) v WHERE(v->>'position_id')::uuid=(j->>'id')::uuid) THEN CONTINUE;END IF;
   t:=coalesce(j->>'recorded_at',j->>'device_recorded_at',j->>'ts',j->>'created_at')::timestamptz;
   lat:=coalesce(j->>'lat',j->>'latitude')::float8;lng:=coalesce(j->>'lng',j->>'longitude')::float8;
   IF t IS NULL OR lat IS NULL OR lng IS NULL OR NOT isfinite(t) OR NOT(lat BETWEEN -90 AND 90 AND lng BETWEEN -180 AND 180) THEN CONTINUE;END IF;
   mac:=gps_retirement_private.capture_mac(o,u,t,lat,lng);
   IF EXISTS(SELECT 1 FROM public.tracker_positions tp JOIN jsonb_array_elements(m) v ON tp.id=(v->>'position_id')::uuid WHERE tp.org_id=o AND tp.user_id=u AND gps_retirement_private.capture_mac(o,u,tp.recorded_at,tp.lat,tp.lng)=mac) THEN RAISE EXCEPTION 'unreviewed_projection_or_duplicate' USING ERRCODE='55000';END IF;
  END LOOP;
 END LOOP;
END$$;
DO $secure$ DECLARE x text;f record;BEGIN
 FOREACH x IN ARRAY ARRAY['installation','identity_key','batches','samples'] LOOP
  EXECUTE format('ALTER TABLE gps_retirement_private.%I ENABLE ROW LEVEL SECURITY',x);
  EXECUTE format('ALTER TABLE gps_retirement_private.%I FORCE ROW LEVEL SECURITY',x);
  EXECUTE format('REVOKE ALL ON gps_retirement_private.%I FROM PUBLIC,anon,authenticated,service_role',x);
 END LOOP;
 FOR f IN SELECT oid::regprocedure::text AS signature FROM pg_proc WHERE pronamespace='gps_retirement_private'::regnamespace LOOP EXECUTE 'REVOKE ALL ON FUNCTION '||f.signature||' FROM PUBLIC,anon,authenticated,service_role';END LOOP;
END $secure$;
REVOKE ALL ON FUNCTION public.read_tracker_withdrawal_preview(text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_tracker_withdrawal_preview(text,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
