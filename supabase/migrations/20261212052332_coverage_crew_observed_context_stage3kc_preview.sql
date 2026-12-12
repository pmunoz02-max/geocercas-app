-- REVIEW ONLY. Read-only historical crew readers. Preview mujwsfhkocsuuahlrssn only.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
CREATE FUNCTION public.read_crew_membership_history(p_org uuid,p_actor uuid,p_membership uuid DEFAULT NULL,p_at timestamptz DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET timezone='UTC' SET statement_timeout='10s' AS $$
DECLARE activation operation_crew_history_private.activation%ROWTYPE;v public.operation_crew_membership_versions%ROWTYPE;
 first_at timestamptz;next_at timestamptz;catalog jsonb;result jsonb;state text;reason text;n integer;
BEGIN
 IF coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb->>'role' IS DISTINCT FROM 'service_role'
 OR p_org IS NULL OR p_actor IS NULL
 OR NOT EXISTS(SELECT 1 FROM public.organizations WHERE id=p_org AND active IS DISTINCT FROM false AND NOT suspended)
 OR NOT EXISTS(SELECT 1 FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND is_active AND role IN ('owner','admin'))
 OR NOT EXISTS(SELECT 1 FROM public.memberships WHERE org_id=p_org AND user_id=p_actor AND revoked_at IS NULL AND role::text IN ('owner','admin')) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 IF (p_membership IS NULL)<>(p_at IS NULL) OR (p_at IS NOT NULL AND (NOT isfinite(p_at) OR p_at>statement_timestamp())) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 SELECT * INTO activation FROM operation_crew_history_private.activation WHERE singleton;
 IF NOT FOUND THEN RAISE EXCEPTION 'history_not_ready' USING ERRCODE='55000';END IF;
 result:=jsonb_build_object('schema_version',1,'kind','crew_membership_observation_history','org_id',p_org,'snapshot_at',statement_timestamp(),
 'activation',jsonb_build_object('activated_at',activation.activated_at,'stopped_at',activation.stopped_at));
 IF p_membership IS NULL THEN
  SELECT count(*) INTO n FROM (SELECT DISTINCT membership_id FROM public.operation_crew_membership_versions WHERE org_id=p_org LIMIT 2001) t;
  IF n>2000 THEN RAISE EXCEPTION 'coverage_setup_too_large' USING ERRCODE='54000';END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',h.membership_id,'crew_id',h.crew_id,'crew_name',h.crew_name,'last_event',h.event_kind,'latest_version',h.version,'first_observed_at',f.observed_at,'last_observed_at',h.observed_at) ORDER BY h.membership_id),'[]'::jsonb)
  INTO catalog FROM (SELECT DISTINCT ON (membership_id) * FROM public.operation_crew_membership_versions WHERE org_id=p_org ORDER BY membership_id,version DESC) h
  JOIN public.operation_crew_membership_versions f ON f.org_id=h.org_id AND f.membership_id=h.membership_id AND f.version=1;
  result:=result||jsonb_build_object('catalog',catalog);
 ELSE
  SELECT observed_at INTO first_at FROM public.operation_crew_membership_versions WHERE org_id=p_org AND membership_id=p_membership AND version=1;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002';END IF;
  SELECT * INTO v FROM public.operation_crew_membership_versions WHERE org_id=p_org AND membership_id=p_membership AND observed_at<=p_at ORDER BY version DESC LIMIT 1;
  IF p_at<first_at OR v.id IS NULL THEN state:='unknown';reason:='before_first_observation';
  ELSIF activation.stopped_at IS NOT NULL AND p_at>=activation.stopped_at THEN state:='unknown';reason:='capture_stopped';
  ELSIF v.event_kind='deleted' THEN state:='deleted';ELSE state:='known';END IF;
  IF v.id IS NOT NULL THEN SELECT observed_at INTO next_at FROM public.operation_crew_membership_versions WHERE org_id=p_org AND membership_id=p_membership AND version=v.version+1;END IF;
  result:=result||jsonb_build_object('membership_id',p_membership,'requested_at',p_at,'state',state,'unknown_reason',reason,'first_observed_at',first_at,
   'version',CASE WHEN state='unknown' THEN NULL ELSE jsonb_build_object('id',v.id,'number',v.version,'event_kind',v.event_kind,'observed_at',v.observed_at,'next_observed_at',next_at,'content_sha256',v.content_sha256,
    'data',(operation_crew_history_private.version_payload(v)-ARRAY['org_id','membership_id','event_kind'])||jsonb_build_object('crew_source_version',v.crew_source_version::text)) END);
 END IF;
 IF octet_length(result::text)>2500000 THEN RAISE EXCEPTION 'coverage_response_too_large' USING ERRCODE='54000';END IF;RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.read_crew_membership_history(uuid,uuid,uuid,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_crew_membership_history(uuid,uuid,uuid,timestamptz) TO service_role;

CREATE FUNCTION public.read_user_observed_crews(p_org uuid,p_actor uuid,p_user uuid,p_at timestamptz) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET timezone='UTC' SET statement_timeout='10s' AS $$
DECLARE activation operation_crew_history_private.activation%ROWTYPE;mid uuid;h jsonb;v jsonb;d jsonb;items jsonb:='[]';ids jsonb:='[]';result jsonb;
 scanned integer:=0;unobserved integer:=0;unknowns integer:=0;conflicts integer:=0;n integer;eligibility text;state text;reason text;
BEGIN
 IF coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb->>'role' IS DISTINCT FROM 'service_role'
 OR p_org IS NULL OR p_actor IS NULL
 OR NOT EXISTS(SELECT 1 FROM public.organizations WHERE id=p_org AND active IS DISTINCT FROM false AND NOT suspended)
 OR NOT EXISTS(SELECT 1 FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND is_active AND role IN ('owner','admin'))
 OR NOT EXISTS(SELECT 1 FROM public.memberships WHERE org_id=p_org AND user_id=p_actor AND revoked_at IS NULL AND role::text IN ('owner','admin')) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 IF p_user IS NULL OR p_at IS NULL OR NOT isfinite(p_at) OR p_at>statement_timestamp() THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 SELECT * INTO activation FROM operation_crew_history_private.activation WHERE singleton;
 IF NOT FOUND THEN RAISE EXCEPTION 'history_not_ready' USING ERRCODE='55000';END IF;
 IF p_at<activation.activated_at THEN state:='unknown';reason:='before_capture_activation';
 ELSIF activation.stopped_at IS NOT NULL AND p_at>=activation.stopped_at THEN state:='unknown';reason:='capture_stopped';
 ELSE
  SELECT count(*) INTO n FROM (SELECT DISTINCT membership_id FROM public.operation_crew_membership_versions WHERE org_id=p_org LIMIT 2001) t;
  IF n>2000 THEN RAISE EXCEPTION 'coverage_setup_too_large' USING ERRCODE='54000';END IF;
  FOR mid IN SELECT DISTINCT membership_id FROM public.operation_crew_membership_versions WHERE org_id=p_org ORDER BY membership_id LOOP
   scanned:=scanned+1;h:=public.read_crew_membership_history(p_org,p_actor,mid,p_at);
   IF h->>'state'='unknown' THEN unobserved:=unobserved+1;unknowns:=unknowns+1;CONTINUE;END IF;
   IF h->>'state'='deleted' THEN CONTINUE;END IF;
   v:=h->'version';d:=v->'data';
   IF p_at<(d->>'joined_at')::timestamptz OR (d->>'left_at' IS NOT NULL AND p_at>=(d->>'left_at')::timestamptz) THEN CONTINUE;END IF;
   IF d->>'personal_user_id' IS NOT NULL AND (d->>'personal_user_id')::uuid<>p_user THEN CONTINUE;END IF;
   IF d->>'crew_active'='false' THEN eligibility:='inactive';
   ELSIF d->>'personal_user_id' IS NULL THEN eligibility:='unknown_user';unknowns:=unknowns+1;
   ELSIF d->>'crew_active' IS NULL THEN eligibility:='unknown_crew_state';unknowns:=unknowns+1;
   ELSE eligibility:='matched';END IF;
   items:=items||jsonb_build_array(jsonb_build_object('membership_id',mid,'version_id',v->'id','version',v->'number','observed_at',v->'observed_at','next_observed_at',v->'next_observed_at','content_sha256',v->'content_sha256',
    'crew_id',d->'crew_id','personal_id',d->'personal_id','personal_user_id',d->'personal_user_id','crew_name',d->'crew_name','crew_active',d->'crew_active','crew_source_version',d->'crew_source_version','joined_at',d->'joined_at','left_at',d->'left_at','eligibility',eligibility));
  END LOOP;
  SELECT coalesce(jsonb_agg(x ORDER BY x),'[]'::jsonb) INTO ids FROM (SELECT DISTINCT item->>'crew_id' x FROM jsonb_array_elements(items) AS a(item) WHERE item->>'eligibility'='matched') t;
  SELECT count(*) INTO conflicts FROM (SELECT item->>'crew_id' FROM jsonb_array_elements(items) AS a(item) GROUP BY item->>'crew_id'
   HAVING count(DISTINCT jsonb_build_object('name',item->'crew_name','active',item->'crew_active','version',item->'crew_source_version'))>1) t;
  IF unknowns>0 OR conflicts>0 THEN state:='unknown';reason:='incomplete_membership_history';
  ELSIF jsonb_array_length(ids)=0 THEN state:='unmatched';reason:='no_observed_crew_membership';
  ELSIF jsonb_array_length(ids)>1 THEN state:='ambiguous';reason:='multiple_observed_crews';
  ELSE state:='resolved';END IF;
 END IF;
 result:=jsonb_build_object('schema_version',1,'policy_version',1,'kind','user_observed_crews','org_id',p_org,'user_id',p_user,'requested_at',p_at,'snapshot_at',statement_timestamp(),
 'activation',jsonb_build_object('activated_at',activation.activated_at,'stopped_at',activation.stopped_at),'state',state,'reason',reason,
 'scanned_memberships',scanned,'unobserved_memberships',unobserved,'unknown_memberships',unknowns,'conflicting_crews',conflicts,'crew_ids',ids,'memberships',items);
 IF octet_length(result::text)>2500000 THEN RAISE EXCEPTION 'coverage_response_too_large' USING ERRCODE='54000';END IF;RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.read_user_observed_crews(uuid,uuid,uuid,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_user_observed_crews(uuid,uuid,uuid,timestamptz) TO service_role;

CREATE FUNCTION public.read_gps_observed_crew_context(p_org uuid,p_actor uuid,p_position uuid,p_max_accuracy integer DEFAULT 50) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET timezone='UTC' SET statement_timeout='10s' AS $$
DECLARE gps jsonb;crews jsonb;result jsonb;state text;reason text;
BEGIN
 -- Existing point reader authorizes the service claim/current actor and retains quality policy.
 gps:=public.read_gps_observed_attribution(p_org,p_actor,p_position,p_max_accuracy);
 IF gps->>'state'='excluded' THEN state:='excluded';reason:='gps_excluded';
 ELSE
  crews:=public.read_user_observed_crews(p_org,p_actor,(gps#>>'{position,user_id}')::uuid,(gps#>>'{position,recorded_at}')::timestamptz);
  IF gps->>'state'='unknown' OR crews->>'state'='unknown' THEN state:='unknown';reason:='incomplete_observed_context';
  ELSIF gps->>'state'='unmatched' OR crews->>'state'='unmatched' THEN state:='unmatched';reason:='no_joint_observed_context';
  ELSIF gps->>'state'='ambiguous' OR crews->>'state'='ambiguous' THEN state:='ambiguous';reason:='multiple_observed_contexts';
  ELSE state:='resolved';END IF;
 END IF;
 result:=jsonb_build_object('schema_version',1,'policy_version',1,'kind','gps_observed_crew_context','org_id',p_org,'snapshot_at',statement_timestamp(),
 'time_basis','declared_recorded_at_unverified','scope','independent_observed_contexts_not_work_order_attribution','max_accuracy_m',p_max_accuracy,'state',state,'reason',reason,'gps',gps,'crews',crews);
 IF octet_length(result::text)>2500000 THEN RAISE EXCEPTION 'coverage_response_too_large' USING ERRCODE='54000';END IF;RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.read_gps_observed_crew_context(uuid,uuid,uuid,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_gps_observed_crew_context(uuid,uuid,uuid,integer) TO service_role;
COMMIT;
