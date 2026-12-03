from pathlib import Path
import re
folder=Path(__file__).resolve().parent
old=(folder.parent/'automation-stage7lfc/read.sql').read_text(encoding='utf-8')
old_helper=re.search(r'CREATE FUNCTION operation_automation_trigger_private.scheduler_state\(\)[\s\S]*?END \$\$;',old).group().replace('CREATE FUNCTION','CREATE OR REPLACE FUNCTION',1)
state=(folder/'scheduler-state.sql').read_text(encoding='utf-8')
proposed=(folder/'install.sql').read_text(encoding='utf-8').replace('__STATE_HASH__','48619eb481b5a0e6131188091f4c9b6d').replace('__STATE_SQL__',state)
(folder/'proposed.sql').write_text(proposed,encoding='utf-8')
rollback=(folder/'rollback-template.sql').read_text(encoding='utf-8').replace('__OLD_STATE__',old_helper)
(folder/'rollback.sql').write_text(rollback,encoding='utf-8')
