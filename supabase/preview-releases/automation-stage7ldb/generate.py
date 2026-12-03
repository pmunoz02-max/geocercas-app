"""Build static review/rollback SQL from checked-in, previously reviewed 7J-F and 7L-B bodies."""
from pathlib import Path
p=Path(__file__).resolve().parent
repo=p.parents[2]
def extract(source,name):
 text=source.read_text(encoding='utf-8')
 start=text.index('CREATE FUNCTION public.'+name+'(')
 return text[start:text.index('END $$;',start)+len('END $$;')]
occ=extract(p.parent/'automation-stage7jfa/proposed.sql','materialize_operation_automation_occurrence')
cycle=extract(p.parent/'automation-stage7lb/proposed.sql','write_operation_automation_cycle')
def replace_once(text,a,b):
 assert text.count(a)==1,(a,text.count(a))
 return text.replace(a,b,1)
private_occ=occ.replace('public.materialize_operation_automation_occurrence(', 'operation_automation_private.materialize_occurrence_core(',1).replace('SECURITY DEFINER','SECURITY INVOKER',1)
private_cycle=cycle.replace('public.write_operation_automation_cycle(', 'operation_automation_private.write_cycle_core(',1).replace('p_command jsonb) RETURNS','p_command jsonb,p_policy_version bigint) RETURNS',1).replace('SECURITY DEFINER','SECURITY INVOKER',1)
private_cycle=replace_once(private_cycle,'occurrence uuid;','occurrence uuid; policy public.operation_automation_settings%ROWTYPE; candidate_limit integer:=5;')
private_cycle=replace_once(private_cycle,"  plan:=public.read_operation_automation_occurrence_candidates(p_org,p_actor,NULL,5);", """  IF p_policy_version IS NOT NULL THEN
   SELECT * INTO policy FROM public.operation_automation_settings WHERE org_id=p_org;
   PERFORM operation_automation_private.assert_delegated_policy(policy,p_actor,p_policy_version);
   INSERT INTO public.operation_automation_delegated_cycles VALUES(p_org,c.id,p_policy_version,p_actor,c.created_at);
   candidate_limit:=policy.max_candidates_per_cycle;
  END IF;
  plan:=public.read_operation_automation_occurrence_candidates(p_org,p_actor,NULL,candidate_limit);
  IF jsonb_array_length(plan->'items')>candidate_limit THEN RAISE EXCEPTION 'automation_candidate_limit' USING ERRCODE='54000'; END IF;""")
private_cycle=replace_once(private_cycle,'   effect:=public.materialize_operation_automation_occurrence(p_org,p_actor,p_operation,child.command);',"""   IF p_policy_version IS NULL THEN
    effect:=public.materialize_operation_automation_occurrence(p_org,p_actor,p_operation,child.command);
   ELSE
    effect:=operation_automation_private.materialize_occurrence_core(p_org,p_actor,p_operation,child.command);
   END IF;""")
manual_occ="""CREATE OR REPLACE FUNCTION public.materialize_operation_automation_occurrence(p_org uuid,p_actor uuid,p_operation uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
BEGIN
 PERFORM operation_automation_private.require_actor(p_org,p_actor);
 IF EXISTS(SELECT 1 FROM public.operation_automation_cycle_items i JOIN public.operation_automation_delegated_cycles d USING(org_id,cycle_id) WHERE i.org_id=p_org AND i.operation_id=p_operation) THEN
  RAISE EXCEPTION 'delegated_cycle_required' USING ERRCODE='42501';
 END IF;
 RETURN operation_automation_private.materialize_occurrence_core(p_org,p_actor,p_operation,p_command);
END $$;"""
manual_cycle="""CREATE OR REPLACE FUNCTION public.write_operation_automation_cycle(p_org uuid,p_actor uuid,p_operation uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE cmd jsonb;
BEGIN
 PERFORM operation_automation_private.require_actor(p_org,p_actor);
 cmd:=operation_automation_private.cycle_command(p_command);
 IF EXISTS(SELECT 1 FROM public.operation_automation_delegated_cycles d WHERE d.org_id=p_org AND (d.cycle_id=(cmd->>'cycle_id')::uuid
  OR EXISTS(SELECT 1 FROM public.operation_automation_cycles c WHERE c.org_id=d.org_id AND c.id=d.cycle_id AND c.operation_id=p_operation)
  OR EXISTS(SELECT 1 FROM public.operation_automation_cycle_items i WHERE i.org_id=d.org_id AND i.cycle_id=d.cycle_id AND i.operation_id=p_operation)
  OR EXISTS(SELECT 1 FROM public.operation_automation_cycle_operations o WHERE o.org_id=d.org_id AND o.cycle_id=d.cycle_id AND o.operation_id=p_operation))) THEN
  RAISE EXCEPTION 'delegated_cycle_required' USING ERRCODE='42501';
 END IF;
 RETURN operation_automation_private.write_cycle_core(p_org,p_actor,p_operation,cmd,NULL);
END $$;"""
parts=[(p/'policy.sql').read_text(encoding='utf-8'),private_occ,private_cycle,manual_occ,manual_cycle,(p/'delegated.sql').read_text(encoding='utf-8')]
(p/'proposed.sql').write_text('\n\n'.join(parts)+'\n',encoding='utf-8')
rollback="""-- REVIEW ONLY. Restore original manual RPCs; never discard policy/delegated history.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
LOCK TABLE public.operation_automation_settings_operations,public.operation_automation_delegated_cycles IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.operation_automation_settings_operations) OR EXISTS(SELECT 1 FROM public.operation_automation_delegated_cycles) THEN
  RAISE EXCEPTION 'delegated_policy_history_exists' USING ERRCODE='55000';
 END IF;
END $$;
DROP FUNCTION public.write_operation_automation_settings(uuid,uuid,uuid,jsonb);
DROP FUNCTION public.read_operation_automation_settings(uuid,uuid,uuid);
DROP FUNCTION public.write_operation_automation_delegated_cycle(uuid,uuid,uuid,bigint,jsonb);
DROP FUNCTION public.read_operation_automation_delegated_cycle(uuid,uuid,uuid,uuid);
"""+occ.replace('CREATE FUNCTION','CREATE OR REPLACE FUNCTION',1)+'\n'+cycle.replace('CREATE FUNCTION','CREATE OR REPLACE FUNCTION',1)+"""
DROP FUNCTION operation_automation_private.write_cycle_core(uuid,uuid,uuid,jsonb,bigint);
DROP FUNCTION operation_automation_private.materialize_occurrence_core(uuid,uuid,uuid,jsonb);
DROP TABLE public.operation_automation_settings_operations;
DROP TABLE public.operation_automation_delegated_cycles;
DROP INDEX public.operation_automation_cycle_operations_budget;
DROP FUNCTION operation_automation_private.guard_settings_operation();
DROP FUNCTION operation_automation_private.guard_delegated_cycle();
DROP FUNCTION operation_automation_private.assert_delegated_policy(public.operation_automation_settings,uuid,bigint);
DROP FUNCTION operation_automation_private.settings_receipt(uuid,uuid,jsonb,public.operation_automation_settings);
DROP FUNCTION operation_automation_private.settings_document(public.operation_automation_settings);
DROP FUNCTION operation_automation_private.settings_command(jsonb);
NOTIFY pgrst,'reload schema';
COMMIT;
"""
(p/'rollback-empty.sql').write_text(rollback,encoding='utf-8')
print('Generated static proposed.sql and rollback-empty.sql')
