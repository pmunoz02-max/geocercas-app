-- Evolution 2D.1 local candidate: install only against certified 2B, never a backfill.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='30s';
DO $pre$ BEGIN
 IF to_regclass('geofence_write_private.canonical_scope') IS NOT NULL THEN RAISE EXCEPTION 'geofence_canonical_authority_already_present' USING ERRCODE='55000';END IF;
 IF (public.read_geofence_write_contract()->>'ready')::boolean IS DISTINCT FROM true OR NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid='public.sync_geocerca_to_geofence(uuid)'::regprocedure AND md5(replace(prosrc,chr(13),''))='39fba6ac16ce7d7b260acf1fd2eb686b') THEN RAISE EXCEPTION 'geofence_prerequisite_mismatch' USING ERRCODE='55000';END IF;
END $pre$;
LOCK TABLE public.geofences,public.geocercas,public.geocerca_geofence_map IN ACCESS EXCLUSIVE MODE;
CREATE TABLE geofence_write_private.canonical_scope(
 transaction_id xid8 NOT NULL,backend_pid integer NOT NULL,org_id uuid NOT NULL,actor_id uuid NOT NULL,
 canonical_id uuid NOT NULL,legacy_id uuid,phase text NOT NULL CHECK(phase IN ('seed','canonical','projection')),
 PRIMARY KEY(transaction_id,backend_pid,org_id));
ALTER TABLE geofence_write_private.canonical_scope OWNER TO postgres;
ALTER TABLE geofence_write_private.canonical_scope ENABLE ROW LEVEL SECURITY;
ALTER TABLE geofence_write_private.canonical_scope FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE geofence_write_private.canonical_scope FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION geofence_write_private.write_canonical(p_org uuid,p_actor uuid,p_model text,p_action text,p_id uuid,p_data jsonb,p_source uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET lock_timeout='2s' SET statement_timeout='20s'
AS $write$
DECLARE
 g public.geofences%ROWTYPE;z public.geocercas%ROWTYPE;
 original_g public.geofences%ROWTYPE;original_z public.geocercas%ROWTYPE;
 item jsonb;allowed text[];key text;kind text;mode text;object_id uuid;mirror_id uuid;ids uuid[];
 shape extensions.geometry;other_shape extensions.geometry;
 caller_role text:=coalesce(current_setting('role',true),'none');
BEGIN
 PERFORM geofence_write_private.require_scope(p_org);
 IF p_model IS DISTINCT FROM 'geofences' OR NOT EXISTS(SELECT 1 FROM geofence_write_private.canonical_scope WHERE transaction_id=pg_current_xact_id() AND backend_pid=pg_backend_pid() AND org_id=p_org AND actor_id=p_actor AND canonical_id=p_id AND phase='canonical') THEN RAISE EXCEPTION 'geofence_write_contract_required' USING ERRCODE='42501';END IF;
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
 object_id:=p_id;
  IF p_action<>'create' THEN
   SELECT * INTO original_g FROM public.geofences WHERE id=p_id AND org_id=p_org FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
   g:=original_g;
   IF g.source_geocerca_id IS NOT NULL THEN PERFORM 1 FROM public.geocercas c WHERE c.id=g.source_geocerca_id ORDER BY c.id FOR SHARE;END IF;
   IF g.source_geocerca_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.geocercas c WHERE c.id=g.source_geocerca_id AND c.org_id=p_org) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
  ELSE
   g.id:=object_id;g.org_id:=p_org;g.user_id:=p_actor;g.created_by:=p_actor;g.created_at:=clock_timestamp();g.active:=true;g.is_default:=false;g.radius_m:=100;g.source_geocerca_id:=p_source;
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
   INSERT INTO public.geofences(id,org_id,user_id,name,description,geojson,polygon_geojson,lat,lng,radius_m,active,is_default,created_at,created_by,updated_at,updated_by,source_geocerca_id)
   VALUES(g.id,g.org_id,g.user_id,g.name,g.description,g.geojson,g.polygon_geojson,g.lat,g.lng,g.radius_m,g.active,g.is_default,g.created_at,g.created_by,g.updated_at,g.updated_by,g.source_geocerca_id) RETURNING * INTO g;mode:='created';
  ELSIF p_action='update' THEN
   IF original_g.active IS DISTINCT FROM true AND g.active IS TRUE THEN PERFORM public.enforce_geofence_limit_core(p_org,'public','geofences','INSERT',p_id);END IF;
   UPDATE public.geofences SET org_id=p_org,name=g.name,description=g.description,geojson=g.geojson,polygon_geojson=g.polygon_geojson,lat=g.lat,lng=g.lng,radius_m=g.radius_m,active=g.active,is_default=g.is_default,updated_at=g.updated_at,updated_by=g.updated_by
   WHERE id=p_id AND org_id=p_org RETURNING * INTO g;mode:='updated';
  ELSE
   UPDATE public.geofences SET active=false,updated_at=clock_timestamp(),updated_by=p_actor WHERE id=p_id AND org_id=p_org RETURNING * INTO g;mode:='deactivated';
  END IF;
 RETURN to_jsonb(g)-'geom';
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';
 WHEN unique_violation THEN RAISE EXCEPTION 'geofence_conflict' USING ERRCODE='PT409';
END $write$;
CREATE OR REPLACE FUNCTION public.write_geofence_authorized(p_org uuid,p_actor uuid,p_model text,p_action text,p_id uuid,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET lock_timeout='2s' SET statement_timeout='20s'
AS $entry$
DECLARE
 g public.geofences%ROWTYPE;z public.geocercas%ROWTYPE;original_z public.geocercas%ROWTYPE;
 allowed text[];key text;kind text;ids uuid[];object_id uuid;canonical_id uuid;legacy_id uuid;
 delta jsonb:='{}';projection jsonb:='{}';item jsonb;v jsonb;geometry_input jsonb;candidate extensions.geometry;shape extensions.geometry;
 n integer;state boolean;effective boolean;mode text;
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
 mode:=CASE p_action WHEN 'create' THEN 'created' WHEN 'update' THEN 'updated' ELSE 'deactivated' END;
 IF p_model='geofences' THEN
  canonical_id:=object_id;delta:=p_data;
  IF p_action<>'create' THEN
   SELECT * INTO g FROM public.geofences WHERE org_id=p_org AND id=canonical_id FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
   legacy_id:=g.source_geocerca_id;
  END IF;
 ELSE
  legacy_id:=object_id;
  IF p_action='create' THEN
   canonical_id:=gen_random_uuid();
   z.id:=legacy_id;z.org_id:=p_org;z.tenant_id:=p_org;z.usuario_id:=p_actor;z.created_by:=p_actor;z.created_at:=clock_timestamp();
   z.active:=true;z.activa:=true;z.activo:=true;z.visible:=true;z.is_deleted:=false;z.geometry:='{}';z.personal_ids:='{}';z.asignacion_ids:='{}';
  ELSE
   SELECT * INTO z FROM public.geocercas WHERE org_id=p_org AND id=legacy_id FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
   original_z:=z;
   SELECT count(*) INTO n FROM public.geofences WHERE org_id=p_org AND source_geocerca_id=legacy_id;
   IF n<>1 THEN RAISE EXCEPTION 'geofence_reference_review_required' USING ERRCODE='PT409';END IF;
   SELECT * INTO g FROM public.geofences WHERE org_id=p_org AND source_geocerca_id=legacy_id FOR UPDATE;
   canonical_id:=g.id;
  END IF;
  IF p_data ? 'name' AND p_data ? 'nombre' AND p_data->>'name' IS DISTINCT FROM p_data->>'nombre' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
  IF p_data ?| ARRAY['name','nombre'] THEN delta:=delta||jsonb_build_object('name',coalesce(p_data->'name',p_data->'nombre'));END IF;
  IF p_data ? 'descripcion' THEN delta:=delta||jsonb_build_object('description',p_data->'descripcion');END IF;
  -- Geometry comes only from fields in this request, never from stale aliases in z.
  FOREACH key IN ARRAY ARRAY['geojson','polygon','geom','geometry'] LOOP
   IF p_data ? key THEN
    v:=p_data->key;candidate:=public.geojson_to_geom_4326_any(v);
    IF candidate IS NULL OR NOT extensions.ST_IsValid(candidate) OR extensions.ST_IsEmpty(candidate) THEN RAISE EXCEPTION 'invalid_geometry' USING ERRCODE='22023';END IF;
    IF shape IS NOT NULL AND NOT extensions.ST_Equals(shape,candidate) THEN RAISE EXCEPTION 'invalid_geometry' USING ERRCODE='22023';END IF;
    shape:=candidate;geometry_input:=v;
   END IF;
  END LOOP;
  IF geometry_input IS NOT NULL THEN delta:=delta||jsonb_build_object('geojson',geometry_input);END IF;
  FOREACH key IN ARRAY ARRAY['lat','lng','radius_m'] LOOP IF p_data ? key THEN delta:=delta||jsonb_build_object(key,p_data->key);END IF;END LOOP;
  -- Null/contradictory state aliases are ambiguous, not permission to repair history.
  FOREACH key IN ARRAY ARRAY['active','activa','activo'] LOOP
   IF p_data ? key THEN
    IF p_data->key='null'::jsonb THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
    IF state IS NOT NULL AND state IS DISTINCT FROM (p_data->>key)::boolean THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
    state:=(p_data->>key)::boolean;
   END IF;
  END LOOP;
  IF p_data ? 'is_deleted' THEN
   IF p_data->'is_deleted'='null'::jsonb OR (p_data->>'is_deleted')::boolean AND state IS TRUE THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
   IF (p_data->>'is_deleted')::boolean THEN state:=false;END IF;
  END IF;
  IF state IS NOT NULL THEN delta:=delta||jsonb_build_object('active',state);END IF;
  IF p_action='delete' THEN delta:='{}';END IF;
 END IF;
 -- Resolve solely explicit, same-org identities; absent historical map remains absent.
 IF legacy_id IS NOT NULL AND p_action<>'create' THEN
  IF p_model='geofences' THEN
   SELECT * INTO z FROM public.geocercas WHERE org_id=p_org AND id=legacy_id FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'geofence_reference_review_required' USING ERRCODE='PT409';END IF;
  END IF;
  SELECT count(*) INTO n FROM public.geofences WHERE source_geocerca_id=legacy_id;
  IF n<>1 OR g.org_id IS DISTINCT FROM p_org THEN RAISE EXCEPTION 'geofence_reference_review_required' USING ERRCODE='PT409';END IF;
  IF EXISTS(SELECT 1 FROM public.geocerca_geofence_map m WHERE (m.geocerca_id=legacy_id OR m.geofence_id=canonical_id) AND (m.org_id IS DISTINCT FROM p_org OR m.geocerca_id IS DISTINCT FROM legacy_id OR m.geofence_id IS DISTINCT FROM canonical_id)) THEN RAISE EXCEPTION 'geofence_reference_review_required' USING ERRCODE='PT409';END IF;
  effective:=coalesce(z.active,z.activo,z.activa,true) AND NOT coalesce(z.is_deleted,false);
  IF g.active IS DISTINCT FROM effective THEN RAISE EXCEPTION 'geofence_reference_review_required' USING ERRCODE='PT409';END IF;
  IF delta ? 'active' AND delta->'active'='null'::jsonb THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
  IF delta ? 'active' OR p_action='delete' THEN
   IF z.active IS NULL OR z.activa IS DISTINCT FROM z.active OR z.activo IS DISTINCT FROM z.active OR z.is_deleted AND z.active THEN RAISE EXCEPTION 'geofence_reference_review_required' USING ERRCODE='PT409';END IF;
  END IF;
 END IF;
 INSERT INTO geofence_write_private.canonical_scope VALUES(pg_current_xact_id(),pg_backend_pid(),p_org,p_actor,canonical_id,legacy_id,'seed');
 IF p_model='geocercas' AND p_action='create' THEN
  SELECT * INTO z FROM jsonb_populate_record(z,p_data);
  z.name:=delta->>'name';z.nombre:=z.name;
  IF state IS NOT NULL THEN z.active:=state;z.activa:=state;z.activo:=state;END IF;
  IF z.name IS NULL OR btrim(z.name)='' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
  IF EXISTS(SELECT 1 FROM public.geofences WHERE org_id=p_org AND lower(name)=lower(z.name)) THEN RAISE EXCEPTION 'geofence_conflict' USING ERRCODE='PT409';END IF;
  -- Active canonical capacity is checked before inserting the compatibility seed.
  IF z.active THEN PERFORM public.enforce_geofence_limit_core(p_org,'public','geofences','INSERT',canonical_id);END IF;
  z.updated_by:=p_actor;z.updated_at:=clock_timestamp();
  INSERT INTO public.geocercas(id,org_id,tenant_id,name,nombre,descripcion,geojson,polygon,geom,geometry,lat,lng,radius_m,active,activa,activo,visible,is_deleted,personal_ids,asignacion_ids,usuario_id,created_by,created_at,updated_by,updated_at)
  VALUES(z.id,z.org_id,z.tenant_id,z.name,z.nombre,z.descripcion,z.geojson,z.polygon,z.geom,z.geometry,z.lat,z.lng,z.radius_m,z.active,z.activa,z.activo,z.visible,z.is_deleted,z.personal_ids,z.asignacion_ids,z.usuario_id,z.created_by,z.created_at,z.updated_by,z.updated_at) RETURNING * INTO z;
 END IF;
 UPDATE geofence_write_private.canonical_scope SET phase='canonical' WHERE transaction_id=pg_current_xact_id() AND backend_pid=pg_backend_pid() AND org_id=p_org;
 IF p_action<>'update' OR delta<>'{}' OR p_model='geofences' THEN
  item:=geofence_write_private.write_canonical(p_org,p_actor,'geofences',p_action,canonical_id,delta,CASE WHEN p_model='geocercas' AND p_action='create' THEN legacy_id END);
  SELECT * INTO g FROM public.geofences WHERE org_id=p_org AND id=canonical_id;
 ELSE item:=to_jsonb(g)-'geom';END IF;
 IF legacy_id IS NOT NULL THEN
  UPDATE geofence_write_private.canonical_scope SET phase='projection' WHERE transaction_id=pg_current_xact_id() AND backend_pid=pg_backend_pid() AND org_id=p_org;
  -- Only submitted fields are projected. Untouched historical discrepancies stay intact.
  IF delta ? 'name' THEN projection:=projection||jsonb_build_object('name',g.name,'nombre',g.name);END IF;
  IF delta ? 'description' THEN projection:=projection||jsonb_build_object('descripcion',g.description);END IF;
  IF delta ?| ARRAY['geojson','polygon_geojson','lat','lng','radius_m'] OR p_action='create' THEN
   projection:=projection||jsonb_build_object('geojson',g.geojson,'lat',g.lat,'lng',g.lng,'radius_m',g.radius_m);
  END IF;
  IF p_model='geocercas' THEN
   FOREACH key IN ARRAY ARRAY['polygon','geom','geometry','personal_ids','asignacion_ids','visible','is_deleted'] LOOP
    IF p_data ? key THEN projection:=projection||jsonb_build_object(key,p_data->key);END IF;
   END LOOP;
  END IF;
  IF delta ? 'active' OR p_action='delete' THEN
   projection:=projection||jsonb_build_object('active',g.active,'activa',g.active,'activo',g.active);
   IF g.active THEN projection:=projection||jsonb_build_object('is_deleted',false);END IF;
  END IF;
  IF p_action='delete' THEN projection:=projection||jsonb_build_object('is_deleted',true);END IF;
  IF projection<>'{}' OR p_model='geocercas' AND p_action='update' THEN
   IF z.active IS DISTINCT FROM true AND g.active IS TRUE THEN PERFORM public.enforce_geofence_limit_core(p_org,'public','geocercas','INSERT',legacy_id);END IF;
   SELECT * INTO z FROM jsonb_populate_record(z,projection);z.updated_by:=p_actor;z.updated_at:=clock_timestamp();
   UPDATE public.geocercas SET name=z.name,nombre=z.nombre,descripcion=z.descripcion,geojson=z.geojson,polygon=z.polygon,geom=z.geom,geometry=z.geometry,lat=z.lat,lng=z.lng,radius_m=z.radius_m,active=z.active,activa=z.activa,activo=z.activo,visible=z.visible,is_deleted=z.is_deleted,personal_ids=z.personal_ids,asignacion_ids=z.asignacion_ids,updated_by=z.updated_by,updated_at=z.updated_at WHERE org_id=p_org AND id=legacy_id RETURNING * INTO z;
  END IF;
  IF p_model='geocercas' AND p_action='create' THEN INSERT INTO public.geocerca_geofence_map(org_id,geocerca_id,geofence_id) VALUES(p_org,legacy_id,canonical_id);END IF;
  IF p_model='geocercas' THEN item:=to_jsonb(z);END IF;
 END IF;
 DELETE FROM geofence_write_private.canonical_scope WHERE transaction_id=pg_current_xact_id() AND backend_pid=pg_backend_pid() AND org_id=p_org;
 DELETE FROM geofence_write_private.write_scope WHERE transaction_id=pg_current_xact_id() AND backend_pid=pg_backend_pid() AND org_id=p_org AND actor_id=p_actor;
 RETURN jsonb_build_object('contract_version',1,'kind','geofence_write_result','org_id',p_org,'actor_id',p_actor,'model',p_model,'action',p_action,'id',object_id,'mode',mode,'item',item);
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';
 WHEN unique_violation THEN RAISE EXCEPTION 'geofence_conflict' USING ERRCODE='PT409';
END $entry$;
CREATE OR REPLACE FUNCTION public.sync_geocerca_to_geofence(p_geocerca_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $sync$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM geofence_write_private.canonical_scope c JOIN geofence_write_private.write_scope s USING(transaction_id,backend_pid,org_id,actor_id)
  WHERE c.transaction_id=pg_current_xact_id() AND c.backend_pid=pg_backend_pid() AND c.legacy_id=p_geocerca_id AND c.phase IN ('seed','projection')
  AND EXISTS(SELECT 1 FROM public.geocercas z WHERE z.id=p_geocerca_id AND z.org_id=c.org_id AND z.updated_by=c.actor_id)) THEN
  RAISE EXCEPTION 'geofence_write_contract_required' USING ERRCODE='42501';
 END IF;
 -- Intentional acknowledgement of an authorized compatibility projection only.
 -- Canonical persistence occurs exactly once in write_canonical, never by name.
END $sync$;
CREATE FUNCTION geofence_write_private.guard_projection() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $projection$
BEGIN
 IF TG_TABLE_SCHEMA<>'public' OR TG_TABLE_NAME<>'geocercas' OR TG_OP NOT IN ('INSERT','UPDATE') THEN RAISE EXCEPTION 'geofence_write_contract_required' USING ERRCODE='42501';END IF;
 IF NOT EXISTS(SELECT 1 FROM geofence_write_private.canonical_scope c JOIN geofence_write_private.write_scope s USING(transaction_id,backend_pid,org_id,actor_id)
  WHERE c.transaction_id=pg_current_xact_id() AND c.backend_pid=pg_backend_pid() AND c.org_id=NEW.org_id AND c.legacy_id=NEW.id AND c.actor_id=NEW.updated_by
  AND ((TG_OP='INSERT' AND c.phase='seed') OR (TG_OP='UPDATE' AND c.phase='projection'))) THEN RAISE EXCEPTION 'geofence_write_contract_required' USING ERRCODE='42501';END IF;
 RETURN NEW;
END $projection$;

ALTER FUNCTION geofence_write_private.write_canonical(uuid,uuid,text,text,uuid,jsonb,uuid) OWNER TO postgres;
ALTER FUNCTION geofence_write_private.guard_projection() OWNER TO postgres;
REVOKE ALL ON FUNCTION geofence_write_private.write_canonical(uuid,uuid,text,text,uuid,jsonb,uuid),geofence_write_private.guard_projection() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER aaa_evolution_canonical_projection BEFORE INSERT OR UPDATE ON public.geocercas FOR EACH ROW EXECUTE FUNCTION geofence_write_private.guard_projection();
CREATE TRIGGER zzzzzz_evolution_canonical_projection AFTER INSERT OR UPDATE ON public.geocercas FOR EACH ROW EXECUTE FUNCTION geofence_write_private.guard_projection();
ALTER FUNCTION public.write_geofence_authorized(uuid,uuid,text,text,uuid,jsonb) OWNER TO postgres;
ALTER FUNCTION public.sync_geocerca_to_geofence(uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.sync_geocerca_to_geofence(uuid) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.read_geofence_write_contract() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $ready$
DECLARE ready boolean:=true;t text;r text;f record;entry oid:=to_regprocedure('public.write_geofence_authorized(uuid,uuid,text,text,uuid,jsonb)');
BEGIN
 IF NOT coalesce(((current_setting('role',true)='service_role' AND auth.jwt()->>'role'='service_role') OR (session_user IN ('postgres','supabase_admin') AND current_setting('role',true) IN ('none','postgres','supabase_admin'))),false) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 IF entry IS NULL OR to_regclass('geofence_write_private.write_scope') IS NULL THEN ready:=false;
 ELSE
  IF NOT has_function_privilege('service_role',entry,'EXECUTE') OR has_function_privilege('anon',entry,'EXECUTE') OR has_function_privilege('authenticated',entry,'EXECUTE') THEN ready:=false;END IF;
  FOR f IN SELECT * FROM (VALUES
('public.write_geofence_authorized(uuid,uuid,text,text,uuid,jsonb)','4922c9e30537832b6d5f8a59e5a3b6f5',true),
('geofence_write_private.write_canonical(uuid,uuid,text,text,uuid,jsonb,uuid)','dc09cad425ffb2d9d0f2f363fcdc8197',false),
('public.sync_geocerca_to_geofence(uuid)','4cb8a74e7e0970ac19613cf2b7573151',true),
('geofence_write_private.guard_projection()','7b3c5ff860f5f016ef0df97121431b53',true),
('geofence_write_private.require_writer(uuid,uuid)','77060cd7d69a389e6c733c2aab227c5c',false),
('geofence_write_private.require_scope(uuid)','f6bbdb5fc54fbeb4cdbfd1947b784e7f',true),
('geofence_write_private.guard_source()','f7e149ae7e810e91b056236ab85cbd0c',true),
('geofence_write_private.deny_truncate()','6bdcbfab3c995b6975175b618d86e637',true),
('geofence_write_private.reader_role(uuid)','861d9c056ca9f0c1a9d36ffecf900779',true),
('geofence_write_private.can_read_geofence(uuid,uuid)','c1c15be0e892f40e7e41ecd5f2b8fbbc',true),
('geofence_write_private.can_read_legacy(uuid,uuid)','bda714900b5f57dbce73b8346a4d48c9',true),
('geofence_write_private.can_read_map(uuid,uuid,uuid)','8bbdcb2a45ed9c484e7addd99140cc60',true)
  ) x(signature,body_hash,definer) LOOP
   IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid=to_regprocedure(f.signature) AND proowner='postgres'::regrole AND prosecdef=f.definer AND 'search_path=""'=ANY(proconfig) AND md5(replace(prosrc,chr(13),''))=f.body_hash) THEN ready:=false;END IF;
  END LOOP;
  IF has_schema_privilege('service_role','geofence_write_private','USAGE') OR has_table_privilege('service_role','geofence_write_private.write_scope','INSERT,UPDATE,DELETE,SELECT') OR has_table_privilege('authenticated','geofence_write_private.write_scope','INSERT,UPDATE,DELETE,SELECT') THEN ready:=false;END IF;
  FOR t IN SELECT unnest(ARRAY['geofences','geocercas','geocerca_geofence_map']) LOOP
   IF NOT EXISTS(SELECT 1 FROM pg_class WHERE oid=to_regclass('public.'||t) AND relrowsecurity AND relforcerowsecurity) THEN ready:=false;END IF;
   IF (SELECT count(*) FROM pg_policy WHERE polrelid=to_regclass('public.'||t))<>1 OR NOT EXISTS(SELECT 1 FROM pg_policy WHERE polrelid=to_regclass('public.'||t) AND polcmd='r' AND polroles=ARRAY['authenticated'::regrole::oid]) THEN ready:=false;END IF;
   IF EXISTS(SELECT 1 FROM (VALUES('zzzz_evolution_geofence_write_guard','geofence_write_private.guard_source()'),('zzzz_evolution_geofence_final_guard','geofence_write_private.guard_source()'),('aaa_evolution_geofence_truncate_guard','geofence_write_private.deny_truncate()')) n(name,func) WHERE NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass('public.'||t) AND tgname=n.name AND tgenabled='O' AND tgfoid=to_regprocedure(n.func))) THEN ready:=false;END IF;
   FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
    IF has_table_privilege(r,'public.'||t,'INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES') OR has_any_column_privilege(r,'public.'||t,'INSERT,UPDATE,REFERENCES') THEN ready:=false;END IF;
   END LOOP;
  END LOOP;
  IF EXISTS(SELECT 1 FROM (VALUES('geofences','zz_operation_geofence_history_capture'),('geofences','zz_operation_geofence_reference_capture'),('geocercas','geocercas_after_sync'),('geocercas','geocercas_set_tenant_id'),('geofences','geofences_after_ensure_default'),('geofences','trg_enforce_geofence_limit__geofences'),('geocercas','trg_enforce_geofence_limit__geocercas'),('geocercas','trg_saas_enforce_geocercas_abuse_guard')) n(tbl,name) WHERE NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass('public.'||n.tbl) AND tgname=n.name AND tgenabled='O')) THEN ready:=false;END IF;
  FOR f IN SELECT oid FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname=ANY(ARRAY['sync_geocerca_to_geofence','ensure_default_geofence_for_org','ensure_tenant_id_for_org','create_geocerca_safe','create_geocerca_safe_for_org','rpc_crear_geocerca','load_demo_preview_dataset']) LOOP
   FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP IF has_function_privilege(r,f.oid,'EXECUTE') THEN ready:=false;END IF;END LOOP;
  END LOOP;
 END IF;
 IF to_regclass('geofence_write_private.canonical_scope') IS NULL THEN ready:=false;ELSE
 IF NOT EXISTS(SELECT 1 FROM pg_class WHERE oid='geofence_write_private.canonical_scope'::regclass AND relrowsecurity AND relforcerowsecurity) THEN ready:=false;END IF;
 FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
 IF has_table_privilege(r,'geofence_write_private.canonical_scope','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES') OR has_any_column_privilege(r,'geofence_write_private.canonical_scope','SELECT,INSERT,UPDATE,REFERENCES') OR has_function_privilege(r,'geofence_write_private.write_canonical(uuid,uuid,text,text,uuid,jsonb,uuid)','EXECUTE') OR has_function_privilege(r,'geofence_write_private.guard_projection()','EXECUTE') THEN ready:=false;END IF;END LOOP;
 IF EXISTS(SELECT 1 FROM (VALUES('aaa_evolution_canonical_projection'),('zzzzzz_evolution_canonical_projection')) t(name) WHERE NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.geocercas'::regclass AND tgname=t.name AND tgfoid='geofence_write_private.guard_projection()'::regprocedure AND tgenabled='O')) THEN ready:=false;END IF;
 END IF;
 RETURN jsonb_build_object('contract_version',1,'kind','geofence_write_contract','revision','evolution-2b5a-v1','ready',ready,'authority_revision','evolution-2d1-v1');
END $ready$;

DO $$ BEGIN IF (public.read_geofence_write_contract()->>'ready')::boolean IS DISTINCT FROM true THEN RAISE EXCEPTION 'geofence_contract_not_ready' USING ERRCODE='55000';END IF;END $$;
COMMIT;
