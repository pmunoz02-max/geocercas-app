import {authFetch} from './authFetch';
export function coverageClient(org,user){return async(query,signal)=>{
 if(window.AndroidBridge||window.Android)throw Error('web_manager_required');
 const controller=new AbortController(),abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();let timer,timedOut=false;
 const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{timedOut=true;controller.abort();reject(Error('coverage_timeout'));},35000);});
 try{return await Promise.race([(async()=>{const response=await authFetch('/api/coverage?'+new URLSearchParams({...query,org_id:org}),{signal:controller.signal,headers:{'x-coverage-user':user}}),value=await response.json();if(!response.ok){const error=Error(value.error||'coverage_unavailable');error.status=response.status;throw error;}return value;})(),timeout]);}
 catch(error){if(timedOut)throw Error('coverage_timeout');throw error;}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
};}
export function localCoverageInput(date){const d=new Date(date);if(!Number.isFinite(d.getTime()))return '';return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')+'T'+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');}
export function coveragePeriod(latest=null){const now=Math.floor(Date.now()/60000)*60000,end=latest&&Number.isFinite(Date.parse(latest))?Math.min(Math.ceil((Date.parse(latest)+1)/60000)*60000,now):now;return {from:localCoverageInput(end-3600000),to:localCoverageInput(end)};}
export function coverageQuery(filters){
 const a=new Date(filters.from),b=new Date(filters.to),quality=[Number(filters.accuracy),Number(filters.gap),Number(filters.speed)];
 if(!Number.isFinite(a.getTime())||!Number.isFinite(b.getTime())||localCoverageInput(a)!==filters.from||localCoverageInput(b)!==filters.to||b.getTime()>Date.now()||b<=a||b-a>86400000||quality.some(n=>!Number.isInteger(n)||n<1)||quality[0]>1000||quality[1]>3600||quality[2]>500)throw Error('invalid_request');
 return {mode:'analyze',from:a.toISOString(),to:b.toISOString(),...(filters.user?{user:filters.user}:{}),...(filters.geofence?{geofence:filters.geofence}:{}),...(filters.activity?{activity:filters.activity}:{}),accuracy:String(quality[0]),gap:String(quality[1]),speed:String(quality[2])};
}
export function coverageErrorKey(error){const c=error?.message;return c==='forbidden'||c==='web_manager_required'?'forbidden':c==='invalid_request'?'invalid':c==='coverage_timeout'?'timeout':c==='coverage_context_changed'?'changed':c==='coverage_window_too_large'?'limit':c==='coverage_incomplete'?'incomplete':c==='coverage_not_ready'?'notReady':c==='retry_later'?'timeout':'error';}
