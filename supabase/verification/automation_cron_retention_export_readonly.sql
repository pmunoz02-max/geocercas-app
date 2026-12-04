-- PRIVATE operator export, read-only. Full row text may include internal messages. Never expose through a client API.
BEGIN READ ONLY;
SET LOCAL statement_timeout='15s'; SET LOCAL search_path='';
WITH parameters AS (
 SELECT statement_timestamp() AS as_of,interval '90 days' AS proposed_age,100 AS batch_limit
), protected(runid) AS (
 VALUES (6420::bigint),(6443),(6450),(6460),(6475),(6478),(6491)
), identity AS (
 SELECT j.*,encode(sha256(convert_to(to_jsonb(j)::text,'UTF8')),'hex') AS job_fingerprint,to_jsonb(j)::text AS job_row_text
 FROM cron.job j
 WHERE j.jobname='geofield-preview-materialize-v1'
 AND operation_automation_trigger_private.scheduler_state()='{"installed":true,"active":false,"verified":true}'::jsonb
), candidates AS (
 SELECT r.runid,r.jobid,r.status,r.start_time,r.end_time,
 encode(sha256(convert_to(to_jsonb(r)::text,'UTF8')),'hex') AS row_fingerprint,to_jsonb(r)::text AS row_json_text
 FROM cron.job_run_details r JOIN identity j USING(jobid) CROSS JOIN parameters p
 WHERE r.database=j.database AND r.username=j.username AND r.command=j.command
 AND r.status IN ('succeeded','failed')
 AND isfinite(r.start_time) AND isfinite(r.end_time) AND r.start_time<=r.end_time
 AND r.end_time<p.as_of-p.proposed_age
 AND NOT EXISTS(SELECT 1 FROM protected x WHERE x.runid=r.runid)
 ORDER BY r.end_time,r.runid LIMIT 101
), page AS (SELECT * FROM candidates ORDER BY end_time,runid LIMIT 100)
SELECT jsonb_build_object(
 'protocol','geofield-cron-retention-export-1','project','mujwsfhkocsuuahlrssn',
 'database_role',current_user,'as_of',p.as_of,'cutoff',p.as_of-p.proposed_age,'proposed_days',90,
 'policy_applied',false,'purge_authorized',false,'batch_limit',p.batch_limit,
 'job_verified_inactive',EXISTS(SELECT 1 FROM identity),
 'job_fingerprint',(SELECT job_fingerprint FROM identity),'job_row_text',(SELECT job_row_text FROM identity),
 'protected_run_ids',(SELECT jsonb_agg(runid::text ORDER BY runid) FROM protected),
 'protected_rows_present',(SELECT count(*) FROM cron.job_run_details r JOIN identity j USING(jobid) JOIN protected x USING(runid)),
 'has_more',(SELECT count(*)>p.batch_limit FROM candidates),
 'rows',coalesce((SELECT jsonb_agg(jsonb_build_object(
 'run_id',runid::text,'job_id',jobid::text,'status',status,'started_at',start_time,
 'finished_at',end_time,'row_fingerprint',row_fingerprint,'row_json_text',row_json_text) ORDER BY end_time,runid) FROM page),'[]'::jsonb)
) AS preview FROM parameters p;
ROLLBACK;
