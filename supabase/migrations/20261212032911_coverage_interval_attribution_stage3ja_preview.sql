-- REVIEW ONLY. Preview mujwsfhkocsuuahlrssn. New reader only; no source/history writes.
BEGIN;
SET LOCAL lock_timeout='2s'; SET LOCAL statement_timeout='15s';
CREATE FUNCTION public.read_gps_attribution_page(
 p_org uuid,p_actor uuid,p_user uuid,p_from timestamptz,p_to timestamptz,
 p_max_accuracy integer DEFAULT 50,p_limit integer DEFAULT 10,
 p_cutoff timestamptz DEFAULT NULL,p_before_at timestamptz DEFAULT NULL,p_before_id uuid DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path='' SET timezone='UTC' SET statement_timeout='10s' AS $$
DECLARE cutoff timestamptz:=coalesce(p_cutoff,statement_timestamp()); r record; d jsonb;
 items jsonb:='[]'; counts jsonb:='{"resolved":0,"ambiguous":0,"unmatched":0,"unknown":0,"excluded":0}';
 n integer:=0; more boolean:=false; last_at timestamptz;last_id uuid; result jsonb;
BEGIN
 -- Authorization also applies to an empty page. Never derive access from the requested worker.
 IF coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb->>'role' IS DISTINCT FROM 'service_role'
 OR p_org IS NULL OR p_actor IS NULL
 OR NOT EXISTS(SELECT 1 FROM public.organizations WHERE id=p_org AND active IS DISTINCT FROM false AND NOT suspended)
 OR NOT EXISTS(SELECT 1 FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND is_active AND role IN ('owner','admin'))
 OR NOT EXISTS(SELECT 1 FROM public.memberships WHERE org_id=p_org AND user_id=p_actor AND revoked_at IS NULL AND role::text IN ('owner','admin'))
 THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_user IS NULL OR p_from IS NULL OR p_to IS NULL OR NOT isfinite(p_from) OR NOT isfinite(p_to)
 OR p_from>=p_to OR p_to-p_from>interval '24 hours' OR p_to>cutoff
 OR NOT isfinite(cutoff) OR cutoff>statement_timestamp()
 OR p_max_accuracy IS NULL OR p_max_accuracy NOT BETWEEN 1 AND 1000
 OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 10
 OR (p_before_at IS NULL)<>(p_before_id IS NULL)
 OR (p_before_at IS NOT NULL AND p_cutoff IS NULL)
 OR (p_before_at IS NOT NULL AND (NOT isfinite(p_before_at) OR p_before_at<p_from OR p_before_at>=p_to))
 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 -- Half-open declared-time interval. Receipt cutoff excludes later arrivals, not later updates.
 -- No current membership/assignment/geofence join removes old worker observations.
 FOR r IN SELECT p.id,p.recorded_at FROM public.tracker_positions p
 WHERE p.org_id=p_org AND p.user_id=p_user AND p.recorded_at>=p_from AND p.recorded_at<p_to
 AND p.created_at<=cutoff
 AND (p_before_at IS NULL OR (p.recorded_at,p.id)<(p_before_at,p_before_id))
 ORDER BY p.recorded_at DESC,p.id DESC LIMIT p_limit+1 LOOP
  IF n=p_limit THEN more:=true;EXIT;END IF;
  d:=public.read_gps_observed_attribution(p_org,p_actor,r.id,p_max_accuracy);
  IF d->>'state' IS NULL OR NOT counts ? (d->>'state') THEN RAISE EXCEPTION 'coverage_incomplete' USING ERRCODE='55000'; END IF;
  items:=items||jsonb_build_array(d);n:=n+1;last_at:=r.recorded_at;last_id:=r.id;
  counts:=jsonb_set(counts,ARRAY[d->>'state'],to_jsonb((counts->>(d->>'state'))::integer+1));
 END LOOP;
 result:=jsonb_build_object('schema_version',1,'policy_version',1,'kind','gps_attribution_page',
 'org_id',p_org,'user_id',p_user,'from_at',p_from,'to_at',p_to,'received_before',cutoff,
 'snapshot_at',statement_timestamp(),'time_basis','declared_recorded_at_unverified',
 'consistency','statement_snapshot_only','max_accuracy_m',p_max_accuracy,'limit',p_limit,
 'items',items,'page_counts',counts,'has_more',more,
 'next',CASE WHEN more THEN jsonb_build_object('before_at',last_at,'before_id',last_id) ELSE NULL END);
 IF octet_length(result::text)>2500000 THEN RAISE EXCEPTION 'coverage_response_too_large' USING ERRCODE='54000';END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.read_gps_attribution_page(uuid,uuid,uuid,timestamptz,timestamptz,integer,integer,timestamptz,timestamptz,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_gps_attribution_page(uuid,uuid,uuid,timestamptz,timestamptz,integer,integer,timestamptz,timestamptz,uuid) TO service_role;
COMMIT;
