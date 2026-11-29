import {authFetch} from './authFetch';
export function formsClient(org,user){return async(body=null,query={})=>{
 if(window.AndroidBridge||window.Android)throw Error('forms_web_only');
 if(body?.action==='attach_form_photo'&&body.data.bytes){const {bytes,...meta}=body.data;let text='';for(let i=0;i<bytes.length;i+=32768)text+=String.fromCharCode(...bytes.slice(i,i+32768));body={...body,data:{...meta,base64:btoa(text)}};}
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),35000);
 try{const response=await authFetch('/api/forms'+(body?'':'?'+new URLSearchParams({org_id:org,...query})),{...(body?{method:'POST',body:JSON.stringify(body)}:{}),signal:controller.signal,headers:{'Content-Type':'application/json','x-forms-user':user}});
 const value=await response.json();if(!response.ok){const error=Error(value.error);error.status=response.status;error.issues=value.issues;throw error;}return value;}finally{clearTimeout(timer);}
};}
export async function allFormsPages(api,mode,id,isCurrent=()=>true,initialPage=null){let cursor;const items=[],ids=new Set(),cursors=new Set();do{
 if(!isCurrent())throw Error('cancelled');const page=initialPage||await api(null,{mode,...(id?{id}:{}),...(cursor?{cursor}:{})});initialPage=null;if(!isCurrent())throw Error('cancelled');if(!Array.isArray(page.items))throw Error('invalid_response');
 for(const item of page.items){if(!item.id||ids.has(item.id))throw Error('incomplete');ids.add(item.id);items.push(item);}cursor=page.next_cursor;if(cursor){if(cursors.has(cursor)||cursors.size>=999)throw Error('incomplete');cursors.add(cursor);}
 }while(cursor);return items;}
