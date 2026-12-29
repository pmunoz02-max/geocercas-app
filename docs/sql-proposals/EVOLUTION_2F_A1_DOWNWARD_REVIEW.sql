-- PROPUESTA EXACTA; NO EJECUTADA. Solo Preview mujwsfhkocsuuahlrssn.
-- Operador PostgreSQL de confianza; nunca desde un navegador/cliente anon.
-- Antes de una futura ejecucion aprobada, en la MISMA conexion:
-- SET geofield.approved_actor_id = 'UUID_DEL_ACTOR_AUTENTICADO_Y_APROBADO';
-- SET geofield.approved_2f_a1 = 'yes';
-- Los parametros no conceden permisos: require_writer verifica actor/org/rol.
BEGIN ISOLATION LEVEL READ COMMITTED;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='20s';
SET LOCAL search_path='';
DO $repair$
DECLARE
 v_org CONSTANT uuid := '5b03d60f-b312-4cd0-b2bc-365a84237d79';
 v_canonical CONSTANT uuid := 'e62e7026-8e37-46bd-b299-ee6d19f26431';
 v_legacy CONSTANT uuid := '6f4658d8-494e-452d-8458-34d669a66bed';
 v_actor uuid := nullif(current_setting('geofield.approved_actor_id',true),'')::uuid;
 v_g public.geofences%ROWTYPE;
 v_z public.geocercas%ROWTYPE;
 v_tenant uuid;
 v_before jsonb; v_after jsonb;
 v_protected_before jsonb; v_protected_after jsonb;
 v_limit integer; v_rows integer;
BEGIN
 IF session_user NOT IN ('postgres','supabase_admin')
 OR current_user NOT IN ('postgres','supabase_admin')
 OR current_setting('geofield.approved_2f_a1',true) IS DISTINCT FROM 'yes'
 OR v_actor IS NULL THEN
  RAISE EXCEPTION 'explicit_approved_operator_and_actor_required';
 END IF;
 IF public.read_geofence_write_contract()->>'authority_revision' IS DISTINCT FROM 'evolution-2d1-v1'
 OR (public.read_geofence_write_contract()->>'ready')::boolean IS DISTINCT FROM true THEN
  RAISE EXCEPTION 'canonical_contract_not_ready';
 END IF;
 -- Reutiliza autorizacion, aislamiento y locks de revocacion/cuota 2B.
 PERFORM geofence_write_private.require_writer(v_org,v_actor);
 SELECT * INTO STRICT v_g FROM public.geofences
 WHERE org_id=v_org AND id=v_canonical FOR UPDATE;
 SELECT * INTO STRICT v_z FROM public.geocercas
 WHERE org_id=v_org AND id=v_legacy FOR UPDATE;
 SELECT tenant_id INTO STRICT v_tenant FROM public.org_tenant_map
 WHERE org_id=v_org FOR SHARE;
 IF v_tenant IS DISTINCT FROM v_z.tenant_id
 OR v_g.source_geocerca_id IS DISTINCT FROM v_legacy
 OR v_g.active IS DISTINCT FROM false
 OR (SELECT count(*) FROM public.geofences WHERE source_geocerca_id=v_legacy)<>1
 OR (SELECT active FROM public.operation_geofence_versions
     WHERE org_id=v_org AND geofence_id=v_canonical
     ORDER BY version DESC LIMIT 1) IS DISTINCT FROM false
 OR EXISTS(SELECT 1 FROM public.geocerca_geofence_map m
     WHERE (m.geocerca_id=v_legacy OR m.geofence_id=v_canonical)
     AND (m.org_id IS DISTINCT FROM v_org OR m.geocerca_id IS DISTINCT FROM v_legacy
          OR m.geofence_id IS DISTINCT FROM v_canonical)) THEN
  RAISE EXCEPTION 'explicit_identity_or_inactive_state_not_verified';
 END IF;
 IF encode(sha256(convert_to(to_jsonb(v_g)::text,'UTF8')),'hex')
    <> '0d79e7ae4f860a39572d9adc827459502c5d9b07be7ec60c4594c1d7d408964b'
 OR encode(sha256(convert_to(to_jsonb(v_z)::text,'UTF8')),'hex')
    <> 'b6eb98e4968a16e65459195c95e63e1cc0c1b28281c971520ab362d6f404f4e0' THEN
  RAISE EXCEPTION 'approved_before_image_changed';
 END IF;
 v_before:=to_jsonb(v_z);
 v_limit:=public.get_max_geofences(v_org);
SELECT jsonb_build_array(
  (SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM public.geofences x WHERE org_id=v_org),
  (SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM public.geocercas x WHERE org_id=v_org AND id<>v_legacy),
  (SELECT jsonb_agg(to_jsonb(x) ORDER BY geocerca_id) FROM public.geocerca_geofence_map x WHERE org_id=v_org),
  (SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM public.operation_geofence_versions x WHERE org_id=v_org),
  (SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM public.operation_geofence_reference_versions x WHERE org_id=v_org),
  (SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM public.asignaciones x WHERE org_id=v_org),
  (SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM public.tracker_assignments x WHERE org_id=v_org),
  (SELECT jsonb_agg(to_jsonb(x) ORDER BY tenant_id) FROM public.org_tenant_map x WHERE org_id=v_org),
  (SELECT jsonb_agg(to_jsonb(x)-ARRAY['over_limit','over_limit_reason','over_limit_checked_at','guarded_at']) FROM public.org_billing x WHERE org_id=v_org)
 ) INTO v_protected_before;
 -- Capacidad privada 2D para ESTA proyeccion, no para una escritura canonica.
 INSERT INTO geofence_write_private.canonical_scope
  (transaction_id,backend_pid,org_id,actor_id,canonical_id,legacy_id,phase)
 VALUES(pg_current_xact_id(),pg_backend_pid(),v_org,v_actor,v_canonical,v_legacy,'projection');
 UPDATE public.geocercas
 SET active=false,activa=false,activo=false,
     updated_by=v_actor,updated_at=clock_timestamp()
 WHERE org_id=v_org AND id=v_legacy
 AND active IS TRUE AND activa IS TRUE AND activo IS FALSE AND is_deleted IS FALSE;
 GET DIAGNOSTICS v_rows=ROW_COUNT;
 IF v_rows<>1 THEN RAISE EXCEPTION 'expected_exactly_one_legacy_row';END IF;
 SELECT to_jsonb(z) INTO STRICT v_after FROM public.geocercas z
 WHERE org_id=v_org AND id=v_legacy;
 IF (v_after-ARRAY['active','activa','activo','updated_by','updated_at'])
    IS DISTINCT FROM (v_before-ARRAY['active','activa','activo','updated_by','updated_at'])
 OR v_after->'active' IS DISTINCT FROM 'false'::jsonb
 OR v_after->'activa' IS DISTINCT FROM 'false'::jsonb
 OR v_after->'activo' IS DISTINCT FROM 'false'::jsonb THEN
  RAISE EXCEPTION 'unexpected_projection_change';
 END IF;
 DELETE FROM geofence_write_private.canonical_scope
 WHERE transaction_id=pg_current_xact_id() AND backend_pid=pg_backend_pid()
 AND org_id=v_org AND actor_id=v_actor AND canonical_id=v_canonical AND legacy_id=v_legacy;
 DELETE FROM geofence_write_private.write_scope
 WHERE transaction_id=pg_current_xact_id() AND backend_pid=pg_backend_pid()
 AND org_id=v_org AND actor_id=v_actor;
SELECT jsonb_build_array(
  (SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM public.geofences x WHERE org_id=v_org),
  (SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM public.geocercas x WHERE org_id=v_org AND id<>v_legacy),
  (SELECT jsonb_agg(to_jsonb(x) ORDER BY geocerca_id) FROM public.geocerca_geofence_map x WHERE org_id=v_org),
  (SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM public.operation_geofence_versions x WHERE org_id=v_org),
  (SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM public.operation_geofence_reference_versions x WHERE org_id=v_org),
  (SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM public.asignaciones x WHERE org_id=v_org),
  (SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM public.tracker_assignments x WHERE org_id=v_org),
  (SELECT jsonb_agg(to_jsonb(x) ORDER BY tenant_id) FROM public.org_tenant_map x WHERE org_id=v_org),
  (SELECT jsonb_agg(to_jsonb(x)-ARRAY['over_limit','over_limit_reason','over_limit_checked_at','guarded_at']) FROM public.org_billing x WHERE org_id=v_org)
 ) INTO v_protected_after;
 IF v_protected_after IS DISTINCT FROM v_protected_before
 OR public.get_max_geofences(v_org) IS DISTINCT FROM v_limit THEN
  RAISE EXCEPTION 'protected_records_or_plan_changed';
 END IF;
 RAISE NOTICE 'A1: proyeccion vigente regularizada a false, sin cambio canonico, historial o mapas; actor=%',v_actor;
END $repair$;
COMMIT;
-- Cualquier excepcion aborta toda la transaccion. No repetir automaticamente.
