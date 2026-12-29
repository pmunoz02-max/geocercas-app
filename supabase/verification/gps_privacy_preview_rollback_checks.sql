BEGIN;
SET LOCAL lock_timeout='2s'; SET LOCAL statement_timeout='20s';
CREATE TEMP TABLE gps_privacy_checks(name text,passed boolean,code text) ON COMMIT DROP;
DO $test$
DECLARE o uuid:='ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a';u uuid:='49715346-0f7b-4f81-9286-c27000263c0b';
f public.geofences%ROWTYPE;g extensions.geometry;la float8;lo float8;inside boolean;dist float8;pos uuid;receipt uuid:=gen_random_uuid();stamp timestamptz:=clock_timestamp()-interval '1 second';raw jsonb;reply jsonb;s text;ok boolean;
BEGIN
 SELECT * INTO STRICT f FROM public.geofences WHERE id='0504daca-3d69-4175-985d-179ed71a874b' AND org_id=o AND active IS TRUE;
 g:=CASE WHEN f.geom IS NOT NULL THEN extensions.ST_PointOnSurface(f.geom) ELSE extensions.ST_SetSRID(extensions.ST_MakePoint(f.lng,f.lat),4326) END;
 la:=extensions.ST_Y(g);lo:=extensions.ST_X(g);
 SELECT m.inside,m.boundary_m INTO inside,dist FROM gps_ingestion_private.measure_fence(f,g) m;
 IF inside IS DISTINCT FROM true THEN RAISE EXCEPTION 'inside_test_geometry_unavailable';END IF;
 SELECT m.inside,m.boundary_m INTO inside,dist FROM gps_ingestion_private.measure_fence(f,extensions.ST_SetSRID(extensions.ST_MakePoint(0,0),4326)) m;
 IF inside IS DISTINCT FROM false THEN RAISE EXCEPTION 'outside_test_geometry_ambiguous';END IF;
 ok:=false;
 BEGIN
  SET LOCAL ROLE service_role;
  INSERT INTO public.tracker_positions(org_id,user_id,lat,lng,recorded_at,source,client_position_id,is_mock) VALUES(o,u,0,0,stamp,'simulation_privacy_install',gen_random_uuid(),true);
 EXCEPTION WHEN SQLSTATE 'PT422' THEN ok:=true;s:=SQLSTATE;
 END;
 RESET ROLE;
 INSERT INTO gps_privacy_checks VALUES('direct_service_person_outside_rejected',ok,s);
 ok:=false;s:=NULL;
 BEGIN
  SET LOCAL ROLE authenticated;
  INSERT INTO public.tracker_positions(org_id,user_id,lat,lng,recorded_at,source,is_mock) VALUES(o,u,0,0,stamp,'simulation_privacy_install',true);
 EXCEPTION WHEN insufficient_privilege THEN ok:=true;s:=SQLSTATE;
 END;
 RESET ROLE;
 INSERT INTO gps_privacy_checks VALUES('direct_client_insert_denied',ok,s);
 ok:=false;s:=NULL;
 BEGIN
  SET LOCAL ROLE service_role;
  INSERT INTO public.positions(org_id,user_id,lat,lng,recorded_at,source,is_mock) VALUES(o,u,0,0,stamp,'simulation_privacy_install',true);
 EXCEPTION WHEN SQLSTATE 'PT422' THEN ok:=true;s:=SQLSTATE;
 END;
 RESET ROLE;
 INSERT INTO gps_privacy_checks VALUES('legacy_writer_outside_rejected',ok,s);
 ok:=false;s:=NULL;
 BEGIN
  SET LOCAL ROLE service_role;
  INSERT INTO public.tracker_positions_legacy(user_id,latitude,longitude) VALUES(u,0,0);
 EXCEPTION WHEN SQLSTATE 'PT422' THEN ok:=true;s:=SQLSTATE;
 END;
 RESET ROLE;
 INSERT INTO gps_privacy_checks VALUES('tenantless_legacy_rejected',ok,s);
 SET LOCAL ROLE service_role;
 INSERT INTO public.tracker_positions(org_id,user_id,lat,lng,recorded_at,source,client_position_id,is_mock) VALUES(o,u,la,lo,stamp,'simulation_privacy_install',gen_random_uuid(),true) RETURNING id INTO pos;
 RESET ROLE;
 INSERT INTO gps_privacy_checks VALUES('inside_service_insert_accepted',EXISTS(SELECT 1 FROM public.tracker_positions WHERE id=pos),NULL);
 ok:=false;s:=NULL;
 BEGIN
  SET LOCAL ROLE service_role;
  UPDATE public.tracker_positions SET lat=0,lng=0 WHERE id=pos;
 EXCEPTION WHEN SQLSTATE 'PT422' THEN ok:=true;s:=SQLSTATE;
 END;
 RESET ROLE;
 INSERT INTO gps_privacy_checks VALUES('update_cannot_move_outside',ok,s);
 raw:=jsonb_build_object('lat',la,'lng',lo,'recorded_at',stamp::text,'source','simulation_privacy_install');
 reply:=jsonb_build_object('kind','tracker_ingest_receipt','schema_version',1,'ok',true,'stored',true,'receipt_id',receipt,'org_id',o,'user_id',u,'position_id',pos,'recorded_at',stamp::text);
 INSERT INTO gps_ingestion_private.receipts(id,org_id,user_id,request_key,raw_payload,position_id,response) VALUES(receipt,o,u,'privacy-install-rollback:'||receipt::text,raw,pos,reply);
 INSERT INTO gps_privacy_checks VALUES('coherent_inside_receipt_accepted',EXISTS(SELECT 1 FROM gps_ingestion_private.receipts WHERE id=receipt),NULL);
 INSERT INTO gps_privacy_checks VALUES('3b_remains_off',NOT EXISTS(SELECT 1 FROM gps_ingestion_private.org_policy WHERE enabled),NULL);
 IF EXISTS(SELECT 1 FROM gps_privacy_checks WHERE passed IS DISTINCT FROM true) THEN RAISE EXCEPTION 'gps_privacy_verification_failed';END IF;
END $test$;
SELECT jsonb_build_object('checks',jsonb_agg(to_jsonb(t)),'passed',count(*) FILTER(WHERE passed),'rolled_back',true,'synthetic',true) FROM gps_privacy_checks t;
ROLLBACK;