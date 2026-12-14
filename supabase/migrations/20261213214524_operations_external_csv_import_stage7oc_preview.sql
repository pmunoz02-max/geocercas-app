-- REVIEW ONLY. Preview mujwsfhkocsuuahlrssn. External declarations only, never operational progress.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
CREATE SCHEMA operation_csv_import_private;
REVOKE ALL ON SCHEMA operation_csv_import_private FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE public.operation_csv_import_batches(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
 operation_id uuid NOT NULL,actor_id uuid NOT NULL,source_code text NOT NULL CHECK(source_code~'^[a-z][a-z0-9_]{0,39}$'),
 source_sha256 text NOT NULL CHECK(source_sha256~'^[a-f0-9]{64}$'),request_sha256 text NOT NULL CHECK(request_sha256~'^[a-f0-9]{64}$'),
 request_plan jsonb NOT NULL CHECK(jsonb_typeof(request_plan)='object' AND octet_length(request_plan::text)<=1000000),
 row_count integer NOT NULL CHECK(row_count BETWEEN 1 AND 500),received_at timestamptz NOT NULL CHECK(isfinite(received_at)),
 UNIQUE(org_id,id),UNIQUE(org_id,id,source_code),UNIQUE(org_id,operation_id),UNIQUE(org_id,source_code,source_sha256),
 FOREIGN KEY(org_id,actor_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT
);
CREATE INDEX operation_csv_import_time_idx ON public.operation_csv_import_batches(org_id,received_at DESC,id DESC);
CREATE INDEX operation_csv_import_actor_idx ON public.operation_csv_import_batches(org_id,actor_id);
CREATE TABLE public.operation_external_declarations(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),org_id uuid NOT NULL,batch_id uuid NOT NULL,source_code text NOT NULL,
 record_no integer NOT NULL CHECK(record_no BETWEEN 1 AND 500),external_id text NOT NULL CHECK(external_id~'^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$'),
 order_id uuid NOT NULL,unit_id uuid NOT NULL,quantity_text text NOT NULL CHECK(quantity_text~'^(0|[1-9][0-9]{0,11})([.][0-9]{1,6})?$'),
 declared_quantity numeric(18,6) NOT NULL CHECK(declared_quantity>0 AND declared_quantity=quantity_text::numeric),
 captured_at timestamptz NOT NULL CHECK(isfinite(captured_at)),note text NOT NULL CHECK(length(note)<=1000 AND note !~ '[\x01-\x09\x0b\x0c\x0e-\x1f\x7f]'),
 order_version bigint NOT NULL CHECK(order_version>0),unit_decimal_places smallint NOT NULL CHECK(unit_decimal_places BETWEEN 0 AND 6),
 UNIQUE(org_id,id),UNIQUE(org_id,source_code,external_id),UNIQUE(org_id,batch_id,record_no),
 FOREIGN KEY(org_id,batch_id,source_code) REFERENCES public.operation_csv_import_batches(org_id,id,source_code) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,order_id) REFERENCES public.work_orders(org_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,unit_id) REFERENCES public.operation_units(org_id,id) ON DELETE RESTRICT
);
CREATE INDEX operation_external_decl_order_idx ON public.operation_external_declarations(org_id,order_id);
CREATE INDEX operation_external_decl_unit_idx ON public.operation_external_declarations(org_id,unit_id);
ALTER TABLE public.operation_csv_import_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operation_external_declarations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operation_csv_import_batches,public.operation_external_declarations FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION operation_csv_import_private.freeze() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'immutable_external_import' USING ERRCODE='55000';END $$;
CREATE TRIGGER csv_batch_freeze BEFORE UPDATE OR DELETE ON public.operation_csv_import_batches FOR EACH ROW EXECUTE FUNCTION operation_csv_import_private.freeze();
CREATE TRIGGER csv_batch_freeze_truncate BEFORE TRUNCATE ON public.operation_csv_import_batches FOR EACH STATEMENT EXECUTE FUNCTION operation_csv_import_private.freeze();
CREATE TRIGGER csv_decl_freeze BEFORE UPDATE OR DELETE ON public.operation_external_declarations FOR EACH ROW EXECUTE FUNCTION operation_csv_import_private.freeze();
CREATE TRIGGER csv_decl_freeze_truncate BEFORE TRUNCATE ON public.operation_external_declarations FOR EACH STATEMENT EXECUTE FUNCTION operation_csv_import_private.freeze();
CREATE FUNCTION operation_csv_import_private.batch_json(b public.operation_csv_import_batches) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
 SELECT jsonb_build_object('id',b.id,'org_id',b.org_id,'operation_id',b.operation_id,'actor_id',b.actor_id,'source_code',b.source_code,'source_sha256',b.source_sha256,'request_sha256',b.request_sha256,'row_count',b.row_count,'received_at',to_char(b.received_at,'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'destination','external_declarations')
$$;
CREATE FUNCTION operation_csv_import_private.receipt(b public.operation_csv_import_batches) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
 SELECT jsonb_build_object('schema_version',1,'kind','external_csv_import_receipt','org_id',b.org_id,'actor_id',b.actor_id,'batch',operation_csv_import_private.batch_json(b),'rows',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',d.id,'record',d.record_no,'external_id',d.external_id,'order_id',d.order_id,'unit_id',d.unit_id,'quantity',d.quantity_text,'captured_at',to_char(d.captured_at,'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'note',d.note,'order_version',d.order_version::text,'unit_decimal_places',d.unit_decimal_places) ORDER BY d.record_no),'[]'::jsonb) FROM public.operation_external_declarations d WHERE d.org_id=b.org_id AND d.batch_id=b.id))
$$;
CREATE FUNCTION public.import_operation_external_csv(p_org uuid,p_actor uuid,p_operation uuid,p_plan jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE b public.operation_csv_import_batches%ROWTYPE;x jsonb;n integer:=0;ids text[]:='{}';validation jsonb;refs jsonb;
BEGIN
 -- Match the existing Operations writer lock order before organization/source row locks.
 IF NOT pg_catalog.pg_try_advisory_xact_lock(pg_catalog.hashtextextended('operations:'||p_org::text,0)) THEN RAISE EXCEPTION 'retry_later' USING ERRCODE='55P03';END IF;
 PERFORM operation_report_templates_private.authorize(p_org,p_actor,true);
 IF p_operation IS NULL OR jsonb_typeof(p_plan) IS DISTINCT FROM 'object' OR octet_length(p_plan::text)>1000000 OR NOT p_plan ?& ARRAY['schema_version','destination','source_code','source_sha256','rows'] OR p_plan-ARRAY['schema_version','destination','source_code','source_sha256','rows']<>'{}'::jsonb OR p_plan->'schema_version'<>'1'::jsonb OR p_plan->>'destination' IS DISTINCT FROM 'external_declarations' OR jsonb_typeof(p_plan->'source_code') IS DISTINCT FROM 'string' OR NOT(p_plan->>'source_code'~'^[a-z][a-z0-9_]{0,39}$') OR jsonb_typeof(p_plan->'source_sha256') IS DISTINCT FROM 'string' OR NOT(p_plan->>'source_sha256'~'^[0-9a-f]{64}$') OR jsonb_typeof(p_plan->'rows') IS DISTINCT FROM 'array' OR jsonb_array_length(p_plan->'rows') NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 FOR x IN SELECT value FROM jsonb_array_elements(p_plan->'rows') LOOP
  n:=n+1;
  IF jsonb_typeof(x) IS DISTINCT FROM 'object' OR NOT x ?& ARRAY['record','external_id','order_id','unit_id','quantity','captured_at','note','expected_order_version','expected_unit_decimals'] OR x-ARRAY['record','external_id','order_id','unit_id','quantity','captured_at','note','expected_order_version','expected_unit_decimals']<>'{}'::jsonb OR x->'record' IS DISTINCT FROM to_jsonb(n) OR jsonb_typeof(x->'external_id') IS DISTINCT FROM 'string' OR NOT(x->>'external_id'~'^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$') OR (x->>'external_id')=ANY(ids) OR jsonb_typeof(x->'order_id') IS DISTINCT FROM 'string' OR NOT(x->>'order_id'~'^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$') OR jsonb_typeof(x->'unit_id') IS DISTINCT FROM 'string' OR NOT(x->>'unit_id'~'^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$') OR jsonb_typeof(x->'quantity') IS DISTINCT FROM 'string' OR NOT(x->>'quantity'~'^(0|[1-9][0-9]{0,11})([.][0-9]{1,6})?$') OR jsonb_typeof(x->'expected_order_version') IS DISTINCT FROM 'string' OR NOT(x->>'expected_order_version'~'^[1-9][0-9]{0,17}$') OR jsonb_typeof(x->'expected_unit_decimals') IS DISTINCT FROM 'number' OR NOT(x->>'expected_unit_decimals'~'^[0-6]$') OR jsonb_typeof(x->'captured_at') IS DISTINCT FROM 'string' OR NOT(x->>'captured_at'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}[.][0-9]{6}Z$') OR jsonb_typeof(x->'note') IS DISTINCT FROM 'string' OR length(x->>'note')>1000 OR x->>'note'~'[\x01-\x09\x0b\x0c\x0e-\x1f\x7f]' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
  IF (x->>'quantity')::numeric<=0 OR NOT isfinite((x->>'captured_at')::timestamptz) OR to_char((x->>'captured_at')::timestamptz,'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')<>x->>'captured_at' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
  ids:=array_append(ids,x->>'external_id');
 END LOOP;
 SELECT * INTO b FROM public.operation_csv_import_batches WHERE org_id=p_org AND operation_id=p_operation;
 IF FOUND THEN
  IF b.actor_id<>p_actor OR b.request_plan<>p_plan THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409';END IF;
  RETURN operation_csv_import_private.receipt(b);
 END IF;
 IF EXISTS(SELECT 1 FROM public.operation_csv_import_batches WHERE org_id=p_org AND source_code=p_plan->>'source_code' AND source_sha256=p_plan->>'source_sha256') THEN RAISE EXCEPTION 'file_already_imported' USING ERRCODE='PT409';END IF;
 IF EXISTS(SELECT 1 FROM public.operation_external_declarations WHERE org_id=p_org AND source_code=p_plan->>'source_code' AND external_id=ANY(ids)) THEN RAISE EXCEPTION 'external_id_exists' USING ERRCODE='PT409';END IF;
 PERFORM 1 FROM public.org_operations_settings WHERE org_id=p_org AND enabled IS TRUE FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'module_disabled' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM public.work_orders WHERE org_id=p_org AND id IN(SELECT (value->>'order_id')::uuid FROM jsonb_array_elements(p_plan->'rows')) ORDER BY id FOR SHARE;
 PERFORM 1 FROM public.operation_units WHERE org_id=p_org AND id IN(SELECT (value->>'unit_id')::uuid FROM jsonb_array_elements(p_plan->'rows')) ORDER BY id FOR SHARE;
 SELECT jsonb_agg(jsonb_build_object('record',v->'record','order_id',v->'order_id','unit_id',v->'unit_id','quantity',v->'quantity') ORDER BY (v->>'record')::integer) INTO refs FROM jsonb_array_elements(p_plan->'rows') v;
 validation:=public.validate_operation_csv_references(p_org,p_actor,p_plan->>'source_sha256',refs);
 IF validation->>'invalid'<>'0' THEN RAISE EXCEPTION 'reference_conflict' USING ERRCODE='PT409';END IF;
 FOR x IN SELECT value FROM jsonb_array_elements(p_plan->'rows') LOOP
  IF validation->'rows'->((x->>'record')::integer-1)->'order'->>'version'<>x->>'expected_order_version' OR validation->'rows'->((x->>'record')::integer-1)->'unit'->>'decimal_places'<>x->>'expected_unit_decimals' THEN RAISE EXCEPTION 'reference_conflict' USING ERRCODE='PT409';END IF;
 END LOOP;
 INSERT INTO public.operation_csv_import_batches(org_id,operation_id,actor_id,source_code,source_sha256,request_sha256,request_plan,row_count,received_at)
 VALUES(p_org,p_operation,p_actor,p_plan->>'source_code',p_plan->>'source_sha256',encode(extensions.digest(convert_to(jsonb_build_object('org_id',p_org,'actor_id',p_actor,'plan',p_plan)::text,'UTF8'),'sha256'),'hex'),p_plan,n,clock_timestamp()) RETURNING * INTO b;
 INSERT INTO public.operation_external_declarations(org_id,batch_id,source_code,record_no,external_id,order_id,unit_id,quantity_text,declared_quantity,captured_at,note,order_version,unit_decimal_places)
 SELECT p_org,b.id,b.source_code,(v->>'record')::integer,v->>'external_id',(v->>'order_id')::uuid,(v->>'unit_id')::uuid,v->>'quantity',(v->>'quantity')::numeric,(v->>'captured_at')::timestamptz,v->>'note',(v->>'expected_order_version')::bigint,(v->>'expected_unit_decimals')::smallint FROM jsonb_array_elements(p_plan->'rows') v;
 RETURN operation_csv_import_private.receipt(b);
END $$;
CREATE FUNCTION public.read_operation_csv_imports(p_org uuid,p_actor uuid,p_mode text,p_id uuid DEFAULT NULL,p_before_at timestamptz DEFAULT NULL,p_before_id uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE b public.operation_csv_import_batches%ROWTYPE;items jsonb:='[]';n integer:=0;more boolean:=false;last_at timestamptz;last_id uuid;
BEGIN
 PERFORM operation_report_templates_private.authorize(p_org,p_actor,false);
 IF p_mode IS NULL OR p_mode NOT IN ('list','detail','operation') OR (p_before_at IS NULL)<>(p_before_id IS NULL) OR (p_before_at IS NOT NULL AND NOT isfinite(p_before_at)) OR (p_mode='list' AND p_id IS NOT NULL) OR (p_mode<>'list' AND (p_id IS NULL OR p_before_at IS NOT NULL)) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 IF p_mode<>'list' THEN
  SELECT * INTO b FROM public.operation_csv_import_batches WHERE org_id=p_org AND ((p_mode='detail' AND id=p_id) OR (p_mode='operation' AND operation_id=p_id AND actor_id=p_actor));
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002';END IF;
  RETURN CASE WHEN p_mode='operation' THEN operation_csv_import_private.receipt(b) ELSE jsonb_build_object('schema_version',1,'kind','external_csv_import_detail','org_id',p_org,'user_id',p_actor,'receipt',operation_csv_import_private.receipt(b)) END;
 END IF;
 FOR b IN SELECT * FROM public.operation_csv_import_batches WHERE org_id=p_org AND (p_before_at IS NULL OR (received_at,id)<(p_before_at,p_before_id)) ORDER BY received_at DESC,id DESC LIMIT 26 LOOP
  IF n=25 THEN more:=true;EXIT;END IF;items:=items||jsonb_build_array(operation_csv_import_private.batch_json(b));n:=n+1;last_at:=b.received_at;last_id:=b.id;
 END LOOP;
 RETURN jsonb_build_object('schema_version',1,'kind','external_csv_import_list','org_id',p_org,'user_id',p_actor,'items',items,'has_more',more,'next_before_at',CASE WHEN more THEN to_char(last_at,'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') END,'next_before_id',CASE WHEN more THEN last_id END);
END $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA operation_csv_import_private FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.import_operation_external_csv(uuid,uuid,uuid,jsonb),public.read_operation_csv_imports(uuid,uuid,text,uuid,timestamptz,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.import_operation_external_csv(uuid,uuid,uuid,jsonb),public.read_operation_csv_imports(uuid,uuid,text,uuid,timestamptz,uuid) TO service_role;
COMMIT;
