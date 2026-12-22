-- PREVIEW ONLY. Abort before dropping anything when dependencies or uncertainty exist.
-- Catalog locks serialize routine/dependency DDL while this maintenance transaction inspects/drops.
-- External applications and new connections require an operator-maintained quiescent window.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
SET LOCAL search_path='';
LOCK TABLE pg_catalog.pg_proc IN SHARE MODE;
LOCK TABLE pg_catalog.pg_depend IN SHARE MODE;
LOCK TABLE pg_catalog.pg_rewrite IN SHARE MODE;
DO $rollback_guard$
DECLARE dependency_count bigint; uncertain_count bigint; item record; routine pg_catalog.pg_proc%rowtype;
BEGIN
 FOR item IN SELECT * FROM (VALUES ('public.operations_reconciliation_receipt_valid(uuid,uuid,uuid,text,jsonb,jsonb)','d9722fda19404117ca5fc7f0d81c09bc13d8cd916244debeb85baa8ca12a2da7',false,'boolean'::regtype),('public.operations_reconciliation_entity(uuid,text,uuid)','34c6bfe64ae8c7dc75771daef6c5e7372b9f94d5ab274a8f4ecfc02056950e3e',false,'jsonb'::regtype),('public.operations_reconciliation_prerequisites(uuid,uuid,text,jsonb)','aa740855ad66f77262c41e56781d70508a1a196e1aba900853d086a6d8646794',false,'jsonb'::regtype),('public.read_operations_reconciliation(uuid,uuid,boolean,uuid,text,jsonb)','d803b65caad1fe625bb1f7b98009f9fdb5512e60a4f1780e6ab668cb7454574e',true,'jsonb'::regtype)) AS x(signature,body_sha,definer,returns_type) LOOP
  SELECT * INTO routine FROM pg_catalog.pg_proc WHERE oid=to_regprocedure(item.signature);
  IF NOT FOUND THEN RAISE EXCEPTION 'reconciliation_rollback_partial_or_absent_installation' USING ERRCODE='55000'; END IF;
  IF routine.proowner<>'postgres'::regrole OR routine.provolatile<>'s' OR routine.prosecdef IS DISTINCT FROM item.definer OR routine.proconfig IS DISTINCT FROM ARRAY['search_path=""'] OR routine.prorettype<>item.returns_type OR routine.prolang<>(SELECT oid FROM pg_catalog.pg_language WHERE lanname='plpgsql') OR encode(extensions.digest(replace(routine.prosrc,chr(13)||chr(10),chr(10)),'sha256'),'hex')<>item.body_sha THEN
   RAISE EXCEPTION 'reconciliation_rollback_definition_requires_review' USING ERRCODE='55000';
  END IF;
 END LOOP;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_stat_activity WHERE datname=current_database() AND pid<>pg_backend_pid() AND backend_type='client backend') THEN
  RAISE EXCEPTION 'reconciliation_rollback_clients_not_quiescent' USING ERRCODE='55006';
 END IF;
WITH RECURSIVE
 targets AS (SELECT to_regprocedure(x)::oid AS oid FROM unnest(ARRAY['public.read_operations_reconciliation(uuid,uuid,boolean,uuid,text,jsonb)','public.operations_reconciliation_prerequisites(uuid,uuid,text,jsonb)','public.operations_reconciliation_entity(uuid,text,uuid)','public.operations_reconciliation_receipt_valid(uuid,uuid,uuid,text,jsonb,jsonb)']::text[]) x WHERE to_regprocedure(x) IS NOT NULL),
 routines AS (
  SELECT p.oid,p.proname,p.prosrc,l.lanname,p.prosqlbody,
   EXISTS(SELECT 1 FROM pg_catalog.pg_depend d JOIN pg_catalog.pg_extension e ON e.oid=d.refobjid WHERE d.classid='pg_catalog.pg_proc'::regclass AND d.objid=p.oid AND d.refclassid='pg_catalog.pg_extension'::regclass AND d.deptype='e' AND e.extname='pgcrypto') AS trusted_crypto
  FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace JOIN pg_catalog.pg_language l ON l.oid=p.prolang
  WHERE n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_toast%'
 ),
 edges(classid,objid,refclassid,refobjid) AS (
  SELECT classid,objid,refclassid,refobjid FROM pg_catalog.pg_depend
  UNION SELECT 'pg_catalog.pg_class'::regclass,ev_class,'pg_catalog.pg_rewrite'::regclass,oid FROM pg_catalog.pg_rewrite
  UNION SELECT 'pg_catalog.pg_proc'::regclass,c.oid,'pg_catalog.pg_proc'::regclass,p.oid FROM routines c JOIN routines p ON c.oid<>p.oid AND position(lower(p.proname) IN lower(c.prosrc))>0
   WHERE c.lanname IN ('sql','plpgsql') AND lower(c.prosrc) ~ ('(^|[^a-z0-9_])"?'||lower(p.proname)||'"?([^a-z0-9_]|$)')
 ),
 reach(classid,objid,depth,path) AS (
  SELECT 'pg_catalog.pg_proc'::regclass,t.oid,0,ARRAY['pg_catalog.pg_proc:'||t.oid::text] FROM targets t
  UNION ALL SELECT e.classid,e.objid,r.depth+1,r.path||(e.classid::text||':'||e.objid::text) FROM reach r JOIN edges e ON e.refclassid=r.classid AND e.refobjid=r.objid
   WHERE NOT (e.classid::text||':'||e.objid::text)=ANY(r.path)
 ),
 dependencies AS (
  SELECT classid,objid,min(depth) AS depth FROM reach WHERE NOT (classid='pg_catalog.pg_proc'::regclass AND objid IN (SELECT oid FROM targets)) GROUP BY classid,objid
 ),
 uncertain AS (
  SELECT oid,CASE WHEN lanname NOT IN ('sql','plpgsql') THEN 'opaque_routine' ELSE 'dynamic_sql_not_proven_safe' END AS reason FROM routines
  WHERE oid NOT IN (SELECT oid FROM targets) AND NOT trusted_crypto AND
   (lanname NOT IN ('sql','plpgsql') OR lower(prosrc) ~ '(^|[^a-z0-9_])(execute|to_regprocedure|to_regproc|dblink|query_to_xml|eval|format)[[:space:](]' OR lower(prosrc) LIKE '%::regproc%')
 )
SELECT (SELECT count(*) FROM dependencies),(SELECT count(*) FROM uncertain) INTO dependency_count,uncertain_count;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_prepared_statements) THEN RAISE EXCEPTION 'reconciliation_rollback_unassessed_prepared_sql' USING ERRCODE='2BP01'; END IF;
 IF dependency_count>0 THEN RAISE EXCEPTION 'reconciliation_rollback_dependency_detected' USING ERRCODE='2BP01'; END IF;
 IF uncertain_count>0 THEN RAISE EXCEPTION 'reconciliation_rollback_unassessed_dynamic_sql' USING ERRCODE='2BP01'; END IF;
END $rollback_guard$;
DROP FUNCTION public.read_operations_reconciliation(uuid,uuid,boolean,uuid,text,jsonb) RESTRICT;
DROP FUNCTION public.operations_reconciliation_prerequisites(uuid,uuid,text,jsonb) RESTRICT;
DROP FUNCTION public.operations_reconciliation_entity(uuid,text,uuid) RESTRICT;
DROP FUNCTION public.operations_reconciliation_receipt_valid(uuid,uuid,uuid,text,jsonb,jsonb) RESTRICT;
COMMIT;
