-- REVIEW ONLY: exclusively Preview mujwsfhkocsuuahlrssn; exact approval required.
-- Read and deterministic projection only. No reservation, occurrence, mutation or cron.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
CREATE FUNCTION operation_automation_private.require_recurrence_reader(p_org uuid,p_actor uuid) RETURNS void
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'role','')<>'service_role'
 OR NOT EXISTS(SELECT 1 FROM public.organizations WHERE id=p_org AND active IS TRUE AND suspended IS FALSE)
 OR NOT EXISTS(SELECT 1 FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND is_active IS TRUE AND role IN ('owner','admin'))
 OR NOT EXISTS(SELECT 1 FROM public.memberships WHERE org_id=p_org AND user_id=p_actor AND revoked_at IS NULL AND role IN ('owner','admin'))
 THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
END $$;
CREATE FUNCTION operation_automation_private.recurrence_document(r public.operation_automation_recurrences) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
 SELECT (to_jsonb(r)-'version')||jsonb_build_object('version',r.version::text,
 'created_at',to_char(r.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
 'updated_at',to_char(r.updated_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
 'creator_active',EXISTS(SELECT 1 FROM public.org_members m WHERE m.org_id=r.org_id AND m.user_id=r.created_by AND m.is_active IS TRUE AND m.role IN ('owner','admin')) AND EXISTS(SELECT 1 FROM public.memberships m WHERE m.org_id=r.org_id AND m.user_id=r.created_by AND m.revoked_at IS NULL AND m.role IN ('owner','admin')),
 'source_versions_current',(SELECT count(*) BETWEEN 1 AND 50 AND coalesce(bool_and(w.id IS NOT NULL AND w.version IS NOT DISTINCT FROM j.expected_version),false) FROM public.operation_automation_job_orders j LEFT JOIN public.work_orders w ON w.org_id=j.org_id AND w.id=j.work_order_id WHERE j.org_id=r.org_id AND j.job_id=r.template_job_id))
$$;
CREATE FUNCTION public.read_operation_automation_recurrences(p_org uuid,p_actor uuid,p_id uuid DEFAULT NULL,p_after uuid DEFAULT NULL,p_limit integer DEFAULT 25) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE result jsonb; item public.operation_automation_recurrences%ROWTYPE;
BEGIN
 PERFORM operation_automation_private.require_recurrence_reader(p_org,p_actor);
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 25 OR (p_id IS NOT NULL AND p_after IS NOT NULL) THEN RAISE EXCEPTION 'invalid_query' USING ERRCODE='22023'; END IF;
 IF p_id IS NOT NULL THEN
  SELECT * INTO item FROM public.operation_automation_recurrences WHERE org_id=p_org AND id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
  SELECT jsonb_build_object('item',operation_automation_private.recurrence_document(item),'events',coalesce(jsonb_agg((to_jsonb(e)-'version'-'snapshot')||jsonb_build_object('version',e.version::text,'snapshot',(e.snapshot-'version')||jsonb_build_object('version',e.snapshot->>'version')) ORDER BY e.version DESC),'[]'::jsonb),'events_has_more',(SELECT count(*)>50 FROM public.operation_automation_recurrence_events WHERE org_id=p_org AND recurrence_id=p_id)) INTO result FROM (SELECT * FROM public.operation_automation_recurrence_events WHERE org_id=p_org AND recurrence_id=p_id ORDER BY version DESC LIMIT 50) e;
 ELSE
  SELECT jsonb_build_object('items',coalesce(jsonb_agg(operation_automation_private.recurrence_document(s) ORDER BY s.id),'[]'::jsonb),'has_more',(SELECT count(*)>p_limit FROM public.operation_automation_recurrences WHERE org_id=p_org AND (p_after IS NULL OR id>p_after)),'next_after',CASE WHEN count(*)=p_limit THEN max(s.id::text) ELSE NULL END) INTO result FROM (SELECT * FROM public.operation_automation_recurrences WHERE org_id=p_org AND (p_after IS NULL OR id>p_after) ORDER BY id LIMIT p_limit) s;
 END IF;
 RETURN jsonb_build_object('schema_version',1,'kind','automation_recurrences','org_id',p_org,'user_id',p_actor,'read_only',true,'execution_enabled',false,'snapshot_at',to_char(statement_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))||result;
END $$;

-- IANA offsets have integral seconds. Enumerate all offsets in +/-24h and
-- round-trip each UTC candidate, avoiding PostgreSQL's default ambiguity choice.
-- This includes historical second offsets and whole skipped calendar dates.
CREATE FUNCTION operation_automation_private.recurrence_local_instant(p_local timestamp,p_zone text) RETURNS timestamptz
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
DECLARE result timestamptz;
BEGIN
 IF p_local IS NULL OR NOT isfinite(p_local) OR p_local<timestamp '2000-01-01' OR p_local>=timestamp '2101-01-01' OR NOT EXISTS(SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name=p_zone AND (name='UTC' OR name LIKE '%/%') AND name NOT LIKE 'posix/%' AND name NOT LIKE 'right/%') THEN RAISE EXCEPTION 'invalid_resolution_input' USING ERRCODE='22023'; END IF;
 SELECT min(c.instant) INTO result FROM generate_series(-86400,86400) AS n(seconds)
 CROSS JOIN LATERAL (SELECT (p_local AT TIME ZONE 'UTC')+n.seconds*interval '1 second' AS instant) c
 WHERE c.instant AT TIME ZONE p_zone=p_local;
 RETURN result;
END $$;
CREATE FUNCTION public.resolve_operation_automation_recurrence(p_org uuid,p_actor uuid,p_id uuid,p_from timestamptz,p_days integer DEFAULT 7,p_limit integer DEFAULT 10) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE r public.operation_automation_recurrences%ROWTYPE; finish timestamptz; d date; last_day date; local_slot timestamp; instant timestamptz; slots jsonb:='[]'::jsonb; total integer:=0; gaps integer:=0; doc jsonb;
BEGIN
 PERFORM operation_automation_private.require_recurrence_reader(p_org,p_actor);
 IF p_id IS NULL OR p_from IS NULL OR NOT isfinite(p_from) OR p_from<timestamptz '2000-01-02Z' OR p_from>=timestamptz '2100-12-20Z' OR p_days IS NULL OR p_days NOT BETWEEN 1 AND 7 OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 10 THEN RAISE EXCEPTION 'invalid_resolution_input' USING ERRCODE='22023'; END IF;
 SELECT * INTO r FROM public.operation_automation_recurrences WHERE org_id=p_org AND id=p_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
 IF r.dst_policy<>'skip_gap_once_earlier' OR r.missed_policy<>'skip' THEN RAISE EXCEPTION 'unsupported_policy' USING ERRCODE='22023'; END IF;
 finish:=p_from+p_days*interval '24 hours';
 -- UTC dates +/-1 cover every timezone's local date even across date-line jumps.
 d:=greatest(r.starts_on,(p_from AT TIME ZONE 'UTC')::date-1);
 last_day:=least(r.ends_on,(finish AT TIME ZONE 'UTC')::date+1);
 WHILE d<=last_day LOOP
  IF r.cadence='daily' OR extract(isodow FROM d)=r.iso_weekday THEN
   local_slot:=d+r.local_time;
   instant:=operation_automation_private.recurrence_local_instant(local_slot,r.time_zone);
   IF instant IS NULL THEN gaps:=gaps+1;
   ELSIF instant>=p_from AND instant<finish THEN
    total:=total+1;
    IF jsonb_array_length(slots)<p_limit THEN slots:=slots||jsonb_build_array(jsonb_build_object('local_date',d::text,'local_time',r.local_time::text,'due_at',to_char(instant AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'expires_at',to_char((instant+r.window_minutes*interval '1 minute') AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))); END IF;
   END IF;
  END IF;
  d:=d+1;
 END LOOP;
 doc:=operation_automation_private.recurrence_document(r);
 RETURN jsonb_build_object('schema_version',1,'kind','automation_recurrence_projection','org_id',p_org,'user_id',p_actor,'projection_only',true,'execution_enabled',false,'requires_revalidation',true,'resolution_basis','server_tzdata','snapshot_at',to_char(statement_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'from',to_char(p_from AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'until',to_char(finish AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'days',p_days,'limit',p_limit,'item',doc,'rule_authorized_and_current',r.status='active' AND (doc->>'creator_active')::boolean AND (doc->>'source_versions_current')::boolean,'count',total,'has_more',total>p_limit,'gap_dates_checked',gaps,'slots',slots);
END $$;
REVOKE ALL ON FUNCTION operation_automation_private.require_recurrence_reader(uuid,uuid),operation_automation_private.recurrence_document(public.operation_automation_recurrences),operation_automation_private.recurrence_local_instant(timestamp,text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.read_operation_automation_recurrences(uuid,uuid,uuid,uuid,integer),public.resolve_operation_automation_recurrence(uuid,uuid,uuid,timestamptz,integer,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_operation_automation_recurrences(uuid,uuid,uuid,uuid,integer),public.resolve_operation_automation_recurrence(uuid,uuid,uuid,timestamptz,integer,integer) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
