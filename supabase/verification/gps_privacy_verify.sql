BEGIN READ ONLY;
SELECT count(*) AS enabled_orgs FROM gps_ingestion_private.org_policy WHERE enabled;
SELECT schema_name,table_name FROM gps_privacy_private.protected_stores ORDER BY table_name;
SELECT tgrelid::regclass,tgname,tgenabled FROM pg_trigger WHERE tgname IN('gps_privacy_store','gps_privacy_receipt');
SELECT c.relname,c.relrowsecurity,c.relforcerowsecurity,has_table_privilege('service_role',c.oid,'INSERT,UPDATE,DELETE') AS service_writes FROM pg_class c WHERE c.relnamespace='gps_privacy_private'::regnamespace AND c.relkind='r';
SELECT table_name,has_table_privilege('authenticated',format('%I.%I',schema_name,table_name),'INSERT,UPDATE') AS direct_writes FROM gps_privacy_private.protected_stores;
SELECT count(*) AS exterior_authorizations FROM gps_privacy_private.exterior_authorizations;
ROLLBACK;
