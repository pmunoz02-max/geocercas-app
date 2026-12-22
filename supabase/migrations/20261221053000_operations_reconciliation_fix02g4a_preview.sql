-- FIX-02G.4C.5: bounded error diagnostics and guarded same-artifact reinstall (ADV-08/09).
-- FIX-02G.4C.4: canonical, scoped photo catalog observations; no object transfer or mutation (ADV-06).
-- FIX-02G.4C.3: complete historical receipt validation and material audit contradictions (ADV-05/07).
-- FIX-02G.4C.2: historical temporal evidence and intention-specific prerequisites (ADV-03/04).
-- FIX-02G.4C.1: ADV-01 target visibility and ADV-02 typed UUID identity only.
-- FIX-02G.4A installation proposal. PREVIEW mujwsfhkocsuuahlrssn ONLY.
-- Not applied remotely. New routines only. No table/RLS/existing routine changes.
-- p_actor/p_runtime are assertions of the trusted authenticated backend, as in existing RPCs.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
SET LOCAL search_path='';

-- Reinstallation is permitted only for this exact approved implementation, never arbitrary old code.
DO $reinstall_guard$
DECLARE item record; routine pg_catalog.pg_proc%rowtype; found_count integer:=0;
BEGIN
 FOR item IN SELECT * FROM (VALUES ('public.operations_reconciliation_receipt_valid(uuid,uuid,uuid,text,jsonb,jsonb)','d9722fda19404117ca5fc7f0d81c09bc13d8cd916244debeb85baa8ca12a2da7',false,'boolean'::regtype),('public.operations_reconciliation_entity(uuid,text,uuid)','34c6bfe64ae8c7dc75771daef6c5e7372b9f94d5ab274a8f4ecfc02056950e3e',false,'jsonb'::regtype),('public.operations_reconciliation_prerequisites(uuid,uuid,text,jsonb)','aa740855ad66f77262c41e56781d70508a1a196e1aba900853d086a6d8646794',false,'jsonb'::regtype),('public.read_operations_reconciliation(uuid,uuid,boolean,uuid,text,jsonb)','d803b65caad1fe625bb1f7b98009f9fdb5512e60a4f1780e6ab668cb7454574e',true,'jsonb'::regtype)) AS x(signature,body_sha,definer,returns_type) LOOP
  SELECT * INTO routine FROM pg_catalog.pg_proc WHERE oid=to_regprocedure(item.signature);
  IF FOUND THEN
   found_count:=found_count+1;
   IF routine.proowner<>'postgres'::regrole OR routine.provolatile<>'s' OR routine.prosecdef IS DISTINCT FROM item.definer OR routine.proconfig IS DISTINCT FROM ARRAY['search_path=""'] OR routine.prorettype<>item.returns_type OR routine.prolang<>(SELECT oid FROM pg_catalog.pg_language WHERE lanname='plpgsql') OR encode(extensions.digest(replace(routine.prosrc,chr(13)||chr(10),chr(10)),'sha256'),'hex')<>item.body_sha THEN
    RAISE EXCEPTION 'reconciliation_reinstall_requires_review' USING ERRCODE='55000';
   END IF;
  END IF;
 END LOOP;
 IF found_count NOT IN (0,4) THEN RAISE EXCEPTION 'reconciliation_partial_installation' USING ERRCODE='55000'; END IF;
END $reinstall_guard$;

CREATE OR REPLACE FUNCTION public.operations_reconciliation_receipt_valid(
 p_org uuid,p_actor uuid,p_operation uuid,p_action text,p_data jsonb,p_receipt jsonb
) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE r jsonb:=p_receipt; d jsonb:=p_data; w jsonb; s jsonb; e jsonb; expected bigint; path text; spec jsonb:='{"settings":{"org_id":"uuid","enabled":"boolean","timezone":"string","updated_by":"uuid","updated_at":"timestamp"},"unit":{"id":"uuid","org_id":"uuid","code":"string","label":"string","symbol":"string","dimension":"string","decimal_places":"integer","active":"boolean","created_by":"uuid","created_at":"timestamp"},"order":{"id":"uuid","org_id":"uuid","activity_id":"uuid","geofence_id":"uuid?","planning_item_id":"uuid?","unit_id":"uuid","title":"string","notes":"string","target_quantity":"number","priority":"string","status":"string","scheduled_start":"timestamp?","scheduled_end":"timestamp?","version":"positive_integer","created_by":"uuid","created_at":"timestamp","updated_at":"timestamp","archived_at":"timestamp?"},"participant":{"id":"uuid","org_id":"uuid","work_order_id":"uuid","personal_id":"uuid","assignment_id":"uuid?","active":"boolean","created_by":"uuid","created_at":"timestamp"},"crew":{"id":"uuid","org_id":"uuid","name":"string","active":"boolean","version":"positive_integer","created_by":"uuid","created_at":"timestamp","updated_at":"timestamp"},"membership":{"id":"uuid","org_id":"uuid","crew_id":"uuid","personal_id":"uuid","joined_at":"timestamp","left_at":"timestamp?","created_by":"uuid"},"binding":{"org_id":"uuid","participant_id":"uuid","membership_id":"uuid","crew_name_snapshot":"string","bound_by":"uuid","bound_at":"timestamp"},"session":{"id":"uuid","org_id":"uuid","work_order_id":"uuid","participant_id":"uuid","actor_id":"uuid","state":"string","version":"positive_integer","started_at":"timestamp","active_since":"timestamp?","completed_at":"timestamp?","elapsed_seconds":"number","updated_at":"timestamp"},"progress":{"id":"uuid","org_id":"uuid","session_id":"uuid","declared_quantity":"number","note":"string","recorded_at":"timestamp","review_status":"string","approved_quantity":"number?","reviewed_by":"uuid?","reviewed_at":"timestamp?","review_note":"string","version":"positive_integer"},"photo":{"id":"uuid","org_id":"uuid","progress_id":"uuid","actor_id":"uuid","sha256":"string","mime_type":"string","byte_size":"positive_integer","attached_at":"timestamp","received_at":"timestamp","location":"object?","storage_path":"string"}}'::jsonb; parts jsonb:='[]'; item jsonb; doc jsonb; kind text; f record; field_value jsonb; typ text; vnum numeric; checks boolean;
BEGIN
 IF jsonb_typeof(r) IS DISTINCT FROM 'object' OR r->'ok' IS DISTINCT FROM 'true'::jsonb THEN RETURN false; END IF;
 IF r?'operation_id' AND jsonb_typeof(r->'operation_id') IS DISTINCT FROM 'string' THEN RETURN false; END IF;
 IF p_action IN ('configure','create_unit','save_order','set_participant','publish','cancel','archive') AND jsonb_typeof(r->'id') IS DISTINCT FROM 'string' THEN RETURN false; END IF;
 IF p_action IN ('save_crew','set_crew_member') AND jsonb_typeof(r->'crew_id') IS DISTINCT FROM 'string' THEN RETURN false; END IF;
 IF p_action='bind_participant_crew' THEN
  IF jsonb_typeof(r->'order_id') IS DISTINCT FROM 'string' OR NOT EXISTS(SELECT 1 FROM public.work_order_participants pp WHERE pp.org_id=p_org AND pp.id=(d->>'id')::uuid AND pp.work_order_id=(r->>'order_id')::uuid) THEN RETURN false; END IF;
 END IF;
 IF r?'org_id' AND (jsonb_typeof(r->'org_id') IS DISTINCT FROM 'string' OR (r->>'org_id')::uuid IS DISTINCT FROM p_org) THEN RETURN false; END IF;
 IF r?'actor_id' AND (jsonb_typeof(r->'actor_id') IS DISTINCT FROM 'string' OR (r->>'actor_id')::uuid IS DISTINCT FROM p_actor) THEN RETURN false; END IF;
 IF r?'operation_id' AND (r->>'operation_id')::uuid IS DISTINCT FROM p_operation THEN RETURN false; END IF;
 IF p_action IN ('configure','create_unit','save_order','set_participant','publish','cancel','archive','save_crew','set_crew_member','bind_participant_crew')
  AND (r->>'operation_id')::uuid IS DISTINCT FROM p_operation THEN RETURN false; END IF;

 -- ADV-05: complete original row shapes, exact JSON scalar types, and intrinsic invariants.
 -- No coercion of numeric strings; only UUID identity uses PostgreSQL canonical comparison.
 CASE
 WHEN p_action IN ('configure','create_unit') THEN parts:=jsonb_build_array(jsonb_build_object('kind',CASE p_action WHEN 'configure' THEN 'settings' ELSE 'unit' END,'doc',r->'data'));
 WHEN p_action='set_participant' THEN parts:=jsonb_build_array(jsonb_build_object('kind','order','doc',r#>'{data,order}'),jsonb_build_object('kind','participant','doc',r#>'{data,participant}'));
 WHEN p_action IN ('save_order','publish','cancel','archive') THEN parts:=jsonb_build_array(jsonb_build_object('kind','order','doc',r->'data'));
 WHEN p_action IN ('save_crew','set_crew_member') THEN parts:=jsonb_build_array(jsonb_build_object('kind',CASE p_action WHEN 'save_crew' THEN 'crew' ELSE 'membership' END,'doc',r->'data'));
 WHEN p_action='bind_participant_crew' AND d->'crew_id'<>'null'::jsonb THEN parts:=jsonb_build_array(jsonb_build_object('kind','binding','doc',r->'data'));
 WHEN p_action IN ('start','pause','resume','finish','record_progress','review_progress') THEN
  parts:=jsonb_build_array(jsonb_build_object('kind','order','doc',r->'order'),jsonb_build_object('kind','session','doc',r->'session'));
  IF p_action IN ('record_progress','review_progress') THEN parts:=parts||jsonb_build_array(jsonb_build_object('kind','progress','doc',r->'progress')); END IF;
 WHEN p_action='attach_photo' THEN parts:=jsonb_build_array(jsonb_build_object('kind','photo','doc',r->'photo'));
 ELSE NULL;
 END CASE;
 FOR item IN SELECT value FROM jsonb_array_elements(parts) LOOP
  kind:=item->>'kind';doc:=item->'doc';
  IF jsonb_typeof(doc) IS DISTINCT FROM 'object' THEN RETURN false; END IF;
  FOR f IN SELECT * FROM jsonb_each_text(spec->kind) LOOP
   IF NOT doc?f.key THEN RETURN false; END IF;
   field_value:=doc->f.key;typ:=f.value;
   IF right(typ,1)='?' THEN IF field_value='null'::jsonb THEN CONTINUE; END IF;typ:=left(typ,length(typ)-1); END IF;
   IF typ='uuid' THEN
    IF jsonb_typeof(field_value) IS DISTINCT FROM 'string' OR (field_value#>>'{}')::uuid IS NULL THEN RETURN false; END IF;
   ELSIF typ='timestamp' THEN
    -- Writer-produced timestamp strings carry their offset. Do not interpret relative text or a reader timezone.
    IF jsonb_typeof(field_value) IS DISTINCT FROM 'string' OR (field_value#>>'{}') !~ '^[-0-9]+T[0-9:.]+([+-][0-9:]+|Z)$' OR NOT isfinite((field_value#>>'{}')::timestamptz) THEN RETURN false; END IF;
   ELSIF typ IN ('integer','positive_integer','number') THEN
    IF jsonb_typeof(field_value) IS DISTINCT FROM 'number' THEN RETURN false; END IF;
    vnum:=(field_value#>>'{}')::numeric;
    IF typ<>'number' AND (vnum<>trunc(vnum) OR vnum>9223372036854775807 OR vnum<0 OR (typ='positive_integer' AND vnum<1)) THEN RETURN false; END IF;
   ELSIF jsonb_typeof(field_value) IS DISTINCT FROM typ THEN RETURN false;
   END IF;
  END LOOP;
  IF (doc->>'org_id')::uuid IS DISTINCT FROM p_org THEN RETURN false; END IF;
  IF kind='settings' THEN
   IF (doc->>'updated_by')::uuid<>p_actor OR length(doc->>'timezone') NOT BETWEEN 1 AND 100 THEN RETURN false; END IF;
  ELSIF kind='unit' THEN
   IF doc->>'code'!~'^[a-z][a-z0-9_]{0,39}$' OR length(btrim(doc->>'label')) NOT BETWEEN 1 AND 80 OR length(btrim(doc->>'symbol')) NOT BETWEEN 1 AND 20 OR doc->>'dimension' NOT IN ('count','length','area','mass','time','custom') OR (doc->>'decimal_places')::integer NOT BETWEEN 0 AND 6 OR doc->'active'<>'true'::jsonb OR (doc->>'created_by')::uuid<>p_actor THEN RETURN false; END IF;
  ELSIF kind='order' THEN
   IF length(btrim(doc->>'title')) NOT BETWEEN 1 AND 160 OR length(doc->>'notes')>4000 OR (doc->>'target_quantity')::numeric<=0 OR (doc->>'target_quantity')::numeric>=1e14 OR doc->>'priority' NOT IN ('low','normal','high','urgent') OR doc->>'status' NOT IN ('draft','ready','in_progress','paused','completed','cancelled','archived') OR ((doc->>'status'='archived')<>(doc->'archived_at'<>'null'::jsonb)) OR (doc->>'scheduled_end')::timestamptz<(doc->>'scheduled_start')::timestamptz THEN RETURN false; END IF;
  ELSIF kind='crew' THEN
   IF length(btrim(doc->>'name')) NOT BETWEEN 1 AND 120 THEN RETURN false; END IF;
  ELSIF kind='membership' THEN
   IF (doc->>'left_at')::timestamptz<(doc->>'joined_at')::timestamptz THEN RETURN false; END IF;
  ELSIF kind='binding' THEN
   IF length(btrim(doc->>'crew_name_snapshot')) NOT BETWEEN 1 AND 120 OR (doc->>'bound_by')::uuid<>p_actor OR NOT EXISTS(SELECT 1 FROM public.work_crew_memberships m JOIN public.work_order_participants pp ON pp.org_id=m.org_id AND pp.personal_id=m.personal_id WHERE m.org_id=p_org AND m.id=(doc->>'membership_id')::uuid AND m.crew_id=(d->>'crew_id')::uuid AND pp.id=(d->>'id')::uuid AND pp.work_order_id=(r->>'order_id')::uuid) THEN RETURN false; END IF;
  ELSIF kind='session' THEN
   IF doc->>'state' NOT IN ('active','paused','completed') OR ((doc->>'state'='active')<>(doc->'active_since'<>'null'::jsonb)) OR ((doc->>'state'='completed')<>(doc->'completed_at'<>'null'::jsonb)) OR (doc->>'elapsed_seconds')::numeric<0 OR (doc->>'elapsed_seconds')::numeric>=1e14 OR (doc->>'updated_at')::timestamptz<(doc->>'started_at')::timestamptz OR (doc->>'active_since')::timestamptz<(doc->>'started_at')::timestamptz OR (doc->>'completed_at')::timestamptz<(doc->>'started_at')::timestamptz THEN RETURN false; END IF;
   IF NOT EXISTS(SELECT 1 FROM public.work_execution_sessions x WHERE x.org_id=p_org AND x.id=(doc->>'id')::uuid AND x.work_order_id=(doc->>'work_order_id')::uuid AND x.participant_id=(doc->>'participant_id')::uuid AND x.actor_id=(doc->>'actor_id')::uuid) THEN RETURN false; END IF;
  ELSIF kind='photo' THEN
   IF NOT EXISTS(SELECT 1 FROM public.work_progress_photos x WHERE x.org_id=p_org AND x.id=(doc->>'id')::uuid AND x.progress_id=(doc->>'progress_id')::uuid AND x.actor_id=(doc->>'actor_id')::uuid AND x.sha256=doc->>'sha256' AND x.mime_type=doc->>'mime_type' AND x.byte_size=(doc->>'byte_size')::integer AND x.attached_at=(doc->>'attached_at')::timestamptz AND x.received_at=(doc->>'received_at')::timestamptz AND x.storage_path=doc->>'storage_path' AND coalesce(x.location,'null'::jsonb)=doc->'location') THEN RETURN false; END IF;
  ELSIF kind='progress' THEN
   IF (doc->>'declared_quantity')::numeric<=0 OR (doc->>'declared_quantity')::numeric>=1e14 OR length(doc->>'note')>2000 OR length(doc->>'review_note')>2000 THEN RETURN false; END IF;
   checks:=CASE doc->>'review_status'
    WHEN 'pending' THEN doc->'approved_quantity'='null'::jsonb AND doc->'reviewed_by'='null'::jsonb AND doc->'reviewed_at'='null'::jsonb AND doc->>'review_note'=''
    WHEN 'approved' THEN (doc->>'approved_quantity')::numeric>0 AND (doc->>'approved_quantity')::numeric<=(doc->>'declared_quantity')::numeric AND (doc->>'reviewed_by')::uuid IS NOT NULL AND (doc->>'reviewed_at')::timestamptz>=(doc->>'recorded_at')::timestamptz AND ((doc->>'approved_quantity')::numeric=(doc->>'declared_quantity')::numeric OR length(btrim(doc->>'review_note'))>0)
    WHEN 'rejected' THEN (doc->>'approved_quantity')::numeric=0 AND (doc->>'reviewed_by')::uuid IS NOT NULL AND (doc->>'reviewed_at')::timestamptz>=(doc->>'recorded_at')::timestamptz AND length(btrim(doc->>'review_note'))>0
    ELSE false END;
   IF NOT coalesce(checks,false) THEN RETURN false; END IF;
   IF NOT EXISTS(SELECT 1 FROM public.work_progress_entries x WHERE x.org_id=p_org AND x.id=(doc->>'id')::uuid AND x.session_id=(doc->>'session_id')::uuid AND x.declared_quantity=(doc->>'declared_quantity')::numeric AND x.note=doc->>'note' AND x.recorded_at=(doc->>'recorded_at')::timestamptz) THEN RETURN false; END IF;
  END IF;
 END LOOP;
 IF p_action='save_order' THEN
  w:=r->'data';
  IF NOT coalesce((w->>'activity_id')::uuid=(d->>'activity_id')::uuid AND (w->>'unit_id')::uuid=(d->>'unit_id')::uuid AND (w->>'geofence_id')::uuid IS NOT DISTINCT FROM (d->>'geofence_id')::uuid AND (w->>'planning_item_id')::uuid IS NOT DISTINCT FROM (d->>'planning_item_id')::uuid AND w->>'title'=btrim(d->>'title') AND w->>'notes'=coalesce(d->>'notes','') AND w->'target_quantity'=d->'target_quantity' AND w->>'priority'=coalesce(d->>'priority','normal'),false) THEN RETURN false; END IF;
 ELSIF p_action='set_participant' THEN
  IF (r#>>'{data,participant,assignment_id}')::uuid IS DISTINCT FROM (d->>'assignment_id')::uuid THEN RETURN false; END IF;
 ELSIF p_action='record_progress' THEN
  IF r#>>'{progress,note}' IS DISTINCT FROM coalesce(d->>'note','') THEN RETURN false; END IF;
 ELSIF p_action='review_progress' THEN
  IF r#>>'{progress,review_note}' IS DISTINCT FROM coalesce(d->>'review_note','') THEN RETURN false; END IF;
 END IF;

 IF p_action='configure' THEN
  RETURN coalesce(r->>'entity'='settings' AND (r->>'id')::uuid=p_org AND (r#>>'{data,org_id}')::uuid=p_org AND r#>'{data,enabled}'=d->'enabled' AND r#>'{data,timezone}'=d->'timezone',false);
 ELSIF p_action='create_unit' THEN
  RETURN coalesce(r->>'entity'='unit' AND (r->>'id')::uuid=(d->>'id')::uuid AND (r#>>'{data,id}')::uuid=(d->>'id')::uuid AND (r#>>'{data,org_id}')::uuid=p_org AND r#>'{data,code}'=d->'code' AND r#>>'{data,label}'=btrim(d->>'label') AND r#>>'{data,symbol}'=btrim(d->>'symbol') AND r#>'{data,dimension}'=d->'dimension' AND r#>'{data,decimal_places}'=d->'decimal_places',false);
 ELSIF p_action IN ('save_order','set_participant','publish','cancel','archive') THEN
  expected:=CASE WHEN p_action='save_order' AND d->>'expected_version' IS NULL THEN 1 ELSE (d->>'expected_version')::bigint+1 END;
  w:=CASE WHEN p_action='set_participant' THEN r#>'{data,order}' ELSE r->'data' END;
  IF NOT coalesce(r->>'entity'='order' AND (r->>'id')::uuid=(d->>'id')::uuid AND (w->>'id')::uuid=(d->>'id')::uuid AND (w->>'org_id')::uuid=p_org AND jsonb_typeof(w->'version')='number' AND (w->>'version')::bigint=expected AND w->>'status'=CASE p_action WHEN 'publish' THEN 'ready' WHEN 'cancel' THEN 'cancelled' WHEN 'archive' THEN 'archived' ELSE 'draft' END,false) THEN RETURN false; END IF;
  IF p_action='set_participant' THEN
   e:=r#>'{data,participant}';RETURN coalesce((e->>'id')::uuid=(d->>'participant_id')::uuid AND (e->>'org_id')::uuid=p_org AND (e->>'work_order_id')::uuid=(d->>'id')::uuid AND (e->>'personal_id')::uuid=(d->>'personal_id')::uuid AND e->'active'=d->'active',false);
  END IF;
  RETURN true;
 ELSIF p_action IN ('save_crew','set_crew_member') THEN
  expected:=(d->>'expected_version')::bigint+1;e:=r->'data';
  IF NOT coalesce((r->>'crew_id')::uuid=(d->>'id')::uuid AND jsonb_typeof(r->'crew_version')='number' AND (r->>'crew_version')::bigint=expected AND jsonb_typeof(e)='object' AND (e->>'org_id')::uuid=p_org,false) THEN RETURN false; END IF;
  IF p_action='save_crew' THEN RETURN coalesce((e->>'id')::uuid=(d->>'id')::uuid AND e->>'name'=btrim(d->>'name') AND e->'active'=d->'active' AND e->'version'=r->'crew_version',false); END IF;
  RETURN coalesce((e->>'id')::uuid IS NOT NULL AND (e->>'crew_id')::uuid=(d->>'id')::uuid AND (e->>'personal_id')::uuid=(d->>'personal_id')::uuid AND CASE WHEN (d->>'active')::boolean THEN e->'left_at'='null'::jsonb ELSE isfinite((e->>'left_at')::timestamptz) END,false);
 ELSIF p_action='bind_participant_crew' THEN
  expected:=(d->>'expected_version')::bigint+1;e:=r->'data';
  IF NOT coalesce(r->>'order_id' IS NOT NULL AND jsonb_typeof(r->'order_version')='number' AND (r->>'order_version')::bigint=expected AND r?'data',false) THEN RETURN false; END IF;
  IF d->'crew_id'='null'::jsonb THEN RETURN e='null'::jsonb; END IF;
  RETURN coalesce((e->>'participant_id')::uuid=(d->>'id')::uuid AND (e->>'org_id')::uuid=p_org AND e->>'membership_id' IS NOT NULL AND length(e->>'crew_name_snapshot')>0,false);
 ELSIF p_action IN ('start','pause','resume','finish','record_progress','review_progress') THEN
  w:=r->'order';s:=r->'session';e:=r->'progress';
  IF NOT coalesce((w->>'id')::uuid=(d->>'work_order_id')::uuid AND (w->>'org_id')::uuid=p_org AND jsonb_typeof(w->'version')='number' AND (w->>'version')::bigint>0 AND (s->>'org_id')::uuid=p_org AND (s->>'work_order_id')::uuid=(d->>'work_order_id')::uuid AND (s->>'id')::uuid IS NOT NULL AND jsonb_typeof(s->'version')='number' AND (s->>'version')::bigint>0 AND r?'progress',false) THEN RETURN false; END IF;
  IF p_action<>'review_progress' AND (s->>'actor_id')::uuid IS DISTINCT FROM p_actor THEN RETURN false; END IF;
  IF p_action='start' THEN RETURN coalesce((s->>'id')::uuid=(d->>'id')::uuid AND (s->>'participant_id')::uuid=(d->>'participant_id')::uuid AND s->>'state'='active' AND (s->>'version')::bigint=1 AND e='null'::jsonb,false); END IF;
  expected:=(d->>'expected_version')::bigint+1;
  IF p_action='review_progress' THEN RETURN coalesce((s->>'actor_id')::uuid<>p_actor AND (e->>'id')::uuid=(d->>'id')::uuid AND (e->>'org_id')::uuid=p_org AND (e->>'session_id')::uuid=(s->>'id')::uuid AND jsonb_typeof(e->'version')='number' AND (e->>'version')::bigint=expected AND e->>'review_status'=d->>'status' AND e->'approved_quantity'=d->'approved_quantity' AND (e->>'reviewed_by')::uuid=p_actor,false); END IF;
  IF NOT coalesce((s->>'id')::uuid=CASE WHEN p_action='record_progress' THEN (d->>'session_id')::uuid ELSE (d->>'id')::uuid END AND (s->>'version')::bigint=expected,false) THEN RETURN false; END IF;
  IF p_action='record_progress' THEN RETURN coalesce(s->>'state'='active' AND (e->>'id')::uuid=(d->>'id')::uuid AND (e->>'org_id')::uuid=p_org AND (e->>'session_id')::uuid=(d->>'session_id')::uuid AND jsonb_typeof(e->'version')='number' AND (e->>'version')::bigint=1 AND e->>'review_status'='pending' AND e->'declared_quantity'=d->'quantity',false); END IF;
  RETURN coalesce(e='null'::jsonb AND s->>'state'=CASE p_action WHEN 'pause' THEN 'paused' WHEN 'resume' THEN 'active' ELSE 'completed' END,false);
 ELSIF p_action='attach_photo' THEN
  e:=r->'photo';path:=p_org::text||'/'||((d->>'progress_id')::uuid)||'/'||((d->>'id')::uuid)||'/'||(d->>'sha256')||CASE WHEN d->>'mime_type'='image/png' THEN '.png' ELSE '.jpg' END;
  RETURN coalesce((e->>'id')::uuid=(d->>'id')::uuid AND (e->>'progress_id')::uuid=(d->>'progress_id')::uuid AND (e->>'org_id')::uuid=p_org AND (e->>'actor_id')::uuid=p_actor AND e->>'sha256'=d->>'sha256' AND (e->>'sha256')~'^[a-f0-9]{64}$' AND e->>'mime_type'=d->>'mime_type' AND e->>'mime_type' IN ('image/png','image/jpeg') AND e->'byte_size'=d->'byte_size' AND (e->>'byte_size')::integer BETWEEN 1 AND 2097152 AND isfinite((e->>'attached_at')::timestamptz) AND isfinite((e->>'received_at')::timestamptz) AND (e->>'attached_at')::timestamptz-(e->>'received_at')::timestamptz<=interval '5 minutes' AND e->>'storage_path'=path AND coalesce(e->'location','null'::jsonb)=coalesce(d->'location','null'::jsonb),false);
 END IF;
 RETURN false;
EXCEPTION WHEN data_exception THEN RETURN false;
END $$;
REVOKE ALL ON FUNCTION public.operations_reconciliation_receipt_valid(uuid,uuid,uuid,text,jsonb,jsonb) FROM PUBLIC,anon,authenticated,service_role;

-- Minimal entity facts only. Private; the public RPC authorizes its context first.
CREATE OR REPLACE FUNCTION public.operations_reconciliation_entity(p_org uuid,p_kind text,p_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE doc jsonb; ph public.work_progress_photos%rowtype; photo_path text; object_present boolean; storage_check text;
BEGIN
 CASE p_kind
 WHEN 'settings' THEN SELECT jsonb_build_object('id',org_id,'enabled',enabled,'timezone',timezone) INTO doc FROM public.org_operations_settings WHERE org_id=p_org;
 WHEN 'unit' THEN SELECT jsonb_build_object('id',id,'code',code,'active',active,'decimal_places',decimal_places) INTO doc FROM public.operation_units WHERE org_id=p_org AND id=p_id;
 WHEN 'activity' THEN SELECT jsonb_build_object('id',id,'active',active) INTO doc FROM public.activities WHERE org_id=p_org AND id=p_id;
 WHEN 'geofence' THEN SELECT jsonb_build_object('id',id,'active',active) INTO doc FROM public.geofences WHERE org_id=p_org AND id=p_id;
 WHEN 'planning' THEN SELECT jsonb_build_object('id',id,'activity_id',activity_id,'geofence_id',geofence_id,'archived_at',archived_at) INTO doc FROM public.planning_items WHERE org_id=p_org AND id=p_id;
 WHEN 'personal' THEN SELECT jsonb_build_object('id',id,'vigente',vigente,'is_deleted',is_deleted) INTO doc FROM public.personal WHERE org_id=p_org AND id=p_id;
 WHEN 'assignment' THEN SELECT jsonb_build_object('id',id,'personal_id',personal_id,'activity_id',activity_id,'geofence_id',geofence_id,'is_deleted',is_deleted,'status',coalesce(status,estado,'')) INTO doc FROM public.asignaciones WHERE org_id=p_org AND id=p_id;
 WHEN 'order' THEN SELECT jsonb_build_object('id',id,'status',status,'version',version,'unit_id',unit_id,'activity_id',activity_id,'geofence_id',geofence_id,'planning_item_id',planning_item_id) INTO doc FROM public.work_orders WHERE org_id=p_org AND id=p_id;
 WHEN 'participant' THEN SELECT jsonb_build_object('id',id,'work_order_id',work_order_id,'active',active) INTO doc FROM public.work_order_participants WHERE org_id=p_org AND id=p_id;
 WHEN 'crew' THEN SELECT jsonb_build_object('id',id,'active',active,'version',version) INTO doc FROM public.work_crews WHERE org_id=p_org AND id=p_id;
 WHEN 'session' THEN SELECT jsonb_build_object('id',id,'work_order_id',work_order_id,'participant_id',participant_id,'state',state,'version',version) INTO doc FROM public.work_execution_sessions WHERE org_id=p_org AND id=p_id;
 WHEN 'progress' THEN SELECT jsonb_build_object('id',id,'session_id',session_id,'review_status',review_status,'version',version) INTO doc FROM public.work_progress_entries WHERE org_id=p_org AND id=p_id;
 WHEN 'photo' THEN
  SELECT * INTO ph FROM public.work_progress_photos WHERE org_id=p_org AND id=p_id;
  IF ph.id IS NOT NULL THEN
   photo_path:=p_org::text||'/'||ph.progress_id::text||'/'||ph.id::text||'/'||ph.sha256||CASE WHEN ph.mime_type='image/png' THEN '.png' ELSE '.jpg' END;
   object_present:=NULL;storage_check:='canonical_path_mismatch';
   -- Never follow an arbitrary metadata path, even when privileged corruption points it elsewhere.
   IF ph.storage_path=photo_path AND ph.sha256~'^[a-f0-9]{64}$' AND ph.mime_type IN ('image/png','image/jpeg') THEN
    BEGIN
     SELECT EXISTS(SELECT 1 FROM storage.objects ob WHERE ob.bucket_id='operations-evidence' AND ob.name=photo_path) INTO object_present;
     storage_check:='catalog_only';
    EXCEPTION WHEN insufficient_privilege THEN storage_check:='not_authorized';
     WHEN undefined_table OR invalid_schema_name OR undefined_column THEN storage_check:='unavailable';
    END;
   END IF;
   doc:=jsonb_build_object('id',ph.id,'progress_id',ph.progress_id,'sha256',ph.sha256,'mime_type',ph.mime_type,'byte_size',ph.byte_size,'object_present',object_present,'storage_verification',storage_check);
  END IF;
 ELSE RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';
 END CASE;
 RETURN jsonb_build_object('type',p_kind,'id',p_id,'org_id',p_org,'exists',doc IS NOT NULL,'data',doc);
END $$;
REVOKE ALL ON FUNCTION public.operations_reconciliation_entity(uuid,text,uuid) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.operations_reconciliation_prerequisites(p_org uuid,p_actor uuid,p_action text,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE result jsonb:='[]'; refs jsonb:='[]'; ref jsonb; fact jsonb; status text; kind text; ident uuid; w public.work_orders%rowtype; s public.work_execution_sessions%rowtype; e public.work_progress_entries%rowtype; part public.work_order_participants%rowtype; expected bigint; actual bigint; enabled boolean; live boolean; activating boolean; linking boolean;
BEGIN
 activating:=p_data->'active'='true'::jsonb;linking:=CASE WHEN p_data?'crew_id' THEN p_data->>'crew_id' IS NOT NULL ELSE NULL END;
 IF p_action IN ('set_participant','set_crew_member') THEN
  result:=result||jsonb_build_array(jsonb_build_object('condition','membership_intent','status',CASE WHEN jsonb_typeof(p_data->'active')='boolean' THEN 'satisfied' ELSE 'unknown' END));
 ELSIF p_action='bind_participant_crew' THEN
  result:=result||jsonb_build_array(jsonb_build_object('condition','binding_intent','status',CASE WHEN linking IS NOT NULL THEN 'satisfied' ELSE 'unknown' END));
 END IF;
 SELECT cfg.enabled INTO enabled FROM public.org_operations_settings cfg WHERE cfg.org_id=p_org;
 IF p_action<>'configure' THEN result:=result||jsonb_build_array(jsonb_build_object('condition','module_enabled','status',CASE WHEN enabled THEN 'satisfied' ELSE 'unsatisfied' END)); END IF;
 IF p_action IN ('save_order','set_participant','publish','cancel','archive') THEN SELECT * INTO w FROM public.work_orders WHERE org_id=p_org AND id=(p_data->>'id')::uuid;
 ELSIF p_action='bind_participant_crew' THEN
  SELECT * INTO part FROM public.work_order_participants WHERE org_id=p_org AND id=(p_data->>'id')::uuid;SELECT * INTO w FROM public.work_orders WHERE org_id=p_org AND id=part.work_order_id;
 ELSIF p_action IN ('start','pause','resume','finish','record_progress','review_progress') THEN SELECT * INTO w FROM public.work_orders WHERE org_id=p_org AND id=(p_data->>'work_order_id')::uuid;
 END IF;
 IF p_action='save_order' THEN
  refs:=jsonb_build_array(jsonb_build_object('type','unit','id',p_data->>'unit_id'),jsonb_build_object('type','activity','id',p_data->>'activity_id'));
  IF p_data->>'geofence_id' IS NOT NULL THEN refs:=refs||jsonb_build_array(jsonb_build_object('type','geofence','id',p_data->>'geofence_id')); END IF;
  IF p_data->>'planning_item_id' IS NOT NULL THEN refs:=refs||jsonb_build_array(jsonb_build_object('type','planning','id',p_data->>'planning_item_id')); END IF;
 ELSIF p_action='publish' THEN
  refs:=jsonb_build_array(jsonb_build_object('type','unit','id',w.unit_id),jsonb_build_object('type','activity','id',w.activity_id));
  IF w.geofence_id IS NOT NULL THEN refs:=refs||jsonb_build_array(jsonb_build_object('type','geofence','id',w.geofence_id)); END IF;
  IF w.planning_item_id IS NOT NULL THEN refs:=refs||jsonb_build_array(jsonb_build_object('type','planning','id',w.planning_item_id)); END IF;
  SELECT EXISTS(SELECT 1 FROM public.work_order_participants WHERE org_id=p_org AND work_order_id=w.id AND active) INTO live;
  result:=result||jsonb_build_array(jsonb_build_object('condition','active_participants','status',CASE WHEN live THEN 'satisfied' ELSE 'unsatisfied' END));
 ELSIF p_action IN ('set_participant','set_crew_member') THEN
  refs:=jsonb_build_array(jsonb_build_object('type','personal','id',p_data->>'personal_id'));
  IF p_action='set_participant' AND p_data->>'assignment_id' IS NOT NULL THEN refs:=refs||jsonb_build_array(jsonb_build_object('type','assignment','id',p_data->>'assignment_id')); END IF;
 ELSIF p_action='bind_participant_crew' THEN
  refs:=jsonb_build_array(jsonb_build_object('type','participant','id',p_data->>'id'));
  IF linking THEN
   refs:=refs||jsonb_build_array(jsonb_build_object('type','personal','id',part.personal_id));
   IF part.assignment_id IS NOT NULL THEN refs:=refs||jsonb_build_array(jsonb_build_object('type','assignment','id',part.assignment_id)); END IF;
   refs:=refs||jsonb_build_array(jsonb_build_object('type','crew','id',p_data->>'crew_id'));
   SELECT EXISTS(SELECT 1 FROM public.work_crew_memberships WHERE org_id=p_org AND crew_id=(p_data->>'crew_id')::uuid AND personal_id=part.personal_id AND left_at IS NULL) INTO live;
   result:=result||jsonb_build_array(jsonb_build_object('condition','active_crew_membership','status',CASE WHEN live THEN 'satisfied' ELSE 'unsatisfied' END));
  END IF;
 ELSIF p_action='start' THEN refs:=jsonb_build_array(jsonb_build_object('type','order','id',w.id),jsonb_build_object('type','participant','id',p_data->>'participant_id'));
 ELSIF p_action IN ('pause','resume','finish','record_progress') THEN
  ident:=CASE WHEN p_action='record_progress' THEN (p_data->>'session_id')::uuid ELSE (p_data->>'id')::uuid END;
  refs:=jsonb_build_array(jsonb_build_object('type','order','id',w.id),jsonb_build_object('type','session','id',ident));
 ELSIF p_action IN ('review_progress','attach_photo') THEN
  ident:=CASE WHEN p_action='attach_photo' THEN (p_data->>'progress_id')::uuid ELSE (p_data->>'id')::uuid END;
  refs:=jsonb_build_array(jsonb_build_object('type','progress','id',ident));
 END IF;
 FOR ref IN SELECT value FROM jsonb_array_elements(refs) LOOP
  kind:=ref->>'type';ident:=(ref->>'id')::uuid;fact:=public.operations_reconciliation_entity(p_org,kind,ident);status:='unsatisfied';
  IF (fact->>'exists')::boolean THEN
   status:='satisfied';
   IF kind IN ('unit','activity','geofence','crew','participant') AND NOT (kind='participant' AND p_action='bind_participant_crew' AND linking IS FALSE) AND NOT (kind='crew' AND p_action='set_crew_member' AND activating IS FALSE) AND fact#>'{data,active}' IS DISTINCT FROM 'true'::jsonb THEN status:='unsatisfied'; END IF;
   IF kind='personal' AND NOT (p_action IN ('set_participant','set_crew_member') AND activating IS FALSE) AND NOT coalesce((fact#>>'{data,vigente}')::boolean AND NOT (fact#>>'{data,is_deleted}')::boolean,false) THEN status:='unsatisfied'; END IF;
   IF kind='planning' AND (fact#>'{data,archived_at}' IS DISTINCT FROM 'null'::jsonb OR (fact#>>'{data,activity_id}')::uuid IS DISTINCT FROM coalesce((p_data->>'activity_id')::uuid,w.activity_id) OR (fact#>>'{data,geofence_id}')::uuid IS DISTINCT FROM CASE WHEN p_action='save_order' THEN (p_data->>'geofence_id')::uuid ELSE w.geofence_id END) THEN status:='unsatisfied'; END IF;
   IF kind='assignment' AND NOT (p_action='set_participant' AND activating IS FALSE) THEN status:='unknown'; END IF; -- Temporal/context rules remain authoritative in existing writer.
  END IF;
  result:=result||jsonb_build_array(jsonb_build_object('condition','reference','resource',kind,'id',ident,'status',status,'evidence',fact));
 END LOOP;
 -- Crew membership additions require an active crew and absence of an open membership;
 -- removals require an existing open membership, irrespective of current crew/person activity.
 IF p_action='set_crew_member' THEN
  fact:=public.operations_reconciliation_entity(p_org,'crew',(p_data->>'id')::uuid);
  live:=(fact->>'exists')::boolean AND (activating IS FALSE OR fact#>'{data,active}'='true'::jsonb);
  result:=result||jsonb_build_array(jsonb_build_object('condition','crew_for_membership','status',CASE WHEN live THEN 'satisfied' ELSE 'unsatisfied' END,'evidence',fact));
  SELECT EXISTS(SELECT 1 FROM public.work_crew_memberships WHERE org_id=p_org AND crew_id=(p_data->>'id')::uuid AND personal_id=(p_data->>'personal_id')::uuid AND left_at IS NULL) INTO live;
  result:=result||jsonb_build_array(jsonb_build_object('condition',CASE WHEN activating THEN 'open_membership_absent' ELSE 'open_membership_present' END,'status',CASE WHEN activating IS NULL THEN 'unknown' WHEN live IS DISTINCT FROM activating THEN 'satisfied' ELSE 'unsatisfied' END));
 END IF;
 IF p_action IN ('save_order','set_participant','publish','cancel','archive','bind_participant_crew') THEN actual:=w.version;
 ELSIF p_action IN ('save_crew','set_crew_member') THEN SELECT version INTO actual FROM public.work_crews WHERE org_id=p_org AND id=(p_data->>'id')::uuid;
 ELSIF p_action IN ('pause','resume','finish','record_progress') THEN SELECT version INTO actual FROM public.work_execution_sessions WHERE org_id=p_org AND id=CASE WHEN p_action='record_progress' THEN (p_data->>'session_id')::uuid ELSE (p_data->>'id')::uuid END;
 ELSIF p_action='review_progress' THEN SELECT version INTO actual FROM public.work_progress_entries WHERE org_id=p_org AND id=(p_data->>'id')::uuid;
 END IF;
 IF p_action IN ('save_order','save_crew') AND (p_data->>'expected_version' IS NULL OR p_data->>'expected_version'='0') THEN
  result:=result||jsonb_build_array(jsonb_build_object('condition','creation_target_available','status',CASE WHEN actual IS NULL THEN 'satisfied' ELSE 'unsatisfied' END));
 ELSIF p_data->>'expected_version' IS NOT NULL THEN
  expected:=(p_data->>'expected_version')::bigint;result:=result||jsonb_build_array(jsonb_build_object('condition','expected_version','expected',expected,'actual',actual,'status',CASE WHEN actual=expected THEN 'satisfied' ELSE 'unsatisfied' END));
 END IF;
 IF p_action IN ('save_order','set_participant','publish','cancel','archive','bind_participant_crew') AND w.id IS NOT NULL THEN
  live:=CASE p_action WHEN 'cancel' THEN w.status IN ('draft','ready') WHEN 'archive' THEN w.status IN ('draft','cancelled') ELSE w.status='draft' END;
  result:=result||jsonb_build_array(jsonb_build_object('condition','order_state','status',CASE WHEN live THEN 'satisfied' ELSE 'unsatisfied' END));
 END IF;
 IF p_action IN ('pause','resume','finish','record_progress') THEN
  SELECT * INTO s FROM public.work_execution_sessions WHERE org_id=p_org AND id=CASE WHEN p_action='record_progress' THEN (p_data->>'session_id')::uuid ELSE (p_data->>'id')::uuid END;
  live:=CASE p_action WHEN 'resume' THEN s.state='paused' WHEN 'finish' THEN s.state IN ('active','paused') ELSE s.state='active' END;
  result:=result||jsonb_build_array(jsonb_build_object('condition','session_state','status',CASE WHEN live THEN 'satisfied' ELSE 'unsatisfied' END));
 ELSIF p_action='start' THEN
  live:=w.status IN ('ready','in_progress','paused') AND NOT EXISTS(SELECT 1 FROM public.work_execution_sessions WHERE org_id=p_org AND participant_id=(p_data->>'participant_id')::uuid);
  result:=result||jsonb_build_array(jsonb_build_object('condition','session_creation','status',CASE WHEN live THEN 'satisfied' ELSE 'unsatisfied' END));
 ELSIF p_action IN ('review_progress','attach_photo') THEN
  SELECT * INTO e FROM public.work_progress_entries WHERE org_id=p_org AND id=CASE WHEN p_action='attach_photo' THEN (p_data->>'progress_id')::uuid ELSE (p_data->>'id')::uuid END;
  result:=result||jsonb_build_array(jsonb_build_object('condition','progress_pending','status',CASE WHEN e.review_status='pending' THEN 'satisfied' ELSE 'unsatisfied' END));
 END IF;
 IF p_action='create_unit' THEN
  live:=NOT EXISTS(SELECT 1 FROM public.operation_units WHERE org_id=p_org AND (id=(p_data->>'id')::uuid OR code=p_data->>'code'));
  result:=result||jsonb_build_array(jsonb_build_object('condition','unit_identity_and_code_available_in_scope','status',CASE WHEN live THEN 'satisfied' ELSE 'unsatisfied' END));
 END IF;
 -- This endpoint is evidence, not a replacement for all admission/business rules.
 result:=result||jsonb_build_array(jsonb_build_object('condition','remaining_write_admission','status','unknown'));
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.operations_reconciliation_prerequisites(uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.read_operations_reconciliation(
 p_org uuid,p_actor uuid,p_runtime boolean,p_operation uuid,p_action text,p_data jsonb
) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE
 role_name text; family text; base_data jsonb:=p_data; h text; device_hash text; has_capture boolean;
 prior public.operations_requests%rowtype; device public.work_device_events%rowtype;
 w public.work_orders%rowtype; s public.work_execution_sessions%rowtype; e public.work_progress_entries%rowtype; part public.work_order_participants%rowtype;
 order_id uuid; iid uuid; status text:='not_found_as_of'; reason text; receipt jsonb; sources jsonb:='[]'; entities jsonb:='[]'; warnings jsonb:='[]';
 target_visible boolean:=true; primary_kind text; primary_id uuid; bindings jsonb; allowed text[]; ev public.operations_events%rowtype; expected_event_action text; expected_event_kind text; expected_event_id uuid; event_receipt jsonb; before_doc jsonb; after_doc jsonb; coherent boolean; compare_left jsonb; compare_right jsonb; normalized_docs jsonb[]; idx integer; material boolean; any_event boolean:=false; photo_metadata public.work_progress_photos%rowtype; photo_evidence jsonb; expected_photo_path text; object_found boolean; object_access text; metadata_match boolean; photo_state text; failure_state text;
BEGIN
 -- Same canonical organization/membership predicates as operations_actor_role, without row locks.
 SELECT m.role INTO role_name FROM public.organizations o JOIN public.org_members m ON m.org_id=o.id
 WHERE o.id=p_org AND o.active IS TRUE AND o.suspended IS FALSE AND m.user_id=p_actor AND m.is_active IS TRUE;
 IF role_name IS NULL OR role_name NOT IN ('owner','admin','tracker') OR p_runtime IS NULL OR (p_runtime AND role_name<>'tracker') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_operation IS NULL OR p_action IS NULL OR p_action NOT IN ('configure','create_unit','save_order','set_participant','publish','cancel','archive','save_crew','set_crew_member','bind_participant_crew','start','pause','resume','finish','record_progress','review_progress','attach_photo') OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR octet_length(p_data::text)>60000 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 family:=CASE WHEN p_action IN ('save_crew','set_crew_member','bind_participant_crew') THEN 'W' WHEN p_action='attach_photo' THEN 'P' WHEN p_action IN ('start','pause','resume','finish','record_progress','review_progress') THEN 'E' ELSE 'C' END;
 IF (family IN ('C','W') OR p_action='review_progress') AND (p_runtime OR role_name NOT IN ('owner','admin')) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 has_capture:=p_data?'captured_at';
 IF has_capture AND p_action NOT IN ('start','pause','resume','finish','record_progress') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 IF has_capture THEN
  IF jsonb_typeof(p_data->'captured_at') IS DISTINCT FROM 'string'  THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
  base_data:=p_data-'captured_at';
 END IF;
 allowed:=CASE p_action
  WHEN 'configure' THEN ARRAY['enabled','timezone'] WHEN 'create_unit' THEN ARRAY['id','code','label','symbol','dimension','decimal_places']
  WHEN 'save_order' THEN ARRAY['id','expected_version','activity_id','geofence_id','planning_item_id','unit_id','title','notes','target_quantity','priority','scheduled_start','scheduled_end']
  WHEN 'set_participant' THEN ARRAY['id','expected_version','participant_id','personal_id','assignment_id','active']
  WHEN 'save_crew' THEN ARRAY['id','expected_version','name','active'] WHEN 'set_crew_member' THEN ARRAY['id','expected_version','personal_id','active'] WHEN 'bind_participant_crew' THEN ARRAY['id','crew_id','expected_version']
  WHEN 'start' THEN ARRAY['id','work_order_id','participant_id'] WHEN 'record_progress' THEN ARRAY['id','work_order_id','session_id','expected_version','quantity','note']
  WHEN 'review_progress' THEN ARRAY['id','work_order_id','expected_version','status','approved_quantity','review_note']
  WHEN 'attach_photo' THEN ARRAY['id','progress_id','sha256','mime_type','byte_size','attached_at','location']
  WHEN 'pause' THEN ARRAY['id','work_order_id','expected_version'] WHEN 'resume' THEN ARRAY['id','work_order_id','expected_version'] WHEN 'finish' THEN ARRAY['id','work_order_id','expected_version']
  ELSE ARRAY['id','expected_version'] END;
 IF base_data-allowed<>'{}'::jsonb THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 iid:=(base_data->>'id')::uuid;
 IF p_action<>'configure' AND iid IS NULL THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 IF family='E' THEN
  order_id:=(base_data->>'work_order_id')::uuid;SELECT * INTO w FROM public.work_orders WHERE org_id=p_org AND id=order_id;
  IF w.id IS NULL THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  IF p_action='start' THEN SELECT * INTO part FROM public.work_order_participants WHERE org_id=p_org AND id=(base_data->>'participant_id')::uuid AND work_order_id=order_id AND active;
  ELSE
   IF p_action='review_progress' THEN SELECT * INTO e FROM public.work_progress_entries WHERE org_id=p_org AND id=iid;SELECT * INTO s FROM public.work_execution_sessions WHERE org_id=p_org AND id=e.session_id AND work_order_id=order_id;
   ELSE SELECT * INTO s FROM public.work_execution_sessions WHERE org_id=p_org AND id=CASE WHEN p_action='record_progress' THEN (base_data->>'session_id')::uuid ELSE iid END AND work_order_id=order_id; END IF;
   IF s.id IS NULL THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
   SELECT * INTO part FROM public.work_order_participants WHERE org_id=p_org AND id=s.participant_id AND work_order_id=order_id AND active;
  END IF;
  IF part.id IS NULL THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  IF p_action='start' AND EXISTS(SELECT 1 FROM public.work_execution_sessions WHERE org_id=p_org AND id=iid AND (actor_id<>p_actor OR participant_id<>part.id OR work_order_id<>order_id)) THEN target_visible:=false; END IF;
  IF p_action='record_progress' AND EXISTS(SELECT 1 FROM public.work_progress_entries WHERE org_id=p_org AND id=iid AND session_id<>s.id) THEN target_visible:=false; END IF;
  IF p_action='review_progress' THEN
   IF s.actor_id=p_actor THEN RAISE EXCEPTION 'self_review' USING ERRCODE='42501'; END IF;
  ELSIF NOT EXISTS(SELECT 1 FROM public.personal WHERE org_id=p_org AND id=part.personal_id AND user_id=p_actor AND vigente AND NOT is_deleted) OR (s.id IS NOT NULL AND s.actor_id<>p_actor) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 ELSIF family='P' THEN
  SELECT * INTO e FROM public.work_progress_entries WHERE org_id=p_org AND id=(base_data->>'progress_id')::uuid;
  SELECT * INTO s FROM public.work_execution_sessions WHERE org_id=p_org AND id=e.session_id AND actor_id=p_actor;
  IF s.id IS NULL OR NOT EXISTS(SELECT 1 FROM public.work_order_participants pp JOIN public.personal pe ON pe.org_id=pp.org_id AND pe.id=pp.personal_id WHERE pp.org_id=p_org AND pp.id=s.participant_id AND pp.active AND pe.user_id=p_actor AND pe.vigente AND NOT pe.is_deleted) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  order_id:=s.work_order_id;
  IF EXISTS(SELECT 1 FROM public.work_progress_photos WHERE org_id=p_org AND id=iid AND (actor_id<>p_actor OR progress_id<>e.id)) THEN target_visible:=false; END IF;
  IF NOT coalesce(jsonb_typeof(base_data->'sha256')='string' AND (base_data->>'sha256')~'^[a-f0-9]{64}$' AND base_data->>'mime_type' IN ('image/jpeg','image/png') AND jsonb_typeof(base_data->'byte_size')='number' AND (base_data->>'byte_size')::integer BETWEEN 1 AND 2097152 AND jsonb_typeof(base_data->'attached_at')='string',false) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 END IF;
 h:=encode(extensions.digest(CASE family WHEN 'C' THEN jsonb_build_object('action',p_action,'data',base_data) WHEN 'W' THEN jsonb_build_object('scope','crew','action',p_action,'data',base_data) WHEN 'E' THEN jsonb_build_object('scope','execution','action',p_action,'data',base_data) ELSE jsonb_build_object('scope','photo','data',base_data) END::text,'sha256'),'hex');
 SELECT * INTO prior FROM public.operations_requests WHERE org_id=p_org AND actor_id=p_actor AND operation_id=p_operation;
 SELECT * INTO device FROM public.work_device_events WHERE org_id=p_org AND actor_id=p_actor AND operation_id=p_operation;
 IF has_capture THEN device_hash:=encode(extensions.digest(jsonb_build_object('action',p_action,'data',p_data)::text,'sha256'),'hex'); END IF;
 -- Validate only previously unseen temporal input. Confirmed historical text is never reparsed.
 IF has_capture AND NOT (prior.operation_id IS NOT NULL AND prior.request_hash=h AND device.operation_id IS NOT NULL AND device.request_hash=device_hash) THEN
  IF NOT isfinite((p_data->>'captured_at')::timestamptz) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 END IF;
 IF family='P' AND (prior.operation_id IS NULL OR prior.request_hash<>h) THEN
  IF NOT isfinite((base_data->>'attached_at')::timestamptz) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 END IF;
 IF prior.operation_id IS NOT NULL THEN
  sources:=jsonb_build_array('operations_requests');
  IF prior.request_hash<>h THEN status:='payload_mismatch';reason:='request_hash_mismatch';
  ELSIF has_capture AND device.operation_id IS NULL THEN status:='evidence_incomplete';reason:='capture_missing_or_variant_mismatch';
  ELSIF NOT has_capture AND device.operation_id IS NOT NULL THEN status:='payload_mismatch';reason:='captured_at_variant_mismatch';
  ELSIF NOT public.operations_reconciliation_receipt_valid(p_org,p_actor,p_operation,p_action,base_data,prior.response) THEN status:='evidence_incomplete';reason:='invalid_receipt';
  ELSE
   status:='confirmed';receipt:=prior.response;
   IF has_capture THEN
    sources:=sources||jsonb_build_array('work_device_events');
    IF device.request_hash<>device_hash THEN status:='payload_mismatch';reason:='device_request_hash_mismatch';
    ELSIF device.action<>p_action OR NOT isfinite(device.captured_at) OR device.session_id IS DISTINCT FROM (prior.response#>>'{session,id}')::uuid OR device.session_version IS DISTINCT FROM (prior.response#>>'{session,version}')::bigint OR device.progress_id IS DISTINCT FROM (CASE WHEN p_action='record_progress' THEN prior.response#>>'{progress,id}' ELSE NULL END)::uuid OR NOT isfinite(device.received_at) THEN status:='evidence_incomplete';reason:='device_evidence_mismatch';
    ELSE receipt:=receipt||jsonb_build_object('device_capture',jsonb_build_object('captured_at',device.captured_at,'received_at',device.received_at,'verified',false)); END IF;
   END IF;
  END IF;
 ELSIF device.operation_id IS NOT NULL THEN status:='evidence_incomplete';reason:='request_evidence_missing';sources:=jsonb_build_array('work_device_events');
 END IF;
 IF status<>'confirmed' THEN receipt:=NULL; END IF;
 -- ADV-07: all events in the exact authorized ledger scope are evidence, never an arbitrary first row.
 -- Only compare to this requested contract once its historical hash matches.
 IF prior.operation_id IS NOT NULL THEN
  FOR ev IN SELECT * FROM public.operations_events WHERE org_id=p_org AND actor_id=p_actor AND operation_id=p_operation LOOP
   any_event:=true;
   IF prior.request_hash=h THEN
    material:=false;
    BEGIN
     expected_event_action:=CASE family WHEN 'C' THEN p_action WHEN 'W' THEN 'crew:'||p_action ELSE 'execution:'||p_action END;
     expected_event_kind:=CASE WHEN p_action='configure' THEN 'settings' WHEN p_action='create_unit' THEN 'unit' WHEN p_action IN ('save_crew','set_crew_member') THEN 'crew' ELSE 'order' END;
     expected_event_id:=CASE WHEN p_action='configure' THEN p_org WHEN p_action='bind_participant_crew' THEN (prior.response->>'order_id')::uuid WHEN family IN ('E','P') THEN order_id ELSE iid END;
     IF ev.action IS DISTINCT FROM expected_event_action OR ev.entity_type IS DISTINCT FROM expected_event_kind OR ev.entity_id IS DISTINCT FROM expected_event_id OR NOT isfinite(ev.created_at) THEN material:=true;warnings:=warnings||jsonb_build_array('audit_event_identity_contradiction'); END IF;
     event_receipt:=CASE family WHEN 'C' THEN prior.response||jsonb_build_object('data',ev.after_data) WHEN 'W' THEN prior.response||jsonb_build_object('data',ev.after_data) ELSE ev.after_data END;
     IF NOT public.operations_reconciliation_receipt_valid(p_org,p_actor,p_operation,p_action,base_data,event_receipt) THEN material:=true;warnings:=warnings||jsonb_build_array('audit_event_invalid_after_data'); END IF;
     -- Canonicalize known UUID identities only for comparison, never persisted data or hash input.
     -- All non-identity fields (including unknown extensions and photo location) remain exact.
     normalized_docs:=ARRAY[]::jsonb[];
     FOR idx IN 1..2 LOOP
      compare_left:=CASE WHEN idx=1 THEN prior.response ELSE event_receipt END;
      WITH RECURSIVE nodes(path,doc) AS (
       SELECT ARRAY[]::text[],compare_left
       UNION ALL SELECT n.path||v.key,v.value FROM nodes n CROSS JOIN LATERAL jsonb_each(CASE WHEN jsonb_typeof(n.doc)='object' THEN n.doc ELSE '{}'::jsonb END) v
      ) SELECT jsonb_object_agg(path::text,CASE WHEN jsonb_typeof(doc)='object' THEN '{}'::jsonb
       WHEN jsonb_typeof(doc)='string' AND NOT 'location'=ANY(path) AND path[array_length(path,1)] IN ('id','org_id','actor_id','operation_id','activity_id','geofence_id','planning_item_id','unit_id','participant_id','work_order_id','personal_id','assignment_id','crew_id','session_id','progress_id','membership_id','created_by','updated_by','bound_by','reviewed_by','order_id') THEN to_jsonb((doc#>>'{}')::uuid) ELSE doc END) INTO compare_right FROM nodes;
      normalized_docs:=array_append(normalized_docs,compare_right);
     END LOOP;
     IF normalized_docs[1] IS DISTINCT FROM normalized_docs[2] THEN material:=true;warnings:=warnings||jsonb_build_array('audit_event_after_data_contradiction'); END IF;
     -- Original before-image contracts: do not infer the prior version from current entity state.
     IF p_action IN ('create_unit','start','record_progress') OR (p_action IN ('save_order','save_crew') AND coalesce((base_data->>'expected_version')::bigint,0)=0) THEN
      IF ev.before_data IS NOT NULL AND ev.before_data<>'null'::jsonb THEN material:=true;warnings:=warnings||jsonb_build_array('audit_event_before_data_contradiction'); END IF;
     ELSIF p_action IN ('save_order','publish','cancel','archive','set_participant','save_crew','pause','resume','finish','review_progress') THEN
      compare_left:=CASE WHEN p_action='set_participant' THEN ev.before_data->'order' ELSE ev.before_data END;
      IF jsonb_typeof(compare_left) IS DISTINCT FROM 'object' OR jsonb_typeof(compare_left->'version') IS DISTINCT FROM 'number' OR (compare_left->>'version')::numeric IS DISTINCT FROM (base_data->>'expected_version')::numeric OR (compare_left->>'org_id')::uuid IS DISTINCT FROM p_org OR (compare_left->>'id')::uuid IS DISTINCT FROM iid THEN material:=true;warnings:=warnings||jsonb_build_array('audit_event_before_data_contradiction'); END IF;
     END IF;
     -- Validate before/after transition semantics, not only the previous version number.
     coherent:=true;before_doc:=ev.before_data;
     IF p_action IN ('save_order','set_participant','publish','cancel','archive') AND before_doc IS NOT NULL AND before_doc<>'null'::jsonb THEN
      before_doc:=CASE WHEN p_action='set_participant' THEN before_doc->'order' ELSE before_doc END;
      after_doc:=CASE WHEN p_action='set_participant' THEN prior.response#>'{data,order}' ELSE prior.response->'data' END;
      coherent:=before_doc->>'status'=ANY(CASE p_action WHEN 'cancel' THEN ARRAY['draft','ready'] WHEN 'archive' THEN ARRAY['draft','cancelled'] ELSE ARRAY['draft'] END)
       AND (before_doc->>'created_by')::uuid=(after_doc->>'created_by')::uuid AND before_doc->'created_at'=after_doc->'created_at';
      IF p_action<>'save_order' THEN
       coherent:=coherent AND (before_doc->>'activity_id')::uuid=(after_doc->>'activity_id')::uuid AND (before_doc->>'unit_id')::uuid=(after_doc->>'unit_id')::uuid AND (before_doc->>'geofence_id')::uuid IS NOT DISTINCT FROM (after_doc->>'geofence_id')::uuid AND (before_doc->>'planning_item_id')::uuid IS NOT DISTINCT FROM (after_doc->>'planning_item_id')::uuid AND before_doc->'target_quantity'=after_doc->'target_quantity' AND before_doc->'title'=after_doc->'title';
      END IF;
     ELSIF p_action IN ('pause','resume','finish') THEN
      after_doc:=prior.response->'session';
      coherent:=before_doc->>'state'=ANY(CASE p_action WHEN 'resume' THEN ARRAY['paused'] WHEN 'finish' THEN ARRAY['active','paused'] ELSE ARRAY['active'] END)
       AND (before_doc->>'participant_id')::uuid=(after_doc->>'participant_id')::uuid AND (before_doc->>'actor_id')::uuid=(after_doc->>'actor_id')::uuid AND (before_doc->>'work_order_id')::uuid=(after_doc->>'work_order_id')::uuid AND before_doc->'started_at'=after_doc->'started_at' AND jsonb_typeof(before_doc->'elapsed_seconds')='number' AND (before_doc->>'elapsed_seconds')::numeric<=(after_doc->>'elapsed_seconds')::numeric;
     ELSIF p_action='review_progress' THEN
      after_doc:=prior.response->'progress';
      coherent:=before_doc->>'review_status'='pending' AND before_doc->'approved_quantity'='null'::jsonb AND before_doc->'reviewed_by'='null'::jsonb AND before_doc->'reviewed_at'='null'::jsonb
       AND (before_doc->>'session_id')::uuid=(after_doc->>'session_id')::uuid AND before_doc->'declared_quantity'=after_doc->'declared_quantity' AND before_doc->'note'=after_doc->'note' AND before_doc->'recorded_at'=after_doc->'recorded_at';
     ELSIF p_action='set_crew_member' THEN
      after_doc:=prior.response->'data';
      IF base_data->'active'='true'::jsonb THEN coherent:=before_doc IS NULL OR before_doc='null'::jsonb;
      ELSE coherent:=jsonb_typeof(before_doc)='object' AND (before_doc->>'id')::uuid=(after_doc->>'id')::uuid AND (before_doc->>'org_id')::uuid=p_org AND (before_doc->>'crew_id')::uuid=(after_doc->>'crew_id')::uuid AND (before_doc->>'personal_id')::uuid=(after_doc->>'personal_id')::uuid AND before_doc->'left_at'='null'::jsonb AND before_doc->'joined_at'=after_doc->'joined_at' AND (before_doc->>'created_by')::uuid=(after_doc->>'created_by')::uuid; END IF;
     ELSIF p_action='save_crew' AND before_doc IS NOT NULL AND before_doc<>'null'::jsonb THEN
      coherent:=(before_doc->>'created_by')::uuid=(prior.response#>>'{data,created_by}')::uuid AND before_doc->'created_at'=prior.response#>'{data,created_at}';
     ELSIF p_action='bind_participant_crew' AND before_doc IS NOT NULL AND before_doc<>'null'::jsonb THEN
      coherent:=jsonb_typeof(before_doc)='object' AND (before_doc->>'org_id')::uuid=p_org AND (before_doc->>'participant_id')::uuid=iid AND (before_doc->>'membership_id')::uuid IS NOT NULL AND jsonb_typeof(before_doc->'crew_name_snapshot')='string' AND (before_doc->>'bound_by')::uuid IS NOT NULL;
     ELSIF p_action='configure' AND before_doc IS NOT NULL AND before_doc<>'null'::jsonb THEN
      coherent:=jsonb_typeof(before_doc)='object' AND (before_doc->>'org_id')::uuid=p_org AND jsonb_typeof(before_doc->'enabled')='boolean' AND jsonb_typeof(before_doc->'timezone')='string' AND (before_doc->>'updated_by')::uuid IS NOT NULL;
     END IF;
     IF NOT coalesce(coherent,false) THEN material:=true;warnings:=warnings||jsonb_build_array('audit_event_transition_contradiction'); END IF;
    EXCEPTION WHEN data_exception THEN
     material:=true;warnings:=warnings||jsonb_build_array('audit_event_malformed');
    END;
    IF material THEN
     IF status='confirmed' THEN status:='evidence_incomplete';reason:='audit_event_contradiction';receipt:=NULL; END IF;
    END IF;
   END IF;
  END LOOP;
  IF NOT any_event THEN warnings:=warnings||jsonb_build_array('audit_event_missing'); END IF;
 END IF;
 primary_kind:=CASE WHEN p_action='configure' THEN 'settings' WHEN p_action='create_unit' THEN 'unit' WHEN p_action IN ('save_order','set_participant','publish','cancel','archive') THEN 'order' WHEN p_action IN ('save_crew','set_crew_member') THEN 'crew' WHEN p_action='bind_participant_crew' THEN 'participant' WHEN p_action IN ('start','pause','resume','finish') THEN 'session' WHEN p_action IN ('record_progress','review_progress') THEN 'progress' ELSE 'photo' END;
 primary_id:=CASE WHEN p_action='configure' THEN p_org ELSE iid END;
 -- A target outside the authorized parent context is indistinguishable from absence.
 -- Parent authorization above remains mandatory; ledger lookup remains actor-scoped.
 entities:=jsonb_build_array(CASE WHEN target_visible THEN public.operations_reconciliation_entity(p_org,primary_kind,primary_id) ELSE jsonb_build_object('type',primary_kind,'id',primary_id,'org_id',p_org,'exists',false,'data',NULL) END);
 IF order_id IS NOT NULL THEN entities:=entities||jsonb_build_array(public.operations_reconciliation_entity(p_org,'order',order_id)); END IF;
 IF family='P' AND entities#>'{0,data,object_present}'='false'::jsonb THEN warnings:=warnings||jsonb_build_array('storage_object_missing'); END IF;
 IF p_action='bind_participant_crew' AND status='confirmed' THEN
  IF NOT EXISTS(SELECT 1 FROM public.work_order_participants WHERE org_id=p_org AND id=iid AND work_order_id=(receipt->>'order_id')::uuid) THEN status:='evidence_incomplete';reason:='receipt_relationship_mismatch';receipt:=NULL; END IF;
 END IF;
 -- ADV-06: independent receipt, metadata and exact canonical catalog evidence.
 IF family='P' THEN
  -- Scope is authorized above. Invisible metadata is treated exactly like absent metadata.
  SELECT * INTO photo_metadata FROM public.work_progress_photos WHERE org_id=p_org AND id=iid AND progress_id=e.id AND actor_id=p_actor;
  expected_photo_path:=p_org::text||'/'||e.id::text||'/'||iid::text||'/'||(base_data->>'sha256')||CASE WHEN base_data->>'mime_type'='image/png' THEN '.png' ELSE '.jpg' END;
  metadata_match:=NULL;
  IF photo_metadata.id IS NOT NULL THEN
   metadata_match:=photo_metadata.storage_path=expected_photo_path AND photo_metadata.sha256=base_data->>'sha256' AND photo_metadata.mime_type=base_data->>'mime_type' AND photo_metadata.byte_size=(base_data->>'byte_size')::integer AND coalesce(photo_metadata.location,'null'::jsonb)=coalesce(base_data->'location','null'::jsonb);
   IF NOT metadata_match THEN
    warnings:=warnings||jsonb_build_array('photo_metadata_contradiction');
    IF status='confirmed' THEN status:='evidence_incomplete';reason:='photo_metadata_contradiction';receipt:=NULL; END IF;
   END IF;
  END IF;
  object_found:=NULL;object_access:='unavailable';
  -- Query only the caller's authorized progress route, regardless of hidden UUID collisions.
  -- No prefix scan, arbitrary metadata route, signed URL, byte transfer or mutation.
  BEGIN
   SELECT EXISTS(SELECT 1 FROM storage.objects ob WHERE ob.bucket_id='operations-evidence' AND ob.name=expected_photo_path) INTO object_found;
   object_access:=CASE WHEN object_found THEN 'present' ELSE 'absent' END;
  EXCEPTION WHEN insufficient_privilege THEN object_access:='not_authorized';
   WHEN undefined_table OR invalid_schema_name OR undefined_column THEN object_access:='unavailable';
  END;
  photo_state:=CASE WHEN object_access IN ('not_authorized','unavailable') THEN 'unverifiable'
   WHEN status='confirmed' THEN 'historical_receipt'
   WHEN photo_metadata.id IS NOT NULL THEN 'metadata_without_valid_receipt'
   WHEN object_found THEN 'orphan_object' ELSE 'no_evidence' END;
  IF photo_state='orphan_object' THEN warnings:=warnings||jsonb_build_array('storage_orphan_object'); END IF;
  IF object_access='not_authorized' THEN warnings:=warnings||jsonb_build_array('storage_catalog_not_authorized'); END IF;
  IF object_access='unavailable' THEN warnings:=warnings||jsonb_build_array('storage_catalog_unavailable'); END IF;
  photo_evidence:=jsonb_build_object('state',photo_state,'receipt',CASE WHEN status='confirmed' THEN 'valid' WHEN prior.operation_id IS NULL THEN 'absent' ELSE 'not_verified' END,
   'metadata',CASE WHEN photo_metadata.id IS NOT NULL THEN 'present' ELSE 'absent' END,'actor_context_verified',true,'metadata_identity_and_hash_match',metadata_match,'request_hash_match',CASE WHEN prior.operation_id IS NULL THEN NULL ELSE prior.request_hash=h END,
   'storage',jsonb_build_object('status',object_access,'object_present',object_found,'verification','catalog_only','bytes_integrity','unverified','uploader_verified',false));
 END IF;
 -- Neither an identical code nor a current entity/version can confirm this request.
 RETURN jsonb_build_object('contract_version',1,'observed_at',to_char(statement_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'scope',jsonb_build_object('org_id',p_org,'actor_id',p_actor),'operation_id',p_operation,'action',p_action,
  'request',jsonb_build_object('status',status,'reason',reason,'payload_match',CASE WHEN prior.operation_id IS NULL THEN NULL ELSE prior.request_hash=h AND (NOT has_capture OR device.operation_id IS NOT NULL AND device.request_hash=device_hash) AND NOT (NOT has_capture AND device.operation_id IS NOT NULL) END,'receipt',receipt,'received_at',prior.created_at,'sources',sources,'temporal_evidence',
   CASE WHEN has_capture OR device.operation_id IS NOT NULL THEN jsonb_build_object('status',CASE WHEN status='confirmed' THEN 'known' ELSE 'unknown' END,'source',CASE WHEN status='confirmed' THEN 'work_device_events' ELSE NULL END,'captured_at',CASE WHEN status='confirmed' THEN device.captured_at ELSE NULL END,'received_at',CASE WHEN status='confirmed' THEN device.received_at ELSE NULL END,'clock_verified',false)
    WHEN family='P' THEN jsonb_build_object('status',CASE WHEN status='confirmed' THEN 'known' ELSE 'unknown' END,'source',CASE WHEN status='confirmed' THEN 'operations_requests.photo' ELSE NULL END,'attached_at',CASE WHEN status='confirmed' THEN receipt#>'{photo,attached_at}' ELSE NULL END,'received_at',CASE WHEN status='confirmed' THEN receipt#>'{photo,received_at}' ELSE NULL END,'clock_verified',false)
    ELSE jsonb_build_object('status','not_applicable') END),
  'entities',entities,'prerequisites',public.operations_reconciliation_prerequisites(p_org,p_actor,p_action,p_data),'warnings',warnings,'photo_evidence',photo_evidence,'can_dispatch',false);
EXCEPTION
 WHEN data_exception THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_request',DETAIL='',HINT='',SCHEMA='',TABLE='',COLUMN='',DATATYPE='',CONSTRAINT='';
 WHEN insufficient_privilege THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE=CASE WHEN SQLERRM='self_review' THEN 'self_review' ELSE 'forbidden' END,DETAIL='',HINT='',SCHEMA='',TABLE='',COLUMN='',DATATYPE='',CONSTRAINT='';
 WHEN query_canceled OR assert_failure THEN
  GET STACKED DIAGNOSTICS failure_state=RETURNED_SQLSTATE;
  RAISE EXCEPTION USING ERRCODE=failure_state,MESSAGE='reconciliation_unavailable',DETAIL='',HINT='',SCHEMA='',TABLE='',COLUMN='',DATATYPE='',CONSTRAINT='';
 WHEN OTHERS THEN
  GET STACKED DIAGNOSTICS failure_state=RETURNED_SQLSTATE;
  RAISE EXCEPTION USING ERRCODE=failure_state,MESSAGE='reconciliation_unavailable',DETAIL='',HINT='',SCHEMA='',TABLE='',COLUMN='',DATATYPE='',CONSTRAINT='';
END $$;
REVOKE ALL ON FUNCTION public.read_operations_reconciliation(uuid,uuid,boolean,uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.read_operations_reconciliation(uuid,uuid,boolean,uuid,text,jsonb) TO service_role;
ALTER FUNCTION public.operations_reconciliation_receipt_valid(uuid,uuid,uuid,text,jsonb,jsonb) OWNER TO postgres;
ALTER FUNCTION public.operations_reconciliation_entity(uuid,text,uuid) OWNER TO postgres;
ALTER FUNCTION public.operations_reconciliation_prerequisites(uuid,uuid,text,jsonb) OWNER TO postgres;
ALTER FUNCTION public.read_operations_reconciliation(uuid,uuid,boolean,uuid,text,jsonb) OWNER TO postgres;
-- Remove inherited EXECUTE grants on these new routines only, including custom defaults.
DO $install$
DECLARE target record; grantee_name text;
BEGIN
 FOR target IN SELECT p.oid,p.oid::regprocedure AS signature,p.proname FROM pg_proc p
  WHERE p.oid IN ('public.read_operations_reconciliation(uuid,uuid,boolean,uuid,text,jsonb)'::regprocedure,'public.operations_reconciliation_receipt_valid(uuid,uuid,uuid,text,jsonb,jsonb)'::regprocedure,'public.operations_reconciliation_entity(uuid,text,uuid)'::regprocedure,'public.operations_reconciliation_prerequisites(uuid,uuid,text,jsonb)'::regprocedure)
 LOOP
  FOR grantee_name IN SELECT DISTINCT r.rolname FROM pg_proc p CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a JOIN pg_roles r ON r.oid=a.grantee
   WHERE p.oid=target.oid AND a.grantee<>p.proowner AND NOT (target.proname='read_operations_reconciliation' AND r.rolname='service_role')
  LOOP EXECUTE format('REVOKE ALL ON FUNCTION %s FROM %I',target.signature,grantee_name); END LOOP;
 END LOOP;
END $install$;
COMMIT;
