-- REVIEW ONLY: exclusively Preview mujwsfhkocsuuahlrssn. Exact approval required.
-- Coordination RPCs and fenced materialization only. No cron, dispatch or report generation.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
CREATE TABLE public.operation_automation_cycle_plans (
 org_id uuid NOT NULL, cycle_id uuid NOT NULL, selection jsonb NOT NULL
 CHECK(jsonb_typeof(selection)='object' AND octet_length(selection::text)<=65536),
 PRIMARY KEY(org_id,cycle_id),
 FOREIGN KEY(org_id,cycle_id) REFERENCES public.operation_automation_cycles(org_id,id) ON DELETE RESTRICT
);
CREATE TABLE public.operation_automation_cycle_items (
 org_id uuid NOT NULL, cycle_id uuid NOT NULL, operation_id uuid NOT NULL,
 ordinal smallint NOT NULL CHECK(ordinal BETWEEN 1 AND 5),
 command jsonb NOT NULL CHECK(jsonb_typeof(command)='object' AND octet_length(command::text)<=2048),
 PRIMARY KEY(org_id,operation_id), UNIQUE(org_id,cycle_id,ordinal),
 FOREIGN KEY(org_id,cycle_id) REFERENCES public.operation_automation_cycle_plans(org_id,cycle_id) ON DELETE RESTRICT
);
CREATE INDEX operation_automation_cycle_items_cycle ON public.operation_automation_cycle_items(org_id,cycle_id);
CREATE TABLE public.operation_automation_cycle_operations (
 org_id uuid NOT NULL, operation_id uuid NOT NULL, cycle_id uuid NOT NULL, actor_id uuid NOT NULL,
 event_version bigint NOT NULL CHECK(event_version>0),
 command jsonb NOT NULL CHECK(jsonb_typeof(command)='object' AND octet_length(command::text)<=2048),
 command_sha256 text NOT NULL CHECK(command_sha256 ~ '^[0-9a-f]{64}$'),
 occurrence_id uuid,
 recorded_at timestamptz NOT NULL CHECK(isfinite(recorded_at)),
 receipt jsonb NOT NULL CHECK(jsonb_typeof(receipt)='object' AND octet_length(receipt::text)<=65536),
 PRIMARY KEY(org_id,operation_id),
 FOREIGN KEY(org_id,cycle_id,event_version) REFERENCES public.operation_automation_cycle_events(org_id,cycle_id,version) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,actor_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,occurrence_id) REFERENCES public.operation_automation_occurrences(org_id,id) ON DELETE RESTRICT
);
CREATE INDEX operation_automation_cycle_operations_cycle ON public.operation_automation_cycle_operations(org_id,cycle_id);
CREATE INDEX operation_automation_cycle_operations_actor ON public.operation_automation_cycle_operations(org_id,actor_id);
CREATE INDEX operation_automation_cycle_operations_occurrence ON public.operation_automation_cycle_operations(org_id,occurrence_id) WHERE occurrence_id IS NOT NULL;
ALTER TABLE public.operation_automation_cycle_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operation_automation_cycle_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operation_automation_cycle_operations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operation_automation_cycle_plans,public.operation_automation_cycle_items,public.operation_automation_cycle_operations FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION operation_automation_private.cycle_command(c jsonb) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE a text; k text; v bigint;
BEGIN
 IF c IS NULL OR jsonb_typeof(c) IS DISTINCT FROM 'object' OR octet_length(c::text)>2048
 OR jsonb_typeof(c->'action') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'invalid_cycle_command' USING ERRCODE='22023'; END IF;
 a:=c->>'action';
 IF a='acquire' THEN
  IF c<>'{"action":"acquire"}'::jsonb THEN RAISE EXCEPTION 'invalid_cycle_command' USING ERRCODE='22023'; END IF;
  RETURN c;
 END IF;
 IF a NOT IN ('reclaim','complete','stop','materialize') OR NOT c ?& ARRAY['action','cycle_id','expected_version','lease_token']
 OR c-(ARRAY['action','cycle_id','expected_version','lease_token']||CASE WHEN a='stop' THEN ARRAY['reason'] ELSE ARRAY[]::text[] END)<>'{}'::jsonb THEN
  RAISE EXCEPTION 'invalid_cycle_command' USING ERRCODE='22023';
 END IF;
 FOREACH k IN ARRAY ARRAY['cycle_id','lease_token'] LOOP
  IF jsonb_typeof(c->k) IS DISTINCT FROM 'string' OR c->>k !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN RAISE EXCEPTION 'invalid_cycle_command' USING ERRCODE='22023'; END IF;
 END LOOP;
 IF jsonb_typeof(c->'expected_version') IS DISTINCT FROM 'string' OR c->>'expected_version' !~ '^[1-9][0-9]{0,18}$' THEN RAISE EXCEPTION 'invalid_cycle_command' USING ERRCODE='22023'; END IF;
 BEGIN v:=(c->>'expected_version')::bigint;
 EXCEPTION WHEN numeric_value_out_of_range THEN RAISE EXCEPTION 'invalid_cycle_command' USING ERRCODE='22023'; END;
 IF v=9223372036854775807 THEN RAISE EXCEPTION 'invalid_cycle_command' USING ERRCODE='22023'; END IF;
 IF a='stop' AND (jsonb_typeof(c->'reason') IS DISTINCT FROM 'string' OR c->>'reason' NOT IN ('operator_stop','lease_expired')) THEN RAISE EXCEPTION 'invalid_cycle_command' USING ERRCODE='22023'; END IF;
 RETURN jsonb_build_object('action',a,'cycle_id',(c->>'cycle_id')::uuid,'expected_version',v::text,'lease_token',(c->>'lease_token')::uuid)
  ||CASE WHEN a='stop' THEN jsonb_build_object('reason',c->>'reason') ELSE '{}'::jsonb END;
END $$;
CREATE FUNCTION operation_automation_private.cycle_document(c public.operation_automation_cycles) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
 SELECT (to_jsonb(c)-'version')||jsonb_build_object('version',c.version::text)
$$;
CREATE FUNCTION operation_automation_private.cycle_receipt(p_actor uuid,p_operation uuid,p_command jsonb,c public.operation_automation_cycles,effect jsonb) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
 SELECT jsonb_build_object('schema_version',1,'kind','automation_cycle_receipt','org_id',c.org_id,'user_id',p_actor,'operation_id',p_operation,
  'historical_receipt',true,'report_execution_enabled',false,'dispatch_enabled',false,'command',p_command,
  'cycle',operation_automation_private.cycle_document(c),'occurrence_receipt',effect)
$$;
CREATE FUNCTION operation_automation_private.guard_cycle_plan() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
DECLARE c public.operation_automation_cycles%ROWTYPE;
BEGIN
 SELECT * INTO c FROM public.operation_automation_cycles WHERE org_id=NEW.org_id AND id=NEW.cycle_id;
 IF NOT FOUND OR c.status<>'running' OR c.version<>1 OR c.lease_until<=clock_timestamp()
 OR NEW.selection->>'kind' IS DISTINCT FROM 'automation_occurrence_candidates'
 OR NEW.selection->'org_id' IS DISTINCT FROM to_jsonb(c.org_id) OR NEW.selection->'user_id' IS DISTINCT FROM to_jsonb(c.created_by)
 OR jsonb_typeof(NEW.selection->'items') IS DISTINCT FROM 'array'
 OR jsonb_typeof(NEW.selection->'rules') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'invalid_cycle_plan' USING ERRCODE='22023'; END IF;
 IF jsonb_array_length(NEW.selection->'items')>5 OR jsonb_array_length(NEW.selection->'rules')>5 THEN RAISE EXCEPTION 'cycle_plan_overflow' USING ERRCODE='54000'; END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION operation_automation_private.guard_cycle_item() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
DECLARE item jsonb; expected jsonb;
BEGIN
 SELECT selection->'items'->(NEW.ordinal-1) INTO item FROM public.operation_automation_cycle_plans WHERE org_id=NEW.org_id AND cycle_id=NEW.cycle_id;
 IF item IS NULL THEN RAISE EXCEPTION 'invalid_cycle_item' USING ERRCODE='22023'; END IF;
 expected:=operation_automation_private.occurrence_command(jsonb_build_object('action','materialize','recurrence_id',item->'recurrence_id',
  'expected_version',item->'recurrence_version','local_date',item->'local_date','expected_due_at',item->'due_at'));
 IF NEW.command IS DISTINCT FROM expected THEN RAISE EXCEPTION 'invalid_cycle_item' USING ERRCODE='22023'; END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION operation_automation_private.guard_cycle_operation() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
DECLARE c public.operation_automation_cycles%ROWTYPE; cmd jsonb; effect jsonb; previous jsonb;
BEGIN
 cmd:=operation_automation_private.cycle_command(NEW.command);
 SELECT * INTO c FROM public.operation_automation_cycles WHERE org_id=NEW.org_id AND id=NEW.cycle_id;
 IF NOT FOUND OR c.version<>NEW.event_version OR c.last_actor_id<>NEW.actor_id OR cmd<>NEW.command
 OR NEW.command_sha256<>encode(sha256(convert_to(cmd::text,'UTF8')),'hex') OR NEW.recorded_at<c.updated_at OR NEW.recorded_at>clock_timestamp() THEN RAISE EXCEPTION 'invalid_cycle_operation' USING ERRCODE='55000'; END IF;
 IF cmd->>'action'='acquire' THEN
  IF c.version<>1 OR c.operation_id<>NEW.operation_id OR c.created_by<>NEW.actor_id OR NOT EXISTS(SELECT 1 FROM public.operation_automation_cycle_plans WHERE org_id=c.org_id AND cycle_id=c.id) THEN RAISE EXCEPTION 'invalid_cycle_operation' USING ERRCODE='55000'; END IF;
 ELSE
  IF c.id<>(cmd->>'cycle_id')::uuid THEN RAISE EXCEPTION 'invalid_cycle_operation' USING ERRCODE='55000'; END IF;
  IF cmd->>'action'='materialize' THEN
   IF c.version<>(cmd->>'expected_version')::bigint OR c.lease_token<>(cmd->>'lease_token')::uuid OR c.status<>'running' OR c.lease_until<=clock_timestamp() OR c.created_by<>NEW.actor_id THEN RAISE EXCEPTION 'cycle_lease_conflict' USING ERRCODE='PT409'; END IF;
   SELECT o.receipt INTO effect FROM public.operation_automation_cycle_items i JOIN public.operation_automation_occurrences o ON o.org_id=i.org_id AND o.operation_id=i.operation_id AND o.command=i.command
   WHERE i.org_id=NEW.org_id AND i.cycle_id=NEW.cycle_id AND i.operation_id=NEW.operation_id AND o.id=NEW.occurrence_id AND o.actor_id=NEW.actor_id;
   IF effect IS NULL THEN RAISE EXCEPTION 'invalid_cycle_effect' USING ERRCODE='55000'; END IF;
  ELSE
   SELECT snapshot INTO previous FROM public.operation_automation_cycle_events WHERE org_id=c.org_id AND cycle_id=c.id AND version=c.version-1;
   IF c.version<>(cmd->>'expected_version')::bigint+1 OR previous->>'lease_token' IS DISTINCT FROM cmd->>'lease_token'
    OR c.status<>(CASE cmd->>'action' WHEN 'reclaim' THEN 'running' WHEN 'complete' THEN 'completed' ELSE 'stopped' END)
    OR (cmd->>'action'='stop' AND c.stop_reason IS DISTINCT FROM cmd->>'reason') THEN RAISE EXCEPTION 'invalid_cycle_operation' USING ERRCODE='55000'; END IF;
  END IF;
 END IF;
 IF (cmd->>'action'<>'materialize' AND NEW.occurrence_id IS NOT NULL) OR NEW.receipt IS DISTINCT FROM operation_automation_private.cycle_receipt(NEW.actor_id,NEW.operation_id,cmd,c,effect) THEN RAISE EXCEPTION 'invalid_cycle_receipt' USING ERRCODE='55000'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER operation_automation_cycle_plan_guard BEFORE INSERT ON public.operation_automation_cycle_plans FOR EACH ROW EXECUTE FUNCTION operation_automation_private.guard_cycle_plan();
CREATE TRIGGER operation_automation_cycle_item_guard BEFORE INSERT ON public.operation_automation_cycle_items FOR EACH ROW EXECUTE FUNCTION operation_automation_private.guard_cycle_item();
CREATE TRIGGER operation_automation_cycle_operation_guard BEFORE INSERT ON public.operation_automation_cycle_operations FOR EACH ROW EXECUTE FUNCTION operation_automation_private.guard_cycle_operation();
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['operation_automation_cycle_plans','operation_automation_cycle_items','operation_automation_cycle_operations'] LOOP
  EXECUTE format('CREATE TRIGGER record_frozen BEFORE UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION operation_automation_private.freeze_record()',t);
  EXECUTE format('CREATE TRIGGER truncate_frozen BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION operation_automation_private.freeze_record()',t);
 END LOOP;
END $$;

CREATE FUNCTION public.write_operation_automation_cycle(p_org uuid,p_actor uuid,p_operation uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE cmd jsonb; prior public.operation_automation_cycle_operations%ROWTYPE; c public.operation_automation_cycles%ROWTYPE;
 plan jsonb; item jsonb; child public.operation_automation_cycle_items%ROWTYPE; effect jsonb; receipt jsonb; ordinal integer:=0; occurrence uuid;
BEGIN
 PERFORM operation_automation_private.require_actor(p_org,p_actor);
 IF p_operation IS NULL THEN RAISE EXCEPTION 'invalid_operation' USING ERRCODE='22023'; END IF;
 cmd:=operation_automation_private.cycle_command(p_command);
 PERFORM pg_advisory_xact_lock(hashtextextended(p_org::text||':cycle-operation:'||p_operation::text,71030));
 SELECT * INTO prior FROM public.operation_automation_cycle_operations WHERE org_id=p_org AND operation_id=p_operation;
 IF FOUND THEN
  IF prior.actor_id<>p_actor OR prior.command<>cmd THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;
  RETURN prior.receipt;
 END IF;
 IF cmd->>'action'='acquire' THEN
  -- Serialize acquisition only; the unique partial index also protects all other writers.
  PERFORM pg_advisory_xact_lock(hashtextextended(p_org::text||':cycle-acquire',71031));
  IF EXISTS(SELECT 1 FROM public.operation_automation_cycles WHERE org_id=p_org AND status='running') THEN RAISE EXCEPTION 'cycle_busy' USING ERRCODE='PT409'; END IF;
  IF EXISTS(SELECT 1 FROM public.operation_automation_cycles WHERE org_id=p_org AND slot_at=date_trunc('minute',clock_timestamp())) THEN RAISE EXCEPTION 'cycle_slot_conflict' USING ERRCODE='PT409'; END IF;
  IF EXISTS(SELECT 1 FROM public.operation_automation_cycle_items WHERE org_id=p_org AND operation_id=p_operation) THEN RAISE EXCEPTION 'reserved_item_operation' USING ERRCODE='PT409'; END IF;
  INSERT INTO public.operation_automation_cycles(org_id,operation_id,created_by,last_actor_id,kind,status,version,attempt)
  VALUES(p_org,p_operation,p_actor,p_actor,'materialize_only','running',1,1) RETURNING * INTO c;
  plan:=public.read_operation_automation_occurrence_candidates(p_org,p_actor,NULL,5);
  INSERT INTO public.operation_automation_cycle_plans VALUES(p_org,c.id,plan);
  FOR item IN SELECT value FROM jsonb_array_elements(plan->'items') LOOP
   ordinal:=ordinal+1;
   INSERT INTO public.operation_automation_cycle_items(org_id,cycle_id,operation_id,ordinal,command)
   VALUES(p_org,c.id,gen_random_uuid(),ordinal,operation_automation_private.occurrence_command(jsonb_build_object('action','materialize','recurrence_id',item->'recurrence_id',
    'expected_version',item->'recurrence_version','local_date',item->'local_date','expected_due_at',item->'due_at')));
  END LOOP;
 ELSE
  SELECT * INTO c FROM public.operation_automation_cycles WHERE org_id=p_org AND id=(cmd->>'cycle_id')::uuid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'cycle_not_found' USING ERRCODE='P0002'; END IF;
  IF c.version<>(cmd->>'expected_version')::bigint OR c.lease_token<>(cmd->>'lease_token')::uuid OR c.status<>'running' THEN RAISE EXCEPTION 'cycle_lease_conflict' USING ERRCODE='PT409'; END IF;
  IF cmd->>'action'<>'stop' AND c.created_by<>p_actor THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  IF cmd->>'action'<>'materialize' AND EXISTS(SELECT 1 FROM public.operation_automation_cycle_items WHERE org_id=p_org AND operation_id=p_operation) THEN RAISE EXCEPTION 'reserved_item_operation' USING ERRCODE='PT409'; END IF;
  IF cmd->>'action'='reclaim' THEN
   UPDATE public.operation_automation_cycles SET version=version+1,attempt=attempt+1,lease_token=gen_random_uuid(),last_actor_id=p_actor WHERE org_id=p_org AND id=c.id RETURNING * INTO c;
  ELSIF cmd->>'action'='stop' THEN
   UPDATE public.operation_automation_cycles SET version=version+1,status='stopped',stop_reason=cmd->>'reason',last_actor_id=p_actor WHERE org_id=p_org AND id=c.id RETURNING * INTO c;
  ELSIF cmd->>'action'='complete' THEN
   IF EXISTS(SELECT 1 FROM public.operation_automation_cycle_items i WHERE i.org_id=p_org AND i.cycle_id=c.id
    AND NOT EXISTS(SELECT 1 FROM public.operation_automation_cycle_operations o WHERE o.org_id=i.org_id AND o.cycle_id=i.cycle_id AND o.operation_id=i.operation_id AND o.occurrence_id IS NOT NULL)) THEN RAISE EXCEPTION 'cycle_items_pending' USING ERRCODE='PT409'; END IF;
   UPDATE public.operation_automation_cycles SET version=version+1,status='completed',last_actor_id=p_actor WHERE org_id=p_org AND id=c.id RETURNING * INTO c;
  ELSIF cmd->>'action'='materialize' THEN
   IF c.lease_until<=clock_timestamp() OR c.deadline_at<=clock_timestamp() THEN RAISE EXCEPTION 'cycle_lease_conflict' USING ERRCODE='PT409'; END IF;
   SELECT * INTO child FROM public.operation_automation_cycle_items WHERE org_id=p_org AND cycle_id=c.id AND operation_id=p_operation;
   IF NOT FOUND THEN RAISE EXCEPTION 'cycle_item_not_found' USING ERRCODE='P0002'; END IF;
   -- Same row lock, version and token protect the entire effect, including slow dependency locks.
   effect:=public.materialize_operation_automation_occurrence(p_org,p_actor,p_operation,child.command);
   IF c.lease_until<=clock_timestamp() OR c.deadline_at<=clock_timestamp() THEN RAISE EXCEPTION 'cycle_lease_conflict' USING ERRCODE='PT409'; END IF;
   occurrence:=(effect->'occurrence'->>'id')::uuid;
  END IF;
 END IF;
 IF cmd->>'action'<>'stop' AND (c.lease_until<=clock_timestamp() OR c.deadline_at<=clock_timestamp()) THEN RAISE EXCEPTION 'cycle_lease_conflict' USING ERRCODE='PT409'; END IF;
 receipt:=operation_automation_private.cycle_receipt(p_actor,p_operation,cmd,c,effect);
 INSERT INTO public.operation_automation_cycle_operations(org_id,operation_id,cycle_id,actor_id,event_version,command,command_sha256,occurrence_id,recorded_at,receipt)
 VALUES(p_org,p_operation,c.id,p_actor,c.version,cmd,encode(sha256(convert_to(cmd::text,'UTF8')),'hex'),occurrence,clock_timestamp(),receipt);
 IF cmd->>'action'<>'stop' AND (c.lease_until<=clock_timestamp() OR c.deadline_at<=clock_timestamp()) THEN RAISE EXCEPTION 'cycle_lease_conflict' USING ERRCODE='PT409'; END IF;
 RETURN receipt;
END $$;

CREATE FUNCTION public.read_operation_automation_cycle(p_org uuid,p_actor uuid,p_cycle uuid DEFAULT NULL,p_operation uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE c public.operation_automation_cycles%ROWTYPE; op public.operation_automation_cycle_operations%ROWTYPE; plan jsonb; items jsonb;
BEGIN
 PERFORM operation_automation_private.require_recurrence_reader(p_org,p_actor);
 IF (p_cycle IS NULL)=(p_operation IS NULL) THEN RAISE EXCEPTION 'invalid_cycle_query' USING ERRCODE='22023'; END IF;
 IF p_operation IS NOT NULL THEN
  SELECT * INTO op FROM public.operation_automation_cycle_operations WHERE org_id=p_org AND operation_id=p_operation;
  IF NOT FOUND THEN RAISE EXCEPTION 'cycle_operation_not_found' USING ERRCODE='P0002'; END IF;
  IF op.actor_id<>p_actor THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  RETURN op.receipt;
 END IF;
 SELECT * INTO c FROM public.operation_automation_cycles WHERE org_id=p_org AND id=p_cycle;
 IF NOT FOUND THEN RAISE EXCEPTION 'cycle_not_found' USING ERRCODE='P0002'; END IF;
 SELECT selection INTO plan FROM public.operation_automation_cycle_plans WHERE org_id=p_org AND cycle_id=p_cycle;
 SELECT coalesce(jsonb_agg(jsonb_build_object('operation_id',i.operation_id,'ordinal',i.ordinal,'command',i.command,'receipt',o.receipt) ORDER BY i.ordinal),'[]'::jsonb) INTO items
 FROM public.operation_automation_cycle_items i LEFT JOIN public.operation_automation_cycle_operations o ON o.org_id=i.org_id AND o.operation_id=i.operation_id WHERE i.org_id=p_org AND i.cycle_id=p_cycle;
 RETURN jsonb_build_object('schema_version',1,'kind','automation_cycle_detail','org_id',p_org,'user_id',p_actor,'states_as_of_query',true,
  'report_execution_enabled',false,'dispatch_enabled',false,'cycle',operation_automation_private.cycle_document(c),'selection',plan,'items',items);
END $$;
REVOKE ALL ON FUNCTION operation_automation_private.cycle_command(jsonb),operation_automation_private.cycle_document(public.operation_automation_cycles),
 operation_automation_private.cycle_receipt(uuid,uuid,jsonb,public.operation_automation_cycles,jsonb),operation_automation_private.guard_cycle_plan(),
 operation_automation_private.guard_cycle_item(),operation_automation_private.guard_cycle_operation() FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.write_operation_automation_cycle(uuid,uuid,uuid,jsonb),public.read_operation_automation_cycle(uuid,uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.write_operation_automation_cycle(uuid,uuid,uuid,jsonb),public.read_operation_automation_cycle(uuid,uuid,uuid,uuid) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
