// Explicit supervised finite run only. No scheduler, refresh token or state mutation.
import {open,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {assessHealth,runObserver} from '../lib/automation-observer.js';
import {observerPilotPlan,consumeObserverCredential} from '../lib/automation-observer-credentials.js';
const args=process.argv.slice(2),options={};
for(let i=0;i<args.length;i+=2){if(!['--org','--user','--samples','--interval-seconds','--output','--fixture'].includes(args[i])||!args[i+1]||options[args[i]]!==undefined)throw Error('invalid_arguments');options[args[i]]=args[i+1];}
if(!options['--output'])throw Error('output_required');
const target=await open(options['--output'],'wx');
try{
 const fixture=options['--fixture']?JSON.parse(await readFile(options['--fixture'],'utf8')):null;
 const org=options['--org']||fixture?.org_id,user=options['--user']||fixture?.user_id;
 // Existing access token only, from environment; never CLI argument, file or output.
 const samples=options['--samples']===undefined?1:Number(options['--samples']),intervalMs=options['--interval-seconds']===undefined?60000:Number(options['--interval-seconds'])*1000;
 const plan=fixture?null:observerPilotPlan({org,user,samples,intervalMs});
 const credential=fixture?null:consumeObserverCredential(process.env,plan);
 const controller=new AbortController();
 const timer=plan?setTimeout(()=>controller.abort(),plan.maximumMs):null;
 let result;
 try{result=await runObserver({samples,intervalMs,read:fixture?async()=>assessHealth(fixture,org,user,Date.parse(fixture.queried_at)):()=>credential.read(controller.signal)});}
 finally{if(timer)clearTimeout(timer);credential?.dispose();}
 const record={...result,rehearsal:!!fixture,project:'mujwsfhkocsuuahlrssn',org_id:org,user_id:user,...(credential?{credential:credential.summary}:{} )};
 const payload=JSON.stringify(record,null,2)+'\n';
 await target.writeFile(payload);await target.sync();
 console.log(JSON.stringify({samples:record.samples_recorded,rehearsal:!!fixture,complete:record.complete,sha256:createHash('sha256').update(payload).digest('hex'),actions_executed:0}));
 if(record.records.some(r=>!r.read_ok||r.diagnostic.state==='review'))process.exitCode=2;
}finally{delete process.env.GEOFIELD_OBSERVER_BEARER;await target.close();}
