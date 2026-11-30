-- REVIEW ONLY. Exact authorization required for Preview mujwsfhkocsuuahlrssn.
-- Additive RPCs only. No grants on tables, seed or changes to existing RPCs.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
CREATE FUNCTION public.save_incident_corrective_action(p_org uuid,p_actor uuid,p_operation uuid,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE old public.incident_corrective_actions%rowtype; saved public.incident_corrective_action_operations%rowtype;
 item public.incidents%rowtype; person public.personal%rowtype; current_action public.incident_corrective_actions%rowtype;
 aid uuid; iid uuid; rid uuid; expected bigint; expected_incident bigint; digest text; result jsonb; previous jsonb;
 deadline timestamptz; zone text; reason_value text;
BEGIN
 PERFORM incident_triage_private.authorize_manager(p_org,p_actor,true);
 IF p_operation IS NULL OR p_data IS NULL OR jsonb_typeof(p_data)<>'object' OR
  NOT (p_data ?& ARRAY['id','incident_id','expected_version','expected_incident_version','title','description','status','responsible_id','due_at','due_timezone','resolution_note','reason']) OR
  p_data-ARRAY['id','incident_id','expected_version','expected_incident_version','title','description','status','responsible_id','due_at','due_timezone','resolution_note','reason']<>'{}'::jsonb OR
  jsonb_typeof(p_data->'id')<>'string' OR jsonb_typeof(p_data->'incident_id')<>'string' OR
  jsonb_typeof(p_data->'expected_version')<>'number' OR jsonb_typeof(p_data->'expected_incident_version')<>'number' OR
  (p_data->>'expected_version') !~ '^(0|[1-9][0-9]{0,14})$' OR (p_data->>'expected_incident_version') !~ '^[1-9][0-9]{0,14}$' OR
  jsonb_typeof(p_data->'title')<>'string' OR jsonb_typeof(p_data->'description')<>'string' OR jsonb_typeof(p_data->'status')<>'string' OR
  jsonb_typeof(p_data->'resolution_note')<>'string' OR jsonb_typeof(p_data->'reason')<>'string' OR
  jsonb_typeof(p_data->'responsible_id') NOT IN ('null','string') OR jsonb_typeof(p_data->'due_at') NOT IN ('null','string') OR jsonb_typeof(p_data->'due_timezone') NOT IN ('null','string')
 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 aid:=(p_data->>'id')::uuid; iid:=(p_data->>'incident_id')::uuid; rid:=(p_data->>'responsible_id')::uuid;
 expected:=(p_data->>'expected_version')::bigint; expected_incident:=(p_data->>'expected_incident_version')::bigint;
 reason_value:=btrim(p_data->>'reason'); zone:=p_data->>'due_timezone';
 IF length(btrim(p_data->>'title')) NOT BETWEEN 1 AND 200 OR length(p_data->>'description')>4000 OR length(p_data->>'resolution_note')>4000 OR
  length(reason_value) NOT BETWEEN 1 AND 2000 OR p_data->>'status' NOT IN ('pending','in_progress','completed','cancelled') OR
  ((p_data->>'due_at') IS NULL)<> (zone IS NULL) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 IF p_data->>'due_at' IS NOT NULL THEN
  IF p_data->>'due_at' !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|\+00:00)$' OR length(zone)>100 OR
   NOT EXISTS(SELECT FROM pg_catalog.pg_timezone_names WHERE name=zone) THEN RAISE EXCEPTION 'invalid_due_time' USING ERRCODE='22023'; END IF;
  deadline:=(p_data->>'due_at')::timestamptz;
  IF NOT isfinite(deadline) THEN RAISE EXCEPTION 'invalid_due_time' USING ERRCODE='22023'; END IF;
 END IF;
 digest:=encode(sha256(convert_to(p_data::text,'UTF8')),'hex');
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('incident-action:'||p_org::text||':'||p_actor::text||':'||p_operation::text,0));
 SELECT * INTO saved FROM public.incident_corrective_action_operations WHERE org_id=p_org AND actor_id=p_actor AND operation_id=p_operation;
 IF FOUND THEN
  IF saved.request_hash<>digest THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;
  RETURN saved.response;
 END IF;
 SELECT * INTO item FROM public.incidents WHERE org_id=p_org AND id=iid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'incident_unavailable' USING ERRCODE='42501'; END IF;
 IF item.version<>expected_incident THEN RAISE EXCEPTION 'incident_version_conflict' USING ERRCODE='PT409'; END IF;
 IF item.status='closed' THEN RAISE EXCEPTION 'incident_closed' USING ERRCODE='22023'; END IF;
 SELECT * INTO old FROM public.incident_corrective_actions WHERE org_id=p_org AND incident_id=iid AND id=aid FOR UPDATE;
 IF coalesce(old.version,0)<>expected THEN RAISE EXCEPTION 'action_version_conflict' USING ERRCODE='PT409'; END IF;
 IF old.id IS NULL AND EXISTS(SELECT FROM public.incident_corrective_actions WHERE id=aid) THEN RAISE EXCEPTION 'action_unavailable' USING ERRCODE='42501'; END IF;
 IF old.status IN ('completed','cancelled') THEN RAISE EXCEPTION 'action_terminal' USING ERRCODE='22023'; END IF;
 IF old.id IS NULL AND p_data->>'status'<>'pending' THEN RAISE EXCEPTION 'invalid_initial_action' USING ERRCODE='22023'; END IF;
 IF old.status='in_progress' AND p_data->>'status'='pending' THEN RAISE EXCEPTION 'invalid_action_transition' USING ERRCODE='22023'; END IF;
 IF (p_data->>'status' IN ('pending','in_progress') AND p_data->>'resolution_note'<>'') OR
  (p_data->>'status' IN ('completed','cancelled') AND length(btrim(p_data->>'resolution_note'))=0) THEN RAISE EXCEPTION 'resolution_required' USING ERRCODE='22023'; END IF;
 IF rid IS NOT NULL AND rid IS DISTINCT FROM old.responsible_id THEN
  SELECT * INTO person FROM public.personal WHERE org_id=p_org AND id=rid AND NOT is_deleted AND vigente
   AND coalesce(activo,true) AND coalesce(activo_bool,true) AND (fecha_inicio IS NULL OR fecha_inicio<=current_date)
   AND (fecha_fin IS NULL OR fecha_fin>=current_date) FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'responsible_unavailable' USING ERRCODE='22023'; END IF;
 END IF;
 IF old.id IS NOT NULL AND old.title=btrim(p_data->>'title') AND old.description=p_data->>'description' AND old.status=p_data->>'status' AND
  old.responsible_id IS NOT DISTINCT FROM rid AND old.due_at IS NOT DISTINCT FROM deadline AND old.due_timezone IS NOT DISTINCT FROM zone AND old.resolution_note=p_data->>'resolution_note'
 THEN RAISE EXCEPTION 'action_unchanged' USING ERRCODE='22023'; END IF;
 previous:=coalesce(to_jsonb(old),'{}'::jsonb);
 IF old.id IS NULL THEN
  previous:='{}'::jsonb;
  INSERT INTO public.incident_corrective_actions(id,org_id,incident_id,title,description,status,responsible_id,due_at,due_timezone,resolution_note,version,created_by,updated_by)
  VALUES(aid,p_org,iid,btrim(p_data->>'title'),p_data->>'description',p_data->>'status',rid,deadline,zone,p_data->>'resolution_note',1,p_actor,p_actor) RETURNING * INTO current_action;
 ELSE
  UPDATE public.incident_corrective_actions SET title=btrim(p_data->>'title'),description=p_data->>'description',status=p_data->>'status',responsible_id=rid,
   due_at=deadline,due_timezone=zone,resolution_note=p_data->>'resolution_note',version=old.version+1,updated_by=p_actor WHERE id=aid RETURNING * INTO current_action;
 END IF;
 result:=jsonb_build_object('ok',true,'operation_id',p_operation,'incident_version',item.version,'action',to_jsonb(current_action));
 INSERT INTO public.incident_corrective_action_events(org_id,incident_id,action_id,version,operation_id,actor_id,before_state,after_state,reason,received_at)
 VALUES(p_org,iid,aid,current_action.version,p_operation,p_actor,previous,to_jsonb(current_action),reason_value,current_action.updated_at);
 INSERT INTO public.incident_corrective_action_operations(org_id,incident_id,action_id,actor_id,operation_id,request_hash,response,received_at)
 VALUES(p_org,iid,aid,p_actor,p_operation,digest,result,current_action.updated_at);
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.save_incident_corrective_action(uuid,uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_incident_corrective_action(uuid,uuid,uuid,jsonb) TO service_role;

CREATE FUNCTION public.read_incident_corrective_actions(p_org uuid,p_actor uuid,p_incident uuid,p_after uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE rows jsonb; more boolean; cursor_value uuid;
BEGIN
 PERFORM incident_triage_private.authorize_manager(p_org,p_actor,false);
 PERFORM 1 FROM public.incidents WHERE org_id=p_org AND id=p_incident FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'incident_unavailable' USING ERRCODE='42501'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY id),'[]'::jsonb) INTO rows FROM (
  SELECT * FROM public.incident_corrective_actions WHERE org_id=p_org AND incident_id=p_incident AND (p_after IS NULL OR id>p_after) ORDER BY id LIMIT 101
 ) a;
 more:=jsonb_array_length(rows)>100;
 IF more THEN cursor_value:=(rows->99->>'id')::uuid; rows:=rows-100; END IF;
 RETURN jsonb_build_object('incident_id',p_incident,'items',rows,'has_more',more,'next_id',cursor_value);
END $$;
REVOKE ALL ON FUNCTION public.read_incident_corrective_actions(uuid,uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_incident_corrective_actions(uuid,uuid,uuid,uuid) TO service_role;

CREATE FUNCTION public.read_incident_corrective_action(p_org uuid,p_actor uuid,p_incident uuid,p_id uuid,p_before_version bigint DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE state jsonb; history jsonb; more boolean; cursor_value bigint;
BEGIN
 PERFORM incident_triage_private.authorize_manager(p_org,p_actor,false);
 IF p_before_version IS NOT NULL AND p_before_version<1 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM 1 FROM public.incidents WHERE org_id=p_org AND id=p_incident FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'incident_unavailable' USING ERRCODE='42501'; END IF;
 SELECT to_jsonb(a) INTO state FROM public.incident_corrective_actions a WHERE org_id=p_org AND incident_id=p_incident AND id=p_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'action_unavailable' USING ERRCODE='42501'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY version DESC),'[]'::jsonb),min(version) INTO history,cursor_value FROM (
  SELECT * FROM public.incident_corrective_action_events WHERE org_id=p_org AND incident_id=p_incident AND action_id=p_id AND
   (p_before_version IS NULL OR version<p_before_version) ORDER BY version DESC LIMIT 100
 ) e;
 more:=EXISTS(SELECT FROM public.incident_corrective_action_events WHERE org_id=p_org AND action_id=p_id AND version<cursor_value);
 RETURN jsonb_build_object('state',state,'events',history,'has_more',more,'next_version',CASE WHEN more THEN cursor_value ELSE NULL END);
END $$;
REVOKE ALL ON FUNCTION public.read_incident_corrective_action(uuid,uuid,uuid,uuid,bigint) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_incident_corrective_action(uuid,uuid,uuid,uuid,bigint) TO service_role;
COMMIT;
