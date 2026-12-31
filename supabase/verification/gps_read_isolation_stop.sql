-- Safe operational rollback: never restore a known data exposure.
BEGIN;
DO $$ DECLARE r record; col record; BEGIN
 IF current_user<>'postgres' OR current_setting('geofield.preview_project_ref',true) IS DISTINCT FROM 'mujwsfhkocsuuahlrssn' THEN RAISE EXCEPTION 'preview_operator_required';END IF;
 FOR r IN SELECT n.nspname,c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.oid IN(SELECT polrelid FROM pg_policy WHERE polname='gps_read_scope_guard') LOOP
 EXECUTE format('REVOKE SELECT ON %I.%I FROM PUBLIC,anon,authenticated',r.nspname,r.relname);
 FOR col IN SELECT attname FROM pg_attribute WHERE attrelid=format('%I.%I',r.nspname,r.relname)::regclass AND attnum>0 AND NOT attisdropped LOOP
 EXECUTE format('REVOKE SELECT (%I) ON %I.%I FROM PUBLIC,anon,authenticated',col.attname,r.nspname,r.relname);
 END LOOP;
 END LOOP;
END $$;
-- Retain scope guards, insertion privacy and anti-replay marks. Service-only
-- administrative RPCs remain available; direct map/legacy reads are stopped.
NOTIFY pgrst,'reload schema';
COMMIT;
