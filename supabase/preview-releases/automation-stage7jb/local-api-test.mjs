import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {createAutomationRecurrenceHandler} from '../../../server/automation/recurrence-api.js';
const fixtures=JSON.parse(fs.readFileSync('src/test/fixtures/automation-recurrences/postgres.json','utf8'));
const org=fixtures.list.org_id,user=fixtures.list.user_id,id=fixtures.detail.item.id;
const container='geofield-stage7ja-local';
if(execFileSync('docker',['inspect','--format','{{.HostConfig.NetworkMode}}',container],{encoding:'utf8'}).trim()!=='none')throw Error('network must be none');
const quote=v=>v===null?'null':typeof v==='number'?String(v):"'"+v.replaceAll("'","''")+"'";
const db={rpc:async(name,args)=>{
 const values=name==='read_operation_automation_recurrences'?[args.p_org,args.p_actor,args.p_id,args.p_after,args.p_limit]:[args.p_org,args.p_actor,args.p_id,args.p_from,args.p_days,args.p_limit];
 try{const raw=execFileSync('docker',['exec','-i',container,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],{input:`begin read only;set local request.jwt.claims='{"role":"service_role"}';set local role service_role;select public.${name}(${values.map(quote).join(',')});rollback;`,encoding:'utf8',timeout:20000,stdio:['pipe','pipe','pipe']});return {data:JSON.parse(raw.trim())};}
 catch(e){return {error:{code:/ERROR:\s+([A-Z0-9]{5}):/.exec(e.stderr?.toString()||'')?.[1]||'unknown'}};}
}};
const checks=[];
for(const [mode,expected,actor,scope] of [['list',200,user,org],['detail',200,user,org],['projection',200,user,org],['list',403,'20000000-0000-4000-8000-000000000003',org],['list',403,user,'10000000-0000-4000-8000-000000000002']]){
 const handler=createAutomationRecurrenceHandler({makeDb:()=>db,identify:async()=>({manager:true,userId:actor}),preview:()=>true});
 let status,body;const res={setHeader(){},status(v){status=v;return this;},json(v){body=v;}};
 const q={org_id:scope,mode,...(mode==='list'?{}:{id}),...(mode==='projection'?{from:fixtures.projection.from,days:'7',limit:'3'}:{})};
 await handler({method:'GET',query:q,headers:{authorization:'Bearer local-injected-identity'}},res);
 if(status!==expected)throw Error(JSON.stringify({mode,status,body,expected}));checks.push({mode,actor,scope,status,passed:true});
}
const result={network:'none',identity:'injected synthetic identity; not a live authenticated HTTP pilot',postgres_role:'service_role',read_only_transactions:true,checks,passed:checks.length};
fs.writeFileSync(process.argv[2],JSON.stringify(result,null,2));console.log(JSON.stringify({passed:checks.length}));
