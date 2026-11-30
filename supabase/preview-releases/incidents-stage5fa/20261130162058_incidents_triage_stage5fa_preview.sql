-- PROPOSAL ONLY. Exact authorization required: Preview mujwsfhkocsuuahlrssn.
-- 5F-A: separate priority/responsible state; no changes/backfill to legacy incidents.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='20s';
CREATE SCHEMA incident_triage_private;
REVOKE ALL ON SCHEMA incident_triage_private FROM PUBLIC,anon,authenticated,service_role;

CREATE TABLE public.incident_triage (
 org_id uuid NOT NULL,
 incident_id uuid NOT NULL,
 priority text NOT NULL CHECK(priority IN ('unassigned','low','normal','high','urgent')),
 responsible_id uuid,
 responsible_snapshot jsonb,
 version bigint NOT NULL CHECK(version>0),
 updated_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 updated_at timestamptz NOT NULL CHECK(isfinite(updated_at)),
 PRIMARY KEY(org_id,incident_id),
 FOREIGN KEY(org_id,incident_id) REFERENCES public.incidents(org_id,id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 FOREIGN KEY(org_id,responsible_id) REFERENCES public.personal(org_id,id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 CHECK((responsible_id IS NULL AND responsible_snapshot IS NULL) OR
  (responsible_id IS NOT NULL AND responsible_snapshot IS NOT NULL AND jsonb_typeof(responsible_snapshot)='object'))
);
CREATE INDEX incident_triage_responsible_idx ON public.incident_triage(org_id,responsible_id) WHERE responsible_id IS NOT NULL;
CREATE INDEX incident_triage_priority_idx ON public.incident_triage(org_id,priority,incident_id);
CREATE INDEX incident_triage_actor_idx ON public.incident_triage(updated_by);

CREATE TABLE public.incident_triage_events (
 org_id uuid NOT NULL,
 incident_id uuid NOT NULL,
 version bigint NOT NULL CHECK(version>0),
 operation_id uuid NOT NULL,
 actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 before_state jsonb NOT NULL CHECK(jsonb_typeof(before_state)='object'),
 after_state jsonb NOT NULL CHECK(jsonb_typeof(after_state)='object'),
 reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 2000),
 received_at timestamptz NOT NULL CHECK(isfinite(received_at)),
 PRIMARY KEY(org_id,incident_id,version),
 UNIQUE(org_id,actor_id,operation_id),
 FOREIGN KEY(org_id,incident_id) REFERENCES public.incidents(org_id,id) ON UPDATE RESTRICT ON DELETE RESTRICT
);
CREATE INDEX incident_triage_events_actor_idx ON public.incident_triage_events(actor_id);

CREATE TABLE public.incident_triage_operations (
 org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
 actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 operation_id uuid NOT NULL,
 incident_id uuid NOT NULL,
 request_hash text NOT NULL CHECK(request_hash ~ '^[0-9a-f]{64}$'),
 response jsonb NOT NULL CHECK(jsonb_typeof(response)='object'),
 received_at timestamptz NOT NULL CHECK(isfinite(received_at)),
 PRIMARY KEY(org_id,actor_id,operation_id),
 FOREIGN KEY(org_id,incident_id) REFERENCES public.incidents(org_id,id) ON UPDATE RESTRICT ON DELETE RESTRICT
);
CREATE INDEX incident_triage_operations_incident_idx ON public.incident_triage_operations(org_id,incident_id);
CREATE INDEX incident_triage_operations_actor_idx ON public.incident_triage_operations(actor_id);
ALTER TABLE public.incident_triage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incident_triage_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incident_triage_operations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.incident_triage,public.incident_triage_events,public.incident_triage_operations FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION incident_triage_private.immutable_history() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'triage_history_immutable' USING ERRCODE='22023'; END $$;
REVOKE ALL ON FUNCTION incident_triage_private.immutable_history() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER incident_triage_events_immutable BEFORE UPDATE OR DELETE ON public.incident_triage_events FOR EACH ROW EXECUTE FUNCTION incident_triage_private.immutable_history();
CREATE TRIGGER incident_triage_operations_immutable BEFORE UPDATE OR DELETE ON public.incident_triage_operations FOR EACH ROW EXECUTE FUNCTION incident_triage_private.immutable_history();

-- Only the trusted HTTP API may supply p_actor after validating the session/runtime.
CREATE FUNCTION incident_triage_private.authorize_manager(p_org uuid,p_actor uuid,p_write boolean) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE r text;
BEGIN
 PERFORM incident_catalog_private.authorize_capture(p_org,p_actor,p_write);
 SELECT role INTO r FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND is_active;
 IF r NOT IN ('owner','admin') OR r IS NULL THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
END $$;
REVOKE ALL ON FUNCTION incident_triage_private.authorize_manager(uuid,uuid,boolean) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.save_incident_triage(p_org uuid,p_actor uuid,p_operation uuid,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE old public.incident_triage%rowtype; item public.incidents%rowtype; person public.personal%rowtype;
 saved public.incident_triage_operations%rowtype; iid uuid; rid uuid; expected bigint; incident_version bigint;
 priority_value text; reason_value text; digest text; snapshot jsonb; previous jsonb; result jsonb; stamp timestamptz; next_version bigint;
BEGIN
 PERFORM incident_triage_private.authorize_manager(p_org,p_actor,true);
 IF p_operation IS NULL OR p_data IS NULL OR jsonb_typeof(p_data)<>'object' OR
  NOT (p_data ?& ARRAY['id','expected_version','expected_incident_version','priority','responsible_id','reason']) OR
  p_data-ARRAY['id','expected_version','expected_incident_version','priority','responsible_id','reason']<>'{}'::jsonb OR
  jsonb_typeof(p_data->'id')<>'string' OR jsonb_typeof(p_data->'priority')<>'string' OR jsonb_typeof(p_data->'reason')<>'string' OR
  jsonb_typeof(p_data->'responsible_id') NOT IN ('null','string') OR
  jsonb_typeof(p_data->'expected_version')<>'number' OR jsonb_typeof(p_data->'expected_incident_version')<>'number' OR
  (p_data->>'expected_version') !~ '^(0|[1-9][0-9]*)$' OR (p_data->>'expected_incident_version') !~ '^[1-9][0-9]*$'
 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 iid:=(p_data->>'id')::uuid; rid:=(p_data->>'responsible_id')::uuid;
 expected:=(p_data->>'expected_version')::bigint; incident_version:=(p_data->>'expected_incident_version')::bigint;
 priority_value:=p_data->>'priority'; reason_value:=btrim(p_data->>'reason');
 IF iid IS NULL OR priority_value NOT IN ('unassigned','low','normal','high','urgent') OR length(reason_value) NOT BETWEEN 1 AND 2000
 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 digest:=encode(sha256(convert_to(p_data::text,'UTF8')),'hex');
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('incident-triage:'||p_org::text||':'||p_actor::text||':'||p_operation::text,0));
 SELECT * INTO saved FROM public.incident_triage_operations WHERE org_id=p_org AND actor_id=p_actor AND operation_id=p_operation;
 IF FOUND THEN
  IF saved.request_hash<>digest THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;
  RETURN saved.response;
 END IF;
 SELECT * INTO item FROM public.incidents WHERE org_id=p_org AND id=iid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'incident_unavailable' USING ERRCODE='42501'; END IF;
 IF item.version<>incident_version THEN RAISE EXCEPTION 'incident_version_conflict' USING ERRCODE='PT409'; END IF;
 IF item.status='closed' THEN RAISE EXCEPTION 'incident_closed' USING ERRCODE='22023'; END IF;
 SELECT * INTO old FROM public.incident_triage WHERE org_id=p_org AND incident_id=iid;
 IF coalesce(old.version,0)<>expected THEN RAISE EXCEPTION 'triage_version_conflict' USING ERRCODE='PT409'; END IF;
 IF coalesce(old.priority,'unassigned')=priority_value AND old.responsible_id IS NOT DISTINCT FROM rid
 THEN RAISE EXCEPTION 'triage_unchanged' USING ERRCODE='22023'; END IF;
 IF rid IS NOT NULL AND rid IS DISTINCT FROM old.responsible_id THEN
  SELECT * INTO person FROM public.personal WHERE org_id=p_org AND id=rid AND NOT is_deleted AND vigente
   AND coalesce(activo,true) AND coalesce(activo_bool,true)
   AND (fecha_inicio IS NULL OR fecha_inicio<=current_date) AND (fecha_fin IS NULL OR fecha_fin>=current_date) FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'responsible_unavailable' USING ERRCODE='22023'; END IF;
  snapshot:=jsonb_build_object('id',person.id,'nombre',person.nombre,'apellido',person.apellido);
 END IF;
 -- Preserve the original assignment label on priority-only changes, even after rename/inactivation.
 IF rid IS NOT DISTINCT FROM old.responsible_id THEN snapshot:=old.responsible_snapshot; END IF;
 previous:=jsonb_build_object('priority',coalesce(old.priority,'unassigned'),'responsible_id',old.responsible_id,'responsible_snapshot',old.responsible_snapshot,'version',coalesce(old.version,0));
 stamp:=clock_timestamp(); next_version:=coalesce(old.version,0)+1;
 INSERT INTO public.incident_triage(org_id,incident_id,priority,responsible_id,responsible_snapshot,version,updated_by,updated_at)
 VALUES(p_org,iid,priority_value,rid,snapshot,next_version,p_actor,stamp)
 ON CONFLICT(org_id,incident_id) DO UPDATE SET priority=excluded.priority,responsible_id=excluded.responsible_id,responsible_snapshot=excluded.responsible_snapshot,version=excluded.version,updated_by=excluded.updated_by,updated_at=excluded.updated_at;
 result:=jsonb_build_object('ok',true,'id',iid,'operation_id',p_operation,'version',next_version,'incident_version',item.version,
  'priority',priority_value,'responsible_id',rid,'responsible_snapshot',snapshot,'updated_by',p_actor,'updated_at',stamp);
 INSERT INTO public.incident_triage_events VALUES(p_org,iid,next_version,p_operation,p_actor,previous,
  jsonb_build_object('priority',priority_value,'responsible_id',rid,'responsible_snapshot',snapshot,'version',next_version),reason_value,stamp);
 INSERT INTO public.incident_triage_operations VALUES(p_org,p_actor,p_operation,iid,digest,result,stamp);
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.save_incident_triage(uuid,uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_incident_triage(uuid,uuid,uuid,jsonb) TO service_role;

CREATE FUNCTION public.read_incident_triage(p_org uuid,p_actor uuid,p_id uuid,p_before_version bigint DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE state jsonb; history jsonb; role_value text; more boolean; cursor_value bigint;
BEGIN
 PERFORM incident_catalog_private.authorize_capture(p_org,p_actor,false);
 IF p_id IS NULL OR (p_before_version IS NOT NULL AND p_before_version<1) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 role_value:=public.incident_actor_role(p_org,p_actor);
 PERFORM 1 FROM public.incidents WHERE org_id=p_org AND id=p_id AND (role_value IN ('owner','admin') OR author_id=p_actor) FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'incident_unavailable' USING ERRCODE='42501'; END IF;
 SELECT to_jsonb(t) INTO state FROM public.incident_triage t WHERE org_id=p_org AND incident_id=p_id;
 state:=coalesce(state,jsonb_build_object('org_id',p_org,'incident_id',p_id,'priority','unassigned','responsible_id',NULL,'responsible_snapshot',NULL,'version',0,'updated_by',NULL,'updated_at',NULL));
 SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY version DESC),'[]'::jsonb),min(version) INTO history,cursor_value FROM (
  SELECT * FROM public.incident_triage_events WHERE org_id=p_org AND incident_id=p_id AND (p_before_version IS NULL OR version<p_before_version) ORDER BY version DESC LIMIT 100
 ) e;
 more:=EXISTS(SELECT FROM public.incident_triage_events WHERE org_id=p_org AND incident_id=p_id AND version<cursor_value);
 RETURN jsonb_build_object('state',state,'events',history,'has_more',more,'next_version',CASE WHEN more THEN cursor_value ELSE NULL END);
END $$;
REVOKE ALL ON FUNCTION public.read_incident_triage(uuid,uuid,uuid,bigint) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_incident_triage(uuid,uuid,uuid,bigint) TO service_role;

CREATE FUNCTION public.list_incident_responsibles(p_org uuid,p_actor uuid,p_after uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE rows jsonb; cursor_value uuid; more boolean;
BEGIN
 PERFORM incident_triage_private.authorize_manager(p_org,p_actor,false);
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'nombre',nombre,'apellido',apellido) ORDER BY id),'[]'::jsonb)
 INTO rows FROM (SELECT id,nombre,apellido FROM public.personal WHERE org_id=p_org AND NOT is_deleted AND vigente
  AND coalesce(activo,true) AND coalesce(activo_bool,true) AND (fecha_inicio IS NULL OR fecha_inicio<=current_date)
  AND (fecha_fin IS NULL OR fecha_fin>=current_date) AND (p_after IS NULL OR id>p_after) ORDER BY id LIMIT 101) p;
 more:=jsonb_array_length(rows)>100;
 IF more THEN cursor_value:=(rows->99->>'id')::uuid; rows:=rows-100; END IF;
 RETURN jsonb_build_object('items',rows,'has_more',more,'next_id',cursor_value);
END $$;
REVOKE ALL ON FUNCTION public.list_incident_responsibles(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.list_incident_responsibles(uuid,uuid,uuid) TO service_role;
COMMENT ON TABLE public.incident_triage IS '5F-A. Optional management priority and responsible personal record. No automatic severity mapping or assignment-based access. Missing row means unassigned/version0. Separate optimistic version; legacy incidents unchanged.';
COMMIT;
