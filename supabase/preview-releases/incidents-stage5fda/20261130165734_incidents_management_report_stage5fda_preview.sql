-- PROPOSAL ONLY: explicit authorization required for Preview mujwsfhkocsuuahlrssn.
-- 5F-D-A: read-only batch report. No backfill or mutation of incident/management data.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='20s';
CREATE INDEX incidents_management_report_cursor_idx ON public.incidents(org_id,received_at DESC,id DESC);
CREATE FUNCTION public.read_incident_management_report(p_org uuid,p_actor uuid,p_before timestamptz DEFAULT NULL,p_before_id uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE rows jsonb; more boolean; last_item jsonb;
BEGIN
 -- Trusted API must verify the session first. Managers only; assignment never grants reporting access.
 PERFORM incident_triage_private.authorize_manager(p_org,p_actor,false);
 IF (p_before IS NULL)<>(p_before_id IS NULL) OR (p_before IS NOT NULL AND NOT isfinite(p_before))
 THEN RAISE EXCEPTION 'invalid_cursor' USING ERRCODE='22023'; END IF;
 WITH candidates AS MATERIALIZED (
  SELECT * FROM public.incidents WHERE org_id=p_org AND (p_before IS NULL OR (received_at,id)<(p_before,p_before_id))
  ORDER BY received_at DESC,id DESC LIMIT 101
 ), visible AS (
  SELECT * FROM candidates ORDER BY received_at DESC,id DESC LIMIT 100
 )
 SELECT coalesce(jsonb_agg(to_jsonb(i)||jsonb_build_object(
  'catalog_selection',CASE WHEN c.incident_id IS NULL THEN NULL ELSE jsonb_build_object('category',c.category_snapshot,'subcategory',c.subcategory_snapshot,'received_at',c.received_at) END,
  'management',CASE WHEN t.incident_id IS NOT NULL THEN to_jsonb(t) ELSE jsonb_build_object(
   'org_id',i.org_id,'incident_id',i.id,'priority','unassigned','responsible_id',NULL,'responsible_snapshot',NULL,'version',0,'updated_by',NULL,'updated_at',NULL) END
  ) ORDER BY i.received_at DESC,i.id DESC),'[]'::jsonb), (SELECT count(*)>100 FROM candidates)
 INTO rows,more FROM visible i
 LEFT JOIN public.incident_catalog_selections c ON c.org_id=i.org_id AND c.incident_id=i.id
 LEFT JOIN public.incident_triage t ON t.org_id=i.org_id AND t.incident_id=i.id;
 last_item:=rows->-1;
 RETURN jsonb_build_object('schema_version',1,'kind','incident_management_report','org_id',p_org,'user_id',p_actor,
  'items',rows,'has_more',more,'next',CASE WHEN more THEN jsonb_build_object('before',last_item->>'received_at','before_id',last_item->>'id') ELSE NULL END,
  'generated_at',clock_timestamp(),'enabled',coalesce((SELECT enabled FROM public.org_incident_settings WHERE org_id=p_org),false),'manager',true);
END $$;
REVOKE ALL ON FUNCTION public.read_incident_management_report(uuid,uuid,timestamptz,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_incident_management_report(uuid,uuid,timestamptz,uuid) TO service_role;
COMMENT ON FUNCTION public.read_incident_management_report(uuid,uuid,timestamptz,uuid) IS '5F-D-A Preview: manager-only bounded page of current incidents, immutable catalog labels and current management state. No audit-history join or personal-directory lookup. Multiple pages are live reads, not a historical point-in-time snapshot.';
COMMIT;
