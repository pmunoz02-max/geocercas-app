// Shared planned-schedule contract. Attendance and worked time remain separate.
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const instant=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
export function validateShiftPlan(value){
 const allowed=new Set(['org_id','personal_id','work_order_id','title','time_zone','planned_start','planned_end','planned_break_minutes','late_grace_minutes']);
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!allowed.has(k)))throw Error('invalid_shift_plan');
 const p={...value,work_order_id:value.work_order_id??null,planned_break_minutes:value.planned_break_minutes??0,late_grace_minutes:value.late_grace_minutes??0};
 if(!uuid(p.org_id)||!uuid(p.personal_id)||(p.work_order_id!==null&&!uuid(p.work_order_id))||typeof p.title!=='string'||p.title.trim().length<1||p.title.trim().length>160)throw Error('invalid_shift_plan');
 if(typeof p.time_zone!=='string'||p.time_zone.length>80||p.time_zone!==p.time_zone.trim()||!(p.time_zone==='UTC'||p.time_zone.includes('/')))throw Error('invalid_shift_time_zone');
 try{new Intl.DateTimeFormat('en',{timeZone:p.time_zone}).format(0);}catch{throw Error('invalid_shift_time_zone');}
 if(!instant(p.planned_start)||!instant(p.planned_end))throw Error('invalid_shift_time');
 const minutes=(Date.parse(p.planned_end)-Date.parse(p.planned_start))/60000;
 if(minutes<1||minutes>2160||!Number.isInteger(p.planned_break_minutes)||p.planned_break_minutes<0||p.planned_break_minutes>720||p.planned_break_minutes>=minutes||!Number.isInteger(p.late_grace_minutes)||p.late_grace_minutes<0||p.late_grace_minutes>180)throw Error('invalid_shift_time');
 return {...p,title:p.title.trim()};
}
export function plannedShiftSummary(value){const p=validateShiftPlan(value),span=(Date.parse(p.planned_end)-Date.parse(p.planned_start))/60000;return {kind:'planned_schedule_only',time_zone:p.time_zone,planned_elapsed_minutes:span,planned_break_minutes:p.planned_break_minutes,planned_net_minutes:span-p.planned_break_minutes};}
