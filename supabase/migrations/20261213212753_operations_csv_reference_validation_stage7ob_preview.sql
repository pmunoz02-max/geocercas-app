-- REVIEW ONLY. Exclusively Preview mujwsfhkocsuuahlrssn. No import or business writes.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
CREATE FUNCTION public.validate_operation_csv_references(p_org uuid,p_actor uuid,p_source_sha256 text,p_rows jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE x jsonb;r record;n integer:=0;items jsonb:='[]'::jsonb;errors jsonb;valid_count integer:=0;digits integer;
BEGIN
 PERFORM operation_report_templates_private.authorize(p_org,p_actor,false);
 PERFORM 1 FROM public.org_operations_settings WHERE org_id=p_org AND enabled IS TRUE FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'module_disabled' USING ERRCODE='42501';END IF;
 IF p_source_sha256 IS NULL OR p_source_sha256 !~ '^[0-9a-f]{64}$' OR jsonb_typeof(p_rows) IS DISTINCT FROM 'array' OR jsonb_array_length(p_rows) NOT BETWEEN 1 AND 500 OR octet_length(p_rows::text)>120000 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 FOR x IN SELECT value FROM jsonb_array_elements(p_rows) LOOP
  n:=n+1;
  IF jsonb_typeof(x) IS DISTINCT FROM 'object' OR NOT x ?& ARRAY['record','order_id','unit_id','quantity'] OR x-ARRAY['record','order_id','unit_id','quantity']<>'{}'::jsonb OR x->'record' IS DISTINCT FROM to_jsonb(n) OR jsonb_typeof(x->'order_id') IS DISTINCT FROM 'string' OR jsonb_typeof(x->'unit_id') IS DISTINCT FROM 'string' OR jsonb_typeof(x->'quantity') IS DISTINCT FROM 'string' OR NOT (x->>'order_id' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$') OR NOT (x->>'unit_id' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$') OR NOT (x->>'quantity' ~ '^(0|[1-9][0-9]{0,11})([.][0-9]{1,6})?$') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
  IF (x->>'quantity')::numeric<=0 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 END LOOP;
 -- One source SELECT/snapshot for every requested row; no per-row live lookups or partial pages.
 FOR r IN SELECT j.value AS request,o.id AS order_found,o.version,o.status,o.unit_id AS expected_unit,u.id AS unit_found,u.decimal_places,u.active
 FROM jsonb_array_elements(p_rows) WITH ORDINALITY j(value,ordinal)
 LEFT JOIN public.work_orders o ON o.org_id=p_org AND o.id=(j.value->>'order_id')::uuid
 LEFT JOIN public.operation_units u ON u.org_id=p_org AND u.id=(j.value->>'unit_id')::uuid
 ORDER BY j.ordinal LOOP
  errors:='[]'::jsonb;
  IF r.order_found IS NULL THEN errors:=errors||'"order_unavailable"'::jsonb;
  ELSE
   IF r.status NOT IN ('ready','in_progress') THEN errors:=errors||'"order_not_open"'::jsonb;END IF;
   IF r.expected_unit<>(r.request->>'unit_id')::uuid THEN errors:=errors||'"unit_mismatch"'::jsonb;END IF;
  END IF;
  IF r.unit_found IS NULL THEN errors:=errors||'"unit_unavailable"'::jsonb;
  ELSE
   IF r.active IS NOT TRUE THEN errors:=errors||'"unit_inactive"'::jsonb;END IF;
   digits:=length(rtrim(split_part(r.request->>'quantity','.',2),'0'));
   IF digits>r.decimal_places THEN errors:=errors||'"unit_precision"'::jsonb;END IF;
  END IF;
  IF errors='[]'::jsonb THEN valid_count:=valid_count+1;END IF;
  items:=items||jsonb_build_array(r.request||jsonb_build_object('order',CASE WHEN r.order_found IS NOT NULL THEN jsonb_build_object('version',r.version::text,'status',r.status,'unit_id',r.expected_unit) END,'unit',CASE WHEN r.unit_found IS NOT NULL THEN jsonb_build_object('decimal_places',r.decimal_places,'active',r.active) END,'errors',errors));
 END LOOP;
 RETURN jsonb_build_object('schema_version',1,'kind','operation_csv_reference_validation','org_id',p_org,'user_id',p_actor,'source_sha256',p_source_sha256,'checked_at',to_char(clock_timestamp(),'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'imported',false,'valid',valid_count,'invalid',n-valid_count,'rows',items);
END $$;
REVOKE ALL ON FUNCTION public.validate_operation_csv_references(uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.validate_operation_csv_references(uuid,uuid,text,jsonb) TO service_role;
COMMIT;
