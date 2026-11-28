-- REVIEW ONLY. Exclusively Supabase Preview mujwsfhkocsuuahlrssn.
-- Stage 2A closed foundation. Explicit authorization required before hosted execution.
-- No activations, existing-row edits, RPC grants, answers, bucket or production changes.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
CREATE TABLE public.dynamic_forms (
 id uuid PRIMARY KEY,
 org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
 code text NOT NULL CHECK(code ~ '^[a-z][a-z0-9_]{0,39}$'),
 active boolean NOT NULL DEFAULT true,
 revision bigint NOT NULL DEFAULT 1 CHECK(revision>0),
 created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(org_id,id), UNIQUE(org_id,code)
);
CREATE TABLE public.dynamic_form_versions (
 id uuid PRIMARY KEY, org_id uuid NOT NULL, form_id uuid NOT NULL,
 version_number integer NOT NULL CHECK(version_number BETWEEN 1 AND 1000000000),
 revision bigint NOT NULL DEFAULT 1 CHECK(revision>0),
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','retired')),
 definition jsonb NOT NULL CHECK(jsonb_typeof(definition)='object' AND octet_length(definition::text)<=65536),
 schema_hash text NOT NULL CHECK(schema_hash ~ '^[0-9a-f]{64}$'),
 created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 published_at timestamptz, retired_at timestamptz,
 CHECK(coalesce(definition->'schema_version'='1'::jsonb AND jsonb_typeof(definition->'title')='object'
   AND jsonb_typeof(definition->'fields')='array' AND jsonb_array_length(definition->'fields') BETWEEN 1 AND 50,false)),
 CHECK((status='draft' AND published_at IS NULL AND retired_at IS NULL)
   OR (status='published' AND published_at IS NOT NULL AND retired_at IS NULL)
   OR (status='retired' AND published_at IS NOT NULL AND retired_at IS NOT NULL AND retired_at>=published_at)),
 UNIQUE(org_id,id), UNIQUE(org_id,form_id,version_number),
 FOREIGN KEY(org_id,form_id) REFERENCES public.dynamic_forms(org_id,id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX dynamic_form_one_draft ON public.dynamic_form_versions(org_id,form_id) WHERE status='draft';
CREATE INDEX dynamic_form_version_catalog ON public.dynamic_form_versions(org_id,form_id,version_number DESC);
CREATE INDEX dynamic_form_version_status ON public.dynamic_form_versions(org_id,status,id);
ALTER TABLE public.dynamic_forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dynamic_form_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.dynamic_forms,public.dynamic_form_versions FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.guard_dynamic_form_catalog() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'form_history_preserved' USING ERRCODE='22023'; END IF;
 IF TG_OP='UPDATE' THEN
  IF (NEW.id,NEW.org_id,NEW.code,NEW.created_by,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.org_id,OLD.code,OLD.created_by,OLD.created_at) THEN RAISE EXCEPTION 'immutable_form_identity' USING ERRCODE='22023'; END IF;
  IF NEW.revision<>OLD.revision+1 THEN RAISE EXCEPTION 'version_conflict' USING ERRCODE='PT409'; END IF;
 ELSE
  IF NEW.revision<>1 THEN RAISE EXCEPTION 'invalid_revision' USING ERRCODE='22023'; END IF;
  NEW.created_at:=clock_timestamp();
 END IF;
 NEW.updated_at:=clock_timestamp();RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_dynamic_form_catalog() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER dynamic_form_catalog_guard BEFORE INSERT OR UPDATE OR DELETE ON public.dynamic_forms FOR EACH ROW EXECUTE FUNCTION public.guard_dynamic_form_catalog();

CREATE FUNCTION public.guard_dynamic_form_version() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'form_history_preserved' USING ERRCODE='22023'; END IF;
 IF TG_OP='INSERT' THEN
  IF NEW.status<>'draft' OR NEW.revision<>1 OR NEW.published_at IS NOT NULL OR NEW.retired_at IS NOT NULL THEN RAISE EXCEPTION 'invalid_version_state' USING ERRCODE='22023'; END IF;
  NEW.created_at:=clock_timestamp();
 ELSE
  IF (NEW.id,NEW.org_id,NEW.form_id,NEW.version_number,NEW.created_by,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.org_id,OLD.form_id,OLD.version_number,OLD.created_by,OLD.created_at) THEN RAISE EXCEPTION 'immutable_form_identity' USING ERRCODE='22023'; END IF;
  IF NEW.revision<>OLD.revision+1 THEN RAISE EXCEPTION 'version_conflict' USING ERRCODE='PT409'; END IF;
  IF OLD.status='retired' THEN RAISE EXCEPTION 'immutable_form_version' USING ERRCODE='22023'; END IF;
  IF OLD.status='published' THEN
   IF NEW.status<>'retired' OR NEW.definition IS DISTINCT FROM OLD.definition OR NEW.schema_hash IS DISTINCT FROM OLD.schema_hash OR NEW.published_at IS DISTINCT FROM OLD.published_at THEN RAISE EXCEPTION 'immutable_form_version' USING ERRCODE='22023'; END IF;
   NEW.retired_at:=greatest(clock_timestamp(),OLD.published_at);
  ELSE
   IF NEW.status NOT IN ('draft','published') OR NEW.retired_at IS NOT NULL OR NEW.published_at IS DISTINCT FROM OLD.published_at THEN RAISE EXCEPTION 'invalid_version_state' USING ERRCODE='22023'; END IF;
   IF NEW.status='published' THEN NEW.published_at:=clock_timestamp();END IF;
  END IF;
 END IF;
 NEW.schema_hash:=encode(extensions.digest(NEW.definition::text,'sha256'),'hex');
 NEW.updated_at:=clock_timestamp();RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_dynamic_form_version() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER dynamic_form_version_guard BEFORE INSERT OR UPDATE OR DELETE ON public.dynamic_form_versions FOR EACH ROW EXECUTE FUNCTION public.guard_dynamic_form_version();
COMMIT;
