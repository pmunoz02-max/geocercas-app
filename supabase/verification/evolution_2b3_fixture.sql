-- SYNTHETIC ONLY. Fresh, network-isolated local database. Never install remotely.
ALTER ROLE postgres BYPASSRLS;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN;END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN;END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS;END IF;
END $$;
CREATE SCHEMA extensions;CREATE EXTENSION postgis WITH SCHEMA extensions;
CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY);
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT (auth.jwt()->>'sub')::uuid $$;
CREATE TABLE public.organizations(id uuid PRIMARY KEY,active boolean NOT NULL DEFAULT true,suspended boolean NOT NULL DEFAULT false);
CREATE TABLE public.org_members(org_id uuid,user_id uuid,is_active boolean,role text,PRIMARY KEY(org_id,user_id,role));
CREATE TABLE public.memberships(org_id uuid,user_id uuid,revoked_at timestamptz,role text,is_default boolean DEFAULT false,created_at timestamptz DEFAULT now(),PRIMARY KEY(org_id,user_id,role));
CREATE TABLE public.geofences(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),org_id uuid NOT NULL REFERENCES public.organizations(id),user_id uuid NOT NULL REFERENCES auth.users(id),name text NOT NULL,description text,active boolean DEFAULT true,
 geom extensions.geometry(MultiPolygon,4326) NOT NULL,geojson jsonb NOT NULL,polygon_geojson jsonb,lat float8,lng float8,radius_m int NOT NULL DEFAULT 100,
 bbox float8[] GENERATED ALWAYS AS (ARRAY[extensions.ST_XMin(geom::extensions.box3d),extensions.ST_YMin(geom::extensions.box3d),extensions.ST_XMax(geom::extensions.box3d),extensions.ST_YMax(geom::extensions.box3d)]) STORED,
 is_default boolean NOT NULL DEFAULT false,source_geocerca_id uuid,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),created_by uuid,updated_by uuid,
 UNIQUE(org_id,id),CHECK(polygon_geojson IS NOT NULL OR lat IS NOT NULL AND lng IS NOT NULL AND radius_m IS NOT NULL));
CREATE UNIQUE INDEX geofences_name_uq ON public.geofences(org_id,lower(name));
CREATE UNIQUE INDEX geofences_source_uq ON public.geofences(org_id,source_geocerca_id) WHERE source_geocerca_id IS NOT NULL;
CREATE UNIQUE INDEX geofences_default_uq ON public.geofences(org_id) WHERE active IS TRUE AND is_default IS TRUE;
CREATE TABLE public.geocercas(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),org_id uuid NOT NULL REFERENCES public.organizations(id),tenant_id uuid NOT NULL,name text NOT NULL,nombre text,descripcion text,
 geojson jsonb,polygon jsonb,geom jsonb,geometry jsonb NOT NULL DEFAULT '{}',lat float8,lng float8,radius_m int,active boolean DEFAULT true,activa boolean NOT NULL DEFAULT true,activo boolean NOT NULL DEFAULT true,visible boolean DEFAULT true,is_deleted boolean NOT NULL DEFAULT false,
 personal_ids uuid[] DEFAULT '{}',asignacion_ids uuid[] DEFAULT '{}',usuario_id uuid,created_by uuid,created_at timestamptz DEFAULT now(),updated_by uuid,updated_at timestamptz DEFAULT now(),nombre_ci text GENERATED ALWAYS AS(lower(nombre)) STORED);
CREATE TABLE public.personal(id uuid PRIMARY KEY,org_id uuid NOT NULL);
CREATE TABLE public.asignaciones(id uuid PRIMARY KEY,org_id uuid NOT NULL,geofence_id uuid REFERENCES public.geofences(id) ON DELETE RESTRICT);
CREATE TABLE public.geocerca_geofence_map(org_id uuid NOT NULL,geocerca_id uuid NOT NULL,geofence_id uuid UNIQUE NOT NULL,PRIMARY KEY(org_id,geocerca_id));
-- Synthetic configuration for exercising the unmodified quota core and wrappers.
CREATE TABLE public.local_quota(org_id uuid PRIMARY KEY,capacity int NOT NULL);
CREATE FUNCTION public.get_max_geofences(p_org uuid) RETURNS int LANGUAGE sql STABLE AS $$ SELECT capacity FROM public.local_quota WHERE org_id=p_org $$;
CREATE FUNCTION public.assert_within_plan_limit(p_org uuid,p_resource text,p_count int,p_delta int,p_meta jsonb) RETURNS void LANGUAGE plpgsql AS $$ BEGIN
 IF p_count+p_delta>(SELECT capacity FROM public.local_quota WHERE org_id=p_org) THEN RAISE EXCEPTION 'quota_exceeded' USING ERRCODE='P0001';END IF;END $$;
CREATE FUNCTION public._log_plan_enforcement(uuid,text,uuid,text,boolean,text,jsonb) RETURNS void LANGUAGE sql AS $$ SELECT $$;
CREATE FUNCTION public.enforce_geofence_limit_universal() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN PERFORM public.enforce_geofence_limit_core(NEW.org_id,TG_TABLE_SCHEMA,TG_TABLE_NAME,TG_OP,NEW.id);RETURN NEW;END $$;
CREATE FUNCTION public.enforce_geofence_limit_geofences_only_direct() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF NEW.source_geocerca_id IS NOT NULL THEN RETURN NEW;END IF;PERFORM public.enforce_geofence_limit_core(NEW.org_id,TG_TABLE_SCHEMA,TG_TABLE_NAME,TG_OP,NEW.id);RETURN NEW;END $$;
CREATE FUNCTION public.local_membership_bridge() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN UPDATE public.org_members SET is_active=NEW.revoked_at IS NULL WHERE org_id=NEW.org_id AND user_id=NEW.user_id AND role=NEW.role;RETURN NEW;END $$;
CREATE TRIGGER memberships_bridge AFTER UPDATE OF revoked_at ON public.memberships FOR EACH ROW EXECUTE FUNCTION public.local_membership_bridge();
GRANT USAGE ON SCHEMA public,auth,extensions TO anon,authenticated,service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.geofences,public.geocercas TO authenticated,service_role;
GRANT SELECT ON public.organizations,public.org_members,public.memberships TO authenticated,service_role;

-- Synthetic log/config callbacks; production abuse-guard body is loaded unchanged.
CREATE TABLE public.billing_guard_events(id bigint GENERATED ALWAYS AS IDENTITY,org_id uuid,resource_type text,action text,created_at timestamptz DEFAULT now());
CREATE FUNCTION public.log_billing_guard_event(uuid,text,text,text,uuid,jsonb) RETURNS void LANGUAGE sql AS $$ INSERT INTO public.billing_guard_events(org_id,resource_type,action) VALUES($1,$2,$3) $$;
