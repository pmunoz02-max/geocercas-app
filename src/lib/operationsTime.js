import {localReportTime,localTimeZone} from './reportTime';
export function operationsTimeZone(configured){
 for(const zone of [configured,localTimeZone(),'UTC']){if(typeof zone!=='string'||!zone)continue;try{new Intl.DateTimeFormat('en',{timeZone:zone});return zone;}catch{}}
 return 'UTC';
}
export function operationsTime(value,language='es',configured){
 const locale=['es','en','fr'].includes(language?.slice(0,2).toLowerCase())?language.slice(0,2).toLowerCase():'es';
 // Only instants with an explicit offset; never reinterpret a floating local date.
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value))return '—';
 const day=value.slice(0,10),parsed=new Date(day+'T00:00:00Z');if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==day)return '—';
 try{return localReportTime(value,locale,operationsTimeZone(configured))||'—';}catch{return '—';}
}
