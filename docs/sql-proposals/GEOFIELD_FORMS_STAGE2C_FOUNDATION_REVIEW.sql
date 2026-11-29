-- REVIEW ONLY. Exclusively Supabase Preview mujwsfhkocsuuahlrssn.
-- 2C-A foundation: typed schema v2 and CLOSED evidence metadata.
-- No native/API activation, business fixtures, bucket policies or existing answer edits.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
ALTER TABLE public.dynamic_form_versions DROP CONSTRAINT dynamic_form_versions_definition_check1;
ALTER TABLE public.dynamic_form_versions ADD CONSTRAINT dynamic_form_versions_definition_check1 CHECK(coalesce(
 definition->'schema_version' IN ('1'::jsonb,'2'::jsonb) AND jsonb_typeof(definition->'title')='object'
 AND jsonb_typeof(definition->'fields')='array' AND jsonb_array_length(definition->'fields') BETWEEN 1 AND 50,false));

-- A quantity's unit is a frozen snapshot, checked against this org's active catalog at publication.
CREATE FUNCTION public.guard_dynamic_form_units() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE f jsonb;u public.operation_units%rowtype;
BEGIN
 IF NEW.definition->'schema_version'='2'::jsonb AND NEW.status='published' AND (TG_OP='INSERT' OR OLD.status='draft') THEN
  FOR f IN SELECT value FROM jsonb_array_elements(NEW.definition->'fields') LOOP
   IF f->>'type'='quantity' THEN
    SELECT * INTO u FROM public.operation_units WHERE org_id=NEW.org_id AND id=(f->'unit'->>'id')::uuid AND active FOR SHARE;
    IF NOT FOUND OR f->'unit' IS DISTINCT FROM jsonb_build_object('id',u.id,'label',u.label,'symbol',u.symbol,'decimal_places',u.decimal_places) THEN
     RAISE EXCEPTION 'invalid_unit_snapshot' USING ERRCODE='22023';
    END IF;
   END IF;
  END LOOP;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_dynamic_form_units() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER dynamic_form_v2_units_guard BEFORE INSERT OR UPDATE ON public.dynamic_form_versions FOR EACH ROW EXECUTE FUNCTION public.guard_dynamic_form_units();

CREATE TABLE public.dynamic_form_photos (
 id uuid PRIMARY KEY,org_id uuid NOT NULL,response_id uuid NOT NULL,field_id text NOT NULL CHECK(field_id ~ '^[a-z][a-z0-9_]{0,39}$'),
 actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 mime_type text NOT NULL CHECK(mime_type IN ('image/jpeg','image/png')),
 byte_size integer NOT NULL CHECK(byte_size BETWEEN 1 AND 2097152),
 sha256 text NOT NULL CHECK(sha256 ~ '^[0-9a-f]{64}$'),
 object_path text NOT NULL UNIQUE,
 state text NOT NULL DEFAULT 'reserved' CHECK(state IN ('reserved','ready')),
 created_at timestamptz NOT NULL DEFAULT now(),confirmed_at timestamptz,
 CHECK((state='reserved' AND confirmed_at IS NULL) OR (state='ready' AND confirmed_at IS NOT NULL)),
 UNIQUE(org_id,id),
 FOREIGN KEY(org_id,response_id) REFERENCES public.dynamic_form_responses(org_id,id) ON DELETE RESTRICT
);
CREATE INDEX dynamic_form_photos_response ON public.dynamic_form_photos(org_id,response_id,field_id,id);
ALTER TABLE public.dynamic_form_photos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.dynamic_form_photos FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.guard_dynamic_form_photo() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE r public.dynamic_form_responses%rowtype;v public.dynamic_form_versions%rowtype;f jsonb;
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'form_history_preserved' USING ERRCODE='22023';END IF;
 IF TG_OP='UPDATE' THEN
  IF (NEW.id,NEW.org_id,NEW.response_id,NEW.field_id,NEW.actor_id,NEW.mime_type,NEW.byte_size,NEW.sha256,NEW.object_path,NEW.created_at)
   IS DISTINCT FROM (OLD.id,OLD.org_id,OLD.response_id,OLD.field_id,OLD.actor_id,OLD.mime_type,OLD.byte_size,OLD.sha256,OLD.object_path,OLD.created_at)
   OR OLD.state<>'reserved' OR NEW.state<>'ready' THEN RAISE EXCEPTION 'immutable_form_photo' USING ERRCODE='22023';END IF;
  NEW.confirmed_at:=clock_timestamp();RETURN NEW;
 END IF;
 IF NEW.state<>'reserved' OR NEW.confirmed_at IS NOT NULL THEN RAISE EXCEPTION 'invalid_photo_state' USING ERRCODE='22023';END IF;
 SELECT * INTO r FROM public.dynamic_form_responses WHERE org_id=NEW.org_id AND id=NEW.response_id FOR SHARE;
 IF NOT FOUND OR r.actor_id<>NEW.actor_id THEN RAISE EXCEPTION 'invalid_reference' USING ERRCODE='22023';END IF;
 SELECT * INTO v FROM public.dynamic_form_versions WHERE org_id=NEW.org_id AND id=r.form_version_id;
 SELECT value INTO f FROM jsonb_array_elements(v.definition->'fields') WHERE value->>'id'=NEW.field_id AND value->>'type'='photo';
 IF v.definition->'schema_version' IS DISTINCT FROM '2'::jsonb OR f IS NULL OR jsonb_typeof(r.answers->NEW.field_id) IS DISTINCT FROM 'array'
  OR NOT (r.answers->NEW.field_id @> jsonb_build_array(NEW.id::text)) THEN RAISE EXCEPTION 'invalid_photo_manifest' USING ERRCODE='22023';END IF;
 IF NEW.object_path<>NEW.org_id::text||'/'||NEW.response_id::text||'/'||NEW.field_id||'/'||NEW.id::text THEN RAISE EXCEPTION 'invalid_photo_path' USING ERRCODE='22023';END IF;
 NEW.created_at:=clock_timestamp();RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_dynamic_form_photo() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER dynamic_form_photo_guard BEFORE INSERT OR UPDATE OR DELETE ON public.dynamic_form_photos FOR EACH ROW EXECUTE FUNCTION public.guard_dynamic_form_photo();

-- Collision is an error: never change another bucket's settings or policies.
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM storage.buckets WHERE id='dynamic-form-evidence-preview') THEN RAISE EXCEPTION 'forms_bucket_already_exists';END IF;
END $$;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 VALUES('dynamic-form-evidence-preview','dynamic-form-evidence-preview',false,2097152,ARRAY['image/jpeg','image/png']);
NOTIFY pgrst,'reload schema';
COMMIT;
