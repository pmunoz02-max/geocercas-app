-- REVIEW ONLY. Exclusively Preview mujwsfhkocsuuahlrssn; exact authorization required.
-- Closed configuration foundation. No capture integration, RPC, seed or backfill.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
CREATE SCHEMA incident_forms_private;
REVOKE ALL ON SCHEMA incident_forms_private FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE public.incident_form_bindings (
 id uuid PRIMARY KEY,
 org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
 category_id uuid NOT NULL,
 subcategory_id uuid,
 form_id uuid NOT NULL,
 form_version_id uuid NOT NULL,
 schema_hash text NOT NULL CHECK(schema_hash ~ '^[0-9a-f]{64}$'),
 active boolean NOT NULL DEFAULT true,
 revision bigint NOT NULL DEFAULT 1 CHECK(revision>0),
 created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 created_at timestamptz NOT NULL DEFAULT now() CHECK(isfinite(created_at)),
 updated_at timestamptz NOT NULL DEFAULT now() CHECK(isfinite(updated_at)),
 UNIQUE(org_id,id),
 FOREIGN KEY(org_id,category_id) REFERENCES public.incident_categories(org_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,subcategory_id) REFERENCES public.incident_subcategories(org_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,form_id,form_version_id) REFERENCES public.dynamic_form_versions(org_id,form_id,id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX incident_form_binding_root_active ON public.incident_form_bindings(org_id,category_id) WHERE active AND subcategory_id IS NULL;
CREATE UNIQUE INDEX incident_form_binding_child_active ON public.incident_form_bindings(org_id,category_id,subcategory_id) WHERE active AND subcategory_id IS NOT NULL;
CREATE INDEX incident_form_binding_subcategory ON public.incident_form_bindings(org_id,subcategory_id);
CREATE INDEX incident_form_binding_version ON public.incident_form_bindings(org_id,form_id,form_version_id);
CREATE INDEX incident_form_binding_creator ON public.incident_form_bindings(created_by);
ALTER TABLE public.incident_form_bindings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.incident_form_bindings FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION incident_forms_private.guard_binding() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE v public.dynamic_form_versions%rowtype; f public.dynamic_forms%rowtype;
 c public.incident_categories%rowtype; s public.incident_subcategories%rowtype;
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'incident_form_history_preserved' USING ERRCODE='22023'; END IF;
 IF TG_OP='UPDATE' THEN
  IF (NEW.id,NEW.org_id,NEW.category_id,NEW.subcategory_id,NEW.form_id,NEW.form_version_id,NEW.schema_hash,NEW.created_by,NEW.created_at)
   IS DISTINCT FROM (OLD.id,OLD.org_id,OLD.category_id,OLD.subcategory_id,OLD.form_id,OLD.form_version_id,OLD.schema_hash,OLD.created_by,OLD.created_at)
  THEN RAISE EXCEPTION 'incident_form_identity_immutable' USING ERRCODE='22023'; END IF;
  IF NEW.revision<>OLD.revision+1 THEN RAISE EXCEPTION 'incident_form_revision_conflict' USING ERRCODE='PT409'; END IF;
 ELSE
  IF NEW.revision<>1 THEN RAISE EXCEPTION 'incident_form_initial_revision' USING ERRCODE='22023'; END IF;
  NEW.created_at:=clock_timestamp();
 END IF;
 SELECT * INTO c FROM public.incident_categories WHERE org_id=NEW.org_id AND id=NEW.category_id FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'incident_form_category_invalid' USING ERRCODE='23503'; END IF;
 IF NEW.subcategory_id IS NOT NULL THEN
  SELECT * INTO s FROM public.incident_subcategories WHERE org_id=NEW.org_id AND id=NEW.subcategory_id AND category_id=NEW.category_id FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'incident_form_subcategory_invalid' USING ERRCODE='23503'; END IF;
 END IF;
 SELECT * INTO f FROM public.dynamic_forms WHERE org_id=NEW.org_id AND id=NEW.form_id FOR SHARE;
 SELECT * INTO v FROM public.dynamic_form_versions WHERE org_id=NEW.org_id AND form_id=NEW.form_id AND id=NEW.form_version_id FOR SHARE;
 IF v.id IS NULL OR f.id IS NULL OR NEW.schema_hash IS DISTINCT FROM v.schema_hash THEN RAISE EXCEPTION 'incident_form_version_invalid' USING ERRCODE='23503'; END IF;
 IF TG_OP='INSERT' AND v.status<>'published' THEN RAISE EXCEPTION 'incident_form_not_accepting' USING ERRCODE='22023'; END IF;
 IF NEW.active AND (NOT c.active OR (NEW.subcategory_id IS NOT NULL AND NOT s.active) OR NOT f.active OR v.status<>'published')
 THEN RAISE EXCEPTION 'incident_form_not_accepting' USING ERRCODE='22023'; END IF;
 NEW.updated_at:=clock_timestamp(); RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION incident_forms_private.guard_binding() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER incident_form_binding_guard BEFORE INSERT OR UPDATE OR DELETE ON public.incident_form_bindings FOR EACH ROW EXECUTE FUNCTION incident_forms_private.guard_binding();
COMMENT ON TABLE public.incident_form_bindings IS '5I-A closed configuration only. Root and child scopes are distinct; future capture must choose exact child before root, freeze version and recheck eligibility. No automatic assignment, response capture or legacy reclassification.';
COMMIT;
