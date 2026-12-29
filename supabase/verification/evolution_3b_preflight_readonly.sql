-- Proposed metadata inspection only; not executed remotely.
BEGIN READ ONLY;SET LOCAL statement_timeout='15s';
SELECT jsonb_build_object(
 'columns',(SELECT jsonb_agg(jsonb_build_object('table',table_name,'column',column_name,'type',data_type,'udt',udt_name,'nullable',is_nullable) ORDER BY table_name,ordinal_position) FROM information_schema.columns WHERE table_schema='public' AND table_name IN ('tracker_positions','tracker_runtime_sessions','tracker_geofence_events','asignaciones','geofences','personal','memberships','organizations')),
 'indexes',(SELECT jsonb_agg(jsonb_build_object('table',tablename,'index',indexdef)) FROM pg_indexes WHERE schemaname='public' AND tablename IN ('tracker_positions','tracker_geofence_events','tracker_runtime_sessions')),
 'triggers',(SELECT jsonb_agg(jsonb_build_object('table',t.tgrelid::regclass::text,'definition',pg_get_triggerdef(t.oid),'function',t.tgfoid::regprocedure::text)) FROM pg_trigger t WHERE NOT t.tgisinternal AND t.tgrelid IN (to_regclass('public.tracker_positions'),to_regclass('public.tracker_geofence_events'))),
 'geofence_contract',public.read_geofence_write_contract());
ROLLBACK;
