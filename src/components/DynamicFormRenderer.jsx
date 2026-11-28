import React,{useState} from 'react';
import {formLabel,formFieldVisibility,validateFormAnswers} from '../../lib/dynamic-forms';
import {formErrorMessage} from '../lib/formErrors';
const box='w-full rounded-xl border border-slate-300 bg-white p-3 text-slate-900';
export function pruneFormAnswers(definition,answers){const visible=formFieldVisibility(definition,answers);return Object.fromEntries(Object.entries(answers).filter(([id])=>visible[id]));}
export default function DynamicFormRenderer({definition,language,w,disabled=false,onSubmit,initialAnswers=null}){
 const [answers,setAnswers]=useState(initialAnswers||{}),[errors,setErrors]=useState([]),[attempted,setAttempted]=useState(false);
 const currentErrors=attempted?validateFormAnswers(definition,answers).errors:errors;
 const visible=formFieldVisibility(definition,answers),change=(id,value)=>setAnswers(old=>{const next={...old};if(value===undefined)delete next[id];else next[id]=value;return pruneFormAnswers(definition,next);});
 return <form noValidate className="space-y-4" onSubmit={e=>{e.preventDefault();setAttempted(true);const validation=validateFormAnswers(definition,answers);setErrors(validation.errors);if(validation.ok)onSubmit?.(answers);}}><h3 className="font-bold">{formLabel(definition.title,language)}</h3>{definition.description&&<p>{formLabel(definition.description,language)}</p>}
 {definition.fields.filter(f=>visible[f.id]).map(f=><div key={f.id} className="space-y-1"><label htmlFor={'form-'+f.id}>{formLabel(f.label,language)}{f.required?' *':''}{f.type==='datetime'?' ('+w.utc+')':''}</label>{f.help&&<p className="text-sm">{formLabel(f.help,language)}</p>}
 {f.type==='text'?<input id={'form-'+f.id} className={box} value={answers[f.id]??''} maxLength={f.max_length} disabled={disabled} onChange={e=>change(f.id,e.target.value)}/>:
 f.type==='number'?<input id={'form-'+f.id} className={box} type="number" min={f.min} max={f.max} step={10**-f.decimal_places} value={answers[f.id]??''} disabled={disabled} onChange={e=>change(f.id,e.target.value===''?undefined:Number(e.target.value))}/>:
 f.type==='date'?<input id={'form-'+f.id} className={box} type="date" value={answers[f.id]??''} disabled={disabled} onChange={e=>change(f.id,e.target.value||undefined)}/>:
 f.type==='datetime'?<input id={'form-'+f.id} className={box} type="datetime-local" step="1" value={answers[f.id]?.slice(0,19)??''} disabled={disabled} onChange={e=>{const t=e.target.value?new Date(e.target.value+'Z'):null;change(f.id,t&&Number.isFinite(t.getTime())?t.toISOString():undefined);}}/>:
 f.type==='boolean'?<select id={'form-'+f.id} className={box} disabled={disabled} value={answers[f.id]===undefined?'':String(answers[f.id])} onChange={e=>change(f.id,e.target.value===''?undefined:e.target.value==='true')}><option value="">{w.select}</option><option value="true">{w.yes}</option><option value="false">{w.no}</option></select>:
 f.type==='single_select'?<select id={'form-'+f.id} className={box} disabled={disabled} value={answers[f.id]??''} onChange={e=>change(f.id,e.target.value||undefined)}><option value="">{w.select}</option>{f.options.map(o=><option key={o.id} value={o.id}>{formLabel(o.label,language)}</option>)}</select>:
 <fieldset id={'form-'+f.id} disabled={disabled}>{f.options.map(o=><label key={o.id} className="mr-4 inline-flex gap-2"><input type="checkbox" checked={(answers[f.id]||[]).includes(o.id)} onChange={e=>change(f.id,e.target.checked?[...(answers[f.id]||[]),o.id]:(answers[f.id]||[]).filter(x=>x!==o.id))}/>{formLabel(o.label,language)}</label>)}</fieldset>}
 {currentErrors.filter(e=>e.path==='answers.'+f.id).map((e,i)=><p key={i} role="alert" className="text-sm font-medium text-red-700">{formErrorMessage(e.code,language,w)}</p>)}</div>)}
 {currentErrors.some(e=>!e.path.startsWith('answers.'))&&<p role="alert" className="text-red-700">{w.validation}</p>}{onSubmit&&<button disabled={disabled} className="rounded-xl bg-emerald-700 px-4 py-2 text-white disabled:opacity-50">{w.submit}</button>}</form>;
}
