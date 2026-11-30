-- REVIEW ONLY. Requires exact authorization for Supabase Preview mujwsfhkocsuuahlrssn.
-- 5I-E-A: closed photo metadata. No API activation, grants, policies or answer edits.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
CREATE TABLE public.incident_form_photos (
 id uuid PRIMARY KEY,
 org_id uuid NOT NULL,
 response_id uuid NOT NULL,
 field_id text NOT NULL CHECK(field_id ~ '^[a-z][a-z0-9_]{0,39}$'),
 actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 mime_type text NOT NULL CHECK(mime_type IN ('image/jpeg','image/png')),
 byte_size integer NOT NULL CHECK(byte_size BETWEEN 1 AND 2097152),
 sha256 text NOT NULL CHECK(sha256 ~ '^[0-9a-f]{64}$'),
 object_path text NOT NULL UNIQUE,
 state text NOT NULL DEFAULT 'reserved' CHECK(state IN ('reserved','ready')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 confirmed_at timestamptz CHECK(isfinite(confirmed_at)),
 CHECK((state='reserved' AND confirmed_at IS NULL) OR (state='ready' AND confirmed_at IS NOT NULL)),
 UNIQUE(org_id,id),
 FOREIGN KEY(org_id,response_id) REFERENCES public.incident_form_responses(org_id,id) ON DELETE RESTRICT
);
CREATE INDEX incident_form_photos_response ON public.incident_form_photos(org_id,response_id,field_id,id);
CREATE INDEX incident_form_photos_actor ON public.incident_form_photos(actor_id);
ALTER TABLE public.incident_form_photos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.incident_form_photos FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION incident_forms_private.guard_photo() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE r public.incident_form_responses%rowtype;v public.dynamic_form_versions%rowtype;f jsonb;occurrences integer;
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'incident_form_photo_history_preserved' USING ERRCODE='22023';END IF;
 IF TG_OP='UPDATE' THEN
  IF (to_jsonb(NEW)-ARRAY['state','confirmed_at']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['state','confirmed_at'])
   OR OLD.state<>'reserved' OR NEW.state<>'ready' THEN
   RAISE EXCEPTION 'incident_form_photo_immutable' USING ERRCODE='22023';
  END IF;
  -- Storage metadata alone does not attest to image bytes or SHA256. Future API must verify both.
  IF NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='incident-form-evidence-preview' AND name=OLD.object_path
   AND metadata->>'mimetype'=OLD.mime_type AND (metadata->>'size')::bigint=OLD.byte_size) THEN
   RAISE EXCEPTION 'incident_form_photo_not_uploaded' USING ERRCODE='22023';
  END IF;
  NEW.confirmed_at:=clock_timestamp();RETURN NEW;
 END IF;
 IF NEW.state<>'reserved' OR NEW.confirmed_at IS NOT NULL THEN RAISE EXCEPTION 'invalid_photo_state' USING ERRCODE='22023';END IF;
 SELECT * INTO r FROM public.incident_form_responses WHERE org_id=NEW.org_id AND id=NEW.response_id FOR SHARE;
 IF NOT FOUND OR r.actor_id IS DISTINCT FROM NEW.actor_id THEN RAISE EXCEPTION 'invalid_photo_reference' USING ERRCODE='22023';END IF;
 SELECT * INTO v FROM public.dynamic_form_versions WHERE org_id=r.org_id AND form_id=r.form_id AND id=r.form_version_id;
 SELECT value INTO f FROM jsonb_array_elements(v.definition->'fields') WHERE value->>'id'=NEW.field_id AND value->>'type'='photo';
 IF v.definition->'schema_version' IS DISTINCT FROM '2'::jsonb OR f IS NULL OR
  jsonb_typeof(r.answers->NEW.field_id) IS DISTINCT FROM 'array' THEN
  RAISE EXCEPTION 'invalid_photo_manifest' USING ERRCODE='22023';
 END IF;
 IF jsonb_typeof(f->'max_photos') IS DISTINCT FROM 'number' OR (f->>'max_photos')::integer NOT BETWEEN 1 AND 3 OR
  jsonb_array_length(r.answers->NEW.field_id)>(f->>'max_photos')::integer OR
  NOT (r.answers->NEW.field_id @> jsonb_build_array(NEW.id::text)) THEN
  RAISE EXCEPTION 'invalid_photo_manifest' USING ERRCODE='22023';
 END IF;
 SELECT count(*) INTO occurrences FROM jsonb_each(r.answers) a,
  LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(a.value)='array' THEN a.value ELSE '[]'::jsonb END) e
  WHERE e.value=to_jsonb(NEW.id::text);
 IF occurrences<>1 THEN RAISE EXCEPTION 'invalid_photo_manifest' USING ERRCODE='22023';END IF;
 IF NEW.object_path IS DISTINCT FROM NEW.org_id::text||'/'||r.incident_id::text||'/'||NEW.response_id::text||'/'||NEW.field_id||'/'||NEW.id::text THEN
  RAISE EXCEPTION 'invalid_photo_path' USING ERRCODE='22023';
 END IF;
 NEW.created_at:=clock_timestamp();RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION incident_forms_private.guard_photo() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER incident_form_photo_guard BEFORE INSERT OR UPDATE OR DELETE ON public.incident_form_photos FOR EACH ROW EXECUTE FUNCTION incident_forms_private.guard_photo();

DO $$ BEGIN
 IF EXISTS(SELECT FROM storage.buckets WHERE id='incident-form-evidence-preview' OR name='incident-form-evidence-preview') THEN
  RAISE EXCEPTION 'incident_form_photo_bucket_collision';
 END IF;
END $$;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 VALUES('incident-form-evidence-preview','incident-form-evidence-preview',false,2097152,ARRAY['image/jpeg','image/png']);
COMMENT ON TABLE public.incident_form_photos IS '5I-E-A CLOSED foundation. Original response manifest and author only; immutable identity, reserved-to-ready once. No direct grants or upload policies. Future authorized API must validate original questions/visibility, authorize actor/incident, verify image bytes/SHA256, reserve idempotently, confirm and sign short-lived read URLs. Does not modify answers or work progress.';
COMMIT;
