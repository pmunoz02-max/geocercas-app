-- REVIEW ONLY. Read-only RPC, Preview mujwsfhkocsuuahlrssn.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
CREATE FUNCTION public.read_assignment_history(p_org uuid,p_actor uuid,p_assignment uuid DEFAULT NULL,p_at timestamptz DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET timezone='UTC' SET statement_timeout='10s' AS $$
DECLARE activation operation_assignment_history_private.activation%ROWTYPE;
 v public.operation_assignment_versions%ROWTYPE;first_at timestamptz;next_at timestamptz;catalog jsonb;result jsonb;state text;reason text;n integer;
BEGIN
 IF coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb->>'role' IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_org IS NULL OR p_actor IS NULL OR NOT EXISTS(SELECT 1 FROM public.organizations WHERE id=p_org AND active IS DISTINCT FROM false AND NOT suspended)
 OR NOT EXISTS(SELECT 1 FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND is_active AND role IN ('owner','admin'))
 OR NOT EXISTS(SELECT 1 FROM public.memberships WHERE org_id=p_org AND user_id=p_actor AND revoked_at IS NULL AND role::text IN ('owner','admin')) THEN
  RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';
 END IF;
 IF (p_assignment IS NULL)<>(p_at IS NULL) OR (p_at IS NOT NULL AND (NOT isfinite(p_at) OR p_at>statement_timestamp())) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 SELECT * INTO activation FROM operation_assignment_history_private.activation WHERE singleton;
 IF NOT FOUND THEN RAISE EXCEPTION 'history_not_ready' USING ERRCODE='55000'; END IF;
 result:=jsonb_build_object('schema_version',1,'kind','assignment_observation_history','org_id',p_org,'snapshot_at',statement_timestamp(),
  'activation',jsonb_build_object('activated_at',activation.activated_at,'stopped_at',activation.stopped_at));
 IF p_assignment IS NULL THEN
  SELECT count(*) INTO n FROM (SELECT DISTINCT assignment_id FROM public.operation_assignment_versions WHERE org_id=p_org LIMIT 2001) x;
  IF n>2000 THEN RAISE EXCEPTION 'coverage_setup_too_large' USING ERRCODE='54000'; END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',h.assignment_id,'activity_name',h.activity_name,'last_event',h.event_kind,'latest_version',h.version,'first_observed_at',f.observed_at,'last_observed_at',h.observed_at) ORDER BY h.assignment_id),'[]'::jsonb)
  INTO catalog FROM (SELECT DISTINCT ON (assignment_id) * FROM public.operation_assignment_versions WHERE org_id=p_org ORDER BY assignment_id,version DESC) h
  JOIN public.operation_assignment_versions f ON f.org_id=h.org_id AND f.assignment_id=h.assignment_id AND f.version=1;
  result:=result||jsonb_build_object('catalog',catalog);
 ELSE
  SELECT observed_at INTO first_at FROM public.operation_assignment_versions WHERE org_id=p_org AND assignment_id=p_assignment AND version=1;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
  SELECT * INTO v FROM public.operation_assignment_versions WHERE org_id=p_org AND assignment_id=p_assignment AND observed_at<=p_at ORDER BY version DESC LIMIT 1;
  IF p_at<first_at OR v.id IS NULL THEN state:='unknown';reason:='before_first_observation';
  ELSIF activation.stopped_at IS NOT NULL AND p_at>=activation.stopped_at THEN state:='unknown';reason:='capture_stopped';
  ELSIF v.event_kind='deleted' THEN state:='deleted';
  ELSE state:='known'; END IF;
  IF v.id IS NOT NULL THEN SELECT observed_at INTO next_at FROM public.operation_assignment_versions WHERE org_id=p_org AND assignment_id=p_assignment AND version=v.version+1; END IF;
  -- Server observation boundaries, not effective task time or reconstructed GPS attribution.
  result:=result||jsonb_build_object('assignment_id',p_assignment,'requested_at',p_at,'state',state,'unknown_reason',reason,'first_observed_at',first_at,
   'version',CASE WHEN state='unknown' THEN NULL ELSE jsonb_build_object('id',v.id,'number',v.version,'event_kind',v.event_kind,'observed_at',v.observed_at,'next_observed_at',next_at,'content_sha256',v.content_sha256,'data',operation_assignment_history_private.version_payload(v)-ARRAY['org_id','assignment_id','event_kind']) END);
 END IF;
 IF octet_length(result::text)>2500000 THEN RAISE EXCEPTION 'coverage_response_too_large' USING ERRCODE='54000'; END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.read_assignment_history(uuid,uuid,uuid,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_assignment_history(uuid,uuid,uuid,timestamptz) TO service_role;
COMMIT;
