-- Minimal isolated dependencies, never run on hosted databases.
CREATE ROLE anon;
CREATE ROLE authenticated;
CREATE ROLE service_role BYPASSRLS;
CREATE SCHEMA auth;
CREATE TABLE auth.users(id uuid PRIMARY KEY);
CREATE TABLE public.organizations(id uuid PRIMARY KEY);
CREATE TABLE public.activities(id uuid PRIMARY KEY,org_id uuid);
CREATE TABLE public.personal(id uuid PRIMARY KEY,org_id uuid);
CREATE TABLE public.asignaciones(id uuid PRIMARY KEY,org_id uuid);
CREATE TABLE public.planning_items(id uuid PRIMARY KEY,org_id uuid);
CREATE TABLE public.geofences(id uuid PRIMARY KEY,org_id uuid NOT NULL,UNIQUE(org_id,id));
-- Simulate inherited Supabase grants; migration must remove them.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon,authenticated,service_role;
