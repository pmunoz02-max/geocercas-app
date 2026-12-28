-- Evolution 2B.4: Preview-only installation candidate. No data repair or API activation.
-- Apply only after the exact reviewed 2B.3; locks are installation-only.
BEGIN;
SET LOCAL lock_timeout='2s'; SET LOCAL statement_timeout='30s';
DO $preflight$
BEGIN
 IF to_regclass('geofence_write_private.write_scope') IS NOT NULL THEN RAISE EXCEPTION 'geofence_hardening_already_present' USING ERRCODE='55000';END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid=to_regprocedure('public.write_geofence_authorized(uuid,uuid,text,text,uuid,jsonb)') AND md5(replace(prosrc,chr(13),''))='91f570f037472e2058ad4a63780d8ffa' AND prosecdef AND proowner='postgres'::regrole)
 OR NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid=to_regprocedure('geofence_write_private.require_writer(uuid,uuid)') AND md5(replace(prosrc,chr(13),''))='897721631072e790f633f3ad9b0ca5cd' AND NOT prosecdef AND proowner='postgres'::regrole) THEN
 RAISE EXCEPTION 'geofence_contract_definition_mismatch' USING ERRCODE='55000';END IF;
 IF to_regclass('public.tracker_assignments') IS NULL OR to_regprocedure('public.ensure_tenant_id_for_org(uuid)') IS NULL OR NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='postgres' AND rolbypassrls) THEN RAISE EXCEPTION 'geofence_prerequisite_missing' USING ERRCODE='55000';END IF;
 IF EXISTS(SELECT 1 FROM pg_inherits WHERE inhparent IN ('public.geofences'::regclass,'public.geocercas'::regclass,'public.geocerca_geofence_map'::regclass)) THEN RAISE EXCEPTION 'geofence_inheritance_requires_review' USING ERRCODE='55000';END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid=to_regprocedure('public.sync_geocerca_to_geofence(uuid)') AND md5(replace(prosrc,chr(13),''))='39fba6ac16ce7d7b260acf1fd2eb686b' AND proowner='postgres'::regrole) THEN RAISE EXCEPTION 'geofence_helper_definition_mismatch' USING ERRCODE='55000';END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid=to_regprocedure('public.ensure_default_geofence_for_org(uuid)') AND md5(replace(prosrc,chr(13),''))='6dadf6bf48d021f8a7897974a5a6f79f' AND proowner='postgres'::regrole) THEN RAISE EXCEPTION 'geofence_helper_definition_mismatch' USING ERRCODE='55000';END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid=to_regprocedure('public.tg_geofences_after_ensure_default()') AND md5(replace(prosrc,chr(13),''))='b5a0c2e628cd4e5f563159758c47180d' AND proowner='postgres'::regrole) THEN RAISE EXCEPTION 'geofence_helper_definition_mismatch' USING ERRCODE='55000';END IF;
 IF EXISTS(SELECT 1 FROM (VALUES('geocercas','geocercas_after_sync'),('geocercas','geocercas_after_delete_sync'),('geocercas','geocercas_set_tenant_id'),('geofences','geofences_before_set_geom'),('geofences','geofences_before_set_default'),('geofences','geofences_after_ensure_default'),('geofences','zz_operation_geofence_history_capture'),('geofences','zz_operation_geofence_reference_capture'),('geofences','trg_enforce_geofence_limit__geofences'),('geocercas','trg_enforce_geofence_limit__geocercas'),('geocercas','trg_saas_enforce_geocercas_abuse_guard')) v(tbl,name) WHERE NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass('public.'||v.tbl) AND tgname=v.name AND tgenabled='O')) THEN RAISE EXCEPTION 'geofence_trigger_required' USING ERRCODE='55000';END IF;
END $preflight$;
LOCK TABLE public.geofences,public.geocercas,public.geocerca_geofence_map IN ACCESS EXCLUSIVE MODE;
CREATE TABLE geofence_write_private.write_scope(
 transaction_id xid8 NOT NULL,backend_pid integer NOT NULL,org_id uuid NOT NULL,actor_id uuid NOT NULL,
 PRIMARY KEY(transaction_id,backend_pid,org_id));
ALTER TABLE geofence_write_private.write_scope OWNER TO postgres;
ALTER TABLE geofence_write_private.write_scope ENABLE ROW LEVEL SECURITY;
ALTER TABLE geofence_write_private.write_scope FORCE ROW LEVEL SECURITY;
REVOKE ALL ON geofence_write_private.write_scope FROM PUBLIC,anon,authenticated,service_role;
-- Only the owner-private writer creates this capability after locking/rechecking identity.
-- It is removed before RETURN and rolled back with any failed call. A client GUC is never proof.
CREATE OR REPLACE FUNCTION geofence_write_private.require_writer(p_org uuid,p_actor uuid) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET lock_timeout='2s'
AS $guard$
DECLARE c_roles text[];m_roles text[];
BEGIN
 IF p_org IS NULL OR p_actor IS NULL THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'geofence_requires_read_committed' USING ERRCODE='PT409';END IF;
 -- Serialize contract writes per org, including quota evaluation. Revocation of the org
 -- must conflict with this row lock; no application GUC or audit field is an identity.
 PERFORM 1 FROM public.organizations WHERE id=p_org FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 -- Lock even inactive/revoked rows before evaluating fresh state. Order follows the
 -- existing memberships -> org_members bridge to avoid the routine lock inversion.
 PERFORM 1 FROM public.memberships WHERE org_id=p_org AND user_id=p_actor ORDER BY role::text FOR SHARE;
 PERFORM 1 FROM public.org_members WHERE org_id=p_org AND user_id=p_actor ORDER BY role::text FOR SHARE;
 IF NOT EXISTS(SELECT 1 FROM public.organizations WHERE id=p_org AND active IS TRUE AND suspended IS FALSE) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 SELECT array_agg(DISTINCT role::text) INTO m_roles FROM public.memberships WHERE org_id=p_org AND user_id=p_actor AND revoked_at IS NULL;
 SELECT array_agg(DISTINCT role::text) INTO c_roles FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND is_active IS TRUE;
 IF coalesce(cardinality(m_roles),0)<>1 OR coalesce(cardinality(c_roles),0)<>1 OR c_roles[1] IS DISTINCT FROM m_roles[1] OR c_roles[1] IS NULL OR c_roles[1] NOT IN ('owner','admin') THEN
  RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';
 END IF;
 INSERT INTO geofence_write_private.write_scope(transaction_id,backend_pid,org_id,actor_id) VALUES(pg_current_xact_id(),pg_backend_pid(),p_org,p_actor);
END $guard$;
CREATE OR REPLACE FUNCTION public.write_geofence_authorized(p_org uuid,p_actor uuid,p_model text,p_action text,p_id uuid,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET lock_timeout='2s' SET statement_timeout='20s'
AS $write$
DECLARE
 g public.geofences%ROWTYPE;z public.geocercas%ROWTYPE;
 original_g public.geofences%ROWTYPE;original_z public.geocercas%ROWTYPE;
 item jsonb;allowed text[];key text;kind text;mode text;object_id uuid;mirror_id uuid;ids uuid[];
 shape extensions.geometry;other_shape extensions.geometry;
 caller_role text:=coalesce(current_setting('role',true),'none');
BEGIN
 -- Only trusted backend credentials may supply p_actor. Authenticated/runtime users
 -- cannot call this signature even if they forge request.jwt.claims or p_actor.
 IF NOT coalesce(((caller_role='service_role' AND auth.jwt()->>'role'='service_role') OR
   (session_user IN ('postgres','supabase_admin') AND caller_role IN ('none','postgres','supabase_admin'))),false) THEN
  RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';
 END IF;
 PERFORM geofence_write_private.require_writer(p_org,p_actor);
 IF p_model IS NULL OR p_model NOT IN ('geofences','geocercas') OR p_action IS NULL OR p_action NOT IN ('create','update','delete') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 IF p_data IS NULL OR jsonb_typeof(p_data)<>'object' OR octet_length(p_data::text)>1048576 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 IF p_action<>'create' AND p_id IS NULL THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 allowed:=CASE WHEN p_model='geofences' THEN ARRAY['name','description','geojson','polygon_geojson','lat','lng','radius_m','active','is_default','source_geocerca_id']
  ELSE ARRAY['name','nombre','descripcion','geojson','polygon','geom','geometry','lat','lng','radius_m','active','activa','activo','visible','is_deleted','personal_ids','asignacion_ids'] END;
 FOR key IN SELECT jsonb_object_keys(p_data) LOOP
  IF NOT key=ANY(allowed) THEN RAISE EXCEPTION 'unsupported_fields' USING ERRCODE='22023';END IF;
  kind:=jsonb_typeof(p_data->key);
  IF key IN ('active','activa','activo','is_default','visible','is_deleted') AND kind NOT IN ('boolean','null') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
  IF key IN ('name','nombre','description','descripcion','source_geocerca_id') AND kind NOT IN ('string','null') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
  IF key IN ('lat','lng','radius_m') AND kind NOT IN ('number','null') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
  IF key IN ('personal_ids','asignacion_ids') THEN
   IF kind NOT IN ('array','null') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
   IF kind='array' THEN
    IF jsonb_array_length(p_data->key)>1000 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
    SELECT array_agg(value::uuid) INTO ids FROM jsonb_array_elements_text(p_data->key);
    IF EXISTS(SELECT 1 FROM unnest(ids) AS requested(id) WHERE requested.id IS NULL) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
    IF key='personal_ids' THEN PERFORM 1 FROM public.personal p WHERE p.id=ANY(ids) ORDER BY p.id FOR SHARE;END IF;
    IF key='asignacion_ids' THEN PERFORM 1 FROM public.asignaciones a WHERE a.id=ANY(ids) ORDER BY a.id FOR SHARE;END IF;
    IF key='personal_ids' AND EXISTS(SELECT 1 FROM unnest(ids) AS requested(id) WHERE NOT EXISTS(SELECT 1 FROM public.personal p WHERE p.id=requested.id AND p.org_id=p_org)) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
    IF key='asignacion_ids' AND EXISTS(SELECT 1 FROM unnest(ids) AS requested(id) WHERE NOT EXISTS(SELECT 1 FROM public.asignaciones a WHERE a.id=requested.id AND a.org_id=p_org)) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
   END IF;
  END IF;
 END LOOP;
 IF p_action='delete' AND p_data<>'{}'::jsonb THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 object_id:=coalesce(p_id,gen_random_uuid());
 IF p_model='geofences' THEN
  IF p_action<>'create' THEN
   SELECT * INTO original_g FROM public.geofences WHERE id=p_id AND org_id=p_org FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
   g:=original_g;
   IF g.source_geocerca_id IS NOT NULL THEN PERFORM 1 FROM public.geocercas c WHERE c.id=g.source_geocerca_id ORDER BY c.id FOR SHARE;END IF;
   IF g.source_geocerca_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.geocercas c WHERE c.id=g.source_geocerca_id AND c.org_id=p_org) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
  ELSE
   g.id:=object_id;g.org_id:=p_org;g.user_id:=p_actor;g.created_by:=p_actor;g.created_at:=clock_timestamp();g.active:=true;g.is_default:=false;g.radius_m:=100;
  END IF;
  IF p_data ? 'source_geocerca_id' AND (p_data->>'source_geocerca_id')::uuid IS DISTINCT FROM g.source_geocerca_id THEN
   RAISE EXCEPTION 'geofence_reference_immutable' USING ERRCODE='22023';
  END IF;
  SELECT * INTO g FROM jsonb_populate_record(g,p_data);
  IF p_action='create' OR p_data ?| ARRAY['geojson','polygon_geojson','lat','lng','radius_m'] THEN
   IF p_data ? 'geojson' AND NOT p_data ? 'polygon_geojson' THEN g.polygon_geojson:=g.geojson;
   ELSIF p_data ? 'polygon_geojson' AND NOT p_data ? 'geojson' THEN g.geojson:=g.polygon_geojson;END IF;
   IF p_data ? 'geojson' AND p_data ? 'polygon_geojson' THEN
    shape:=public.geojson_to_geom_4326_any(g.geojson);other_shape:=public.geojson_to_geom_4326_any(g.polygon_geojson);
    IF shape IS NULL OR other_shape IS NULL OR NOT extensions.ST_IsValid(shape) OR NOT extensions.ST_IsValid(other_shape) OR NOT extensions.ST_Equals(shape,other_shape) THEN RAISE EXCEPTION 'invalid_geometry' USING ERRCODE='22023';END IF;
   END IF;
   IF NOT p_data ?| ARRAY['geojson','polygon_geojson'] AND p_data ?| ARRAY['lat','lng'] AND g.lat IS NOT NULL AND g.lng IS NOT NULL THEN
    shape:=extensions.ST_SetSRID(extensions.ST_MakePoint(g.lng,g.lat),4326);
   ELSIF p_action='create' AND g.geojson IS NULL AND g.polygon_geojson IS NULL AND g.lat IS NOT NULL AND g.lng IS NOT NULL THEN shape:=extensions.ST_SetSRID(extensions.ST_MakePoint(g.lng,g.lat),4326);
   ELSIF p_data ? 'radius_m' AND NOT p_data ?| ARRAY['geojson','polygon_geojson','lat','lng'] AND g.lat IS NOT NULL AND g.lng IS NOT NULL THEN RAISE EXCEPTION 'circle_center_required' USING ERRCODE='22023';
   ELSE shape:=public.geojson_to_geom_4326_any(coalesce(g.polygon_geojson,g.geojson));END IF;
   IF extensions.GeometryType(shape)='POINT' THEN
    IF NOT (extensions.ST_X(shape) BETWEEN -180 AND 180 AND extensions.ST_Y(shape) BETWEEN -90 AND 90) THEN RAISE EXCEPTION 'invalid_geometry' USING ERRCODE='22023';END IF;
    g.lng:=extensions.ST_X(shape);g.lat:=extensions.ST_Y(shape);
    IF g.radius_m IS NULL OR g.radius_m<=0 THEN RAISE EXCEPTION 'invalid_geometry' USING ERRCODE='22023';END IF;
    shape:=extensions.ST_Multi(extensions.ST_Buffer(shape::extensions.geography,g.radius_m)::extensions.geometry);
    g.geojson:=extensions.ST_AsGeoJSON(shape)::jsonb;g.polygon_geojson:=g.geojson;
   END IF;
   IF shape IS NULL OR extensions.GeometryType(shape) NOT IN ('POLYGON','MULTIPOLYGON') OR NOT extensions.ST_IsValid(shape) OR extensions.ST_IsEmpty(shape) THEN RAISE EXCEPTION 'invalid_geometry' USING ERRCODE='22023';END IF;
  END IF;
  g.updated_by:=p_actor;g.updated_at:=clock_timestamp();
  IF p_action='create' THEN
   INSERT INTO public.geofences(id,org_id,user_id,name,description,geojson,polygon_geojson,lat,lng,radius_m,active,is_default,created_at,created_by,updated_at,updated_by)
   VALUES(g.id,g.org_id,g.user_id,g.name,g.description,g.geojson,g.polygon_geojson,g.lat,g.lng,g.radius_m,g.active,g.is_default,g.created_at,g.created_by,g.updated_at,g.updated_by) RETURNING * INTO g;mode:='created';
  ELSIF p_action='update' THEN
   IF original_g.active IS DISTINCT FROM true AND g.active IS TRUE THEN PERFORM public.enforce_geofence_limit_core(p_org,'public','geofences','INSERT',p_id);END IF;
   UPDATE public.geofences SET org_id=p_org,name=g.name,description=g.description,geojson=g.geojson,polygon_geojson=g.polygon_geojson,lat=g.lat,lng=g.lng,radius_m=g.radius_m,active=g.active,is_default=g.is_default,updated_at=g.updated_at,updated_by=g.updated_by
   WHERE id=p_id AND org_id=p_org RETURNING * INTO g;mode:='updated';
  ELSE
   UPDATE public.geofences SET active=false,updated_at=clock_timestamp(),updated_by=p_actor WHERE id=p_id AND org_id=p_org RETURNING * INTO g;mode:='deactivated';
  END IF;
  item:=to_jsonb(g)-'geom';
 ELSE
  IF p_action<>'create' THEN
   SELECT * INTO original_z FROM public.geocercas WHERE id=p_id AND org_id=p_org FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;z:=original_z;
  ELSE
   z.id:=object_id;z.org_id:=p_org;z.tenant_id:=p_org;z.usuario_id:=p_actor;z.created_by:=p_actor;z.created_at:=clock_timestamp();z.active:=true;z.activa:=true;z.activo:=true;z.visible:=true;z.is_deleted:=false;z.geometry:='{}';z.personal_ids:='{}';z.asignacion_ids:='{}';
  END IF;
  SELECT * INTO z FROM jsonb_populate_record(z,p_data);
  IF p_data ? 'name' OR p_data ? 'nombre' THEN
   IF p_data ? 'name' AND p_data ? 'nombre' AND (p_data->>'name') IS DISTINCT FROM (p_data->>'nombre') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
   z.name:=coalesce(p_data->>'name',p_data->>'nombre');z.nombre:=z.name;
  END IF;
  -- Never adopt another fence by name through the existing legacy bridge.
  IF EXISTS(SELECT 1 FROM public.geofences f WHERE f.org_id=p_org AND lower(f.name)=lower(z.name) AND f.source_geocerca_id IS DISTINCT FROM z.id) THEN RAISE EXCEPTION 'geofence_conflict' USING ERRCODE='PT409';END IF;
  IF p_action<>'create' THEN
   SELECT * INTO original_g FROM public.geofences WHERE org_id=p_org AND source_geocerca_id=p_id FOR UPDATE;
   IF NOT FOUND OR original_g.active IS DISTINCT FROM (coalesce(original_z.active,original_z.activo,original_z.activa,true) AND NOT original_z.is_deleted) THEN RAISE EXCEPTION 'geofence_reference_review_required' USING ERRCODE='PT409';END IF;
   mirror_id:=original_g.id;
  END IF;
  z.updated_by:=p_actor;z.updated_at:=clock_timestamp();
  IF p_action='create' THEN
   INSERT INTO public.geocercas(id,org_id,tenant_id,name,nombre,descripcion,geojson,polygon,geom,geometry,lat,lng,radius_m,active,activa,activo,visible,is_deleted,personal_ids,asignacion_ids,usuario_id,created_by,created_at,updated_by,updated_at)
   VALUES(z.id,z.org_id,z.tenant_id,z.name,z.nombre,z.descripcion,z.geojson,z.polygon,z.geom,z.geometry,z.lat,z.lng,z.radius_m,z.active,z.activa,z.activo,z.visible,z.is_deleted,z.personal_ids,z.asignacion_ids,z.usuario_id,z.created_by,z.created_at,z.updated_by,z.updated_at) RETURNING * INTO z;mode:='created';
  ELSIF p_action='update' THEN
   IF original_z.active IS DISTINCT FROM true AND z.active IS TRUE THEN PERFORM public.enforce_geofence_limit_core(p_org,'public','geocercas','INSERT',p_id);END IF;
   UPDATE public.geocercas SET org_id=p_org,name=z.name,nombre=z.nombre,descripcion=z.descripcion,geojson=z.geojson,polygon=z.polygon,geom=z.geom,geometry=z.geometry,lat=z.lat,lng=z.lng,radius_m=z.radius_m,active=z.active,activa=z.activa,activo=z.activo,visible=z.visible,is_deleted=z.is_deleted,personal_ids=z.personal_ids,asignacion_ids=z.asignacion_ids,updated_by=z.updated_by,updated_at=z.updated_at WHERE id=p_id AND org_id=p_org RETURNING * INTO z;mode:='updated';
  ELSE
   UPDATE public.geocercas SET active=false,activa=false,activo=false,is_deleted=true,updated_by=p_actor,updated_at=clock_timestamp() WHERE id=p_id AND org_id=p_org RETURNING * INTO z;mode:='deactivated';
  END IF;
  IF mirror_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.geofences WHERE id=mirror_id AND org_id=p_org AND source_geocerca_id=z.id) THEN RAISE EXCEPTION 'geofence_conflict' USING ERRCODE='PT409';END IF;
  item:=to_jsonb(z);
 END IF;
 DELETE FROM geofence_write_private.write_scope WHERE transaction_id=pg_current_xact_id() AND backend_pid=pg_backend_pid() AND org_id=p_org AND actor_id=p_actor;
 RETURN jsonb_build_object('contract_version',1,'kind','geofence_write_result','org_id',p_org,'actor_id',p_actor,'model',p_model,'action',p_action,'id',object_id,'mode',mode,'item',item);
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';
 WHEN unique_violation THEN RAISE EXCEPTION 'geofence_conflict' USING ERRCODE='PT409';
END $write$;

CREATE FUNCTION geofence_write_private.require_scope(p_org uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM geofence_write_private.write_scope WHERE transaction_id=pg_current_xact_id() AND backend_pid=pg_backend_pid() AND org_id=p_org) THEN RAISE EXCEPTION 'geofence_write_contract_required' USING ERRCODE='42501';END IF;
END $f$;
CREATE FUNCTION geofence_write_private.guard_source() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE v_org uuid;
BEGIN
 IF TG_TABLE_SCHEMA<>'public' OR TG_TABLE_NAME NOT IN ('geofences','geocercas','geocerca_geofence_map') OR TG_LEVEL<>'ROW' OR TG_OP NOT IN ('INSERT','UPDATE','DELETE') THEN RAISE EXCEPTION 'geofence_write_contract_required' USING ERRCODE='42501';END IF;
 IF TG_OP='DELETE' THEN v_org:=OLD.org_id;ELSE v_org:=NEW.org_id;END IF;
 PERFORM geofence_write_private.require_scope(v_org);
 IF TG_OP='UPDATE' AND NEW.org_id IS DISTINCT FROM OLD.org_id THEN RAISE EXCEPTION 'geofence_identity_immutable' USING ERRCODE='42501';END IF;
 IF TG_TABLE_NAME IN ('geofences','geocercas') THEN
  IF TG_OP='UPDATE' AND NEW.id IS DISTINCT FROM OLD.id THEN RAISE EXCEPTION 'geofence_identity_immutable' USING ERRCODE='42501';END IF;
 END IF;
 IF TG_TABLE_NAME='geocercas' THEN
  IF TG_OP<>'DELETE' AND NEW.tenant_id IS DISTINCT FROM public.ensure_tenant_id_for_org(v_org) THEN RAISE EXCEPTION 'geofence_identity_immutable' USING ERRCODE='42501';END IF;
 END IF;
 IF TG_TABLE_NAME='geofences' AND TG_OP<>'DELETE' THEN
  IF TG_OP='UPDATE' AND NEW.source_geocerca_id IS DISTINCT FROM OLD.source_geocerca_id THEN RAISE EXCEPTION 'geofence_identity_immutable' USING ERRCODE='42501';END IF;
  IF NEW.source_geocerca_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.geocercas z WHERE z.id=NEW.source_geocerca_id AND z.org_id=v_org) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 END IF;
 IF TG_TABLE_NAME='geocerca_geofence_map' AND TG_OP<>'DELETE' THEN
  IF TG_OP='UPDATE' AND (NEW.geocerca_id IS DISTINCT FROM OLD.geocerca_id OR NEW.geofence_id IS DISTINCT FROM OLD.geofence_id) THEN RAISE EXCEPTION 'geofence_identity_immutable' USING ERRCODE='42501';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.geocercas z JOIN public.geofences g ON g.source_geocerca_id=z.id AND g.org_id=z.org_id WHERE z.org_id=v_org AND z.id=NEW.geocerca_id AND g.id=NEW.geofence_id) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD;END IF;RETURN NEW;
END $f$;
CREATE FUNCTION geofence_write_private.deny_truncate() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
BEGIN RAISE EXCEPTION 'geofence_truncate_forbidden' USING ERRCODE='42501';END $f$;
-- Read predicates accept no actor argument: self identity only, coherent roles in this org.
CREATE FUNCTION geofence_write_private.reader_role(p_org uuid) RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE actor uuid;m text[];c text[];
BEGIN
 IF coalesce(current_setting('role',true),'')<>'authenticated' OR auth.jwt()->>'role' IS DISTINCT FROM 'authenticated' THEN RETURN NULL;END IF;
 actor:=auth.uid();IF actor IS NULL THEN RETURN NULL;END IF;
 IF NOT EXISTS(SELECT 1 FROM public.organizations WHERE id=p_org AND active IS TRUE AND suspended IS FALSE) THEN RETURN NULL;END IF;
 SELECT array_agg(DISTINCT role::text) INTO m FROM public.memberships WHERE org_id=p_org AND user_id=actor AND revoked_at IS NULL;
 SELECT array_agg(DISTINCT role::text) INTO c FROM public.org_members WHERE org_id=p_org AND user_id=actor AND is_active IS TRUE;
 IF cardinality(m)=1 AND cardinality(c)=1 AND m[1]=c[1] AND c[1] IN ('owner','admin','tracker') THEN RETURN c[1];END IF;RETURN NULL;
END $f$;
CREATE FUNCTION geofence_write_private.can_read_geofence(p_org uuid,p_id uuid) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE r text:=geofence_write_private.reader_role(p_org);
BEGIN
 IF r IN ('owner','admin') THEN RETURN EXISTS(SELECT 1 FROM public.geofences WHERE id=p_id AND org_id=p_org);END IF;
 IF r IS DISTINCT FROM 'tracker' THEN RETURN false;END IF;
 RETURN EXISTS(SELECT 1 FROM public.geofences g WHERE g.org_id=p_org AND g.id=p_id AND g.active IS TRUE AND
 (g.is_default IS TRUE OR EXISTS(SELECT 1 FROM public.tracker_assignments a WHERE a.org_id=p_org AND a.geofence_id=g.id AND a.tracker_user_id=auth.uid() AND coalesce(a.active,true)
 AND (statement_timestamp() AT TIME ZONE 'UTC')::date BETWEEN a.start_date AND a.end_date)));
END $f$;
CREATE FUNCTION geofence_write_private.can_read_legacy(p_org uuid,p_id uuid) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE r text:=geofence_write_private.reader_role(p_org);
BEGIN
 IF r IN ('owner','admin') THEN RETURN EXISTS(SELECT 1 FROM public.geocercas WHERE id=p_id AND org_id=p_org);END IF;
 IF r IS DISTINCT FROM 'tracker' THEN RETURN false;END IF;
 RETURN EXISTS(SELECT 1 FROM public.geocercas z JOIN public.geofences g ON g.source_geocerca_id=z.id AND g.org_id=z.org_id WHERE z.org_id=p_org AND z.id=p_id AND NOT coalesce(z.is_deleted,false) AND geofence_write_private.can_read_geofence(p_org,g.id));
END $f$;
CREATE FUNCTION geofence_write_private.can_read_map(p_org uuid,p_legacy uuid,p_fence uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT EXISTS(SELECT 1 FROM public.geocercas z JOIN public.geofences g ON g.source_geocerca_id=z.id AND g.org_id=z.org_id
 WHERE z.org_id=p_org AND z.id=p_legacy AND g.id=p_fence AND geofence_write_private.can_read_legacy(p_org,z.id) AND geofence_write_private.can_read_geofence(p_org,g.id))
$f$;
-- Invoker trigger becomes a narrow, owner-executed adapter. RPC scope is mandatory.
CREATE OR REPLACE FUNCTION public.tg_geofences_after_ensure_default() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
BEGIN
 IF TG_RELID<>'public.geofences'::regclass OR TG_LEVEL<>'ROW' OR TG_WHEN<>'AFTER' OR TG_OP NOT IN ('INSERT','UPDATE','DELETE') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 IF TG_OP='DELETE' THEN PERFORM geofence_write_private.require_scope(OLD.org_id);ELSE PERFORM geofence_write_private.require_scope(NEW.org_id);END IF;
 IF pg_trigger_depth()>1 THEN RETURN NULL;END IF;
 IF TG_OP='DELETE' THEN PERFORM public.ensure_default_geofence_for_org(OLD.org_id);
 ELSIF TG_OP='INSERT' THEN PERFORM public.ensure_default_geofence_for_org(NEW.org_id);
 ELSIF (OLD.is_default IS TRUE AND OLD.active IS TRUE AND NOT (NEW.is_default IS TRUE AND NEW.active IS TRUE)) OR (OLD.active IS TRUE AND NEW.active IS FALSE) THEN PERFORM public.ensure_default_geofence_for_org(NEW.org_id);END IF;
 RETURN NULL;
END $f$;
ALTER FUNCTION public.tg_geofences_after_ensure_default() OWNER TO postgres;
ALTER FUNCTION public.ensure_default_geofence_for_org(uuid) SET search_path='';
-- Installation inventory: all overloads of these obsolete entrypoints are quarantined.
-- Trigger execution continues under the owner; direct EXECUTE is not needed by clients.
DO $acl$
DECLARE f record;t text;a record;v record;
BEGIN
 FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p WHERE p.pronamespace='public'::regnamespace AND p.proname=ANY(ARRAY[
 'sync_geocerca_to_geofence','ensure_default_geofence_for_org','ensure_geofence_for_geocerca','ensure_geofence_from_geocerca','resolve_geofence_id_from_geocerca',
 'create_geocerca','create_geocerca_safe','create_geocerca_safe_for_org','insert_geocerca','insert_geocerca_json','delete_all_geocercas_for_user','delete_geofence_hard','geocercas_delete','geocercas_upsert','geofence_upsert','rpc_crear_geocerca','load_demo_preview_dataset','ensure_tenant_id_for_org','trg_geocercas_set_tenant_id','ensure_personal_for_geocerca','rpc_admin_assign_geocerca',
 'tg_geocercas_after_sync','tg_geocercas_after_delete_sync','tg_geofences_after_ensure_default','tg_geofences_before_set_default','tg_geofences_set_geom',
 'enforce_geofence_limit','enforce_geofence_limit_core','enforce_geofence_limit_geofences_only_direct','enforce_geofence_limit_universal',
 'enforce_geocercas_limit','enforce_geocercas_total_limit','enforce_geocercas_total_limit_core','enforce_geocercas_total_limit_core_orig','enforce_geocercas_total_limit_impl','saas_enforce_geocercas_abuse_guard']) LOOP
 EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role',f.signature);
 END LOOP;
 -- Narrow legacy read wrappers use caller RLS; no new results/signatures are invented.
 FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p WHERE p.pronamespace='public'::regnamespace AND p.proname=ANY(ARRAY['geocerca_get','geocercas_list','get_geocercas_for_current_org','get_default_geofence_id','get_geofence_context','list_geocercas_for_assign','current_geocerca_id_for_tracker']) LOOP
 EXECUTE format('ALTER FUNCTION %s SECURITY INVOKER',f.signature);
 END LOOP;
 FOR t IN SELECT unnest(ARRAY['geofences','geocercas','geocerca_geofence_map']) LOOP
  FOR a IN SELECT polname FROM pg_policy WHERE polrelid=to_regclass('public.'||t) LOOP EXECUTE format('DROP POLICY %I ON public.%I',a.polname,t);END LOOP;
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated,service_role',t);
  -- Table REVOKE does not remove independent column grants.
  FOR a IN SELECT attname FROM pg_attribute WHERE attrelid=to_regclass('public.'||t) AND attnum>0 AND NOT attisdropped LOOP
   EXECUTE format('REVOKE ALL (%I) ON public.%I FROM PUBLIC,anon,authenticated,service_role',a.attname,t);
  END LOOP;
  EXECUTE format('GRANT SELECT ON public.%I TO authenticated,service_role',t);
  EXECUTE format('CREATE TRIGGER zzzz_evolution_geofence_write_guard BEFORE INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION geofence_write_private.guard_source()',t);
  EXECUTE format('CREATE TRIGGER zzzz_evolution_geofence_final_guard AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION geofence_write_private.guard_source()',t);
  EXECUTE format('CREATE TRIGGER aaa_evolution_geofence_truncate_guard BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION geofence_write_private.deny_truncate()',t);
 END LOOP;
 -- Owner views otherwise bypass base RLS. Preserve definitions; propagate invoker mode
 -- through the public view dependency graph, including legacy tracker/report consumers.
 FOR v IN WITH RECURSIVE dep(oid) AS (
  SELECT oid FROM pg_class WHERE oid IN ('public.geofences'::regclass,'public.geocercas'::regclass,'public.geocerca_geofence_map'::regclass)
  UNION SELECT rw.ev_class FROM dep d JOIN pg_depend pd ON pd.refobjid=d.oid AND pd.refclassid='pg_class'::regclass JOIN pg_rewrite rw ON rw.oid=pd.objid AND pd.classid='pg_rewrite'::regclass JOIN pg_class c ON c.oid=rw.ev_class AND c.relkind='v'
 ) SELECT c.oid::regclass AS name FROM dep JOIN pg_class c USING(oid) JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind='v' AND n.nspname='public' LOOP
 EXECUTE format('ALTER VIEW %s SET (security_invoker=true)',v.name);
 END LOOP;
END $acl$;
CREATE POLICY evolution_geofences_read ON public.geofences FOR SELECT TO authenticated USING(geofence_write_private.can_read_geofence(org_id,id));
CREATE POLICY evolution_geocercas_read ON public.geocercas FOR SELECT TO authenticated USING(geofence_write_private.can_read_legacy(org_id,id));
CREATE POLICY evolution_geofence_map_read ON public.geocerca_geofence_map FOR SELECT TO authenticated USING(geofence_write_private.can_read_map(org_id,geocerca_id,geofence_id));
-- Revoke defaults explicitly, including owner-private guards. Auth gets only self predicates.
DO $private_acl$ DECLARE f record;BEGIN
 FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p WHERE p.pronamespace='geofence_write_private'::regnamespace LOOP
  EXECUTE format('ALTER FUNCTION %s OWNER TO postgres',f.signature);
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role',f.signature);
 END LOOP;
END $private_acl$;
GRANT USAGE ON SCHEMA geofence_write_private TO authenticated;
GRANT EXECUTE ON FUNCTION geofence_write_private.can_read_geofence(uuid,uuid),geofence_write_private.can_read_legacy(uuid,uuid),geofence_write_private.can_read_map(uuid,uuid,uuid) TO authenticated;
-- Reassert backend-only entrypoint. No API activation occurs here.
REVOKE ALL ON FUNCTION public.write_geofence_authorized(uuid,uuid,text,text,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.write_geofence_authorized(uuid,uuid,text,text,uuid,jsonb) TO service_role;
COMMIT;
