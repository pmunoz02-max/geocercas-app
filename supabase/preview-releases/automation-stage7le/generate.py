"""Generate static review SQL and guarded rollback from the reviewed 7L-D-B core."""
from pathlib import Path
p=Path(__file__).resolve().parent
source=(p.parent/'automation-stage7ldb/proposed.sql').read_text(encoding='utf-8')
start=source.index('CREATE FUNCTION operation_automation_private.write_cycle_core(')
original=source[start:source.index('END $$;',start)+len('END $$;')]
core=original.replace('CREATE FUNCTION','CREATE OR REPLACE FUNCTION',1)
a='  plan:=public.read_operation_automation_occurrence_candidates(p_org,p_actor,NULL,candidate_limit);'
b='''  IF p_policy_version IS NULL THEN
   plan:=public.read_operation_automation_occurrence_candidates(p_org,p_actor,NULL,candidate_limit);
  ELSE
   plan:=operation_automation_private.delegated_candidates_page(p_org,p_actor,candidate_limit);
  END IF;'''
assert core.count(a)==1
core=core.replace(a,b,1)
a=' RETURN receipt;\nEND $$;'
b=''' IF cmd->>'action'='acquire' AND p_policy_version IS NOT NULL THEN
  PERFORM operation_automation_private.record_delegated_page(p_org,c.id,p_policy_version);
 END IF;
 -- Include page journaling in the same lease/deadline boundary as acquisition.
 IF cmd->>'action'<>'stop' AND (c.lease_until<=clock_timestamp() OR c.deadline_at<=clock_timestamp()) THEN RAISE EXCEPTION 'cycle_lease_conflict' USING ERRCODE='PT409'; END IF;
 RETURN receipt;
END $$;'''
assert core.count(a)==1
core=core.replace(a,b,1)
(p/'proposed.sql').write_text((p/'fairness.sql').read_text(encoding='utf-8')+'\n'+core+"\nNOTIFY pgrst,'reload schema';\nCOMMIT;\n",encoding='utf-8')
rollback='''-- REVIEW ONLY: refuse rollback once any rotation history exists. Never erase audit.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
LOCK TABLE public.operation_automation_page_turns,public.operation_automation_page_positions IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.operation_automation_page_turns) OR EXISTS(SELECT 1 FROM public.operation_automation_page_positions) THEN
  RAISE EXCEPTION 'page_rotation_history_exists' USING ERRCODE='55000';
 END IF;
END $$;
'''+original.replace('CREATE FUNCTION','CREATE OR REPLACE FUNCTION',1)+'''
DROP FUNCTION operation_automation_private.record_delegated_page(uuid,uuid,bigint);
DROP FUNCTION operation_automation_private.delegated_candidates_page(uuid,uuid,integer);
DROP TABLE public.operation_automation_page_positions;
DROP TABLE public.operation_automation_page_turns;
DROP FUNCTION operation_automation_private.guard_page_position();
DROP FUNCTION operation_automation_private.guard_page_turn();
NOTIFY pgrst,'reload schema';
COMMIT;
'''
(p/'rollback-empty.sql').write_text(rollback,encoding='utf-8')
print('Generated 7L-E review and guarded rollback')
