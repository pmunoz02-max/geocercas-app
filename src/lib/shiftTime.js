import {validateShiftPlan} from '../../lib/shift-plans.js';
const pad=(v,n=2)=>String(v).padStart(n,'0');
function parts(instant,zone){const f=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});return Object.fromEntries(f.formatToParts(new Date(instant)).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));}
export function shiftWallInput(instant,zone){const d=new Date(instant);if(!Number.isFinite(d.getTime()))throw Error('invalid_time');const p=parts(d,zone);return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}.${pad(d.getUTCMilliseconds(),3)}`;}
export function shiftTimeOptions(wall,zone){
 const m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(wall||'');if(!m)return [];
 const fields=m.slice(1,7).map(n=>Number(n||0)),millis=Number((m[7]||'').padEnd(3,'0')),base=Date.UTC(...[fields[0],fields[1]-1,...fields.slice(2)],millis),canonical=`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${pad(fields[5])}.${pad(millis,3)}`;
 if(new Date(base).toISOString().slice(0,23)!==canonical)return [];
 const offsets=new Set();
 for(let h=-48;h<=48;h+=6){const t=base+h*3600000,p=parts(t,zone),local=Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second);offsets.add((local-(t-millis))/60000);}
 const found=[];for(const offset of offsets){if(!Number.isInteger(offset))continue;const instant=new Date(base-offset*60000).toISOString();if(shiftWallInput(instant,zone)===canonical)found.push({instant,offset,label:'UTC'+(offset<0?'-':'+')+pad(Math.floor(Math.abs(offset)/60))+':'+pad(Math.abs(offset)%60)});}
 return found.sort((a,b)=>a.instant.localeCompare(b.instant));
}
export function shiftFormData(form,org){
 const errors={};if(!form.title?.trim()||form.title.trim().length>160)errors.title='required';if(!form.personal_id)errors.personal_id='required';
 let start=[],end=[];try{if(!form.time_zone||!(form.time_zone==='UTC'||form.time_zone.includes('/')))throw Error();start=shiftTimeOptions(form.start,form.time_zone);end=shiftTimeOptions(form.end,form.time_zone);}catch{errors.time_zone='zone';}
 const choose=(list,value,key)=>{if(!list.length){errors[key]='time';return null;}if(list.length===1)return list[0].instant;const option=list.find(p=>p.instant===value);if(!option)errors[key]='ambiguous';return option?.instant;};
 const from=choose(start,form.start_choice,'start'),to=choose(end,form.end_choice,'end');
 const rest=Number(form.planned_break_minutes),grace=Number(form.late_grace_minutes);
 if(form.planned_break_minutes===''||!Number.isInteger(rest)||rest<0||rest>720)errors.planned_break_minutes='break';
 if(form.late_grace_minutes===''||!Number.isInteger(grace)||grace<0||grace>180)errors.late_grace_minutes='grace';
 if(from&&to){const span=(Date.parse(to)-Date.parse(from))/60000;if(span<1||span>2160)errors.end='duration';else if(rest>=span)errors.planned_break_minutes='break';}
 if(Object.keys(errors).length){const error=Error('invalid_form');error.fields=errors;throw error;}
 return validateShiftPlan({org_id:org,personal_id:form.personal_id,work_order_id:form.work_order_id||null,title:form.title,time_zone:form.time_zone,planned_start:from,planned_end:to,planned_break_minutes:rest,late_grace_minutes:grace});
}
export function shiftEditForm(row){return {personal_id:row.personal_id,work_order_id:row.work_order_id||'',title:row.title,time_zone:row.time_zone,start:shiftWallInput(row.planned_start,row.time_zone),end:shiftWallInput(row.planned_end,row.time_zone),start_choice:new Date(row.planned_start).toISOString(),end_choice:new Date(row.planned_end).toISOString(),planned_break_minutes:row.planned_break_minutes,late_grace_minutes:row.late_grace_minutes};}
