-- Existing Preview definitions, read-only preflight snapshot; synthetic local fixtures use these bodies.
CREATE OR REPLACE FUNCTION public.ensure_default_geofence_for_org(p_org_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_has_default boolean;
  v_candidate_id uuid;
begin
  select exists(
    select 1
    from public.geofences
    where org_id = p_org_id
      and active is true
      and is_default is true
  ) into v_has_default;

  if v_has_default then
    return;
  end if;

  select id
  into v_candidate_id
  from public.geofences
  where org_id = p_org_id
    and active is true
  order by created_at desc
  limit 1;

  -- Si no hay ninguna activa, no podemos auto-crear (geom/geojson/name son NOT NULL)
  if v_candidate_id is null then
    return;
  end if;

  update public.geofences
  set is_default = true
  where id = v_candidate_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.geojson_to_geom_4326_any(p jsonb)
 RETURNS geometry
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
declare
  t text;
  g jsonb;
  out_geom geometry;
  part geometry;
  acc geometry;
begin
  if p is null then
    return null;
  end if;

  t := lower(coalesce(p->>'type',''));

  -- 1) Geometry directo
  if t in ('point','multipoint','linestring','multilinestring','polygon','multipolygon','geometrycollection') then
    begin
      out_geom := st_setsrid(st_geomfromgeojson(p::text), 4326);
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
          acc := st_collect(acc, part);
        end if;
      end if;
    end loop;

    if acc is null then
      return null;
    end if;

    -- Unificar por si hay muchos polígonos/multipolígonos
    begin
      return st_unaryunion(acc);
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
    out_geom := st_setsrid(st_geomfromgeojson(p::text), 4326);
    return out_geom;
  exception when others then
    return null;
  end;
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_org_owner_id(p_org_id uuid)
 RETURNS uuid
 LANGUAGE sql
 STABLE
AS $function$
  select m.user_id
  from public.memberships m
  where m.org_id = p_org_id
    and m.revoked_at is null
    and lower((m.role)::text) = 'owner'
  order by m.is_default desc nulls last, m.created_at asc nulls last
  limit 1;
$function$;

CREATE OR REPLACE FUNCTION public.sync_geocerca_to_geofence(p_geocerca_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  r public.geocercas%rowtype;
  v_active boolean;
  v_user_id uuid;
  v_geom geometry;
  v_geojson jsonb;
  v_mp geometry;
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

  v_mp := st_collectionextract(v_geom, 3);
  if v_mp is null or st_isempty(v_mp) then
    raise exception
      'SYNC: geom no contiene polígonos. geocerca_id=%, org_id=%, name=%',
      r.id, r.org_id, v_name;
  end if;
  v_mp := st_multi(v_mp);

  v_poly := st_asgeojson(v_mp)::jsonb;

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

CREATE OR REPLACE FUNCTION public.tg_geocercas_after_delete_sync()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  update public.geofences
  set active = false,
      updated_at = now()
  where org_id = old.org_id
    and source_geocerca_id = old.id;

  perform public.ensure_default_geofence_for_org(old.org_id);
  return null;
end;
$function$;

CREATE OR REPLACE FUNCTION public.tg_geocercas_after_sync()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform public.sync_geocerca_to_geofence(new.id);
  return null;
end;
$function$;

CREATE OR REPLACE FUNCTION public.tg_geofences_after_ensure_default()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if pg_trigger_depth() > 1 then
    return null;
  end if;

  if (tg_op = 'DELETE') then
    perform public.ensure_default_geofence_for_org(old.org_id);
    return null;
  end if;

  if (tg_op = 'INSERT') then
    perform public.ensure_default_geofence_for_org(new.org_id);
    return null;
  end if;

  if (tg_op = 'UPDATE') then
    if (old.org_id is distinct from new.org_id) then
      perform public.ensure_default_geofence_for_org(old.org_id);
      perform public.ensure_default_geofence_for_org(new.org_id);
      return null;
    end if;

    if (old.is_default is true and old.active is true)
       and not (new.is_default is true and new.active is true) then
      perform public.ensure_default_geofence_for_org(new.org_id);
      return null;
    end if;

    if (old.active is true and new.active is false) then
      perform public.ensure_default_geofence_for_org(new.org_id);
      return null;
    end if;
  end if;

  return null;
end;
$function$;

CREATE OR REPLACE FUNCTION public.tg_geofences_before_set_default()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if (new.is_default is true and new.active is true) then
    update public.geofences
    set is_default = false
    where org_id = new.org_id
      and id <> new.id
      and active is true
      and is_default is true;
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.tg_geofences_set_geom()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
declare
  j jsonb;
  t text;
  g geometry;
begin
  -- Preferir polygon_geojson, si no geojson
  j := coalesce(new.polygon_geojson, new.geojson);

  -- Fallback: si no hay geojson pero hay lat/lng => círculo
  if j is null then
    if new.lat is not null and new.lng is not null then
      g :=
        st_setsrid(
          (
            st_buffer(
              st_setsrid(st_makepoint(new.lng, new.lat), 4326)::geography,
              greatest(coalesce(new.radius_m, 0), 0)
            )
          )::geometry,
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
        st_unaryunion(st_collect(st_setsrid(st_geomfromgeojson((f->'geometry')::text), 4326)))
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
      g := st_setsrid(st_geomfromgeojson((j->'geometry')::text), 4326);

    -- C) Geometry => usar directo
    else
      g := st_setsrid(st_geomfromgeojson(j::text), 4326);
    end if;
  end if;

  -- Forzar MULTIPOLYGON
  if geometrytype(g) = 'POLYGON' then
    g := st_multi(g);
  elsif geometrytype(g) = 'MULTIPOLYGON' then
    -- ok
  else
    raise exception 'geofences: geom must be POLYGON/MULTIPOLYGON. Got %', geometrytype(g);
  end if;

  new.geom := g;

  -- bbox [minx,miny,maxx,maxy]
  new.bbox := array[st_xmin(g), st_ymin(g), st_xmax(g), st_ymax(g)];

  return new;
end;
$function$;

