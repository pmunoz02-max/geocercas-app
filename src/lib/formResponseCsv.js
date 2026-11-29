import {localReportTime,localTimeZone,reportTimeWords} from './reportTime';
import {csvDocument} from './csvDocument';
import {formLabel} from '../../lib/dynamic-forms';
export function formResponseCsv(detail,language,w,timeZone=localTimeZone()){
 const tw=reportTimeWords(language);
 const {response:r,version:v}=detail;
 const fields=v.definition.fields;
 const display=(field,value)=>{if(value===undefined||value===null)return '';if(field.type==='quantity')return String(value.value)+' '+field.unit.symbol+' ['+field.unit.id+']';if(field.type==='location')return [value.latitude,value.longitude,value.accuracy_m,value.captured_at].join(' | ');if(field.type==='photo')return value.join(' | ');if(field.options){const selected=id=>{const o=field.options.find(o=>o.id===id);return o?formLabel(o.label,language)+' ['+id+']':String(id);};return Array.isArray(value)?value.map(selected).join(' | '):selected(value);}return typeof value==='object'?JSON.stringify(value):String(value);};
 return csvDocument([['ID',w.assignment,'ID '+w.version,w.version,'SHA256',w.author,w.captured+' (UTC)',w.received+' (UTC)',tw.zone,w.captured+' ('+tw.local+')',w.received+' ('+tw.local+')',...fields.map(f=>formLabel(f.label,language)+' ['+f.id+']')],[r.id,r.assignment_id,v.id,v.version_number,r.schema_hash,r.actor_id,r.captured_at,r.received_at,timeZone,localReportTime(r.captured_at,language,timeZone),localReportTime(r.received_at,language,timeZone),...fields.map(f=>display(f,r.answers[f.id]))]]);
}
