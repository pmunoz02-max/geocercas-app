BEGIN READ ONLY;SET LOCAL statement_timeout='25s';
WITH pilot AS(SELECT p.*,r.id AS receipt_id,r.request_key,r.created_at AS receipt_created_at,md5(to_jsonb(p)::text) AS position_md5,md5(to_jsonb(r)::text) AS receipt_md5,encode(sha256(convert_to(r.raw_payload::text,'UTF8')),'hex') AS payload_sha256,encode(sha256(convert_to(jsonb_build_array(p.org_id,p.user_id,p.recorded_at,p.lat,p.lng)::text,'UTF8')),'hex') AS capture_sha256
FROM public.tracker_positions p JOIN gps_ingestion_private.receipts r ON r.position_id=p.id AND r.org_id=p.org_id AND r.user_id=p.user_id
WHERE r.org_id='ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a' AND r.user_id='49715346-0f7b-4f81-9286-c27000263c0b' AND r.created_at>='2026-12-29T15:56:59Z' AND r.created_at<'2026-12-29T16:03:21Z'),
assess AS(
SELECT p.*,a.id AS assignment_version_id,a.assignment_id,g.id AS geometry_version_id,g.geometry_sha256,
extensions.ST_Covers(g.geom,extensions.ST_SetSRID(extensions.ST_MakePoint(p.lng,p.lat),4326)) AS inside_historical,
(SELECT inside FROM gps_ingestion_private.measure_fence(f,extensions.ST_SetSRID(extensions.ST_MakePoint(p.lng,p.lat),4326))) AS inside_current,
extensions.ST_Equals(g.geom,f.geom) AS same_geometry
FROM pilot p
LEFT JOIN LATERAL(SELECT v.* FROM public.operation_assignment_versions v WHERE v.org_id=p.org_id AND v.assignment_id='ebd326a5-a827-4538-a03d-36e18b045463' AND v.observed_at<=p.recorded_at ORDER BY v.observed_at DESC,v.version DESC LIMIT 1) a ON true
LEFT JOIN LATERAL(SELECT v.* FROM public.operation_geofence_versions v WHERE v.org_id=p.org_id AND v.geofence_id=a.geofence_id AND v.observed_at<=p.recorded_at ORDER BY v.observed_at DESC,v.version DESC LIMIT 1) g ON true
LEFT JOIN public.geofences f ON f.id=g.geofence_id AND f.org_id=p.org_id)
SELECT jsonb_build_object(
'manifest',(SELECT jsonb_agg(jsonb_build_object('position_id',id,'receipt_id',receipt_id,'client_position_id',client_position_id,'request_key',request_key,'recorded_at',recorded_at,'receipt_created_at',receipt_created_at,'position_md5',position_md5,'receipt_md5',receipt_md5,'payload_sha256',payload_sha256,'capture_sha256',capture_sha256,'assignment_version_id',assignment_version_id,'geometry_version_id',geometry_version_id,'inside_historical',inside_historical,'inside_current',inside_current,'same_geometry',same_geometry) ORDER BY receipt_created_at,receipt_id) FROM assess),
'counts',(SELECT jsonb_build_object('candidates',count(*),'outside',count(*) FILTER(WHERE inside_historical=false AND inside_current=false AND same_geometry),'inside',count(*) FILTER(WHERE inside_historical=true OR inside_current=true),'unknown',count(*) FILTER(WHERE inside_historical IS NULL OR inside_current IS NULL OR same_geometry IS DISTINCT FROM true)) FROM assess),
'retained_actor_points',(SELECT count(*) FROM public.tracker_positions p WHERE org_id='ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a' AND user_id='49715346-0f7b-4f81-9286-c27000263c0b' AND NOT EXISTS(SELECT 1 FROM pilot x WHERE x.id=p.id)),
'latest_retained',(SELECT jsonb_build_object('position_id',p.id,'recorded_at',p.recorded_at,'source',p.source) FROM public.tracker_positions p WHERE org_id='ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a' AND user_id='49715346-0f7b-4f81-9286-c27000263c0b' AND NOT EXISTS(SELECT 1 FROM pilot x WHERE x.id=p.id) ORDER BY recorded_at DESC,id DESC LIMIT 1),
'state_context_matches',(SELECT st.context_hash=encode(sha256(convert_to(jsonb_build_array(f.id,f.geom::text,f.geojson,f.lat,f.lng,f.radius_m,f.active,ARRAY['ebd326a5-a827-4538-a03d-36e18b045463'::uuid],2,0)::text,'UTF8')),'hex') FROM gps_ingestion_private.fence_state st JOIN public.geofences f ON f.id=st.geofence_id WHERE st.org_id='ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a' AND st.user_id='49715346-0f7b-4f81-9286-c27000263c0b'));
ROLLBACK;