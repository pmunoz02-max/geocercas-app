-- REVIEW ONLY. Exclusively Preview mujwsfhkocsuuahlrssn. Exact approval required.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
CREATE FUNCTION operation_report_templates_private.authorize(p_org uuid,p_actor uuid,p_write boolean) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb->>'role' IS DISTINCT FROM 'service_role' OR p_actor IS NULL OR p_org IS NULL THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'retry_read_committed' USING ERRCODE='40001';END IF;
 IF p_write THEN
  PERFORM 1 FROM public.organizations WHERE id=p_org AND active IS TRUE AND suspended IS FALSE FOR UPDATE;
 ELSE PERFORM 1 FROM public.organizations WHERE id=p_org AND active IS TRUE AND suspended IS FALSE FOR SHARE;END IF;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND is_active IS TRUE AND role IN ('owner','admin') FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM public.memberships WHERE org_id=p_org AND user_id=p_actor AND revoked_at IS NULL AND role::text IN ('owner','admin') FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
END $$;
CREATE FUNCTION operation_report_templates_private.orders_available(p_org uuid,p_definition jsonb) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE wanted uuid[]; n integer;
BEGIN
 SELECT array_agg(v::uuid ORDER BY v) INTO wanted FROM jsonb_array_elements_text(p_definition->'query'->'order_ids') v;
 -- Lock every existing selected order in deterministic order; no partial selection is returned.
 PERFORM 1 FROM public.work_orders WHERE org_id=p_org AND id=ANY(wanted) ORDER BY id FOR SHARE;
 SELECT count(*) INTO n FROM public.work_orders WHERE org_id=p_org AND id=ANY(wanted);
 RETURN n=cardinality(wanted);
END $$;
CREATE FUNCTION operation_report_templates_private.version_json(v public.operation_report_template_versions) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
 SELECT to_jsonb(v)||jsonb_build_object('version',v.version::text,'received_at',to_char(v.received_at,'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))
$$;
CREATE FUNCTION public.save_productivity_shared_template(p_org uuid,p_actor uuid,p_operation uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE prior public.operation_report_template_versions%ROWTYPE;r public.operation_report_template_versions%ROWTYPE;
 action_value text; template uuid;expected bigint;name_value text;reason_value text;definition_value jsonb;expected_keys text[];
BEGIN
 PERFORM operation_report_templates_private.authorize(p_org,p_actor,true);
 IF p_operation IS NULL OR jsonb_typeof(p_command) IS DISTINCT FROM 'object' OR octet_length(p_command::text)>20000 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 action_value:=p_command->>'action';
 IF action_value IS NULL OR action_value NOT IN ('create','update','retire') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 expected_keys:=CASE WHEN action_value='retire' THEN ARRAY['action','template_id','expected_version','reason'] ELSE ARRAY['action','template_id','expected_version','name','reason','definition'] END;
 IF NOT p_command ?& expected_keys OR p_command-expected_keys<>'{}'::jsonb OR jsonb_typeof(p_command->'template_id') IS DISTINCT FROM 'string' OR NOT(p_command->>'template_id' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$') OR jsonb_typeof(p_command->'expected_version') IS DISTINCT FROM 'string' OR NOT(p_command->>'expected_version' ~ '^(0|[1-9][0-9]{0,17})$') OR jsonb_typeof(p_command->'reason') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 template:=(p_command->>'template_id')::uuid;expected:=(p_command->>'expected_version')::bigint;reason_value:=btrim(p_command->>'reason');
 IF length(reason_value) NOT BETWEEN 1 AND 1000 OR reason_value ~ '[[:cntrl:]]' OR (action_value='create')<>(expected=0) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 IF action_value<>'retire' THEN
  IF jsonb_typeof(p_command->'name') IS DISTINCT FROM 'string' OR operation_report_templates_private.definition_valid(p_command->'definition') IS NOT TRUE THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
  name_value:=normalize(btrim(p_command->>'name'),NFC);definition_value:=p_command->'definition';
  IF length(name_value) NOT BETWEEN 1 AND 80 OR name_value ~ '[[:cntrl:]]' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 END IF;
 -- The organization lock also serializes the operation ID, before any source row lock.
 SELECT * INTO r FROM public.operation_report_template_versions WHERE org_id=p_org AND operation_id=p_operation;
 IF FOUND THEN
  IF r.actor_id<>p_actor OR r.template_id<>template OR r.version<>expected+1 OR r.reason<>reason_value OR (action_value='retire' AND r.status<>'retired') OR (action_value<>'retire' AND (r.status<>'active' OR r.name<>name_value OR r.definition<>definition_value)) THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409';END IF;
  RETURN jsonb_build_object('schema_version',1,'kind','productivity_shared_template_receipt','org_id',p_org,'actor_id',p_actor,'version',operation_report_templates_private.version_json(r));
 END IF;
 SELECT * INTO prior FROM public.operation_report_template_versions WHERE org_id=p_org AND template_id=template ORDER BY version DESC LIMIT 1;
 IF coalesce(prior.version,0)<>expected OR prior.status='retired' THEN RAISE EXCEPTION 'template_conflict' USING ERRCODE='PT409';END IF;
 IF action_value='retire' THEN name_value:=prior.name;definition_value:=prior.definition;
 ELSIF NOT operation_report_templates_private.orders_available(p_org,definition_value) THEN RAISE EXCEPTION 'template_orders_unavailable' USING ERRCODE='42501';END IF;
 INSERT INTO public.operation_report_template_versions(org_id,template_id,version,previous_version_id,operation_id,actor_id,status,name,reason,definition)
 VALUES(p_org,template,expected+1,prior.id,p_operation,p_actor,CASE WHEN action_value='retire' THEN 'retired' ELSE 'active' END,name_value,reason_value,definition_value) RETURNING * INTO r;
 RETURN jsonb_build_object('schema_version',1,'kind','productivity_shared_template_receipt','org_id',p_org,'actor_id',p_actor,'version',operation_report_templates_private.version_json(r));
END $$;
CREATE FUNCTION public.read_productivity_shared_templates(p_org uuid,p_actor uuid,p_mode text DEFAULT 'list',p_id uuid DEFAULT NULL,p_after uuid DEFAULT NULL,p_before_version bigint DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE r public.operation_report_template_versions%ROWTYPE;items jsonb:='[]'::jsonb;more boolean:=false;next_id uuid;next_version bigint;available boolean;count_value integer:=0;
BEGIN
 PERFORM operation_report_templates_private.authorize(p_org,p_actor,false);
 IF p_mode IS NULL OR p_mode NOT IN ('list','detail','operation') OR (p_mode='list' AND (p_id IS NOT NULL OR p_before_version IS NOT NULL)) OR (p_mode<>'list' AND (p_id IS NULL OR p_after IS NOT NULL)) OR (p_mode='operation' AND p_before_version IS NOT NULL) OR (p_before_version IS NOT NULL AND p_before_version NOT BETWEEN 1 AND 999999999999999999) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 IF p_mode='operation' THEN
  SELECT * INTO r FROM public.operation_report_template_versions WHERE org_id=p_org AND operation_id=p_id AND actor_id=p_actor;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002';END IF;
  RETURN jsonb_build_object('schema_version',1,'kind','productivity_shared_template_receipt','org_id',p_org,'actor_id',p_actor,'version',operation_report_templates_private.version_json(r));
 END IF;
 IF p_mode='detail' THEN
  PERFORM 1 FROM public.operation_report_template_versions WHERE org_id=p_org AND template_id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002';END IF;
 END IF;
 FOR r IN
  SELECT * FROM (SELECT DISTINCT ON(v.template_id) v.* FROM public.operation_report_template_versions v WHERE v.org_id=p_org ORDER BY v.template_id,v.version DESC) latest
  WHERE p_mode='list' AND (p_after IS NULL OR template_id>p_after)
  UNION ALL
  SELECT * FROM public.operation_report_template_versions WHERE p_mode='detail' AND org_id=p_org AND template_id=p_id AND (p_before_version IS NULL OR version<p_before_version)
  ORDER BY template_id,version DESC LIMIT 26
 LOOP
  count_value:=count_value+1;IF count_value=26 THEN more:=true;EXIT;END IF;
  available:=operation_report_templates_private.orders_available(p_org,r.definition);
  items:=items||jsonb_build_array(jsonb_build_object('version',operation_report_templates_private.version_json(r),'orders_available',available,'usable',available AND r.status='active' AND r.id=(SELECT id FROM public.operation_report_template_versions WHERE org_id=p_org AND template_id=r.template_id ORDER BY version DESC LIMIT 1)));
  next_id:=r.template_id;next_version:=r.version;
 END LOOP;
 RETURN jsonb_build_object('schema_version',1,'kind','productivity_shared_templates','org_id',p_org,'actor_id',p_actor,'mode',p_mode,'template_id',p_id,'items',items,'has_more',more,'next_after',CASE WHEN more AND p_mode='list' THEN next_id ELSE NULL END,'next_before_version',CASE WHEN more AND p_mode='detail' THEN next_version::text ELSE NULL END);
END $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA operation_report_templates_private FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.save_productivity_shared_template(uuid,uuid,uuid,jsonb),public.read_productivity_shared_templates(uuid,uuid,text,uuid,uuid,bigint) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.save_productivity_shared_template(uuid,uuid,uuid,jsonb),public.read_productivity_shared_templates(uuid,uuid,text,uuid,uuid,bigint) TO service_role;
COMMIT;
