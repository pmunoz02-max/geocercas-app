import {open} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {recoverObserverJournal} from '../lib/automation-observer-journal.js';
const [source,output,anchor]=process.argv.slice(2);
if(!source||!output)throw Error('source_and_new_output_required');
const result=await recoverObserverJournal(source,{...(anchor?{expectedSha256:anchor}:{})});
const target=await open(output,'wx',0o600);
try{const payload=JSON.stringify(result,null,2)+'\n';await target.writeFile(payload);await target.sync();console.log(JSON.stringify({records:result.records.length,complete:result.complete,truncated_tail_bytes:result.truncated_tail_bytes,sha256:createHash('sha256').update(payload).digest('hex'),network_requests:0}));}
finally{await target.close();}
