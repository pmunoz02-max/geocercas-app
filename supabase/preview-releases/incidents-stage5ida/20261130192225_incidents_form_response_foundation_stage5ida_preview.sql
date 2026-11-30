-- REVIEW ONLY. Exact authorization required: Preview mujwsfhkocsuuahlrssn.
-- Closed immutable response envelopes. No API, client grants, seeds or legacy edits.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
CREATE TABLE public.incident_form_responses (
 id uuid PRIMARY KEY,
 org_id uuid NOT NULL,
 incident_id uuid NOT NULL,
 incident_version bigint NOT NULL CHECK(incident_version>0),
 binding_id uuid NOT NULL,
 binding_revision bigint NOT NULL CHECK(binding_revision>0),
 binding_snapshot jsonb NOT NULL CHECK(jsonb_typeof(binding_snapshot)='object'),
 classification_snapshot jsonb NOT NULL CHECK(jsonb_typeof(classification_snapshot)='object'),
 form_id uuid NOT NULL,
 form_version_id uuid NOT NULL,
 form_version_number integer NOT NULL CHECK(form_version_number>0),
 schema_hash text NOT NULL CHECK(schema_hash ~ '^[0-9a-f]{64}$'),
 actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 operation_id uuid NOT NULL,
 answers jsonb NOT NULL CHECK(jsonb_typeof(answers)='object' AND octet_length(answers::text)<=65536),
 answers_hash text NOT NULL CHECK(answers_hash ~ '^[0-9a-f]{64}$'),
 captured_at timestamptz NOT NULL CHECK(isfinite(captured_at)),
 received_at timestamptz NOT NULL DEFAULT now() CHECK(isfinite(received_at)),
 UNIQUE(org_id,id),
 UNIQUE(org_id,actor_id,operation_id),
 FOREIGN KEY(org_id,incident_id) REFERENCES public.incidents(org_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,binding_id) REFERENCES public.incident_form_bindings(org_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,form_id,form_version_id) REFERENCES public.dynamic_form_versions(org_id,form_id,id) ON DELETE RESTRICT
);
CREATE INDEX incident_form_response_incident ON public.incident_form_responses(org_id,incident_id,received_at DESC,id DESC);
CREATE INDEX incident_form_response_binding ON public.incident_form_responses(org_id,binding_id);
CREATE INDEX incident_form_response_version ON public.incident_form_responses(org_id,form_id,form_version_id);
CREATE INDEX incident_form_response_actor ON public.incident_form_responses(actor_id);
ALTER TABLE public.incident_form_responses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.incident_form_responses FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION incident_forms_private.guard_response() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE item public.incidents%rowtype; selection public.incident_catalog_selections%rowtype;
 binding public.incident_form_bindings%rowtype; form public.dynamic_forms%rowtype; version public.dynamic_form_versions%rowtype;
 category public.incident_categories%rowtype; child public.incident_subcategories%rowtype;
BEGIN
 IF TG_OP<>'INSERT' THEN RAISE EXCEPTION 'incident_form_response_immutable' USING ERRCODE='22023'; END IF;
 -- Same organization/catalog and category-scope locks as the existing writers.
 -- A future RPC must authorize actor, validate answers and check replay BEFORE INSERT.
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('incident-catalog:'||NEW.org_id::text,0));
 SELECT * INTO item FROM public.incidents WHERE org_id=NEW.org_id AND id=NEW.incident_id FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'incident_unavailable' USING ERRCODE='23503'; END IF;
 IF item.status='closed' THEN RAISE EXCEPTION 'incident_closed' USING ERRCODE='22023'; END IF;
 IF NEW.incident_version IS DISTINCT FROM item.version THEN RAISE EXCEPTION 'incident_version_conflict' USING ERRCODE='PT409'; END IF;
 SELECT * INTO selection FROM public.incident_catalog_selections WHERE org_id=NEW.org_id AND incident_id=NEW.incident_id FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'incident_classification_required' USING ERRCODE='22023'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('incident-form-scope:'||NEW.org_id::text||':'||selection.category_id::text,0));
 SELECT * INTO category FROM public.incident_categories WHERE org_id=NEW.org_id AND id=selection.category_id FOR SHARE;
 IF NOT FOUND OR NOT category.active THEN RAISE EXCEPTION 'incident_form_not_accepting' USING ERRCODE='22023'; END IF;
 IF selection.subcategory_id IS NOT NULL THEN
  SELECT * INTO child FROM public.incident_subcategories WHERE org_id=NEW.org_id AND category_id=selection.category_id AND id=selection.subcategory_id FOR SHARE;
  IF NOT FOUND OR NOT child.active THEN RAISE EXCEPTION 'incident_form_not_accepting' USING ERRCODE='22023'; END IF;
 END IF;
 SELECT b.* INTO binding FROM public.incident_form_bindings b WHERE b.org_id=NEW.org_id AND b.category_id=selection.category_id AND b.active
  AND (b.subcategory_id IS NULL OR b.subcategory_id=selection.subcategory_id)
  ORDER BY (b.subcategory_id IS NOT NULL) DESC LIMIT 1 FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'incident_form_unavailable' USING ERRCODE='22023'; END IF;
 IF NEW.binding_id IS DISTINCT FROM binding.id OR NEW.binding_revision IS DISTINCT FROM binding.revision THEN RAISE EXCEPTION 'incident_form_binding_conflict' USING ERRCODE='PT409'; END IF;
 SELECT * INTO form FROM public.dynamic_forms WHERE org_id=NEW.org_id AND id=binding.form_id FOR SHARE;
 SELECT * INTO version FROM public.dynamic_form_versions WHERE org_id=NEW.org_id AND form_id=binding.form_id AND id=binding.form_version_id FOR SHARE;
 IF form.id IS NULL OR NOT form.active OR version.id IS NULL OR version.status<>'published' THEN RAISE EXCEPTION 'incident_form_not_accepting' USING ERRCODE='22023'; END IF;
 IF NEW.form_id IS DISTINCT FROM binding.form_id OR NEW.form_version_id IS DISTINCT FROM binding.form_version_id OR
  NEW.schema_hash IS DISTINCT FROM version.schema_hash OR binding.schema_hash IS DISTINCT FROM version.schema_hash
 THEN RAISE EXCEPTION 'incident_form_version_conflict' USING ERRCODE='PT409'; END IF;
 NEW.binding_snapshot:=to_jsonb(binding);
 NEW.classification_snapshot:=jsonb_build_object('category_id',selection.category_id,'subcategory_id',selection.subcategory_id,
  'category_version',selection.category_version,'subcategory_version',selection.subcategory_version,
  'category_snapshot',selection.category_snapshot,'subcategory_snapshot',selection.subcategory_snapshot);
 NEW.form_version_number:=version.version_number;
 NEW.answers_hash:=encode(sha256(convert_to(NEW.answers::text,'UTF8')),'hex');
 NEW.received_at:=clock_timestamp();
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION incident_forms_private.guard_response() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER incident_form_response_guard BEFORE INSERT OR UPDATE OR DELETE ON public.incident_form_responses FOR EACH ROW EXECUTE FUNCTION incident_forms_private.guard_response();
COMMENT ON TABLE public.incident_form_responses IS '5I-D-A closed foundation only. Immutable envelopes with server-frozen binding/classification/version and answer hash. No client access. Future RPC must authorize session/actor/module/incident, validate answers against original definition and implement replay before current-state checks. Does not create work progress or accept/upload photos.';
COMMIT;
