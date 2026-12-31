-- Metadata only. Prepared, NOT executed remotely.
BEGIN READ ONLY;
SELECT n.nspname,c.relname,c.relrowsecurity,c.relforcerowsecurity,c.relowner::regrole,c.reloptions
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname IN('tracker_positions','positions','tracker_latest','tracker_logs','tracker_locations','tracker_positions_legacy','tracker_geofence_events','hardware_observations','tracker_latest_app','v_tracker_dashboard','v_tracking_coverage_preview','v_tracking_live_health');
SELECT * FROM pg_policies WHERE schemaname='public' AND tablename IN('tracker_positions','positions','tracker_latest','tracker_logs','tracker_locations','tracker_positions_legacy','tracker_geofence_events','hardware_observations');
SELECT * FROM information_schema.role_table_grants WHERE table_schema='public' AND table_name IN('tracker_positions','positions','tracker_latest','tracker_logs','tracker_locations','tracker_positions_legacy','tracker_geofence_events','hardware_observations');
SELECT p.oid::regprocedure,p.prosecdef,p.proconfig,p.proacl,pg_get_functiondef(p.oid)
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prokind='f' AND (p.prosrc ~ '(tracker_positions|tracker_latest|tracker_logs|tracker_locations|hardware_observations|v_tracking_|v_tracker_)' OR p.proname ~ '^(read_tracking_|read_gps_|get_tracker_route|hardware_latest)');
ROLLBACK;
