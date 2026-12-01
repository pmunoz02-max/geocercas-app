-- Review-only reversal of 6B. Does not delete application data.
BEGIN;
SET LOCAL lock_timeout='5s';
DROP FUNCTION IF EXISTS public.read_operations_productivity_source(uuid,uuid,uuid[]);
NOTIFY pgrst,'reload schema';
COMMIT;
