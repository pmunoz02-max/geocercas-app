-- PROPOSAL ONLY: exact authorization required for Preview mujwsfhkocsuuahlrssn.
-- Closed foundation: no RPC, grants, seed, backfill or legacy incident changes.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
CREATE TABLE public.incident_catalog_selections (
 incident_id uuid PRIMARY KEY,
 org_id uuid NOT NULL,
 category_id uuid NOT NULL,
 category_version bigint NOT NULL CHECK(category_version>0),
 subcategory_id uuid,
 subcategory_version bigint,
 category_snapshot jsonb NOT NULL CHECK(jsonb_typeof(category_snapshot)='object'),
 subcategory_snapshot jsonb,
 received_at timestamptz NOT NULL CHECK(isfinite(received_at)),
 FOREIGN KEY(org_id,incident_id) REFERENCES public.incidents(org_id,id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 FOREIGN KEY(org_id,category_id) REFERENCES public.incident_categories(org_id,id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 FOREIGN KEY(org_id,subcategory_id) REFERENCES public.incident_subcategories(org_id,id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 CHECK((subcategory_id IS NULL AND subcategory_version IS NULL AND subcategory_snapshot IS NULL)
    OR (subcategory_id IS NOT NULL AND subcategory_version IS NOT NULL AND subcategory_version>0
        AND subcategory_snapshot IS NOT NULL AND jsonb_typeof(subcategory_snapshot)='object'))
);
ALTER TABLE public.incident_catalog_selections ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.incident_catalog_selections FROM PUBLIC,anon,authenticated,service_role;
CREATE INDEX incident_catalog_selections_incident_org_idx ON public.incident_catalog_selections(org_id,incident_id);
CREATE INDEX incident_catalog_selections_category_idx ON public.incident_catalog_selections(org_id,category_id);
CREATE INDEX incident_catalog_selections_subcategory_idx ON public.incident_catalog_selections(org_id,subcategory_id) WHERE subcategory_id IS NOT NULL;

-- Invoker trigger, not an authorization boundary: all application roles remain denied.
-- A future trusted RPC must authorize actor/module, create incident+selection atomically
-- and check the existing idempotency journal BEFORE resolving the current catalog.
CREATE FUNCTION incident_catalog_private.incident_catalog_selection_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE c public.incident_categories%rowtype; s public.incident_subcategories%rowtype;
BEGIN
 IF TG_OP<>'INSERT' THEN RAISE EXCEPTION 'catalog_selection_immutable' USING ERRCODE='22023'; END IF;
 -- Same lock as catalog 5B: selection and administrative changes cannot race.
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('incident-catalog:'||NEW.org_id::text,0));
 SELECT * INTO c FROM public.incident_categories WHERE org_id=NEW.org_id AND id=NEW.category_id FOR SHARE;
 IF NOT FOUND OR NOT c.active THEN RAISE EXCEPTION 'category_unavailable' USING ERRCODE='PT409'; END IF;
 IF NEW.category_version IS DISTINCT FROM c.version THEN RAISE EXCEPTION 'category_version_conflict' USING ERRCODE='PT409'; END IF;
 NEW.category_snapshot:=jsonb_build_object('id',c.id,'code',c.code,'version',c.version,'label_es',c.label_es,'label_en',c.label_en,'label_fr',c.label_fr);
 IF NEW.subcategory_id IS NOT NULL THEN
  SELECT * INTO s FROM public.incident_subcategories WHERE org_id=NEW.org_id AND id=NEW.subcategory_id AND category_id=NEW.category_id FOR SHARE;
  IF NOT FOUND OR NOT s.active THEN RAISE EXCEPTION 'subcategory_unavailable' USING ERRCODE='PT409'; END IF;
  IF NEW.subcategory_version IS DISTINCT FROM s.version THEN RAISE EXCEPTION 'subcategory_version_conflict' USING ERRCODE='PT409'; END IF;
  NEW.subcategory_snapshot:=jsonb_build_object('id',s.id,'code',s.code,'version',s.version,'label_es',s.label_es,'label_en',s.label_en,'label_fr',s.label_fr);
 ELSE
  IF NEW.subcategory_version IS NOT NULL OR NEW.subcategory_snapshot IS NOT NULL THEN RAISE EXCEPTION 'invalid_subcategory' USING ERRCODE='22023'; END IF;
 END IF;
 NEW.received_at:=pg_catalog.clock_timestamp();
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION incident_catalog_private.incident_catalog_selection_guard() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER incident_catalog_selection_guard BEFORE INSERT OR UPDATE OR DELETE ON public.incident_catalog_selections
 FOR EACH ROW EXECUTE FUNCTION incident_catalog_private.incident_catalog_selection_guard();
COMMENT ON TABLE public.incident_catalog_selections IS '5D-A closed foundation. Server-derived immutable catalog snapshot; no public writer, no historical backfill. Future authorized RPC required.';
COMMIT;
