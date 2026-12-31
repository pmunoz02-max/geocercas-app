-- Fail-closed forward recovery. FIRST remove/disable web consumer; never restore legacy dispatcher.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='10s';
DO $pre$ DECLARE n integer; BEGIN
 IF current_user<>'postgres' OR current_setting('geofield.preview_project_ref',true) IS DISTINCT FROM 'mujwsfhkocsuuahlrssn' THEN RAISE EXCEPTION 'preview_operator_required'; END IF;
 IF current_setting('geofield.capture_consumers_removed',true) IS DISTINCT FROM 'yes' THEN RAISE EXCEPTION 'consumer_inventory_required'; END IF;
 -- pg_depend misses many PL/pgSQL references. Conservatively abort on text references too.
 SELECT count(*) INTO n FROM pg_proc p WHERE p.oid<>'public.authorize_tracker_capture_preview(text,jsonb)'::regprocedure AND p.prosrc ILIKE '%authorize_tracker_capture_preview%';
 IF n>0 THEN RAISE EXCEPTION 'indirect_consumer_present'; END IF;
 -- Dynamic SQL composed from fragments cannot be detected generally: operator must review first.
END $pre$;
DROP FUNCTION public.authorize_tracker_capture_preview(text,jsonb) RESTRICT;
COMMIT;
