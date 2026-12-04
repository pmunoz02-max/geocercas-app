import {uuid} from './automation-primitives.js';
import {observeOnce} from './automation-observer.js';
const issuer='https://mujwsfhkocsuuahlrssn.supabase.co/auth/v1';

export function observerPilotPlan({org,user,samples=3,intervalMs=60000}){
 if(!uuid(org)||!uuid(user)||!Number.isInteger(samples)||samples<1||samples>3||intervalMs!==60000)throw Error('invalid_pilot_plan');
 const maximumMs=samples*25000+(samples-1)*intervalMs+5000;
 return Object.freeze({org,user,samples,intervalMs,maximumMs,minimumCredentialMs:maximumMs+30000,
  origin:'https://preview.tugeocercas.com',mode:'supervised_finite',actions_executed:0});
}

export function consumeObserverCredential(environment,plan,{now=Date.now,request=observeOnce}={}){
 let token=environment.GEOFIELD_OBSERVER_BEARER;
 delete environment.GEOFIELD_OBSERVER_BEARER;
 // Decoding below is only a rejection preflight, never an authorization decision.
 // Every GET still uses the existing API's server-verified user and memberships.
 try{
  if(environment.NODE_TLS_REJECT_UNAUTHORIZED==='0')throw Error();
  if(typeof token!=='string'||token.length>8192||!(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/).test(token))throw Error();
  const payload=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString('utf8'));
  const nowMs=now(),aud=payload.aud;
  if(payload.iss!==issuer||payload.sub!==plan.user||payload.role!=='authenticated'||!(aud==='authenticated'||Array.isArray(aud)&&aud.includes('authenticated'))||!Number.isSafeInteger(payload.exp)||payload.exp*1000-nowMs<plan.minimumCredentialMs||payload.exp*1000-nowMs>86400000||payload.nbf!==undefined&&(!Number.isSafeInteger(payload.nbf)||payload.nbf*1000>nowMs))throw Error();
  const expiresAt=new Date(payload.exp*1000).toISOString();let disposed=false;
  return {
   summary:{mode:'existing_user_session',expires_at:expiresAt,server_validation_required:true},
   async read(signal){
    if(disposed||now()+30000>=payload.exp*1000)throw Error('observer_forbidden');
    return request({org:plan.org,user:plan.user,token,signal,now});
   },
   dispose(){disposed=true;token='';}
  };
 }catch{token='';throw Error('observer_credential_preflight_failed');}
}
