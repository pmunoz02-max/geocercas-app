-- REVIEW ONLY. Preview mujwsfhkocsuuahlrssn. Installs no cron and enables no organization.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
CREATE SCHEMA operation_automation_unattended;
REVOKE ALL ON SCHEMA operation_automation_unattended FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE operation_automation_unattended.policies (
 org_id uuid PRIMARY KEY REFERENCES public.organizations(id) ON DELETE RESTRICT,
 actor_id uuid NOT NULL, version bigint NOT NULL CHECK(version>0),
 enabled boolean NOT NULL DEFAULT false, expires_at timestamptz NOT NULL,
 templates uuid[] NOT NULL CHECK(cardinality(templates) BETWEEN 1 AND 20),
 daily_jobs integer NOT NULL CHECK(daily_jobs BETWEEN 1 AND 10),
 daily_bytes bigint NOT NULL CHECK(daily_bytes BETWEEN 2097152 AND 62914560),
 FOREIGN KEY(org_id,actor_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT
);
CREATE TABLE operation_automation_unattended.runs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),org_id uuid NOT NULL,
 policy_version bigint NOT NULL, actor_id uuid NOT NULL,schedule_id uuid NOT NULL,
 dispatch_operation uuid NOT NULL DEFAULT gen_random_uuid(), job_id uuid,
 worker_operation uuid NOT NULL DEFAULT gen_random_uuid(),
 lease_id uuid NOT NULL DEFAULT gen_random_uuid(), lease_until timestamptz NOT NULL,
 attempts integer NOT NULL CHECK(attempts BETWEEN 1 AND 3),
 status text NOT NULL CHECK(status IN ('running','succeeded','attention')),
 budget_day date NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(org_id,id),UNIQUE(org_id,schedule_id),UNIQUE(org_id,job_id),
 FOREIGN KEY(org_id) REFERENCES operation_automation_unattended.policies(org_id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,schedule_id) REFERENCES public.operation_automation_schedules(org_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,job_id) REFERENCES public.operation_automation_jobs(org_id,id) ON DELETE RESTRICT
);
CREATE INDEX unattended_budget ON operation_automation_unattended.runs(org_id,budget_day);
CREATE INDEX unattended_recovery ON operation_automation_unattended.runs(org_id,lease_until) WHERE status='running';
CREATE TABLE operation_automation_unattended.budgets (
 org_id uuid NOT NULL,run_id uuid NOT NULL,attempt integer NOT NULL CHECK(attempt BETWEEN 1 AND 3),
 budget_day date NOT NULL,bytes bigint NOT NULL DEFAULT 2097152 CHECK(bytes=2097152),
 PRIMARY KEY(org_id,run_id,attempt),
 FOREIGN KEY(org_id,run_id) REFERENCES operation_automation_unattended.runs(org_id,id) ON DELETE RESTRICT
);
CREATE INDEX unattended_daily_budget ON operation_automation_unattended.budgets(org_id,budget_day,run_id);
CREATE TABLE operation_automation_unattended.operations (
 org_id uuid NOT NULL,operation_id uuid NOT NULL,kind text NOT NULL,command jsonb NOT NULL,receipt jsonb NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),PRIMARY KEY(org_id,operation_id),
 FOREIGN KEY(org_id) REFERENCES public.organizations(id) ON DELETE RESTRICT
);
CREATE TABLE operation_automation_unattended.events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,org_id uuid NOT NULL,run_id uuid,
 action text NOT NULL,recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),details jsonb NOT NULL,
 FOREIGN KEY(org_id) REFERENCES public.organizations(id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,run_id) REFERENCES operation_automation_unattended.runs(org_id,id) ON DELETE RESTRICT
);
ALTER TABLE operation_automation_unattended.policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE operation_automation_unattended.runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE operation_automation_unattended.budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE operation_automation_unattended.operations ENABLE ROW LEVEL SECURITY;
ALTER TABLE operation_automation_unattended.events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA operation_automation_unattended FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA operation_automation_unattended FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER unattended_operations_freeze BEFORE UPDATE OR DELETE ON operation_automation_unattended.operations FOR EACH ROW EXECUTE FUNCTION operation_automation_private.freeze_record();
CREATE TRIGGER unattended_operations_truncate BEFORE TRUNCATE ON operation_automation_unattended.operations FOR EACH STATEMENT EXECUTE FUNCTION operation_automation_private.freeze_record();
CREATE TRIGGER unattended_events_freeze BEFORE UPDATE OR DELETE ON operation_automation_unattended.events FOR EACH ROW EXECUTE FUNCTION operation_automation_private.freeze_record();
CREATE TRIGGER unattended_events_truncate BEFORE TRUNCATE ON operation_automation_unattended.events FOR EACH STATEMENT EXECUTE FUNCTION operation_automation_private.freeze_record();
CREATE TRIGGER unattended_budgets_freeze BEFORE UPDATE OR DELETE ON operation_automation_unattended.budgets FOR EACH ROW EXECUTE FUNCTION operation_automation_private.freeze_record();
CREATE TRIGGER unattended_budgets_truncate BEFORE TRUNCATE ON operation_automation_unattended.budgets FOR EACH STATEMENT EXECUTE FUNCTION operation_automation_private.freeze_record();

CREATE FUNCTION operation_automation_unattended.document(r operation_automation_unattended.runs) RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
 SELECT jsonb_build_object('id',r.id,'org_id',r.org_id,'actor_id',r.actor_id,'job_id',r.job_id,
 'worker_operation',r.worker_operation,'lease_id',r.lease_id,'lease_until',r.lease_until,
 'status',r.status,'attempts',r.attempts,'policy_version',r.policy_version::text)
$$;

CREATE FUNCTION public.configure_operation_unattended(p_org uuid,p_actor uuid,p_operation uuid,p_expected_version text,p_config jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE prior operation_automation_unattended.operations%ROWTYPE;p operation_automation_unattended.policies%ROWTYPE;
 command jsonb;receipt jsonb;templates uuid[];expiry timestamptz; job_limit integer;byte_limit bigint;
BEGIN
 PERFORM operation_automation_private.require_actor(p_org,p_actor);
 IF p_operation IS NULL OR p_expected_version IS NULL OR p_expected_version!~'^(0|[1-9][0-9]{0,18})$'
 OR p_config IS NULL OR jsonb_typeof(p_config)<>'object' OR NOT p_config ?& ARRAY['enabled','expires_at','templates','daily_jobs','daily_bytes']
 OR p_config-ARRAY['enabled','expires_at','templates','daily_jobs','daily_bytes']<>'{}'::jsonb
 OR jsonb_typeof(p_config->'enabled')<>'boolean' OR jsonb_typeof(p_config->'templates')<>'array'
 OR jsonb_typeof(p_config->'expires_at')<>'string' OR jsonb_typeof(p_config->'daily_jobs')<>'number'
 OR jsonb_typeof(p_config->'daily_bytes')<>'number' THEN RAISE EXCEPTION 'invalid_config' USING ERRCODE='22023'; END IF;
 IF jsonb_array_length(p_config->'templates') NOT BETWEEN 1 AND 20 OR (p_config->>'daily_jobs')!~'^[0-9]{1,2}$'
 OR (p_config->>'daily_bytes')!~'^[0-9]{1,8}$' THEN RAISE EXCEPTION 'invalid_config' USING ERRCODE='22023'; END IF;
 SELECT array_agg(value::uuid ORDER BY value::uuid) INTO templates FROM jsonb_array_elements_text(p_config->'templates');
 IF cardinality(templates)<>(SELECT count(DISTINCT x) FROM unnest(templates) x) OR array_position(templates,NULL) IS NOT NULL THEN RAISE EXCEPTION 'invalid_config' USING ERRCODE='22023'; END IF;
 expiry:=(p_config->>'expires_at')::timestamptz; job_limit:=(p_config->>'daily_jobs')::integer;byte_limit:=(p_config->>'daily_bytes')::bigint;
 IF NOT isfinite(expiry) OR job_limit NOT BETWEEN 1 AND 10 OR byte_limit NOT BETWEEN 2097152 AND 62914560 THEN RAISE EXCEPTION 'invalid_config' USING ERRCODE='22023'; END IF;
 command:=jsonb_build_object('actor',p_actor,'expected_version',p_expected_version,'config',p_config);
 PERFORM pg_advisory_xact_lock(hashtextextended(p_org::text,71901));
 SELECT * INTO prior FROM operation_automation_unattended.operations WHERE org_id=p_org AND operation_id=p_operation;
 IF FOUND THEN IF prior.kind<>'configure' OR prior.command<>command THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;RETURN prior.receipt;END IF;
 SELECT * INTO p FROM operation_automation_unattended.policies WHERE org_id=p_org FOR UPDATE;
 IF coalesce(p.version,0)<>p_expected_version::bigint THEN RAISE EXCEPTION 'policy_version_conflict' USING ERRCODE='PT409'; END IF;
 IF (p_config->>'enabled')::boolean AND (expiry<=clock_timestamp() OR expiry>clock_timestamp()+interval '1 day') THEN RAISE EXCEPTION 'invalid_window' USING ERRCODE='22023'; END IF;
 IF (SELECT count(*) FROM public.operation_automation_jobs WHERE org_id=p_org AND id=ANY(templates) AND (NOT (p_config->>'enabled')::boolean OR requested_by=p_actor))<>cardinality(templates) THEN RAISE EXCEPTION 'invalid_templates' USING ERRCODE='42501'; END IF;
 INSERT INTO operation_automation_unattended.policies(org_id,actor_id,version,enabled,expires_at,templates,daily_jobs,daily_bytes)
 VALUES(p_org,p_actor,1,(p_config->>'enabled')::boolean,expiry,templates,job_limit,byte_limit)
 ON CONFLICT(org_id) DO UPDATE SET actor_id=excluded.actor_id,version=operation_automation_unattended.policies.version+1,enabled=excluded.enabled,expires_at=excluded.expires_at,templates=excluded.templates,daily_jobs=excluded.daily_jobs,daily_bytes=excluded.daily_bytes RETURNING * INTO p;
 -- Generation change fences all old reservations; it never silently restarts them.
 UPDATE operation_automation_unattended.runs SET status='attention',updated_at=clock_timestamp() WHERE org_id=p_org AND status='running';
 receipt:=jsonb_build_object('org_id',p_org,'version',p.version::text,'enabled',p.enabled,'expires_at',p.expires_at);
 INSERT INTO operation_automation_unattended.operations VALUES(p_org,p_operation,'configure',command,receipt,clock_timestamp());
 INSERT INTO operation_automation_unattended.events(org_id,action,details) VALUES(p_org,'configure',receipt);
 RETURN receipt;
END $$;

CREATE FUNCTION public.claim_operation_unattended(p_org uuid,p_operation uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE p operation_automation_unattended.policies%ROWTYPE;r operation_automation_unattended.runs%ROWTYPE;
 prior operation_automation_unattended.operations%ROWTYPE;s public.operation_automation_schedules%ROWTYPE;
 receipt jsonb;dispatched jsonb;n bigint;b bigint;budget_date date:=(clock_timestamp() AT TIME ZONE 'UTC')::date;
BEGIN
 IF coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'role','')<>'service_role' THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 IF p_operation IS NULL THEN RAISE EXCEPTION 'invalid_operation' USING ERRCODE='22023';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_org::text,71901));
 SELECT * INTO p FROM operation_automation_unattended.policies WHERE org_id=p_org FOR UPDATE;
 IF NOT FOUND OR NOT p.enabled OR p.expires_at<=clock_timestamp() THEN RETURN jsonb_build_object('state','disabled','run',NULL); END IF;
 PERFORM operation_automation_private.require_actor(p_org,p.actor_id);
 SELECT * INTO prior FROM operation_automation_unattended.operations WHERE org_id=p_org AND operation_id=p_operation;
 IF FOUND THEN
  IF prior.kind<>'claim' THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409';END IF;
  SELECT * INTO r FROM operation_automation_unattended.runs WHERE org_id=p_org AND id=(prior.receipt->'run'->>'id')::uuid;
  IF r.policy_version<>p.version OR r.lease_id<>(prior.receipt->'run'->>'lease_id')::uuid OR r.status='running' AND r.lease_until<=clock_timestamp() THEN RETURN jsonb_build_object('state','stale','run',NULL);END IF;
  RETURN jsonb_build_object('state',CASE WHEN r.status='running' AND r.lease_until>clock_timestamp() THEN 'claimed' ELSE r.status END,'run',operation_automation_unattended.document(r));
 END IF;
 UPDATE operation_automation_unattended.runs SET status='attention',updated_at=clock_timestamp()
 WHERE org_id=p_org AND status='running' AND (policy_version<>p.version OR attempts>=3 AND lease_until<=clock_timestamp());
 SELECT * INTO r FROM operation_automation_unattended.runs WHERE org_id=p_org AND status='running' ORDER BY created_at,id LIMIT 1 FOR UPDATE;
 IF FOUND THEN
  IF r.lease_until>clock_timestamp() THEN RETURN jsonb_build_object('state','busy','run',NULL);END IF;
  SELECT count(DISTINCT run_id),coalesce(sum(bytes),0) INTO n,b FROM operation_automation_unattended.budgets WHERE org_id=p_org AND budget_day=budget_date;
  IF b+2097152>p.daily_bytes OR n>=p.daily_jobs AND NOT EXISTS(SELECT 1 FROM operation_automation_unattended.budgets WHERE org_id=p_org AND run_id=r.id AND budget_day=budget_date) THEN RETURN jsonb_build_object('state','budget','run',NULL);END IF;
  UPDATE operation_automation_unattended.runs SET attempts=attempts+1,lease_id=gen_random_uuid(),worker_operation=gen_random_uuid(),lease_until=least(p.expires_at,clock_timestamp()+interval '5 minutes'),updated_at=clock_timestamp() WHERE id=r.id RETURNING * INTO r;
  INSERT INTO operation_automation_unattended.budgets(org_id,run_id,attempt,budget_day) VALUES(p_org,r.id,r.attempts,budget_date);
 ELSE
  SELECT count(DISTINCT run_id),coalesce(sum(bytes),0) INTO n,b FROM operation_automation_unattended.budgets WHERE org_id=p_org AND budget_day=budget_date;
  IF n>=p.daily_jobs OR b+2097152>p.daily_bytes THEN RETURN jsonb_build_object('state','budget','run',NULL);END IF;
  SELECT * INTO s FROM public.operation_automation_schedules q WHERE q.org_id=p_org AND q.scheduled_by=p.actor_id AND q.template_job_id=ANY(p.templates)
   AND q.status='pending' AND q.due_at<=clock_timestamp() AND q.expires_at>clock_timestamp()
   AND NOT EXISTS(SELECT 1 FROM operation_automation_unattended.runs x WHERE x.org_id=p_org AND x.schedule_id=q.id)
   ORDER BY q.due_at,q.id LIMIT 1 FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('state','empty','run',NULL);END IF;
  INSERT INTO operation_automation_unattended.runs(org_id,policy_version,actor_id,schedule_id,lease_until,attempts,status,budget_day)
   VALUES(p_org,p.version,p.actor_id,s.id,least(p.expires_at,clock_timestamp()+interval '5 minutes'),1,'running',budget_date) RETURNING * INTO r;
  INSERT INTO operation_automation_unattended.budgets(org_id,run_id,attempt,budget_day) VALUES(p_org,r.id,1,budget_date);
  BEGIN
   dispatched:=public.write_operation_automation_schedule(p_org,p.actor_id,r.dispatch_operation,jsonb_build_object('action','dispatch','schedule_id',s.id,'expected_version',s.version::text));
   UPDATE operation_automation_unattended.runs SET job_id=(dispatched->'schedule'->>'dispatched_job_id')::uuid WHERE id=r.id RETURNING * INTO r;
   IF r.job_id IS NULL THEN RAISE EXCEPTION 'invalid_dispatch_receipt' USING ERRCODE='55000';END IF;
  EXCEPTION WHEN SQLSTATE '40001' OR SQLSTATE 'PT409' OR check_violation THEN
   -- Definitive domain rejection: keep a durable attention item so this same
   -- poison candidate cannot consume every later wake. No error text is stored.
   UPDATE operation_automation_unattended.runs SET status='attention',updated_at=clock_timestamp() WHERE id=r.id RETURNING * INTO r;
   INSERT INTO operation_automation_unattended.events(org_id,run_id,action,details) VALUES(p_org,r.id,'dispatch_rejected',jsonb_build_object('code',SQLSTATE));
  END;
 END IF;
 receipt:=jsonb_build_object('state',CASE WHEN r.status='running' THEN 'claimed' ELSE r.status END,'run',operation_automation_unattended.document(r));
 INSERT INTO operation_automation_unattended.operations VALUES(p_org,p_operation,'claim','{}',receipt,clock_timestamp());
 INSERT INTO operation_automation_unattended.events(org_id,run_id,action,details) VALUES(p_org,r.id,'claim',jsonb_build_object('attempt',r.attempts,'policy_version',p.version));
 RETURN receipt;
END $$;

-- Each legacy mutation runs in the SAME transaction as the delegation/fence check.
CREATE FUNCTION public.step_operation_unattended(p_org uuid,p_run uuid,p_lease uuid,p_name text,p_args jsonb DEFAULT '{}'::jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE p operation_automation_unattended.policies%ROWTYPE;r operation_automation_unattended.runs%ROWTYPE;result jsonb;
BEGIN
 IF coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'role','')<>'service_role' THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_org::text,71901));
 SELECT * INTO p FROM operation_automation_unattended.policies WHERE org_id=p_org FOR UPDATE;
 IF NOT FOUND OR NOT p.enabled OR p.expires_at<=clock_timestamp() THEN RAISE EXCEPTION 'unattended_disabled' USING ERRCODE='42501';END IF;
 PERFORM operation_automation_private.require_actor(p_org,p.actor_id);
 SELECT * INTO r FROM operation_automation_unattended.runs WHERE org_id=p_org AND id=p_run FOR UPDATE;
 IF NOT FOUND OR r.policy_version<>p.version OR r.actor_id<>p.actor_id OR r.lease_id<>p_lease OR r.status<>'running' OR r.lease_until<=clock_timestamp() THEN RAISE EXCEPTION 'stale_reservation' USING ERRCODE='PT409';END IF;
 IF NOT EXISTS(SELECT 1 FROM operation_automation_unattended.budgets WHERE org_id=p_org AND run_id=r.id AND attempt=r.attempts AND budget_day=(clock_timestamp() AT TIME ZONE 'UTC')::date) THEN RAISE EXCEPTION 'budget_day_expired' USING ERRCODE='PT409';END IF;
 IF p_args IS NULL OR jsonb_typeof(p_args)<>'object' OR octet_length(p_args::text)>4096 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 -- Actor/job are derived here, never accepted from a scheduler payload.
 CASE p_name
 WHEN 'gate' THEN result:=operation_automation_unattended.document(r);
 WHEN 'read_operation_automation_artifact' THEN result:=public.read_operation_automation_artifact(p_org,r.actor_id,r.job_id);
 WHEN 'control_operation_automation' THEN
  IF p_args-ARRAY['p_operation','p_command']<>'{}'::jsonb OR p_args->'p_command'->>'action' NOT IN ('claim','renew','fail') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
  result:=public.control_operation_automation(p_org,r.actor_id,r.job_id,(p_args->>'p_operation')::uuid,p_args->'p_command');
 WHEN 'prepare_operation_automation_artifact' THEN
  IF p_args-ARRAY['p_worker','p_lease','p_fence']<>'{}'::jsonb THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
  result:=public.prepare_operation_automation_artifact(p_org,r.actor_id,r.job_id,(p_args->>'p_worker')::uuid,(p_args->>'p_lease')::uuid,p_args->>'p_fence');
 WHEN 'finish_operation_automation_artifact' THEN
  IF p_args-ARRAY['p_worker','p_lease','p_fence','p_operation','p_data']<>'{}'::jsonb THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
  result:=public.finish_operation_automation_artifact(p_org,r.actor_id,r.job_id,(p_args->>'p_operation')::uuid,(p_args->>'p_worker')::uuid,(p_args->>'p_lease')::uuid,p_args->>'p_fence',p_args->'p_data');
 WHEN 'complete' THEN
  result:=public.read_operation_automation_artifact(p_org,r.actor_id,r.job_id);
  IF result->'artifact' IS NULL OR result->'artifact'='null'::jsonb THEN RAISE EXCEPTION 'artifact_not_found' USING ERRCODE='P0002';END IF;
  UPDATE operation_automation_unattended.runs SET status='succeeded',updated_at=clock_timestamp() WHERE id=r.id;
  INSERT INTO operation_automation_unattended.events(org_id,run_id,action,details) VALUES(p_org,r.id,'complete',jsonb_build_object('artifact_id',result->'artifact'->>'id'));
 ELSE RAISE EXCEPTION 'invalid_step' USING ERRCODE='22023';
 END CASE;
 RETURN result;
END $$;
CREATE FUNCTION public.read_operation_unattended(p_org uuid,p_actor uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE p operation_automation_unattended.policies%ROWTYPE;used_jobs bigint;used_bytes bigint;history jsonb;
BEGIN
 PERFORM operation_automation_private.require_actor(p_org,p_actor);
 SELECT * INTO p FROM operation_automation_unattended.policies WHERE org_id=p_org;
 SELECT count(DISTINCT run_id),coalesce(sum(bytes),0) INTO used_jobs,used_bytes FROM operation_automation_unattended.budgets WHERE org_id=p_org AND budget_day=(clock_timestamp() AT TIME ZONE 'UTC')::date;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',x.id,'schedule_id',x.schedule_id,'job_id',x.job_id,'status',x.status,'attempts',x.attempts,'updated_at',x.updated_at) ORDER BY x.updated_at DESC,x.id),'[]') INTO history
 FROM (SELECT * FROM operation_automation_unattended.runs WHERE org_id=p_org ORDER BY updated_at DESC,id LIMIT 20) x;
 RETURN jsonb_build_object('org_id',p_org,'version',coalesce(p.version,0)::text,'enabled',coalesce(p.enabled,false),'expires_at',p.expires_at,
 'actor_id',p.actor_id,'templates',coalesce(to_jsonb(p.templates),'[]'::jsonb),'daily_jobs',p.daily_jobs,'daily_bytes',p.daily_bytes,
 'budget_day',(clock_timestamp() AT TIME ZONE 'UTC')::date,'used_jobs',used_jobs,'reserved_bytes',used_bytes,'latest_runs',history,'history_limit',20);
END $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA operation_automation_unattended FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.configure_operation_unattended(uuid,uuid,uuid,text,jsonb),public.claim_operation_unattended(uuid,uuid),public.step_operation_unattended(uuid,uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.configure_operation_unattended(uuid,uuid,uuid,text,jsonb),public.claim_operation_unattended(uuid,uuid),public.step_operation_unattended(uuid,uuid,uuid,text,jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.read_operation_unattended(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_operation_unattended(uuid,uuid) TO service_role;
COMMIT;
