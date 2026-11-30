import React,{useEffect,useRef,useState} from 'react';
import {cacheIncidentCatalog,cachedIncidentCatalog} from '../lib/incidentQueue';
import {catalogLabel,incidentSelectionWords} from '../lib/incidentSelectionWords';
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
export default function IncidentCatalogSelector({org,user,scope,request,language='es',onChange,disabled=false}){
 const w=incidentSelectionWords[language]||incidentSelectionWords.es;
 const [categories,setCategories]=useState([]),[children,setChildren]=useState([]),[cat,setCat]=useState(null),[child,setChild]=useState(''),[cursor,setCursor]=useState(null),[childCursor,setChildCursor]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(false),[offline,setOffline]=useState(false);
 const generation=useRef(0),alive=useRef(true),controllers=useRef(new Set()),callback=useRef(onChange);callback.current=onChange;
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;generation.current++;for(const controller of controllers.current)controller.abort();};},[]);
 const valid=(row,parent)=>row&&row.org_id===org&&uuid(row.id)&&typeof row.code==='string'&&/^[a-z][a-z0-9_]{0,63}$/.test(row.code)&&typeof row.label_es==='string'&&row.label_es.trim()&&row.label_es.length<=120&&Number.isSafeInteger(row.version)&&row.version>0&&row.version<=999999999999999&&typeof row.active==='boolean'&&(!parent||row.category_id===parent);
 async function page(parent,after,signal){
  const key=parent||'category';
  try{
   if(navigator.onLine===false)throw Error('offline');
   const r=await request('/api/incident-catalog?'+new URLSearchParams({org_id:org,entity:parent?'subcategory':'category',...(parent?{category_id:parent}:{}),...(after?{after}:{})}),{signal,headers:{'x-incident-catalog-user':user}});
   const p=await r.json();if(!r.ok)throw Object.assign(Error('read_failed'),{status:r.status});
   if(p.schema_version!==1||p.kind!=='incident_catalog'||p.entity!==(parent?'subcategory':'category')||!Array.isArray(p.items)||p.items.length>100||typeof p.has_more!=='boolean'||p.has_more!==!!p.next_cursor)throw Error('invalid_response');
   let last=after||'';for(const row of p.items){if(!valid(row,parent)||row.id<=last)throw Error('invalid_response');last=row.id;}
   if(p.has_more&&(!p.items.length||p.next_cursor.after!==last))throw Error('invalid_response');
   // Cache only capture fields, never actor identities or administration audit.
   const items=p.items.map(({id,org_id,category_id,code,label_es,label_en,label_fr,active,version})=>({id,org_id,category_id,code,label_es,label_en,label_fr,active,version}));
   const old=after?await cachedIncidentCatalog(scope,key):null;
   const value={items:after?[...(old?.items||[]),...items]:items,cursor:p.next_cursor?.after||null};
   if(signal.aborted||!alive.current)throw Error('cancelled');await cacheIncidentCatalog(scope,key,value);return {...value,offline:false};
  }catch(e){
   if(e.status&&e.status<500)throw e;
   if(signal.aborted)throw e;
   const value=await cachedIncidentCatalog(scope,key);
   if(!value||!Array.isArray(value.items)||value.items.some(row=>!valid(row,parent)))throw e;
   // Cached pages cannot be advanced without a connection.
   return {...value,cursor:null,offline:true};
  }
 }
 async function load(parent=null,after=null){
  const id=++generation.current,controller=new AbortController();controllers.current.add(controller);const timer=setTimeout(()=>controller.abort(),30000);setBusy(true);setError(false);
  if(!after){callback.current(null);setChild('');setChildren([]);setChildCursor(null);if(!parent)setCat(null);}
  try{const p=await page(parent,after,controller.signal);if(!alive.current||id!==generation.current)return;setOffline(p.offline);
   if(parent){setChildren(p.items.filter(x=>x.active));setChildCursor(p.cursor);if(!after){setChild('');const selected=categories.find(x=>x.id===parent);if(selected)callback.current({category_id:selected.id,category_version:selected.version});}}
   else{setCategories(p.items.filter(x=>x.active));setCursor(p.cursor);}
  }catch{if(alive.current&&id===generation.current){setError(true);if(!after)callback.current(null);}}
  finally{clearTimeout(timer);controller.abort();controllers.current.delete(controller);if(alive.current&&id===generation.current)setBusy(false);}
 }
 useEffect(()=>{load();},[]);
 return <section className="min-w-0 space-y-3 rounded-lg border border-emerald-200 p-3" aria-label={w.catalog}>
  <button type="button" disabled={disabled||busy} className="underline disabled:opacity-50" onClick={()=>load()}>{w.refresh}</button>
  {offline&&<p className="text-amber-900">{w.offline}</p>}{error&&<p role="alert" className="text-red-700">{w.error}</p>}
  <label className="block">{w.category}<select className="w-full min-w-0 rounded-lg border p-3" disabled={disabled||busy} value={cat?.id||''} onChange={e=>{const row=categories.find(x=>x.id===e.target.value)||null;setCat(row);callback.current(null);setChildren([]);setChild('');if(row)load(row.id);}}><option value="">{w.select}</option>{categories.map(row=><option key={row.id} value={row.id}>{catalogLabel(row,language)} · {row.code} · {w.version} {row.version}</option>)}</select></label>
  {!busy&&!categories.length&&<p>{w.empty}</p>}{cursor&&<button type="button" disabled={disabled||busy} className="underline" onClick={()=>load(null,cursor)}>{w.more}</button>}
  {cat&&<label className="block">{w.child}<select className="w-full min-w-0 rounded-lg border p-3" disabled={disabled||busy||error} value={child} onChange={e=>{setChild(e.target.value);const s=children.find(x=>x.id===e.target.value);callback.current({category_id:cat.id,category_version:cat.version,...(s?{subcategory_id:s.id,subcategory_version:s.version}:{})});}}><option value="">{w.none}</option>{children.map(row=><option key={row.id} value={row.id}>{catalogLabel(row,language)} · {row.code} · {w.version} {row.version}</option>)}</select></label>}
  {childCursor&&<button type="button" disabled={disabled||busy} className="underline" onClick={()=>load(cat.id,childCursor)}>{w.moreChildren}</button>}
 </section>;
}
