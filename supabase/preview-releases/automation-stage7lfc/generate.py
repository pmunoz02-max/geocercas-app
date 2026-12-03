from pathlib import Path
import re
p=Path(__file__).resolve().parent
old=(p.parent/'automation-stage7ldb/policy.sql').read_text(encoding='utf-8')
def extract(name):
 m=re.search(r'CREATE FUNCTION '+re.escape(name)+r'\([\s\S]*?AS \$\$[\s\S]*?\$\$;',old)
 if not m:raise Exception(name)
 return m.group()
receipt=extract('operation_automation_private.settings_receipt')
detail=extract('public.read_operation_automation_settings')
target="'trigger_installed',false"
replacement="'trigger_installed',(operation_automation_trigger_private.scheduler_state()->>'installed')::boolean"
assert target in receipt and target in detail
changes='\n'.join(x.replace('CREATE FUNCTION','CREATE OR REPLACE FUNCTION',1).replace(target,replacement) for x in [receipt,detail])
(p/'proposed.sql').write_text((p/'read.sql').read_text(encoding='utf-8')+changes+"\nNOTIFY pgrst,'reload schema';\nCOMMIT;\n",encoding='utf-8')
rollback="BEGIN;SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='30s';\nDO $$BEGIN IF (operation_automation_trigger_private.scheduler_state()->>'installed')::boolean THEN RAISE EXCEPTION 'scheduler_prevents_read_rollback' USING ERRCODE='55000'; END IF;END$$;\n"+'\n'.join(x.replace('CREATE FUNCTION','CREATE OR REPLACE FUNCTION',1) for x in [receipt,detail])+"""
DROP FUNCTION public.read_operation_automation_trigger(uuid,uuid,text,uuid,timestamptz,timestamptz,integer);
DROP FUNCTION operation_automation_trigger_private.tick_document(operation_automation_trigger_private.ticks);
DROP FUNCTION operation_automation_trigger_private.scheduler_state();
NOTIFY pgrst,'reload schema';
COMMIT;
"""
(p/'rollback.sql').write_text(rollback,encoding='utf-8')
