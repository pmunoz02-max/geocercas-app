-- REVIEW ONLY. Preview mujwsfhkocsuuahlrssn. Read metadata only; grants no file access.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
CREATE INDEX operation_report_deliveries_sent_page_idx ON public.operation_report_deliveries(org_id,sender_id,assigned_at DESC,id DESC);
CREATE FUNCTION public.read_internal_report_deliveries(p_org uuid,p_actor uuid,p_mode text,p_id uuid DEFAULT NULL,p_before_at timestamptz DEFAULT NULL,p_before_id uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE d public.operation_report_deliveries%ROWTYPE;items jsonb:='[]'::jsonb;n integer:=0;more boolean:=false;last_at timestamptz;last_id uuid;a jsonb;
BEGIN
 PERFORM operation_report_templates_private.authorize(p_org,p_actor,false);
 IF p_mode IS NULL OR p_mode NOT IN ('inbox','sent','detail') OR (p_before_at IS NULL)<>(p_before_id IS NULL) OR (p_before_at IS NOT NULL AND NOT isfinite(p_before_at)) OR (p_mode='detail' AND (p_id IS NULL OR p_before_at IS NOT NULL)) OR (p_mode<>'detail' AND p_id IS NOT NULL) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 FOR d IN SELECT * FROM public.operation_report_deliveries v WHERE v.org_id=p_org
 AND ((p_mode='inbox' AND v.recipient_id=p_actor) OR (p_mode='sent' AND v.sender_id=p_actor) OR (p_mode='detail' AND v.id=p_id AND (v.sender_id=p_actor OR v.recipient_id=p_actor)))
 AND (p_before_at IS NULL OR (v.assigned_at,v.id)<(p_before_at,p_before_id)) ORDER BY v.assigned_at DESC,v.id DESC LIMIT 26 LOOP
  IF n=25 THEN more:=true;EXIT;END IF;
  SELECT operation_report_delivery_private.acknowledgement_json(x) INTO a FROM public.operation_report_delivery_acknowledgements x WHERE x.org_id=p_org AND x.delivery_id=d.id;
  items:=items||jsonb_build_array(jsonb_build_object('delivery',operation_report_delivery_private.delivery_json(d),'acknowledgement',a));n:=n+1;last_at:=d.assigned_at;last_id:=d.id;
 END LOOP;
 IF p_mode='detail' AND n=0 THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002';END IF;
 RETURN jsonb_build_object('schema_version',1,'kind','internal_report_delivery_list','org_id',p_org,'user_id',p_actor,'mode',p_mode,'id',p_id,'items',items,'has_more',more,'next_before_at',CASE WHEN more THEN to_char(last_at,'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') END,'next_before_id',CASE WHEN more THEN last_id END);
END $$;
CREATE FUNCTION public.read_internal_report_recipients(p_org uuid,p_actor uuid,p_after uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE r record;items jsonb:='[]'::jsonb;n integer:=0;more boolean:=false;last_id uuid;
BEGIN
 PERFORM operation_report_templates_private.authorize(p_org,p_actor,false);
 FOR r IN SELECT m.user_id FROM public.org_members m WHERE m.org_id=p_org AND m.is_active IS TRUE AND m.role IN ('owner','admin') AND (p_after IS NULL OR m.user_id>p_after)
 AND EXISTS(SELECT 1 FROM public.memberships x WHERE x.org_id=m.org_id AND x.user_id=m.user_id AND x.revoked_at IS NULL AND x.role::text IN ('owner','admin')) ORDER BY m.user_id LIMIT 26 LOOP
  IF n=25 THEN more:=true;EXIT;END IF;items:=items||jsonb_build_array(jsonb_build_object('user_id',r.user_id));n:=n+1;last_id:=r.user_id;
 END LOOP;
 RETURN jsonb_build_object('schema_version',1,'kind','internal_report_recipient_list','org_id',p_org,'user_id',p_actor,'items',items,'has_more',more,'next_after',CASE WHEN more THEN last_id END);
END $$;
REVOKE ALL ON FUNCTION public.read_internal_report_deliveries(uuid,uuid,text,uuid,timestamptz,uuid),public.read_internal_report_recipients(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.read_internal_report_deliveries(uuid,uuid,text,uuid,timestamptz,uuid),public.read_internal_report_recipients(uuid,uuid,uuid) TO service_role;
COMMIT;
