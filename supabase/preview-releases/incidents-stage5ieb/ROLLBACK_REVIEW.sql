-- REVIEW ONLY. Do not discard reserved operations, photos, or manifests.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
LOCK TABLE public.incident_form_photo_operations,public.incident_form_photos,public.incident_form_responses IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT FROM public.incident_form_photo_operations) OR EXISTS(SELECT FROM public.incident_form_photos) OR EXISTS(
 SELECT FROM public.incident_form_responses r JOIN public.dynamic_form_versions v ON v.org_id=r.org_id AND v.id=r.form_version_id,
 LATERAL jsonb_array_elements(v.definition->'fields') f WHERE f->>'type'='photo' AND
 CASE WHEN jsonb_typeof(r.answers->(f->>'id'))='array' THEN jsonb_array_length(r.answers->(f->>'id'))>0 ELSE false END)
 THEN RAISE EXCEPTION 'rollback_refused_nonempty';END IF;
END $$;
DROP FUNCTION public.reserve_incident_form_photo(uuid,uuid,uuid,jsonb),public.confirm_incident_form_photo(uuid,uuid,uuid,jsonb),public.read_incident_form_photos(uuid,uuid,uuid,uuid);
DROP FUNCTION incident_forms_private.photo_digest(uuid,jsonb),incident_forms_private.photo_response(uuid,uuid,uuid,uuid,boolean);
DROP TABLE public.incident_form_photo_operations;
CREATE OR REPLACE FUNCTION incident_forms_private.capture_context(p_org uuid,p_actor uuid,p_incident uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE item public.incidents%rowtype;selection public.incident_catalog_selections%rowtype;b public.incident_form_bindings%rowtype;
 f public.dynamic_forms%rowtype;v public.dynamic_form_versions%rowtype;
BEGIN
 item:=incident_forms_private.authorize_incident(p_org,p_actor,p_incident,true);
 IF item.status='closed' THEN RAISE EXCEPTION 'incident_closed' USING ERRCODE='22023'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('incident-catalog:'||p_org::text,0));
 SELECT * INTO selection FROM public.incident_catalog_selections WHERE org_id=p_org AND incident_id=p_incident FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'incident_classification_required' USING ERRCODE='22023'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('incident-form-scope:'||p_org::text||':'||selection.category_id::text,0));
 PERFORM 1 FROM public.incident_categories WHERE org_id=p_org AND id=selection.category_id AND active FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'incident_form_not_accepting' USING ERRCODE='22023'; END IF;
 IF selection.subcategory_id IS NOT NULL THEN
  PERFORM 1 FROM public.incident_subcategories WHERE org_id=p_org AND category_id=selection.category_id AND id=selection.subcategory_id AND active FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'incident_form_not_accepting' USING ERRCODE='22023'; END IF;
 END IF;
 SELECT x.* INTO b FROM public.incident_form_bindings x WHERE x.org_id=p_org AND x.category_id=selection.category_id AND x.active
  AND (x.subcategory_id IS NULL OR x.subcategory_id=selection.subcategory_id) ORDER BY (x.subcategory_id IS NOT NULL) DESC LIMIT 1 FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'incident_form_unavailable' USING ERRCODE='22023'; END IF;
 SELECT * INTO f FROM public.dynamic_forms WHERE org_id=p_org AND id=b.form_id FOR SHARE;
 SELECT * INTO v FROM public.dynamic_form_versions WHERE org_id=p_org AND form_id=b.form_id AND id=b.form_version_id FOR SHARE;
 IF f.id IS NULL OR NOT f.active OR v.id IS NULL OR v.status<>'published' OR v.schema_hash<>b.schema_hash THEN RAISE EXCEPTION 'incident_form_not_accepting' USING ERRCODE='22023'; END IF;
 RETURN jsonb_build_object('incident',jsonb_build_object('id',item.id,'version',item.version,'status',item.status),
  'binding',to_jsonb(b),'version',to_jsonb(v),'photos_supported',false);
END $$;
REVOKE ALL ON FUNCTION incident_forms_private.capture_context(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;

COMMIT;
