import {authFetch} from './authFetch';
export function formsClient(org,user){return async(body=null,query={})=>{
 const native=window.AndroidBridge||window.Android;
 if(native&&!native.formsRequest)throw Error('android_update_required');
 if(body?.action==='attach_form_photo'&&body.data.bytes){const {bytes,...meta}=body.data;let text='';for(let i=0;i<bytes.length;i+=32768)text+=String.fromCharCode(...bytes.slice(i,i+32768));body={...body,data:{...meta,base64:btoa(text)}};}
 if(native)return nativeFormsRequest(native,{org_id:org,user_id:user,body,query});
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),35000);
 try{const response=await authFetch('/api/forms'+(body?'':'?'+new URLSearchParams({org_id:org,...query})),{...(body?{method:'POST',body:JSON.stringify(body)}:{}),signal:controller.signal,headers:{'Content-Type':'application/json','x-forms-user':user}});
 const value=await response.json();if(!response.ok){const error=Error(value.error);error.status=response.status;error.issues=value.issues;throw error;}return value;}finally{clearTimeout(timer);}
};}
export async function allFormsPages(api,mode,id,isCurrent=()=>true,initialPage=null){let cursor;const items=[],ids=new Set(),cursors=new Set();do{
 if(!isCurrent())throw Error('cancelled');const page=initialPage||await api(null,{mode,...(id?{id}:{}),...(cursor?{cursor}:{})});initialPage=null;if(!isCurrent())throw Error('cancelled');if(!Array.isArray(page.items))throw Error('invalid_response');
 for(const item of page.items){if(!item.id||ids.has(item.id))throw Error('incomplete');ids.add(item.id);items.push(item);}cursor=page.next_cursor;if(cursor){if(cursors.has(cursor)||cursors.size>=999)throw Error('incomplete');cursors.add(cursor);}
 }while(cursor);return items;}

export function nativeFormsRequest(native,request){return new Promise((resolve,reject)=>{
 const id=crypto.randomUUID();let timer;
 const cleanup=()=>{clearTimeout(timer);window.removeEventListener('geofield-forms-response',finish);};
 const finish=event=>{if(event.detail?.id!==id)return;cleanup();try{const value=JSON.parse(event.detail.body);if(event.detail.status<200||event.detail.status>=300){const error=Error(value.error||'request_failed');error.status=event.detail.status;error.issues=value.issues;reject(error);}else resolve(value);}catch{reject(Error('invalid_response'));}};
 timer=setTimeout(()=>{cleanup();reject(Error('timeout'));},45000);window.addEventListener('geofield-forms-response',finish);
 try{native.formsRequest(id,JSON.stringify(request));}catch{cleanup();reject(Error('native_unavailable'));}
});}
