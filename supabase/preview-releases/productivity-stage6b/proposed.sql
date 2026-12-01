-- REVIEW ONLY: exclusively Preview mujwsfhkocsuuahlrssn. Requires exact authorization.
-- Adds a bounded read RPC; no table grants, data updates, activations or GPS changes.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $$ BEGIN
 IF to_regprocedure('public.read_operations_productivity_source(uuid,uuid,uuid[])') IS NOT NULL THEN
  RAISE EXCEPTION 'productivity_source_already_exists';
 END IF;
END $$;
CREATE FUNCTION public.read_operations_productivity_source(p_org uuid,p_actor uuid,p_orders uuid[])
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path='' SET statement_timeout='15s' SET lock_timeout='2s' SET timezone='UTC' AS $$
DECLARE result jsonb; wanted integer; found_orders integer; entry_count integer;
BEGIN
 IF coalesce(current_setting('request.jwt.claims',true),'')='' OR
    coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'role','')<>'service_role' THEN
  RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.organizations o JOIN public.org_members m ON m.org_id=o.id
  JOIN public.memberships legacy ON legacy.org_id=o.id AND legacy.user_id=m.user_id
  WHERE o.id=p_org AND o.active IS TRUE AND o.suspended IS FALSE AND m.user_id=p_actor
  AND m.is_active IS TRUE AND m.role IN ('owner','admin') AND legacy.revoked_at IS NULL AND legacy.role IN ('owner','admin')) THEN
  RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';
 END IF;
 wanted:=cardinality(p_orders);
 IF wanted IS NULL OR wanted<1 OR wanted>50 OR array_position(p_orders,NULL) IS NOT NULL OR
    (SELECT count(DISTINCT id) FROM unnest(p_orders) x(id))<>wanted THEN
  RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';
 END IF;
 SELECT count(*) INTO found_orders FROM public.work_orders WHERE org_id=p_org AND id=ANY(p_orders);
 IF found_orders<>wanted THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 SELECT count(*) INTO entry_count FROM (
  SELECT e.id FROM public.work_progress_entries e JOIN public.work_execution_sessions s ON s.org_id=e.org_id AND s.id=e.session_id
  WHERE s.org_id=p_org AND s.work_order_id=ANY(p_orders) LIMIT 10001
 ) bounded;
 IF entry_count>10000 THEN RAISE EXCEPTION 'report_limit' USING ERRCODE='54000'; END IF;
 SELECT jsonb_build_object('schema_version',1,'kind','operations_productivity_source','org_id',p_org,'user_id',p_actor,
  'generated_at',to_char(statement_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'reports',coalesce(jsonb_agg(jsonb_build_object(
   'order',jsonb_build_object('id',w.id,'org_id',w.org_id,'version',w.version::text,'title',w.title,'unit_id',w.unit_id,'activity_id',w.activity_id,'geofence_id',w.geofence_id,'target_quantity',w.target_quantity::text),
   'unit',jsonb_build_object('id',u.id,'org_id',u.org_id,'symbol',u.symbol,'dimension',u.dimension,'decimal_places',u.decimal_places),
   'entries',progress.entries,'totals',progress.totals
  ) ORDER BY w.id),'[]'::jsonb)) INTO result
 FROM public.work_orders w JOIN public.operation_units u ON u.org_id=w.org_id AND u.id=w.unit_id
 CROSS JOIN LATERAL (
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',e.id,'org_id',e.org_id,'session_id',e.session_id,
   'actor_id',s.actor_id,'participant_id',s.participant_id,'crew_id',cm.crew_id,'crew_name_snapshot',pc.crew_name_snapshot,
   'declared_quantity',e.declared_quantity::text,'approved_quantity',e.approved_quantity::text,'review_status',e.review_status,
   'recorded_at',to_char(e.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
  ) ORDER BY e.recorded_at,e.id),'[]'::jsonb) entries,
  jsonb_build_object('scope','order','declared',coalesce(sum(e.declared_quantity),0)::text,
   'approved',coalesce(sum(e.approved_quantity),0)::text,
   'pending',coalesce(sum(e.declared_quantity) FILTER(WHERE e.review_status='pending'),0)::text,
   'rejected',coalesce(sum(e.declared_quantity) FILTER(WHERE e.review_status='rejected'),0)::text) totals
  FROM public.work_progress_entries e JOIN public.work_execution_sessions s ON s.org_id=e.org_id AND s.id=e.session_id
  LEFT JOIN public.work_participant_crews pc ON pc.org_id=s.org_id AND pc.participant_id=s.participant_id
  LEFT JOIN public.work_crew_memberships cm ON cm.org_id=pc.org_id AND cm.id=pc.membership_id
  WHERE s.org_id=w.org_id AND s.work_order_id=w.id
 ) progress WHERE w.org_id=p_org AND w.id=ANY(p_orders);
 IF jsonb_array_length(result->'reports')<>wanted THEN RAISE EXCEPTION 'invalid_source' USING ERRCODE='22023'; END IF;
 IF octet_length(result::text)>2000000 THEN RAISE EXCEPTION 'report_limit' USING ERRCODE='54000'; END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.read_operations_productivity_source(uuid,uuid,uuid[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_operations_productivity_source(uuid,uuid,uuid[]) TO service_role;
COMMENT ON FUNCTION public.read_operations_productivity_source(uuid,uuid,uuid[]) IS 'Preview 6B: bounded manager-only stable snapshot; exact decimal text; no direct client access.';
NOTIFY pgrst,'reload schema';
COMMIT;
