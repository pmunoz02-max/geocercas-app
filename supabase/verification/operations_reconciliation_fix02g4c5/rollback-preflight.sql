-- PREVIEW maintenance-only structural inspection. No business rows or routine execution.
BEGIN TRANSACTION READ ONLY;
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
SELECT 'dependency' AS classification,pg_describe_object(classid,objid,0) AS object_identity,depth,NULL::text AS reason FROM dependencies
UNION ALL SELECT 'unassessed',oid::regprocedure::text,NULL,reason FROM uncertain;
ROLLBACK;
