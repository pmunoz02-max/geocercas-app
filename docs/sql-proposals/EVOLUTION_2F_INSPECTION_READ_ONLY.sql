BEGIN READ ONLY; SET LOCAL statement_timeout='20s';
WITH pairs AS (
 SELECT g.id canonical_id,g.org_id,g.active canonical_active,z.id legacy_id,
 z.active,z.activa,z.activo,z.is_deleted,
 (coalesce(z.active,z.activo,z.activa,true) AND NOT coalesce(z.is_deleted,false)) legacy_effective,
 (SELECT count(*) FROM geocerca_geofence_map m WHERE m.org_id=g.org_id AND m.geofence_id=g.id AND m.geocerca_id=z.id) map_count,
 extensions.ST_Equals(g.geom,extensions.ST_Multi(extensions.ST_CollectionExtract(public.geojson_to_geom_4326_any(coalesce(z.geojson,z.polygon,z.geom,z.geometry)),3))) geometry_equal
 FROM geofences g JOIN geocercas z ON z.id=g.source_geocerca_id AND z.org_id=g.org_id
),counts AS (
 SELECT jsonb_build_object(
 'legacy_without_source',(SELECT count(*) FROM geocercas z WHERE NOT EXISTS(SELECT 1 FROM geofences g WHERE g.source_geocerca_id=z.id AND g.org_id=z.org_id)),
 'legacy_flags_disagree',(SELECT count(*) FROM geocercas WHERE active IS DISTINCT FROM activa OR active IS DISTINCT FROM activo),
 'source_missing_or_foreign',(SELECT count(*) FROM geofences g WHERE source_geocerca_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM geocercas z WHERE z.id=g.source_geocerca_id AND z.org_id=g.org_id)),
 'source_duplicates',(SELECT count(*) FROM (SELECT org_id,source_geocerca_id FROM geofences WHERE source_geocerca_id IS NOT NULL GROUP BY org_id,source_geocerca_id HAVING count(*)>1) x),
 'map_invalid',(SELECT count(*) FROM geocerca_geofence_map m WHERE NOT EXISTS(SELECT 1 FROM pairs p WHERE p.org_id=m.org_id AND p.canonical_id=m.geofence_id AND p.legacy_id=m.geocerca_id)),
 'explicit_pairs_without_map',(SELECT count(*) FROM pairs WHERE map_count=0),
 'pair_state_disagree',(SELECT count(*) FROM pairs WHERE canonical_active IS DISTINCT FROM legacy_effective),
 'pair_geometry_disagree',(SELECT count(*) FROM pairs WHERE geometry_equal IS DISTINCT FROM true)) AS value)
SELECT jsonb_build_object('utc',clock_timestamp(),'read_only',current_setting('transaction_read_only'),'counts',(SELECT value FROM counts),
 'pending_pairs',(SELECT jsonb_agg(jsonb_build_object('org',p.org_id,'canonical',p.canonical_id,'legacy',p.legacy_id,'canonical_active',p.canonical_active,'legacy_active',p.active,'activa',p.activa,'activo',p.activo,'is_deleted',p.is_deleted,'legacy_effective',p.legacy_effective,'map_count',p.map_count,'geometry_equal',p.geometry_equal,
 'assignment_refs',(SELECT count(*) FROM asignaciones a WHERE a.org_id=p.org_id AND (a.geofence_id=p.canonical_id OR a.geocerca_id=p.legacy_id)),
 'tracker_refs',(SELECT count(*) FROM tracker_assignments a WHERE a.org_id=p.org_id AND a.geofence_id=p.canonical_id))) FROM pairs p WHERE map_count=0 OR canonical_active IS DISTINCT FROM legacy_effective OR geometry_equal IS DISTINCT FROM true),
 'unmatched_legacy',(SELECT jsonb_agg(jsonb_build_object('id',z.id,'org',z.org_id,'active',z.active,'activa',z.activa,'activo',z.activo,'deleted',z.is_deleted,'assignment_refs',(SELECT count(*) FROM asignaciones a WHERE a.org_id=z.org_id AND a.geocerca_id=z.id))) FROM geocercas z WHERE NOT EXISTS(SELECT 1 FROM geofences g WHERE g.source_geocerca_id=z.id AND g.org_id=z.org_id)));
ROLLBACK;

BEGIN READ ONLY; SET LOCAL statement_timeout='20s';
WITH affected AS (
 SELECT g.id,g.org_id,g.active,g.source_geocerca_id,z.active legacy_active,z.activa,z.activo,z.is_deleted,
 g.active IS DISTINCT FROM (coalesce(z.active,z.activo,z.activa,true) AND NOT coalesce(z.is_deleted,false)) effective_disagreement
 FROM geofences g JOIN geocercas z ON z.id=g.source_geocerca_id AND z.org_id=g.org_id
 WHERE g.active IS DISTINCT FROM (coalesce(z.active,z.activo,z.activa,true) AND NOT coalesce(z.is_deleted,false))
 OR z.active IS NULL OR z.active IS DISTINCT FROM z.activa OR z.active IS DISTINCT FROM z.activo
)
SELECT jsonb_build_object('affected',(SELECT jsonb_agg(jsonb_build_object('canonical',f.id,'legacy',f.source_geocerca_id,'org',f.org_id,'org_active',o.active,'org_suspended',o.suspended,'canonical_active',f.active,'legacy_active',f.legacy_active,'activa',f.activa,'activo',f.activo,'is_deleted',f.is_deleted,'blocks_any_linked_write',f.effective_disagreement,'blocks_state_write',true,
 'latest_geometry_history',(SELECT jsonb_build_object('version',v.version,'active',v.active,'observed_at',v.observed_at,'source','operation_geofence_versions') FROM operation_geofence_versions v WHERE v.geofence_id=f.id AND v.org_id=f.org_id ORDER BY version DESC LIMIT 1),
 'assignment_statuses',(SELECT jsonb_agg(s) FROM (SELECT status,estado,count(*) n,min(start_date) first_start,max(end_date) last_end FROM asignaciones a WHERE a.org_id=f.org_id AND (a.geofence_id=f.id OR a.geocerca_id=f.source_geocerca_id) GROUP BY status,estado) s),
 'tracker_periods',(SELECT jsonb_agg(jsonb_build_object('active',a.active,'start',a.start_date,'end',a.end_date)) FROM tracker_assignments a WHERE a.org_id=f.org_id AND a.geofence_id=f.id))) FROM affected f JOIN organizations o ON o.id=f.org_id),
 'map_consumers',(SELECT jsonb_agg(jsonb_build_object('signature',p.oid::regprocedure::text,'anon_execute',has_function_privilege('anon',p.oid,'EXECUTE'),'authenticated_execute',has_function_privilege('authenticated',p.oid,'EXECUTE'),'service_execute',has_function_privilege('service_role',p.oid,'EXECUTE'))) FROM pg_proc p WHERE p.pronamespace='public'::regnamespace AND p.prosrc LIKE '%geocerca_geofence_map%' AND p.proname NOT IN ('write_geofence_authorized','read_geofence_write_contract')));
ROLLBACK;
