-- Stage 3A proposal: Preview mujwsfhkocsuuahlrssn only. NOT APPLIED.
-- Read-only, service-role-only wrapper around the existing spatial route source.
BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '15s';
CREATE FUNCTION public.read_gps_coverage_page(
 p_org uuid, p_actor uuid, p_from timestamptz, p_to timestamptz,
 p_user uuid DEFAULT NULL, p_geofence uuid DEFAULT NULL,
 p_limit integer DEFAULT 500, p_snapshot timestamptz DEFAULT NULL,
 p_context text DEFAULT NULL, p_after_at timestamptz DEFAULT NULL,
 p_after_id uuid DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER
SET search_path = pg_catalog, public, extensions, pg_temp
SET timezone = 'UTC'
AS $coverage$
DECLARE
 v_snapshot timestamptz := coalesce(p_snapshot, statement_timestamp());
 v_hash text; v_source_hash text; v_geo_hash text;
 v_raw_count integer; v_unknown_receipt integer; v_items jsonb;
 v_more boolean; v_cursor jsonb; v_cursor_valid boolean;
BEGIN
 -- The API must derive p_actor from verified Auth. A runtime is not a manager.
 IF p_org IS NULL OR p_actor IS NULL OR NOT EXISTS (
  SELECT 1 FROM public.org_members om JOIN public.memberships m
   ON m.org_id=om.org_id AND m.user_id=om.user_id
  WHERE om.org_id=p_org AND om.user_id=p_actor AND om.is_active IS TRUE
   AND om.role IN ('owner','admin') AND m.role::text IN ('owner','admin')
   AND m.revoked_at IS NULL
 ) THEN RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='forbidden'; END IF;
 IF p_from IS NULL OR p_to IS NULL OR NOT isfinite(p_from) OR NOT isfinite(p_to)
  OR p_from>=p_to OR p_to-p_from>interval '24 hours'
  OR NOT isfinite(v_snapshot) OR v_snapshot>statement_timestamp()
  OR v_snapshot<statement_timestamp()-interval '15 minutes' OR p_to>v_snapshot
  OR p_limit IS NULL OR p_limit<1 OR p_limit>1000
  OR ((p_after_at IS NULL) <> (p_after_id IS NULL))
  OR (p_after_at IS NOT NULL AND (NOT isfinite(p_after_at) OR p_snapshot IS NULL OR p_context IS NULL))
  OR (p_context IS NOT NULL AND p_context !~ '^[0-9a-f]{32}$')
 THEN RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='invalid_request'; END IF;
 IF p_geofence IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.geofences g WHERE g.org_id=p_org AND g.id=p_geofence)
 THEN RAISE EXCEPTION USING ERRCODE='P0002', MESSAGE='not_found'; END IF;
 IF p_user IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.org_members om JOIN public.memberships m ON m.org_id=om.org_id AND m.user_id=om.user_id WHERE om.org_id=p_org AND om.user_id=p_user AND om.is_active IS TRUE AND m.revoked_at IS NULL)
 THEN RAISE EXCEPTION USING ERRCODE='P0002', MESSAGE='not_found'; END IF;
 -- A single statement snapshot per page; fixed receipt cutoff excludes late arrivals.
 -- Recompute a source/context digest on every page: edits/deletions fail closed.
 WITH raw AS MATERIALIZED (
  SELECT r.* FROM public.get_tracker_route_positions_preview(p_org,p_from,p_to) r
  WHERE r.org_id=p_org AND r.recorded_at>=p_from AND r.recorded_at<p_to
   AND (p_user IS NULL OR r.user_id=p_user)
   AND (p_geofence IS NULL OR r.geofence_id=p_geofence)
   AND (r.created_at IS NULL OR r.created_at<=v_snapshot)
  ORDER BY r.recorded_at,r.id LIMIT 10001
 ), eligible AS MATERIALIZED (
  SELECT * FROM raw WHERE created_at IS NOT NULL
 ), ordered AS (
  SELECT e.* FROM eligible e
  WHERE p_after_at IS NULL OR (e.recorded_at,e.id)>(p_after_at,p_after_id)
  ORDER BY e.recorded_at,e.id LIMIT p_limit+1
 ), page AS MATERIALIZED (
  SELECT * FROM ordered ORDER BY recorded_at,id LIMIT p_limit
 )
 SELECT (SELECT count(*) FROM raw),
  (SELECT count(*) FROM raw WHERE created_at IS NULL),
  (SELECT md5(coalesce(string_agg(md5(to_jsonb(e)::text),'' ORDER BY e.recorded_at,e.id),'')) FROM eligible e),
  (SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY p.recorded_at,p.id),'[]'::jsonb) FROM page p),
  (SELECT count(*)>p_limit FROM ordered),
  (SELECT jsonb_build_object('recorded_at',p.recorded_at,'id',p.id) FROM page p ORDER BY p.recorded_at DESC,p.id DESC LIMIT 1),
  (p_after_at IS NULL OR EXISTS(SELECT 1 FROM eligible e WHERE e.recorded_at=p_after_at AND e.id=p_after_id))
 INTO v_raw_count,v_unknown_receipt,v_source_hash,v_items,v_more,v_cursor,v_cursor_valid;
 IF v_raw_count>10000 THEN RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='coverage_window_too_large'; END IF;
 SELECT md5(coalesce(string_agg(md5(to_jsonb(g)::text),'' ORDER BY g.id),'')) INTO v_geo_hash
 FROM public.geofences g WHERE g.org_id=p_org AND (p_geofence IS NULL OR g.id=p_geofence);
 v_hash := md5(jsonb_build_object('org',p_org,'actor',p_actor,'from',p_from,'to',p_to,
  'user',p_user,'geofence',p_geofence,'snapshot',v_snapshot,'source',v_source_hash,
  'geofences',v_geo_hash,'unknown_receipt',v_unknown_receipt)::text);
 IF p_context IS NOT NULL AND p_context<>v_hash THEN RAISE EXCEPTION USING ERRCODE='PT409', MESSAGE='coverage_context_changed'; END IF;
 IF NOT v_cursor_valid THEN RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='invalid_cursor'; END IF;
 RETURN jsonb_build_object('schema_version',1,'source','assigned_route_positions',
  'historical_scope','current_assignments_and_geometry','window_from',p_from,'window_to',p_to,
  'snapshot_at',v_snapshot,'context_hash',v_hash,'items',v_items,'has_more',v_more,
  'next_cursor',CASE WHEN v_more THEN v_cursor ELSE NULL END,
  'excluded_without_receipt',v_unknown_receipt);
END;
$coverage$;
REVOKE ALL ON FUNCTION public.read_gps_coverage_page(uuid,uuid,timestamptz,timestamptz,uuid,uuid,integer,timestamptz,text,timestamptz,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_gps_coverage_page(uuid,uuid,timestamptz,timestamptz,uuid,uuid,integer,timestamptz,text,timestamptz,uuid) TO service_role;
COMMIT;
