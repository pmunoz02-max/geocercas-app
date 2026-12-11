-- REVIEW ONLY. Preview mujwsfhkocsuuahlrssn. Activate observation, never backdate.
BEGIN;
SET LOCAL lock_timeout='2s'; SET LOCAL statement_timeout='30s';
-- Excludes concurrent source writes until the baseline and hooks commit together.
LOCK TABLE public.geofences IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE public.operation_geofence_versions IN SHARE ROW EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.operation_geofence_versions) THEN
  RAISE EXCEPTION 'history_not_empty: activation requires a reviewed existing-history migration';
 END IF;
END $$;
-- Abort if a reviewed legacy conversion body has changed since preflight.
DO $guard$ BEGIN
 IF (SELECT encode(sha256(convert_to(replace(p.prosrc,E'\r\n',E'\n'),'UTF8')),'hex') FROM pg_proc p WHERE p.oid='public.geojson_to_geom_4326_any(jsonb)'::regprocedure) IS DISTINCT FROM 'c754cf1334aa5bb5312682239c62152a86fdcedccf97f98b60c607da883cc491' THEN RAISE EXCEPTION 'reviewed_source_changed: geojson_to_geom_4326_any'; END IF;
 IF (SELECT encode(sha256(convert_to(replace(p.prosrc,E'\r\n',E'\n'),'UTF8')),'hex') FROM pg_proc p WHERE p.oid='public.tg_geofences_set_geom()'::regprocedure) IS DISTINCT FROM 'ba2de1a9805ab2bb989fc7514c4720ebd2a10a92053aa19191887559c896781d' THEN RAISE EXCEPTION 'reviewed_source_changed: tg_geofences_set_geom'; END IF;
 IF (SELECT encode(sha256(convert_to(replace(p.prosrc,E'\r\n',E'\n'),'UTF8')),'hex') FROM pg_proc p WHERE p.oid='public.sync_geocerca_to_geofence(uuid)'::regprocedure) IS DISTINCT FROM '89466e9127a2e4bfdbc9e3c9aa839172783d9e34aa992701bbed4c4a614f3531' THEN RAISE EXCEPTION 'reviewed_source_changed: sync_geocerca_to_geofence'; END IF;
END $guard$;
-- Qualification-only corrections for existing PostGIS conversion routes.
CREATE OR REPLACE FUNCTION public.geojson_to_geom_4326_any(p jsonb)
 RETURNS extensions.geometry
 LANGUAGE plpgsql
 SET search_path = ''
 IMMUTABLE
AS $function$
declare
  t text;
  g jsonb;
  out_geom extensions.geometry;
  part extensions.geometry;
  acc extensions.geometry;
begin
  if p is null then
    return null;
  end if;

  t := lower(coalesce(p->>'type',''));

  -- 1) Geometry directo
  if t in ('point','multipoint','linestring','multilinestring','polygon','multipolygon','geometrycollection') then
    begin
      out_geom := extensions.st_setsrid(extensions.st_geomfromgeojson(p::text), 4326);
      return out_geom;
    exception when others then
      return null;
    end;
  end if;

  -- 2) Feature -> geometry
  if t = 'feature' then
    g := p->'geometry';
    if g is null then return null; end if;
    return public.geojson_to_geom_4326_any(g);
  end if;

  -- 3) FeatureCollection -> convertir TODAS las features y coleccionar
  if t = 'featurecollection' then
    acc := null;

    if jsonb_typeof(p->'features') <> 'array' then
      return null;
    end if;

    for g in
      select value
      from jsonb_array_elements(p->'features')
    loop
      -- g es un Feature (idealmente)
      part := public.geojson_to_geom_4326_any(g);
      if part is not null then
        if acc is null then
          acc := part;
        else
          acc := extensions.st_collect(acc, part);
        end if;
      end if;
    end loop;

    if acc is null then
      return null;
    end if;

    -- Unificar por si hay muchos polígonos/multipolígonos
    begin
      return extensions.st_unaryunion(acc);
    exception when others then
      return acc;
    end;
  end if;

  -- 4) Objeto con clave geometry aunque no tenga type
  if (p ? 'geometry') then
    g := p->'geometry';
    if g is null then return null; end if;
    return public.geojson_to_geom_4326_any(g);
  end if;

  -- 5) Intento final: parse directo
  begin
    out_geom := extensions.st_setsrid(extensions.st_geomfromgeojson(p::text), 4326);
    return out_geom;
  exception when others then
    return null;
  end;
end;
$function$;

CREATE OR REPLACE FUNCTION public.sync_geocerca_to_geofence(p_geocerca_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path = ''
 SECURITY DEFINER
AS $function$
declare
  r public.geocercas%rowtype;
  v_active boolean;
  v_user_id uuid;
  v_geom extensions.geometry;
  v_geojson jsonb;
  v_mp extensions.geometry;
  v_existing_id uuid;
  v_existing_by_name_id uuid;
  v_poly jsonb;
  v_radius int;
  v_name text;
begin
  select * into r
  from public.geocercas
  where id = p_geocerca_id;

  if not found then
    return;
  end if;

  v_name := nullif(trim(coalesce(r.name, r.nombre)), '');
  if v_name is null then
    raise exception
      'SYNC: geocerca sin name/nombre. geocerca_id=%, org_id=%',
      r.id, r.org_id;
  end if;

  v_active :=
    coalesce(r.active, r.activo, r.activa, true)
    and coalesce(r.is_deleted, false) = false;

  v_geojson := coalesce(r.geojson, r.polygon, r.geom, r.geometry);
  v_geom := public.geojson_to_geom_4326_any(v_geojson);

  if v_geom is null then
    raise exception
      'SYNC: No se pudo convertir GeoJSON a PostGIS geom. geocerca_id=%, org_id=%, name=%',
      r.id, r.org_id, v_name;
  end if;

  v_mp := extensions.st_collectionextract(v_geom, 3);
  if v_mp is null or extensions.st_isempty(v_mp) then
    raise exception
      'SYNC: geom no contiene polígonos. geocerca_id=%, org_id=%, name=%',
      r.id, r.org_id, v_name;
  end if;
  v_mp := extensions.st_multi(v_mp);

  v_poly := extensions.st_asgeojson(v_mp)::jsonb;

  -- geofences.radius_m existe y la función anterior lo trataba como requerido;
  -- para polígonos sin radio útil, dejamos fallback seguro positivo.
  v_radius := case
    when r.radius_m is not null and r.radius_m > 0 then r.radius_m
    else 100
  end;

  v_user_id := coalesce(
    r.usuario_id,
    r.created_by,
    r.updated_by,
    public.get_org_owner_id(r.org_id)
  );

  if v_user_id is null then
    raise exception
      'SYNC: No se pudo resolver user_id. geocerca_id=%, org_id=%',
      r.id, r.org_id;
  end if;

  -- 1) Buscar espejo ya enlazado por source_geocerca_id
  select g.id
    into v_existing_id
  from public.geofences g
  where g.org_id = r.org_id
    and g.source_geocerca_id = r.id
  limit 1;

  -- 2) Si no existe por source_geocerca_id, buscar por org + lower(name)
  if v_existing_id is null then
    select g.id
      into v_existing_by_name_id
    from public.geofences g
    where g.org_id = r.org_id
      and lower(g.name) = lower(v_name)
    order by g.created_at asc nulls last, g.id asc
    limit 1;

    if v_existing_by_name_id is not null then
      v_existing_id := v_existing_by_name_id;
    end if;
  end if;

  -- 3) Si existe por cualquiera de las dos vías, actualizar y enlazar
  if v_existing_id is not null then
    update public.geofences
    set
      user_id = v_user_id,
      name = v_name,
      description = r.descripcion,
      active = v_active,
      created_at = coalesce(created_at, r.created_at, now()),
      updated_at = coalesce(r.updated_at, now()),
      created_by = coalesce(created_by, r.created_by, v_user_id),
      updated_by = coalesce(r.updated_by, v_user_id),
      lat = null,
      lng = null,
      radius_m = v_radius,
      geojson = v_poly,
      polygon_geojson = v_poly,
      geom = v_mp,
      is_default = coalesce(is_default, false),
      source_geocerca_id = r.id
    where id = v_existing_id;

  else
    -- 4) Solo insertar si no existe ni enlazada ni por org+name
    insert into public.geofences (
      org_id,
      user_id,
      name,
      description,
      active,
      created_at,
      updated_at,
      created_by,
      updated_by,
      lat,
      lng,
      radius_m,
      geojson,
      polygon_geojson,
      geom,
      is_default,
      source_geocerca_id
    )
    values (
      r.org_id,
      v_user_id,
      v_name,
      r.descripcion,
      v_active,
      coalesce(r.created_at, now()),
      coalesce(r.updated_at, now()),
      coalesce(r.created_by, v_user_id),
      coalesce(r.updated_by, v_user_id),
      null,
      null,
      v_radius,
      v_poly,
      v_poly,
      v_mp,
      false,
      r.id
    );
  end if;

  perform public.ensure_default_geofence_for_org(r.org_id);
end;
$function$;

CREATE OR REPLACE FUNCTION public.tg_geofences_set_geom()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path = ''
AS $function$
declare
  j jsonb;
  t text;
  g extensions.geometry;
begin
  -- Preferir polygon_geojson, si no geojson
  j := coalesce(new.polygon_geojson, new.geojson);

  -- Fallback: si no hay geojson pero hay lat/lng => círculo
  if j is null then
    if new.lat is not null and new.lng is not null then
      g :=
        extensions.st_setsrid(
          (
            extensions.st_buffer(
              extensions.st_setsrid(extensions.st_makepoint(new.lng, new.lat), 4326)::extensions.geography,
              greatest(coalesce(new.radius_m, 0), 0)
            )
          )::extensions.geometry,
          4326
        );
    else
      raise exception 'geofences: geojson/polygon_geojson is required OR lat/lng must be provided';
    end if;
  else
    t := coalesce(j->>'type','');

    -- A) FeatureCollection => unir todas las geometrías
    if t = 'FeatureCollection' then
      select
        extensions.st_unaryunion(extensions.st_collect(extensions.st_setsrid(extensions.st_geomfromgeojson((f->'geometry')::text), 4326)))
      into g
      from jsonb_array_elements(coalesce(j->'features','[]'::jsonb)) as f
      where (f ? 'geometry') and (f->'geometry' is not null);

      if g is null then
        raise exception 'geofences: FeatureCollection has no geometries';
      end if;

    -- B) Feature => tomar geometry
    elsif t = 'Feature' then
      if (j->'geometry') is null then
        raise exception 'geofences: Feature.geometry is null';
      end if;
      g := extensions.st_setsrid(extensions.st_geomfromgeojson((j->'geometry')::text), 4326);

    -- C) Geometry => usar directo
    else
      g := extensions.st_setsrid(extensions.st_geomfromgeojson(j::text), 4326);
    end if;
  end if;

  -- Forzar MULTIPOLYGON
  if extensions.geometrytype(g) = 'POLYGON' then
    g := extensions.st_multi(g);
  elsif extensions.geometrytype(g) = 'MULTIPOLYGON' then
    -- ok
  else
    raise exception 'geofences: geom must be POLYGON/MULTIPOLYGON. Got %', extensions.geometrytype(g);
  end if;

  new.geom := g;

  -- bbox [minx,miny,maxx,maxy]
  new.bbox := array[extensions.st_xmin(g), extensions.st_ymin(g), extensions.st_xmax(g), extensions.st_ymax(g)];

  return new;
end;
$function$;


CREATE TABLE operation_coverage_history_private.activation (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 activated_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp(),
 baseline_count bigint NOT NULL CHECK(baseline_count>=0),
 stopped_at timestamptz CHECK(stopped_at IS NULL OR stopped_at>=activated_at)
);
ALTER TABLE operation_coverage_history_private.activation ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON operation_coverage_history_private.activation FROM PUBLIC,anon,authenticated,service_role;
INSERT INTO operation_coverage_history_private.activation(singleton,baseline_count)
SELECT true,count(*) FROM public.geofences;
-- Server-observed baseline only: actor unknown, no invented creator or validity date.
INSERT INTO public.operation_geofence_versions(org_id,geofence_id,event_kind,name,active,geom,actor_id,reason)
SELECT org_id,id,'observed',name,active,geom,NULL,'3D-B activation baseline; earlier geometry unknown'
FROM public.geofences ORDER BY org_id,id;

CREATE FUNCTION operation_coverage_history_private.capture_geofence_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 source public.geofences%ROWTYPE;
 prior public.operation_geofence_versions%ROWTYPE;
 actor uuid;
 jwt_role text:=auth.jwt()->>'role';
 kind text;
BEGIN
 IF TG_RELID<>'public.geofences'::regclass OR TG_TABLE_SCHEMA<>'public' THEN
  RAISE EXCEPTION 'invalid_history_trigger' USING ERRCODE='42501';
 END IF;
 IF TG_OP='TRUNCATE' THEN RAISE EXCEPTION 'geofence_history_requires_row_deletions' USING ERRCODE='55000'; END IF;
 IF TG_WHEN<>'AFTER' OR TG_LEVEL<>'ROW' THEN RAISE EXCEPTION 'invalid_history_trigger' USING ERRCODE='42501'; END IF;
 IF TG_OP='UPDATE' THEN
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.org_id IS DISTINCT FROM OLD.org_id THEN
   RAISE EXCEPTION 'geofence_identity_immutable' USING ERRCODE='22023';
  END IF;
  IF NEW.name IS NOT DISTINCT FROM OLD.name AND NEW.active IS NOT DISTINCT FROM OLD.active
   AND extensions.ST_AsEWKB(NEW.geom) IS NOT DISTINCT FROM extensions.ST_AsEWKB(OLD.geom) THEN RETURN NULL; END IF;
 END IF;
 IF jwt_role='authenticated' THEN
  actor:=auth.uid();
  IF actor IS NULL THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 ELSIF jwt_role='service_role' THEN
  -- Existing server APIs use a service JWT. Do not trust mutable updated_by as identity.
  actor:=NULL;
 ELSIF jwt_role IS NULL AND session_user IN ('postgres','supabase_admin')
  AND coalesce(pg_catalog.current_setting('role',true),'none') IN ('none','postgres','supabase_admin') THEN
  actor:=NULL;
 ELSE RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';
 END IF;
 IF TG_OP='DELETE' THEN source:=OLD;kind:='deleted'; ELSE source:=NEW;kind:='observed'; END IF;
 IF NOT EXISTS(SELECT 1 FROM operation_coverage_history_private.activation WHERE singleton AND stopped_at IS NULL) THEN
  RAISE EXCEPTION 'history_capture_inactive' USING ERRCODE='55000';
 END IF;
 IF TG_OP IN ('UPDATE','DELETE') THEN
  SELECT * INTO prior FROM public.operation_geofence_versions
   WHERE org_id=OLD.org_id AND geofence_id=OLD.id ORDER BY version DESC LIMIT 1;
  IF prior.id IS NULL OR prior.event_kind<>'observed' OR prior.name IS DISTINCT FROM OLD.name
   OR prior.active IS DISTINCT FROM OLD.active
   OR extensions.ST_AsEWKB(prior.geom) IS DISTINCT FROM extensions.ST_AsEWKB(OLD.geom) THEN
   RAISE EXCEPTION 'geofence_history_source_conflict' USING ERRCODE='PT409';
  END IF;
 END IF;
 -- Foundation validates organization and both manager memberships when actor is known.
 -- Any failure aborts the original source mutation and all its side effects.
 INSERT INTO public.operation_geofence_versions(org_id,geofence_id,event_kind,name,active,geom,actor_id,reason)
 VALUES(source.org_id,source.id,kind,source.name,source.active,source.geom,actor,'3D-B source '||TG_OP);
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION operation_coverage_history_private.capture_geofence_change() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER zz_operation_geofence_history_capture AFTER INSERT OR UPDATE OR DELETE ON public.geofences
FOR EACH ROW EXECUTE FUNCTION operation_coverage_history_private.capture_geofence_change();
CREATE TRIGGER operation_geofence_history_no_truncate BEFORE TRUNCATE ON public.geofences
FOR EACH STATEMENT EXECUTE FUNCTION operation_coverage_history_private.capture_geofence_change();
COMMENT ON TABLE operation_coverage_history_private.activation IS '3D-B observation boundary and optional stop; baseline is not reconstruction. History may have a gap after stopped_at. No automatic reactivation.';
COMMIT;
