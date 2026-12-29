-- Approved five synthetic geofences, Preview mujwsfhkocsuuahlrssn only.
-- Maintenance performed by database operator; owner IDs are validated authorization
-- contexts, not a claim that those users initiated an HTTP session.
BEGIN ISOLATION LEVEL READ COMMITTED;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='20s';
SET LOCAL search_path='';
DO $repair$
DECLARE r record; g public.geofences%ROWTYPE; z public.geocercas%ROWTYPE;
before_row jsonb; after_row jsonb; protected_before jsonb; protected_after jsonb; n integer;
BEGIN
IF session_user NOT IN ('postgres','supabase_admin') OR current_user NOT IN ('postgres','supabase_admin') THEN RAISE EXCEPTION 'trusted_operator_required'; END IF;
IF public.read_geofence_write_contract()->>'authority_revision' IS DISTINCT FROM 'evolution-2d1-v1' OR (public.read_geofence_write_contract()->>'ready')::boolean IS DISTINCT FROM true THEN RAISE EXCEPTION 'contract_not_ready';END IF;
PERFORM geofence_write_private.require_writer('5b03d60f-b312-4cd0-b2bc-365a84237d79','63fff025-a7f8-4bbb-b1c0-436573ba8192');
PERFORM geofence_write_private.require_writer('ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a','e0075bde-e518-4898-aabe-c34ecc3deb29');
-- Lock exact canonical and legacy rows before the baseline.
PERFORM 1 FROM public.geofences WHERE id IN ('14e83ef7-37cc-402a-a1dc-0090a721ad23','2018c077-9df3-4e54-a313-425482eb04ec','c40ea0ce-0091-4113-88c4-ddaaa5d31696','e62e7026-8e37-46bd-b299-ee6d19f26431','4b658f8a-9176-4029-8d6e-fa09c6fc21e8') ORDER BY org_id,id FOR UPDATE;
PERFORM 1 FROM public.geocercas WHERE id IN ('fc575e8e-9126-4ac3-a4c3-19dde9dcd655','55bf08a1-cb47-4a78-a3fe-bb03484b0289','65e661a5-48a3-4e99-911c-dec45f969b41','6f4658d8-494e-452d-8458-34d669a66bed','a312146b-8258-4d6d-a644-0675eb3a507d') ORDER BY org_id,id FOR UPDATE;
PERFORM 1 FROM public.org_tenant_map WHERE org_id IN ('5b03d60f-b312-4cd0-b2bc-365a84237d79','ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a') ORDER BY org_id FOR SHARE;
SELECT jsonb_build_array(
(SELECT jsonb_agg(j ORDER BY j::text) FROM (SELECT to_jsonb(x) j FROM public.geofences x WHERE org_id IN ('5b03d60f-b312-4cd0-b2bc-365a84237d79','ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a')) q),
(SELECT jsonb_agg(j ORDER BY j::text) FROM (SELECT to_jsonb(x) j FROM public.geocerca_geofence_map x WHERE org_id IN ('5b03d60f-b312-4cd0-b2bc-365a84237d79','ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a')) q),
(SELECT jsonb_agg(j ORDER BY j::text) FROM (SELECT to_jsonb(x) j FROM public.operation_geofence_versions x WHERE org_id IN ('5b03d60f-b312-4cd0-b2bc-365a84237d79','ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a')) q),
(SELECT jsonb_agg(j ORDER BY j::text) FROM (SELECT to_jsonb(x) j FROM public.operation_geofence_reference_versions x WHERE org_id IN ('5b03d60f-b312-4cd0-b2bc-365a84237d79','ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a')) q),
(SELECT jsonb_agg(j ORDER BY j::text) FROM (SELECT to_jsonb(x) j FROM public.asignaciones x WHERE org_id IN ('5b03d60f-b312-4cd0-b2bc-365a84237d79','ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a')) q),
(SELECT jsonb_agg(j ORDER BY j::text) FROM (SELECT to_jsonb(x) j FROM public.tracker_assignments x WHERE org_id IN ('5b03d60f-b312-4cd0-b2bc-365a84237d79','ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a')) q),
(SELECT jsonb_agg(j ORDER BY j::text) FROM (SELECT to_jsonb(x) j FROM public.org_tenant_map x WHERE org_id IN ('5b03d60f-b312-4cd0-b2bc-365a84237d79','ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a')) q),
(SELECT jsonb_agg(j ORDER BY j::text) FROM (SELECT to_jsonb(x) j FROM public.geocercas x WHERE id NOT IN ('fc575e8e-9126-4ac3-a4c3-19dde9dcd655','55bf08a1-cb47-4a78-a3fe-bb03484b0289','65e661a5-48a3-4e99-911c-dec45f969b41','6f4658d8-494e-452d-8458-34d669a66bed','a312146b-8258-4d6d-a644-0675eb3a507d')) q),
(SELECT jsonb_agg(j ORDER BY j::text) FROM (SELECT to_jsonb(x)-ARRAY['over_limit','over_limit_reason','over_limit_checked_at','guarded_at'] j FROM public.org_billing x WHERE org_id IN ('5b03d60f-b312-4cd0-b2bc-365a84237d79','ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a')) q)
) INTO protected_before;
FOR r IN SELECT * FROM (VALUES ('5b03d60f-b312-4cd0-b2bc-365a84237d79'::uuid,'63fff025-a7f8-4bbb-b1c0-436573ba8192'::uuid,'14e83ef7-37cc-402a-a1dc-0090a721ad23'::uuid,'fc575e8e-9126-4ac3-a4c3-19dde9dcd655'::uuid,true,'ce23c9cadf6378d3c1346001c6d5abecfd03660c777c069551434c10229a6fbe','a7904ffdafb4f1ef931e88b05682166cbac24e081dd0d781310f245d995cada5'),
('5b03d60f-b312-4cd0-b2bc-365a84237d79'::uuid,'63fff025-a7f8-4bbb-b1c0-436573ba8192'::uuid,'2018c077-9df3-4e54-a313-425482eb04ec'::uuid,'55bf08a1-cb47-4a78-a3fe-bb03484b0289'::uuid,true,'8bd660b20af4bd6c9e74274fee772286f5def146c837af92b7587789ecf2a077','7ee872a772dc633e8c8a6b333b875093ca90d546d6231ac4e1dd96bfffe00083'),
('5b03d60f-b312-4cd0-b2bc-365a84237d79'::uuid,'63fff025-a7f8-4bbb-b1c0-436573ba8192'::uuid,'c40ea0ce-0091-4113-88c4-ddaaa5d31696'::uuid,'65e661a5-48a3-4e99-911c-dec45f969b41'::uuid,true,'e0347f6aaefa8ffe87e8f86f3d206f8759963cbc60de5602fe17d9fb7360f81b','4b136f6ac8499b7a2e0ec1e4614a1c2dd6f8dfe1d1d13d2299ae2dccccbc1334'),
('5b03d60f-b312-4cd0-b2bc-365a84237d79'::uuid,'63fff025-a7f8-4bbb-b1c0-436573ba8192'::uuid,'e62e7026-8e37-46bd-b299-ee6d19f26431'::uuid,'6f4658d8-494e-452d-8458-34d669a66bed'::uuid,false,'0d79e7ae4f860a39572d9adc827459502c5d9b07be7ec60c4594c1d7d408964b','b6eb98e4968a16e65459195c95e63e1cc0c1b28281c971520ab362d6f404f4e0'),
('ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a'::uuid,'e0075bde-e518-4898-aabe-c34ecc3deb29'::uuid,'4b658f8a-9176-4029-8d6e-fa09c6fc21e8'::uuid,'a312146b-8258-4d6d-a644-0675eb3a507d'::uuid,true,'74240aa826fe82acd07ec393ae9b98d5c0d9223a1f860881ab114c35a91cf496','817b0654c164132c1d3d0463fe461444f13256bb1a25f2274ae83c5b57ab1978')) AS t(org,actor,canonical,legacy,wanted,g_hash,z_hash) ORDER BY org,canonical LOOP
SELECT * INTO STRICT g FROM public.geofences WHERE id=r.canonical AND org_id=r.org;
SELECT * INTO STRICT z FROM public.geocercas WHERE id=r.legacy AND org_id=r.org;
IF g.source_geocerca_id IS DISTINCT FROM r.legacy OR g.active IS DISTINCT FROM r.wanted
OR z.is_deleted IS DISTINCT FROM false OR z.active IS DISTINCT FROM true OR z.activa IS DISTINCT FROM true OR z.activo IS DISTINCT FROM false
OR (SELECT count(*) FROM public.geofences WHERE source_geocerca_id=r.legacy)<>1
OR NOT EXISTS(SELECT 1 FROM public.org_tenant_map WHERE org_id=r.org AND tenant_id=z.tenant_id)
OR encode(sha256(convert_to(to_jsonb(g)::text,'UTF8')),'hex')<>r.g_hash
OR encode(sha256(convert_to(to_jsonb(z)::text,'UTF8')),'hex')<>r.z_hash
THEN RAISE EXCEPTION 'before_image_or_identity_changed'; END IF;
before_row:=to_jsonb(z);
INSERT INTO geofence_write_private.canonical_scope(transaction_id,backend_pid,org_id,actor_id,canonical_id,legacy_id,phase)
VALUES(pg_current_xact_id(),pg_backend_pid(),r.org,r.actor,r.canonical,r.legacy,'projection');
UPDATE public.geocercas SET active=r.wanted,activa=r.wanted,activo=r.wanted,updated_by=r.actor,updated_at=clock_timestamp()
WHERE id=r.legacy AND org_id=r.org;
GET DIAGNOSTICS n=ROW_COUNT;
IF n<>1 THEN RAISE EXCEPTION 'expected_one_row';END IF;
SELECT to_jsonb(x) INTO STRICT after_row FROM public.geocercas x WHERE id=r.legacy AND org_id=r.org;
IF after_row-ARRAY['active','activa','activo','updated_by','updated_at'] IS DISTINCT FROM before_row-ARRAY['active','activa','activo','updated_by','updated_at']
OR (after_row->>'active')::boolean IS DISTINCT FROM r.wanted OR (after_row->>'activa')::boolean IS DISTINCT FROM r.wanted OR (after_row->>'activo')::boolean IS DISTINCT FROM r.wanted
THEN RAISE EXCEPTION 'unexpected_legacy_change';END IF;
DELETE FROM geofence_write_private.canonical_scope WHERE transaction_id=pg_current_xact_id() AND backend_pid=pg_backend_pid() AND org_id=r.org AND actor_id=r.actor AND canonical_id=r.canonical AND legacy_id=r.legacy;
END LOOP;
SELECT jsonb_build_array(
(SELECT jsonb_agg(j ORDER BY j::text) FROM (SELECT to_jsonb(x) j FROM public.geofences x WHERE org_id IN ('5b03d60f-b312-4cd0-b2bc-365a84237d79','ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a')) q),
(SELECT jsonb_agg(j ORDER BY j::text) FROM (SELECT to_jsonb(x) j FROM public.geocerca_geofence_map x WHERE org_id IN ('5b03d60f-b312-4cd0-b2bc-365a84237d79','ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a')) q),
(SELECT jsonb_agg(j ORDER BY j::text) FROM (SELECT to_jsonb(x) j FROM public.operation_geofence_versions x WHERE org_id IN ('5b03d60f-b312-4cd0-b2bc-365a84237d79','ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a')) q),
(SELECT jsonb_agg(j ORDER BY j::text) FROM (SELECT to_jsonb(x) j FROM public.operation_geofence_reference_versions x WHERE org_id IN ('5b03d60f-b312-4cd0-b2bc-365a84237d79','ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a')) q),
(SELECT jsonb_agg(j ORDER BY j::text) FROM (SELECT to_jsonb(x) j FROM public.asignaciones x WHERE org_id IN ('5b03d60f-b312-4cd0-b2bc-365a84237d79','ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a')) q),
(SELECT jsonb_agg(j ORDER BY j::text) FROM (SELECT to_jsonb(x) j FROM public.tracker_assignments x WHERE org_id IN ('5b03d60f-b312-4cd0-b2bc-365a84237d79','ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a')) q),
(SELECT jsonb_agg(j ORDER BY j::text) FROM (SELECT to_jsonb(x) j FROM public.org_tenant_map x WHERE org_id IN ('5b03d60f-b312-4cd0-b2bc-365a84237d79','ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a')) q),
(SELECT jsonb_agg(j ORDER BY j::text) FROM (SELECT to_jsonb(x) j FROM public.geocercas x WHERE id NOT IN ('fc575e8e-9126-4ac3-a4c3-19dde9dcd655','55bf08a1-cb47-4a78-a3fe-bb03484b0289','65e661a5-48a3-4e99-911c-dec45f969b41','6f4658d8-494e-452d-8458-34d669a66bed','a312146b-8258-4d6d-a644-0675eb3a507d')) q),
(SELECT jsonb_agg(j ORDER BY j::text) FROM (SELECT to_jsonb(x)-ARRAY['over_limit','over_limit_reason','over_limit_checked_at','guarded_at'] j FROM public.org_billing x WHERE org_id IN ('5b03d60f-b312-4cd0-b2bc-365a84237d79','ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a')) q)
) INTO protected_after;
IF protected_before IS DISTINCT FROM protected_after THEN RAISE EXCEPTION 'protected_data_changed';END IF;
DELETE FROM geofence_write_private.write_scope WHERE transaction_id=pg_current_xact_id() AND backend_pid=pg_backend_pid() AND org_id IN ('5b03d60f-b312-4cd0-b2bc-365a84237d79','ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a');
END $repair$;
SELECT 'five_legacy_projections_aligned' result,clock_timestamp() utc,public.read_geofence_write_contract() contract;
COMMIT;