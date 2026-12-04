import {open} from 'node:fs/promises';import {createHash} from 'node:crypto';
import {superviseObserver} from '../lib/automation-observer-supervisor.js';
const args=process.argv.slice(2),opts={};
for(let i=0;i<args.length;i+=2){if(!['--journal','--org','--user','--checks','--poll-seconds','--output','--rehearsal'].includes(args[i])||!args[i+1]||opts[args[i]]!==undefined)throw Error('invalid_arguments');opts[args[i]]=args[i+1];}
if(!opts['--journal']||!opts['--output']||opts['--rehearsal']!==undefined&&opts['--rehearsal']!=='true')throw Error('journal_and_new_output_required');
const file=await open(opts['--output'],'wx',0o600);
try{
 const result=await superviseObserver({path:opts['--journal'],org:opts['--org'],user:opts['--user'],checks:Number(opts['--checks']||1),pollMs:Number(opts['--poll-seconds']||10)*1000,
  onCheck:r=>console.log(JSON.stringify({status:r.status,reason:r.reason,samples:r.samples_recorded??0,review_required:r.review_required}))});
 const report={...result,rehearsal:opts['--rehearsal']==='true'},payload=JSON.stringify(report,null,2)+'\n';
 await file.writeFile(payload);await file.sync();console.log(JSON.stringify({sha256:createHash('sha256').update(payload).digest('hex'),actions_executed:0,network_requests:0}));
 if(report.review_required)process.exitCode=2;
}finally{await file.close();}
