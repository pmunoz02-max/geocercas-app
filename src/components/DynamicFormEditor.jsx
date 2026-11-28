import React,{useState} from 'react';
import {formLabel,validateFormDefinition} from '../../lib/dynamic-forms';
import {formErrorMessage} from '../lib/formErrors';
const box='w-full rounded-xl border border-slate-300 bg-white p-2 text-slate-900';
const locales=['es','en','fr'];
const id=prefix=>prefix+'_'+crypto.randomUUID().slice(0,8);
const option=()=>({id:id('o'),label:{es:''}});
export default function DynamicFormEditor({initialDefinition,initialCode='',newForm=false,disabled=false,language,w,onSave,onDirty}){
 const [definition,setDefinition]=useState(()=>structuredClone(initialDefinition||{schema_version:1,title:{es:''},fields:[]})),[code,setCode]=useState(initialCode),[errors,setErrors]=useState([]),[attempted,setAttempted]=useState(false);
 const validation=()=>{const result=validateFormDefinition(definition);const list=[...result.errors];if(newForm&&!/^[a-z][a-z0-9_]{0,39}$/.test(code))list.push({path:'code',code:'invalid_code'});return list;};
 const currentErrors=attempted?validation():errors;
 const messages=path=>currentErrors.filter(e=>e.path===path).map((e,i)=><p key={i} role="alert" className="text-sm font-medium text-red-700">{formErrorMessage(e.code,language,w)}</p>);
 const edit=fn=>{onDirty?.();setDefinition(old=>{const next=structuredClone(old);fn(next);return next;});};
 const translations=(value,onChange,label)=><div className="grid gap-2 sm:grid-cols-3">{locales.map(lang=><label key={lang}>{label} ({lang.toUpperCase()})<input className={box} value={value?.[lang]??''} maxLength={160} onChange={e=>onChange(lang,e.target.value)}/></label>)}</div>;
 const translated=(target,lang,value)=>{if(value||lang==='es')target[lang]=value;else delete target[lang];};
 return <form noValidate className="space-y-4" onSubmit={e=>{e.preventDefault();setAttempted(true);const list=validation();setErrors(list);if(!list.length)onSave(definition,code);}}><fieldset disabled={disabled} className="space-y-4">
 {newForm&&<label className="block">{w.code}<input className={box} required maxLength={40} pattern="[a-z][a-z0-9_]*" value={code} onChange={e=>{onDirty?.();setCode(e.target.value);}}/><span className="text-sm">{w.codeHelp}</span>{messages('code')}</label>}
 {translations(definition.title,(lang,value)=>edit(d=>translated(d.title,lang,value)),w.formTitle)}
 {messages('schema')}<h3 className="font-bold">{w.fields}</h3>{definition.fields.map((f,index)=><details key={f.id} open className="space-y-3 rounded-xl border p-3"><summary>{index+1}. {formLabel(f.label,language)||w.label}</summary>
 {translations(f.label,(lang,value)=>edit(d=>translated(d.fields[index].label,lang,value)),w.label)}
 <label>{w.fieldType}<select className={box} value={f.type} onChange={e=>edit(d=>{const old=d.fields[index],type=e.target.value;d.fields[index]={id:old.id,type,label:old.label,required:old.required,...(old.help?{help:old.help}:{}),...(old.visible_if?{visible_if:old.visible_if}:{}),...(type==='text'?{max_length:2000}:type==='number'?{decimal_places:0}:['single_select','multi_select'].includes(type)?{options:[option(),option()]}:{})};})}>{Object.entries(w.types).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
 <label className="ml-3 inline-flex gap-2"><input type="checkbox" checked={f.required} onChange={e=>edit(d=>{d.fields[index].required=e.target.checked;})}/>{w.required}</label>
 {f.type==='text'&&<label>{w.textLimit}<input className={box} type="number" min="1" max="2000" value={f.max_length} onChange={e=>edit(d=>{d.fields[index].max_length=Number(e.target.value);})}/></label>}
 {f.type==='number'&&<div className="grid gap-2 sm:grid-cols-3">{['min','max','decimal_places'].map(key=><label key={key}>{key==='min'?w.minimum:key==='max'?w.maximum:w.decimals}<input className={box} type="number" step={key==='decimal_places'?1:'any'} min={key==='decimal_places'?0:undefined} max={key==='decimal_places'?6:undefined} value={f[key]??''} onChange={e=>edit(d=>{if(e.target.value==='')delete d.fields[index][key];else d.fields[index][key]=Number(e.target.value);})}/></label>)}</div>}
 {f.options&&<div className="space-y-2"><h4>{w.options}</h4>{f.options.map((o,i)=><div key={o.id}>{translations(o.label,(lang,value)=>edit(d=>translated(d.fields[index].options[i].label,lang,value)),w.label)}<button type="button" disabled={f.options.length<=2} className="underline" onClick={()=>edit(d=>{d.fields[index].options.splice(i,1);})}>{w.removeOption}</button></div>)}<button type="button" className="underline" disabled={f.options.length>=30} onClick={()=>edit(d=>{d.fields[index].options.push(option());})}>{w.addOption}</button></div>}
 <label>{w.condition}<select className={box} value={f.visible_if?.field||''} onChange={e=>edit(d=>{const source=d.fields.find(x=>x.id===e.target.value);if(!source)delete d.fields[index].visible_if;else d.fields[index].visible_if={field:source.id,equals:source.type==='boolean'?true:source.options[0].id};})}><option value="">{w.always}</option>{definition.fields.slice(0,index).filter(s=>['boolean','single_select'].includes(s.type)).map(s=><option key={s.id} value={s.id}>{formLabel(s.label,language)}</option>)}</select></label>
 {f.visible_if&&(()=>{const source=definition.fields.find(s=>s.id===f.visible_if.field);return <label>{w.equals}<select className={box} value={String(f.visible_if.equals)} onChange={e=>edit(d=>{d.fields[index].visible_if.equals=source?.type==='boolean'?e.target.value==='true':e.target.value;})}>{source?.type==='boolean'?<><option value="true">{w.yes}</option><option value="false">{w.no}</option></>:source?.options?.map(o=><option key={o.id} value={o.id}>{formLabel(o.label,language)}</option>)}</select></label>;})()}
 {messages('fields.'+index)}<button type="button" className="underline" onClick={()=>edit(d=>{d.fields.splice(index,1);})}>{w.removeField}</button></details>)}
 <button type="button" className="underline" disabled={definition.fields.length>=50} onClick={()=>edit(d=>{d.fields.push({id:id('q'),type:'text',label:{es:''},required:true,max_length:2000});})}>{w.addField}</button>
 <button className="ml-4 rounded-xl bg-emerald-700 px-4 py-2 text-white disabled:opacity-50">{w.saveDraft}</button></fieldset></form>;
}
