-- Prepared only, not executed remotely. Preview mujwsfhkocsuuahlrssn.
BEGIN READ ONLY;
SELECT n.nspname,c.relname,c.relkind,c.relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='public' AND c.relname IN('tracker_positions','positions','tracker_logs','tracker_latest','tracker_locations','hardware_observations','tracker_geofence_events','tracker_positions_legacy');
SELECT table_name,column_name,data_type,udt_name FROM information_schema.columns WHERE table_schema='public'
AND table_name IN('tracker_positions','positions','tracker_logs','tracker_latest','tracker_locations','hardware_observations','tracker_geofence_events','tracker_positions_legacy','trackers','tracker_devices','tracker_device_bindings') ORDER BY table_name,ordinal_position;
SELECT tgrelid::regclass,pg_get_triggerdef(oid) FROM pg_trigger WHERE NOT tgisinternal AND tgrelid IN(SELECT c.oid FROM pg_class c WHERE c.relnamespace='public'::regnamespace AND c.relname IN('tracker_positions','positions','tracker_logs','tracker_latest','tracker_locations','hardware_observations','tracker_geofence_events','tracker_positions_legacy'));
SELECT oid::regprocedure,md5(replace(prosrc,E'\r\n',E'\n')) AS revision,prosecdef,proconfig FROM pg_proc WHERE oid='public.ingest_tracker_observation_preview(text,jsonb)'::regprocedure;
SELECT count(*) AS enabled_orgs FROM gps_ingestion_private.org_policy WHERE enabled;
ROLLBACK;
