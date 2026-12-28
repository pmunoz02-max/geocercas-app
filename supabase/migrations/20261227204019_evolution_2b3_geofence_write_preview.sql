-- Evolution 2B.3. INSTALL REVIEW ONLY: Preview mujwsfhkocsuuahlrssn.
-- Adopts no source data, calls no writer during installation and leaves API/RLS unchanged.
BEGIN;
SET LOCAL lock_timeout='2s'; SET LOCAL statement_timeout='30s';
DO $preflight$
BEGIN
 IF to_regnamespace('geofence_write_private') IS NOT NULL OR to_regprocedure('public.write_geofence_authorized(uuid,uuid,text,text,uuid,jsonb)') IS NOT NULL THEN
  RAISE EXCEPTION 'geofence_contract_already_present' USING ERRCODE='55000';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='postgres' AND rolbypassrls) OR NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN
  RAISE EXCEPTION 'geofence_contract_prerequisite_missing' USING ERRCODE='55000';
 END IF;
 IF to_regclass('public.operation_geofence_versions') IS NULL OR to_regclass('public.operation_geofence_reference_versions') IS NULL THEN
  RAISE EXCEPTION 'geofence_history_required' USING ERRCODE='55000';
 END IF;
 IF EXISTS(SELECT 1 FROM (VALUES ('zz_operation_geofence_history_capture'),('zz_operation_geofence_reference_capture')) v(name)
   WHERE NOT EXISTS(SELECT 1 FROM pg_trigger t WHERE t.tgrelid='public.geofences'::regclass AND t.tgname=v.name AND t.tgenabled='O')) THEN
  RAISE EXCEPTION 'geofence_history_required' USING ERRCODE='55000';
 END IF;
 IF EXISTS(SELECT 1 FROM (VALUES ('geofences','trg_enforce_geofence_limit__geofences'),('geocercas','trg_enforce_geofence_limit__geocercas'),('geocercas','trg_saas_enforce_geocercas_abuse_guard')) v(tbl,name) WHERE NOT EXISTS(SELECT 1 FROM pg_trigger t WHERE t.tgrelid=to_regclass('public.'||v.tbl) AND t.tgname=v.name AND t.tgenabled='O')) THEN RAISE EXCEPTION 'geofence_quotas_required' USING ERRCODE='55000';END IF;
 IF to_regprocedure('public.sync_geocerca_to_geofence(uuid)') IS NULL OR to_regprocedure('public.tg_geofences_set_geom()') IS NULL THEN
  RAISE EXCEPTION 'geofence_contract_prerequisite_missing' USING ERRCODE='55000';
 END IF;
END $preflight$;
CREATE SCHEMA geofence_write_private AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA geofence_write_private FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION geofence_write_private.require_writer(p_org uuid,p_actor uuid) RETURNS void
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
END $guard$;
ALTER FUNCTION geofence_write_private.require_writer(uuid,uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION geofence_write_private.require_writer(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.write_geofence_authorized(p_org uuid,p_actor uuid,p_model text,p_action text,p_id uuid,p_data jsonb) RETURNS jsonb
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
 RETURN jsonb_build_object('contract_version',1,'kind','geofence_write_result','org_id',p_org,'actor_id',p_actor,'model',p_model,'action',p_action,'id',object_id,'mode',mode,'item',item);
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';
 WHEN unique_violation THEN RAISE EXCEPTION 'geofence_conflict' USING ERRCODE='PT409';
END $write$;
ALTER FUNCTION public.write_geofence_authorized(uuid,uuid,text,text,uuid,jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.write_geofence_authorized(uuid,uuid,text,text,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.write_geofence_authorized(uuid,uuid,text,text,uuid,jsonb) TO service_role;
COMMENT ON FUNCTION public.write_geofence_authorized(uuid,uuid,text,text,uuid,jsonb) IS 'Evolution 2B.3 v1. Backend-only transactional writer. API activation and old RLS/helpers hardening remain separate gates. No idempotency/retry promise.';
COMMIT;
