-- Synthetic only: no remote rows/credentials.
CREATE ROLE anon NOLOGIN;CREATE ROLE authenticated NOLOGIN;CREATE ROLE service_role NOLOGIN;
CREATE SCHEMA extensions;CREATE EXTENSION postgis WITH SCHEMA extensions;
CREATE TABLE public.organizations(id uuid PRIMARY KEY,active boolean DEFAULT true,suspended boolean DEFAULT false);
CREATE TABLE public.memberships(org_id uuid,user_id uuid,role text,revoked_at timestamptz,PRIMARY KEY(org_id,user_id,role));
CREATE TABLE public.tracker_runtime_sessions(id uuid PRIMARY KEY,org_id uuid,tracker_user_id uuid,access_token_hash text UNIQUE,active boolean,expires_at timestamptz,revoked_at timestamptz);
CREATE TABLE public.personal(id uuid PRIMARY KEY,org_id uuid,user_id uuid);
CREATE TABLE public.asignaciones(id uuid PRIMARY KEY,org_id uuid,user_id uuid,personal_id uuid,geofence_id uuid,geocerca_id uuid,status text,estado text,is_deleted boolean DEFAULT false,start_time timestamptz,end_time timestamptz,start_date date,end_date date);
CREATE TABLE public.geofences(id uuid PRIMARY KEY,org_id uuid,name text,active boolean DEFAULT true,geom extensions.geometry(MultiPolygon,4326),geojson jsonb,lat float8,lng float8,radius_m float8,source_geocerca_id uuid);
CREATE TABLE public.tracker_positions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),org_id uuid,user_id uuid,lat float8 NOT NULL,lng float8 NOT NULL,accuracy float8,speed float8,heading float8,recorded_at timestamptz,source text,created_at timestamptz,client_position_id uuid);
CREATE UNIQUE INDEX tracker_positions_identity_client_position_uidx ON public.tracker_positions(org_id,user_id,client_position_id) WHERE client_position_id IS NOT NULL;
CREATE TABLE public.tracker_geofence_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),org_id uuid,user_id uuid,personal_id uuid,geocerca_id uuid REFERENCES public.geofences(id),geocerca_nombre text NOT NULL,event_type text CHECK(event_type IN('ENTER','EXIT')),lat float8,lng float8,source text DEFAULT 'demo-geofence',created_at timestamptz DEFAULT now());
ALTER TABLE public.tracker_positions ENABLE ROW LEVEL SECURITY;ALTER TABLE public.tracker_geofence_events ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.read_geofence_write_contract() RETURNS jsonb LANGUAGE sql AS $$SELECT '{"ready":true,"authority_revision":"evolution-2d1-v1"}'::jsonb$$;
GRANT USAGE ON SCHEMA public,extensions TO service_role,authenticated,anon;
