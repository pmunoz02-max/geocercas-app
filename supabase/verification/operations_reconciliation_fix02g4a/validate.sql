-- Read-only installation inspection; no business rows, no writer calls.
BEGIN TRANSACTION READ ONLY;
SELECT p.proname,pg_get_function_identity_arguments(p.oid) AS args,p.prosecdef,p.provolatile,p.proconfig,p.proacl,
 has_function_privilege('anon',p.oid,'EXECUTE') AS anon_execute,
 has_function_privilege('authenticated',p.oid,'EXECUTE') AS authenticated_execute,
 has_function_privilege('service_role',p.oid,'EXECUTE') AS service_execute
FROM pg_proc p WHERE p.pronamespace='public'::regnamespace AND p.proname IN
 ('read_operations_reconciliation','operations_reconciliation_receipt_valid','operations_reconciliation_entity','operations_reconciliation_prerequisites') ORDER BY p.proname;
ROLLBACK;
