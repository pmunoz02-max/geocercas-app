-- REVIEW ONLY: exclusively Preview mujwsfhkocsuuahlrssn. No RPC or client grants.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
CREATE SCHEMA operation_report_templates_private;
REVOKE ALL ON SCHEMA operation_report_templates_private FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION operation_report_templates_private.period_valid(p jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' SET datestyle='ISO, YMD' AS $$
DECLARE a timestamptz; b timestamptz;
BEGIN
 IF jsonb_typeof(p) IS DISTINCT FROM 'object' OR (SELECT count(*) FROM jsonb_object_keys(p))<>2 OR NOT p ?& ARRAY['from','to'] THEN RETURN false;END IF;
 IF jsonb_typeof(p->'from')<>'string' OR jsonb_typeof(p->'to')<>'string' OR NOT (p->>'from' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{6}Z$' AND p->>'to' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{6}Z$') THEN RETURN false; END IF;
 a:=(p->>'from')::timestamptz;b:=(p->>'to')::timestamptz;
 RETURN a<b AND to_char(a,'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')=p->>'from' AND to_char(b,'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')=p->>'to';
EXCEPTION WHEN OTHERS THEN RETURN false;
END $$;

CREATE FUNCTION operation_report_templates_private.definition_valid(d jsonb) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE q jsonb; o jsonb; n integer; distinct_n integer; canonical jsonb;
BEGIN
 IF jsonb_typeof(d) IS DISTINCT FROM 'object' OR octet_length(d::text)>16384 OR (SELECT count(*) FROM jsonb_object_keys(d))<>4 OR NOT d ?& ARRAY['schema_version','kind','query','output'] OR d->'schema_version'<>'1'::jsonb OR d->>'kind' NOT IN ('summary','comparison') THEN RETURN false;END IF;
 IF jsonb_typeof(d->'schema_version') IS DISTINCT FROM 'number' OR jsonb_typeof(d->'kind') IS DISTINCT FROM 'string' THEN RETURN false;END IF;
 q:=d->'query';o:=d->'output';
 IF jsonb_typeof(o) IS DISTINCT FROM 'object' OR (SELECT count(*) FROM jsonb_object_keys(o))<>3 OR NOT o ?& ARRAY['format','language','time_zone'] OR o->>'format' NOT IN ('csv','xlsx','pdf') OR o->>'language' NOT IN ('es','en','fr') OR jsonb_typeof(o->'time_zone')<>'string' OR length(o->>'time_zone')>100 OR NOT (o->>'time_zone' ~ '^(UTC|[A-Za-z_+-]+(/[A-Za-z0-9_+-]+)+)$') OR NOT EXISTS(SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name=o->>'time_zone') THEN RETURN false;END IF;
 IF jsonb_typeof(q) IS DISTINCT FROM 'object' OR NOT q ?& ARRAY['order_ids','group_by'] OR q->>'group_by' NOT IN ('order','person','crew','activity','geofence') OR jsonb_typeof(q->'order_ids') IS DISTINCT FROM 'array' THEN RETURN false;END IF;
 IF jsonb_typeof(o->'format') IS DISTINCT FROM 'string' OR jsonb_typeof(o->'language') IS DISTINCT FROM 'string' OR jsonb_typeof(q->'group_by') IS DISTINCT FROM 'string' THEN RETURN false;END IF;
 SELECT count(*),count(DISTINCT v),jsonb_agg(v ORDER BY v COLLATE "C") INTO n,distinct_n,canonical FROM jsonb_array_elements_text(q->'order_ids') v;
 IF n NOT BETWEEN 1 AND 50 OR distinct_n<>n OR canonical<>q->'order_ids' OR EXISTS(SELECT 1 FROM jsonb_array_elements(q->'order_ids') x WHERE jsonb_typeof(x)<>'string' OR NOT (x#>>'{}' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$')) THEN RETURN false;END IF;
 IF d->>'kind'='summary' THEN
  RETURN (SELECT count(*) FROM jsonb_object_keys(q))=3 AND q ? 'period' AND (q->'period'='null'::jsonb OR operation_report_templates_private.period_valid(q->'period'));
 END IF;
 RETURN (SELECT count(*) FROM jsonb_object_keys(q))=4 AND q ?& ARRAY['a','b'] AND operation_report_templates_private.period_valid(q->'a') AND operation_report_templates_private.period_valid(q->'b') AND (q->'a'->>'to')::timestamptz<=(q->'b'->>'from')::timestamptz;
EXCEPTION WHEN OTHERS THEN RETURN false;
END $$;

CREATE TABLE public.operation_report_template_versions (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
 template_id uuid NOT NULL,
 version bigint NOT NULL CHECK(version>0),
 previous_version_id uuid,
 operation_id uuid NOT NULL,
 actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 status text NOT NULL CHECK(status IN ('active','retired')),
 name text NOT NULL CHECK(name=btrim(name) AND char_length(name) BETWEEN 1 AND 80 AND name !~ '[[:cntrl:]]'),
 reason text NOT NULL CHECK(reason=btrim(reason) AND char_length(reason) BETWEEN 1 AND 1000 AND reason !~ '[[:cntrl:]]'),
 definition jsonb NOT NULL CHECK(operation_report_templates_private.definition_valid(definition) IS TRUE),
 definition_sha256 text NOT NULL CHECK(definition_sha256 ~ '^[a-f0-9]{64}$'),
 received_at timestamptz NOT NULL CHECK(isfinite(received_at)),
 UNIQUE(org_id,id), UNIQUE(org_id,template_id,id), UNIQUE(org_id,template_id,version), UNIQUE(org_id,operation_id),
 FOREIGN KEY(org_id,template_id,previous_version_id) REFERENCES public.operation_report_template_versions(org_id,template_id,id) ON DELETE RESTRICT,
 CHECK((version=1 AND previous_version_id IS NULL) OR (version>1 AND previous_version_id IS NOT NULL))
);
ALTER TABLE public.operation_report_template_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operation_report_template_versions FROM PUBLIC,anon,authenticated,service_role;
CREATE INDEX operation_report_template_latest_idx ON public.operation_report_template_versions(org_id,template_id,version DESC);
CREATE INDEX operation_report_template_actor_idx ON public.operation_report_template_versions(actor_id);
CREATE INDEX operation_report_template_previous_idx ON public.operation_report_template_versions(org_id,template_id,previous_version_id);
CREATE INDEX operation_report_template_received_idx ON public.operation_report_template_versions(org_id,received_at,id);

CREATE FUNCTION operation_report_templates_private.prepare_version() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
DECLARE prior public.operation_report_template_versions%ROWTYPE; active_count integer;
BEGIN
 -- Organization lock serializes versions, active-name uniqueness and the 100-active cap.
 -- Future writer must acquire this lock before membership/source locks in the same order.
 PERFORM 1 FROM public.organizations WHERE id=NEW.org_id AND active IS DISTINCT FROM false AND NOT suspended FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM public.org_members WHERE org_id=NEW.org_id AND user_id=NEW.actor_id AND is_active AND role IN ('owner','admin') FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM public.memberships WHERE org_id=NEW.org_id AND user_id=NEW.actor_id AND revoked_at IS NULL AND role::text IN ('owner','admin') FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 SELECT * INTO prior FROM public.operation_report_template_versions WHERE org_id=NEW.org_id AND template_id=NEW.template_id ORDER BY version DESC LIMIT 1;
 IF (prior.id IS NULL AND (NEW.version IS DISTINCT FROM 1 OR NEW.previous_version_id IS NOT NULL OR NEW.status IS DISTINCT FROM 'active')) OR (prior.id IS NOT NULL AND (prior.status='retired' OR NEW.version IS DISTINCT FROM prior.version+1 OR NEW.previous_version_id IS DISTINCT FROM prior.id)) THEN RAISE EXCEPTION 'template_conflict' USING ERRCODE='PT409';END IF;
 NEW.name:=normalize(btrim(NEW.name),NFC);NEW.reason:=btrim(NEW.reason);
 IF NEW.definition->>'kind'='comparison' AND (NEW.definition->'query'->'b'->>'to')::timestamptz>pg_catalog.clock_timestamp() THEN RAISE EXCEPTION 'future_comparison' USING ERRCODE='22023';END IF;
 IF NEW.status='retired' AND (NEW.name IS DISTINCT FROM prior.name OR NEW.definition IS DISTINCT FROM prior.definition) THEN RAISE EXCEPTION 'retirement_changes_definition' USING ERRCODE='22023';END IF;
 IF prior.id IS NOT NULL AND NEW.status=prior.status AND NEW.name=prior.name AND NEW.definition=prior.definition THEN RAISE EXCEPTION 'template_unchanged' USING ERRCODE='PT409';END IF;
 IF NEW.status='active' THEN
  IF EXISTS(SELECT 1 FROM (SELECT DISTINCT ON(template_id) template_id,status,name FROM public.operation_report_template_versions WHERE org_id=NEW.org_id ORDER BY template_id,version DESC) x WHERE x.status='active' AND x.template_id<>NEW.template_id AND x.name=NEW.name) THEN RAISE EXCEPTION 'template_name_taken' USING ERRCODE='PT409';END IF;
  IF prior.id IS NULL THEN
   SELECT count(*) INTO active_count FROM (SELECT DISTINCT ON(template_id) status FROM public.operation_report_template_versions WHERE org_id=NEW.org_id ORDER BY template_id,version DESC) x WHERE status='active';
   IF active_count>=100 THEN RAISE EXCEPTION 'template_limit' USING ERRCODE='54000';END IF;
  END IF;
 END IF;
 NEW.received_at:=pg_catalog.clock_timestamp();
 IF prior.id IS NOT NULL AND NEW.received_at<=prior.received_at THEN RAISE EXCEPTION 'template_clock_conflict' USING ERRCODE='PT409';END IF;
 NEW.definition_sha256:=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(NEW.definition::text,'UTF8')),'hex');
 RETURN NEW;
END $$;
CREATE FUNCTION operation_report_templates_private.immutable_version() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'template_version_immutable' USING ERRCODE='55000';END $$;
CREATE TRIGGER operation_report_template_prepare BEFORE INSERT ON public.operation_report_template_versions FOR EACH ROW EXECUTE FUNCTION operation_report_templates_private.prepare_version();
CREATE TRIGGER operation_report_template_no_change BEFORE UPDATE OR DELETE ON public.operation_report_template_versions FOR EACH ROW EXECUTE FUNCTION operation_report_templates_private.immutable_version();
CREATE TRIGGER operation_report_template_no_truncate BEFORE TRUNCATE ON public.operation_report_template_versions FOR EACH STATEMENT EXECUTE FUNCTION operation_report_templates_private.immutable_version();
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA operation_report_templates_private FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
