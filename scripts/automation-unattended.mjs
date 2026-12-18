// One bounded server wake. No daemon, cron installation or organization activation.
import {createClient} from '@supabase/supabase-js';
import {runUnattendedWake} from '../server/automation/unattended.js';
import {uuid} from '../server/automation/contract.js';

export async function main(env=process.env){
 if(env.VERCEL_ENV!=='preview'||env.GEOFIELD_UNATTENDED_ENABLED!=='true'||env.SUPABASE_URL!=='https://mujwsfhkocsuuahlrssn.supabase.co'||!env.SUPABASE_SERVICE_ROLE_KEY||!uuid(env.GEOFIELD_UNATTENDED_ORG)||!uuid(env.GEOFIELD_UNATTENDED_WAKE))throw Error('unattended_not_configured');
 const db=createClient(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 return runUnattendedWake(db,{org:env.GEOFIELD_UNATTENDED_ORG,wake:env.GEOFIELD_UNATTENDED_WAKE,maxJobs:1});
}
if(process.argv[1]&&import.meta.url===(await import('node:url')).pathToFileURL(process.argv[1]).href){
 try{const result=await main();console.log(JSON.stringify(result));if(result.state==='uncertain')process.exitCode=2;}
 catch{console.error('Unattended wake stopped; inspect durable state before retrying the same wake.');process.exitCode=1;}
}
