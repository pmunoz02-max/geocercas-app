-- Evolution 4B: proposed definitive installation, LOCAL ONLY. No retention execution.
BEGIN;
SET LOCAL lock_timeout='2s'; SET LOCAL statement_timeout='30s';
DO $pre$ BEGIN
 IF to_regclass('gps_ingestion_private.org_policy') IS NULL OR to_regclass('public.org_members') IS NULL
 OR to_regclass('public.v_billing_panel') IS NULL OR to_regclass('public.tracker_positions') IS NULL THEN
  RAISE EXCEPTION 'lifecycle_prerequisites_missing'; END IF;
 IF to_regclass('gps_ingestion_private.policy_versions') IS NOT NULL
 OR to_regprocedure('public.read_tracking_latest_preview(uuid,uuid,integer,uuid)') IS NOT NULL
 OR to_regclass('public.evolution4_tracking_latest_idx') IS NOT NULL THEN
  RAISE EXCEPTION 'lifecycle_installation_not_clean'; END IF;
 IF EXISTS(SELECT 1 FROM pg_indexes WHERE schemaname='public' AND tablename='tracker_positions' AND indexdef LIKE '%(org_id, user_id, recorded_at DESC, id DESC)%') THEN RAISE EXCEPTION 'equivalent_latest_index_requires_review';END IF;
 IF EXISTS(SELECT 1 FROM gps_ingestion_private.org_policy WHERE enabled) THEN
  RAISE EXCEPTION 'gps_3b_must_remain_disabled'; END IF;
END $pre$;
CREATE TABLE gps_ingestion_private.policy_versions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),plan_code text NOT NULL CHECK(plan_code IN('free','pro','enterprise','enterprise_100')),
 version integer NOT NULL CHECK(version>0),state text NOT NULL DEFAULT 'draft' CHECK(state IN('draft','approved','retired')),
 hot_days integer CHECK(hot_days BETWEEN 1 AND 36500),warm_days integer CHECK(warm_days BETWEEN 1 AND 36500),
 archive_after_days integer CHECK(archive_after_days BETWEEN 1 AND 36500),event_days integer CHECK(event_days BETWEEN 1 AND 36500),
 created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),approved_by uuid,approved_at timestamptz,
 UNIQUE(plan_code,version),CHECK(hot_days IS NULL OR warm_days IS NULL OR hot_days<=warm_days),
 CHECK(warm_days IS NULL OR archive_after_days IS NULL OR warm_days<=archive_after_days),
 CHECK((approved_by IS NULL)=(approved_at IS NULL)),CHECK(state='draft' OR approved_at IS NOT NULL));
ALTER TABLE gps_ingestion_private.org_policy
 ADD COLUMN lifecycle_policy_id uuid REFERENCES gps_ingestion_private.policy_versions(id),
 ADD COLUMN lifecycle_mode text NOT NULL DEFAULT 'disabled' CHECK(lifecycle_mode IN('disabled','preview')),
 ADD COLUMN lifecycle_revision bigint NOT NULL DEFAULT 1 CHECK(lifecycle_revision>0),
 ADD CONSTRAINT lifecycle_preview_requires_policy CHECK(lifecycle_mode='disabled' OR lifecycle_policy_id IS NOT NULL);
CREATE TABLE gps_ingestion_private.archive_manifests(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),org_id uuid NOT NULL REFERENCES public.organizations(id),
 operation_id uuid NOT NULL,revision bigint NOT NULL DEFAULT 1 CHECK(revision>0),format_version integer NOT NULL DEFAULT 1 CHECK(format_version=1),
 policy_id uuid NOT NULL REFERENCES gps_ingestion_private.policy_versions(id),
 state text NOT NULL DEFAULT 'planned' CHECK(state IN('planned','copied','verified','cancelled')),
 snapshot_at timestamptz NOT NULL,received_from timestamptz NOT NULL,received_to timestamptz NOT NULL,
 position_count bigint NOT NULL CHECK(position_count>=0),receipt_count bigint NOT NULL CHECK(receipt_count>=0),event_count bigint NOT NULL CHECK(event_count>=0),
 content_sha256 text CHECK(content_sha256 ~ '^[a-f0-9]{64}$'),private_object_key text,
 created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(org_id,operation_id),
 CHECK(received_from<received_to AND received_to<=snapshot_at),
 CHECK(private_object_key IS NULL OR (private_object_key LIKE org_id::text||'/%' AND private_object_key NOT LIKE '%..%' AND private_object_key NOT LIKE '%://%')),
 CHECK(state NOT IN('copied','verified') OR(content_sha256 IS NOT NULL AND private_object_key IS NOT NULL)));
ALTER TABLE gps_ingestion_private.policy_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE gps_ingestion_private.policy_versions FORCE ROW LEVEL SECURITY;
ALTER TABLE gps_ingestion_private.archive_manifests ENABLE ROW LEVEL SECURITY;
ALTER TABLE gps_ingestion_private.archive_manifests FORCE ROW LEVEL SECURITY;
REVOKE ALL ON gps_ingestion_private.policy_versions,gps_ingestion_private.archive_manifests FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION gps_ingestion_private.preserve_lifecycle_policy() RETURNS trigger
 LANGUAGE plpgsql SET search_path='' AS $body$ BEGIN
 IF OLD.state<>'draft' AND (NEW IS DISTINCT FROM OLD) THEN
  IF OLD.state='approved' AND NEW.state='retired' AND (to_jsonb(NEW)-'state')=(to_jsonb(OLD)-'state') THEN RETURN NEW; END IF;
  RAISE EXCEPTION 'approved_policy_immutable' USING ERRCODE='55000';
 END IF;
 RETURN NEW;
END $body$;
CREATE TRIGGER preserve_lifecycle_policy BEFORE UPDATE ON gps_ingestion_private.policy_versions
 FOR EACH ROW EXECUTE FUNCTION gps_ingestion_private.preserve_lifecycle_policy();
REVOKE ALL ON FUNCTION gps_ingestion_private.preserve_lifecycle_policy() FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION gps_ingestion_private.lifecycle_manager(p_org uuid,p_actor uuid) RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $guard$
 SELECT p_org IS NOT NULL AND p_actor IS NOT NULL
 AND EXISTS(SELECT 1 FROM public.organizations WHERE id=p_org AND active IS TRUE AND suspended IS FALSE)
 AND EXISTS(SELECT 1 FROM public.memberships WHERE org_id=p_org AND user_id=p_actor AND revoked_at IS NULL AND role::text IN('owner','admin'))
 AND EXISTS(SELECT 1 FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND is_active IS TRUE AND lower(role) IN('owner','admin'));
$guard$;
REVOKE ALL ON FUNCTION gps_ingestion_private.lifecycle_manager(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
CREATE INDEX evolution4_tracking_latest_idx ON public.tracker_positions(org_id,user_id,recorded_at DESC,id DESC);
COMMENT ON INDEX public.evolution4_tracking_latest_idx IS 'evolution_4b_owned_v1';
CREATE FUNCTION public.read_tracking_latest_preview(p_org uuid,p_actor uuid,p_limit integer DEFAULT 500,p_after_user uuid DEFAULT NULL)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET timezone='UTC' SET statement_timeout='10s' AS $read$
DECLARE items jsonb;more boolean;after_user uuid;
BEGIN
 IF NOT gps_ingestion_private.lifecycle_manager(p_org,p_actor) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 IF p_limit IS NULL OR p_limit<1 OR p_limit>500 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 WITH eligible AS MATERIALIZED(
  SELECT DISTINCT m.user_id FROM public.memberships m WHERE m.org_id=p_org AND m.revoked_at IS NULL AND m.role::text='tracker'
  AND (p_after_user IS NULL OR m.user_id>p_after_user)
 ),latest AS MATERIALIZED(
  SELECT point.* FROM eligible e CROSS JOIN LATERAL(
   SELECT p.id,p.org_id,p.user_id,p.personal_id,p.lat,p.lng,p.accuracy,p.speed,p.heading,p.battery,p.source,p.recorded_at,p.created_at
   FROM public.tracker_positions p WHERE p.org_id=p_org AND p.user_id=e.user_id AND p.recorded_at<=statement_timestamp() AND p.lat BETWEEN -90 AND 90 AND p.lng BETWEEN -180 AND 180 ORDER BY p.recorded_at DESC,p.id DESC LIMIT 1
  ) point ORDER BY point.user_id LIMIT p_limit+1
 ),page AS(SELECT * FROM latest ORDER BY user_id LIMIT p_limit)
 SELECT coalesce((SELECT jsonb_agg(to_jsonb(page) ORDER BY user_id) FROM page),'[]'::jsonb),
 (SELECT count(*)>p_limit FROM latest),(SELECT user_id FROM page ORDER BY user_id DESC LIMIT 1)
 INTO items,more,after_user;
 RETURN jsonb_build_object('schema_version',1,'kind','tracking_latest_page','org_id',p_org,'actor_id',p_actor,
 'items',items,'has_more',more,'next_user',CASE WHEN more THEN after_user ELSE NULL END,'snapshot_at',statement_timestamp());
END $read$;
CREATE FUNCTION public.read_tracking_lifecycle_preview(p_org uuid,p_actor uuid) RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET timezone='UTC' SET statement_timeout='10s' AS $read$
DECLARE plan text;config gps_ingestion_private.org_policy%ROWTYPE;policy gps_ingestion_private.policy_versions%ROWTYPE;configured boolean;
BEGIN
 IF NOT gps_ingestion_private.lifecycle_manager(p_org,p_actor) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 SELECT effective_plan_code INTO plan FROM public.v_billing_panel WHERE org_id=p_org;
 SELECT * INTO config FROM gps_ingestion_private.org_policy WHERE org_id=p_org;
 SELECT * INTO policy FROM gps_ingestion_private.policy_versions WHERE id=config.lifecycle_policy_id;
 configured:=coalesce(config.lifecycle_mode='preview' AND policy.state='approved' AND policy.plan_code=plan,false);
 RETURN jsonb_build_object('schema_version',1,'kind','tracking_lifecycle_preview','org_id',p_org,'actor_id',p_actor,
 'plan_code',plan,'configured',configured,'execution_enabled',false,'delete_enabled',false,'mode','preview_only',
 'policy',CASE WHEN configured THEN jsonb_build_object('id',policy.id,'version',policy.version,'hot_days',policy.hot_days,'warm_days',policy.warm_days,'archive_after_days',policy.archive_after_days,'event_days',policy.event_days) ELSE NULL END,
 'snapshot_at',statement_timestamp());
END $read$;
ALTER FUNCTION gps_ingestion_private.lifecycle_manager(uuid,uuid) OWNER TO postgres;
ALTER FUNCTION public.read_tracking_latest_preview(uuid,uuid,integer,uuid) OWNER TO postgres;
ALTER FUNCTION public.read_tracking_lifecycle_preview(uuid,uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.read_tracking_latest_preview(uuid,uuid,integer,uuid),public.read_tracking_lifecycle_preview(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_tracking_latest_preview(uuid,uuid,integer,uuid),public.read_tracking_lifecycle_preview(uuid,uuid) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
