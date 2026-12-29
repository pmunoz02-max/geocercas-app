BEGIN READ ONLY;
SELECT jsonb_build_object('function',to_regprocedure('public.ingest_tracker_observation_preview(text,jsonb)') IS NOT NULL,
 'security_definer',p.prosecdef,'search_path',p.proconfig,
 'anon_execute',has_function_privilege('anon',p.oid,'EXECUTE'),'authenticated_execute',has_function_privilege('authenticated',p.oid,'EXECUTE'),'service_execute',has_function_privilege('service_role',p.oid,'EXECUTE'),
 'enabled_orgs',(SELECT count(*) FROM gps_ingestion_private.org_policy WHERE enabled),
 'private_tables',(SELECT jsonb_agg(jsonb_build_object('table',c.relname,'rls',c.relrowsecurity,'force',c.relforcerowsecurity,'service_select',has_table_privilege('service_role',c.oid,'SELECT'),'service_write',has_table_privilege('service_role',c.oid,'INSERT,UPDATE,DELETE'))) FROM pg_class c WHERE c.relnamespace='gps_ingestion_private'::regnamespace AND c.relkind='r'))
FROM pg_proc p WHERE p.oid='public.ingest_tracker_observation_preview(text,jsonb)'::regprocedure;
ROLLBACK;
