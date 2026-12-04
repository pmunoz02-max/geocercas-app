-- REVIEW ONLY. Preview mujwsfhkocsuuahlrssn. Own published plans, no new writes.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
CREATE FUNCTION public.list_shift_capture_plans(p_org uuid,p_actor uuid,p_cursor uuid DEFAULT NULL,p_runtime_hash text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE items jsonb;more boolean;enabled boolean;
BEGIN
 PERFORM operation_shifts_private.capture_authorize(p_org,p_actor,p_runtime_hash,false);
 SELECT coalesce(s.enabled,false) INTO enabled FROM public.org_operations_settings s WHERE s.org_id=p_org;
 SELECT coalesce(jsonb_agg(doc ORDER BY id),'[]'::jsonb),count(*)>100 INTO items,more FROM (
  SELECT s.id,jsonb_build_object('id',s.id,'org_id',s.org_id,'title',s.title,'version',s.version,'time_zone',s.time_zone,'planned_start',s.planned_start,'planned_end',s.planned_end) doc
  FROM public.operation_shift_plans s JOIN public.personal pe ON pe.org_id=s.org_id AND pe.id=s.personal_id
  WHERE s.org_id=p_org AND s.status='published' AND pe.user_id=p_actor AND pe.vigente IS TRUE AND pe.is_deleted IS FALSE
  AND s.published_context->>'capture_user_id'=p_actor::text AND (p_cursor IS NULL OR s.id>p_cursor)
  AND (pe.fecha_inicio IS NULL OR pe.fecha_inicio<=(s.planned_start AT TIME ZONE s.time_zone)::date)
  AND (pe.fecha_fin IS NULL OR pe.fecha_fin>=((s.planned_end-interval '1 microsecond') AT TIME ZONE s.time_zone)::date)
  AND (s.work_order_id IS NULL OR EXISTS(SELECT 1 FROM public.work_orders w JOIN public.work_order_participants pp ON pp.org_id=w.org_id AND pp.work_order_id=w.id WHERE w.org_id=p_org AND w.id=s.work_order_id AND w.status IN ('ready','in_progress','paused') AND pp.personal_id=s.personal_id AND pp.active IS TRUE))
  ORDER BY s.id LIMIT 101
 ) q;
 IF more THEN items:=items-100; END IF;
 RETURN jsonb_build_object('schema_version',1,'kind','own_shift_capture_plans','org_id',p_org,'actor_id',p_actor,
  'enabled',coalesce(enabled,false),'items',items,'has_more',more,'next_cursor',CASE WHEN more THEN items->99->>'id' ELSE NULL END);
END $$;
REVOKE ALL ON FUNCTION public.list_shift_capture_plans(uuid,uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.list_shift_capture_plans(uuid,uuid,uuid,text) TO service_role;
NOTIFY pgrst,'reload schema';COMMIT;
