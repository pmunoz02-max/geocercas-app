-- Safe logical rollback: API remains blocked; disable the new entrypoint only.
-- Does not delete data/history, remove objects, restore broad ACLs or affect old helpers.
BEGIN;
REVOKE EXECUTE ON FUNCTION public.write_geofence_authorized(uuid,uuid,text,text,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
-- Physical removal is separate: evolution_2b3_remove_reviewed.sql requires a
-- complete consumer inventory. Unknown/dynamic/external consumers mean NO-GO.
