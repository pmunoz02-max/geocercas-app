import {formLabel} from '../../lib/dynamic-forms';
import React,{useEffect,useState,useRef} from 'react';
export default function FormPhotoViewer({response,api,ew,language='es'}){
 const live=useRef(true);useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 const [items,setItems]=useState([]),[error,setError]=useState(false),[busy,setBusy]=useState(false);
 const ids=response.version.definition.fields.filter(f=>f.type==='photo').flatMap(f=>(response.response.answers[f.id]||[]).map(id=>({id,field:formLabel(f.label,language)})));
 useEffect(()=>{let live=true;setItems([]);setError(false);if(ids.length)api(null,{mode:'photos',id:response.response.id}).then(r=>{if(live)setItems(r.items);}).catch(()=>{if(live)setError(true);});return()=>{live=false;};},[api,response.response.id]);
 async function open(id){setBusy(true);setError(false);const native=window.AndroidBridge||window.Android,tab=native?.openFormsPhoto?null:window.open('about:blank','_blank');if(!native?.openFormsPhoto&&!tab){setBusy(false);setError(true);return;}if(tab)tab.opener=null;try{const r=await api(null,{mode:'photo',id,response_id:response.response.id});if(!live.current){tab?.close();return;}const url=new URL(r.url);if(url.protocol!=='https:'||url.hostname!=='mujwsfhkocsuuahlrssn.supabase.co')throw Error('invalid_url');if(native?.openFormsPhoto)native.openFormsPhoto(url.href);else if(tab)tab.location.replace(url.href);}catch{tab?.close();if(live.current)setError(true);}finally{if(live.current)setBusy(false);}}
 if(!ids.length)return null;
 return <div><h3>{ew.photos}</h3>{ids.map((p,index)=>{const row=items.find(x=>x.id===p.id);return <p key={p.id}>{p.field} · {ew.photo} {index+1} · {row?.state==='ready'?ew.ready:ew.reserved} {row?.state==='ready'&&<button type="button" disabled={busy} className="underline" onClick={()=>open(p.id)}>{ew.openPhoto}</button>}</p>;})}{error&&<p role="alert" className="text-red-700">{ew.photoReadError}</p>}</div>;
}
