import {createHmac,timingSafeEqual} from 'node:crypto';
import {exactGpsPage,gpsPageInstant} from '../../lib/gps-attribution-page.js';
import {uuid} from '../../lib/automation-primitives.js';
const bad=()=>{throw Error('invalid_attribution_cursor');};
const ttl=15*60*1000,domain='geofield:gps-attribution-page:v1:';
const key=s=>{if(typeof s!=='string'||s.length<32)throw Error('coverage_unavailable');return createHmac('sha256',s).update(domain+'key').digest();};
const sign=(text,secret)=>createHmac('sha256',key(secret)).update(domain+text).digest();
const scope=(q,actor)=>({org:q.org,actor:actor.toLowerCase(),user:q.user,from:q.from,to:q.to,accuracy:q.maxAccuracy,limit:q.limit});
export function encodeGpsAttributionCursor(page,q,actor,secret,previous=null,now=Date.now()){
 if(!page.has_more)return null;
 const body={version:1,...scope(q,actor),cutoff:page.received_before,before_at:page.next.before_at,before_id:page.next.before_id,issued:previous?.issued??now,expires:previous?.expires??now+ttl};
 const text=Buffer.from(JSON.stringify(body),'utf8').toString('base64url');return text+'.'+sign(text,secret).toString('base64url');
}
export function decodeGpsAttributionCursor(token,q,actor,secret,now=Date.now()){
 // Only tokens minted by this server are accepted. Permissions are still checked for every page.
 const signingKey=key(secret);
 try{
  if(typeof token!=='string'||token.length>4096||! /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(token))bad();
  const [text,signature]=token.split('.'),bytes=Buffer.from(text,'base64url'),sig=Buffer.from(signature,'base64url');
  if(bytes.toString('base64url')!==text||sig.toString('base64url')!==signature||sig.length!==32||!timingSafeEqual(sig,createHmac('sha256',signingKey).update(domain+text).digest()))bad();
  const v=JSON.parse(bytes.toString('utf8')),expected=scope(q,actor);
  if(!exactGpsPage(v,['version',...Object.keys(expected),'cutoff','before_at','before_id','issued','expires'])||v.version!==1||Object.keys(expected).some(k=>v[k]!==expected[k])||!Number.isSafeInteger(v.issued)||!Number.isSafeInteger(v.expires)||v.expires-v.issued!==ttl||v.issued>now+5000||v.expires<=now||!uuid(v.before_id)||v.before_id!==v.before_id.toLowerCase())bad();
  const from=gpsPageInstant(q.from),to=gpsPageInstant(q.to),before=gpsPageInstant(v.before_at),cutoff=gpsPageInstant(v.cutoff);
  if(before<from||before>=to||cutoff<to||cutoff>BigInt(now+5000)*1000n)bad();
  return v;
 }catch{bad();}
}
