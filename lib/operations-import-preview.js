import {instant} from './automation-primitives.js';
export const importHeaders=['external_id','order_id','unit_id','quantity','captured_at','note'];
export const importLimits={bytes:262144,rows:500,note:1000};
const fail=code=>{throw Error(code);};
export function parseImportCsv(text,delimiter=','){
 if(typeof text!=='string'||![',',';'].includes(delimiter)||new TextEncoder().encode(text).length>importLimits.bytes)fail('file_limit');
 text=text.replace(/^\uFEFF/,'');if(!text||text.includes('\0'))fail('invalid_csv');
 const rows=[];let row=[],cell='',quoted=false,closed=false,start=true;
 function endCell(){row.push(cell);cell='';closed=false;start=true;}
 function endRow(){endCell();rows.push(row);row=[];if(rows.length>importLimits.rows+1)fail('row_limit');}
 for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=c;}
 else if(c===delimiter){endCell();}else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;endRow();}else if(c==='"'){if(!start||closed)fail('invalid_csv');quoted=true;start=false;}else{if(closed)fail('invalid_csv');cell+=c;start=false;}
 if(cell.length>importLimits.bytes)fail('file_limit');}
 if(quoted)fail('invalid_csv');if(row.length||cell!==''||closed)endRow();
 if(rows.length<2||rows[0].length!==importHeaders.length||rows[0].some((v,i)=>v!==importHeaders[i]))fail('invalid_header');
 return rows.slice(1);
}
const id=v=>/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
export function previewImportCsv(text,delimiter=','){
 const source=parseImportCsv(text,delimiter),seen=new Map();const rows=source.map((cells,index)=>{
 const raw=Object.fromEntries(importHeaders.map((k,i)=>[k,cells[i]??''])),errors=[];const error=(field,code)=>errors.push({field,code});
 if(cells.length!==6)error('row','columns');
 const value={...raw,external_id:raw.external_id.trim(),order_id:raw.order_id.trim().toLowerCase(),unit_id:raw.unit_id.trim().toLowerCase(),quantity:raw.quantity.trim(),captured_at:raw.captured_at.trim()};
 if(!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/.test(value.external_id))error('external_id','external_id');
 for(const key of ['order_id','unit_id'])if(!id(value[key]))error(key,'uuid');
 if(!/^(0|[1-9][0-9]{0,11})(\.[0-9]{1,6})?$/.test(value.quantity)||!/[1-9]/.test(value.quantity))error('quantity','quantity');
 try{value.captured_at=instant(value.captured_at).text;}catch{error('captured_at','timestamp');}
 if(raw.note.length>importLimits.note||/[\x00-\x09\x0b\x0c\x0e-\x1f\x7f]/.test(raw.note))error('note','note');
 const r={record:index+1,value,errors};if(value.external_id){const prior=seen.get(value.external_id);if(prior){if(!prior.errors.some(x=>x.code==='duplicate'))prior.errors.push({field:'external_id',code:'duplicate'});error('external_id','duplicate');}else seen.set(value.external_id,r);}return r;
 });
 return {schema_version:1,kind:'external_csv_preview',references_verified:false,records:rows.length,valid:rows.filter(r=>r.errors.length===0).length,invalid:rows.filter(r=>r.errors.length>0).length,rows};
}
