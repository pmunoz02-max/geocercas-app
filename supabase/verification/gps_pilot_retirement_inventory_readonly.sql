-- Proposed inventory only. NOT EXECUTED. Not a DELETE allowlist.
BEGIN READ ONLY;
SELECT p.id AS position_id,p.client_position_id,r.id AS receipt_id,p.org_id,p.user_id,p.source,p.recorded_at,p.created_at,r.created_at AS receipt_created_at,
 md5(to_jsonb(p)::text) AS position_fingerprint,md5(r.raw_payload::text) AS payload_fingerprint,
 (SELECT count(*) FROM public.tracker_geofence_events e WHERE e.gps_position_id=p.id OR e.gps_receipt_id=r.id) AS linked_events,
 (SELECT inside FROM gps_ingestion_private.measure_fence(g,extensions.ST_SetSRID(extensions.ST_MakePoint(p.lng,p.lat),4326))) AS inside_current_quitoa_not_historical_proof
FROM gps_ingestion_private.receipts r JOIN public.tracker_positions p ON p.id=r.position_id AND p.org_id=r.org_id AND p.user_id=r.user_id
JOIN public.geofences g ON g.org_id=p.org_id AND g.id='0504daca-3d69-4175-985d-179ed71a874b'
WHERE r.org_id='ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a' AND r.user_id='49715346-0f7b-4f81-9286-c27000263c0b'
AND r.created_at>='2026-12-29T15:56:59Z' AND r.created_at<'2026-12-29T16:03:21Z'
ORDER BY r.created_at,r.id;
ROLLBACK;
