// Shared contract for the future editor, renderer and API. No eval, HTML or expressions.
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const object=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&[Object.prototype,null].includes(Object.getPrototypeOf(o));
const identifier=s=>typeof s==='string'&&/^[a-z][a-z0-9_]{0,39}$/.test(s)&&!['constructor','prototype','__proto__'].includes(s);
const allowed=(o,keys)=>object(o)&&Object.keys(o).every(k=>keys.includes(k));
const text=(s,max)=>typeof s==='string'&&s.trim().length>0&&s.length<=max;
const translated=(o,max)=>allowed(o,['es','en','fr'])&&text(o.es,max)&&Object.values(o).every(v=>text(v,max));
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(s);
const advanced=new Set(['photo','location','quantity']);
const types=new Set(['text','number','date','datetime','single_select','multi_select','boolean']);
const finite=n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=1e8;
export function validateFormDefinition(schema){
 const errors=[],bad=(path,code)=>errors.push({path,code});
 try{if(new TextEncoder().encode(JSON.stringify(schema)).length>48000)throw Error('size');}catch{return {ok:false,errors:[{path:'schema',code:'invalid_definition'}]};}
 if(!allowed(schema,['schema_version','title','description','fields'])||![1,2].includes(schema.schema_version)||!translated(schema.title,160)||(own(schema,'description')&&!translated(schema.description,2000))||!Array.isArray(schema.fields)||schema.fields.length<1||schema.fields.length>50)return {ok:false,errors:[{path:'schema',code:'invalid_definition'}]};
 const seen=new Map();
 schema.fields.forEach((f,index)=>{
  const path='fields.'+index;
  if(!object(f)||!identifier(f.id)||seen.has(f.id)||(!types.has(f.type)&&!(schema.schema_version===2&&advanced.has(f.type)))||!translated(f.label,160)||typeof f.required!=='boolean'||(own(f,'help')&&!translated(f.help,500))){bad(path,'invalid_field');return;}
  const extra=f.type==='text'?['min_length','max_length']:f.type==='quantity'?['min','max','unit']:f.type==='photo'?['max_photos']:f.type==='number'?['min','max','decimal_places']:['single_select','multi_select'].includes(f.type)?['options']:[];
  if(!allowed(f,['id','type','label','help','required','visible_if',...extra]))bad(path,'unsupported_setting');
  if(f.type==='text'&&(!Number.isInteger(f.max_length)||f.max_length<1||f.max_length>2000||(own(f,'min_length')&&(!Number.isInteger(f.min_length)||f.min_length<0||f.min_length>f.max_length))))bad(path,'invalid_text_limits');
  if(f.type==='number'&&(!Number.isInteger(f.decimal_places)||f.decimal_places<0||f.decimal_places>6||(own(f,'min')&&!finite(f.min))||(own(f,'max')&&!finite(f.max))||(own(f,'min')&&own(f,'max')&&f.min>f.max)))bad(path,'invalid_number_limits');
  if(f.type==='photo'&&(!Number.isInteger(f.max_photos)||f.max_photos<1||f.max_photos>3))bad(path,'invalid_photo_limits');
  if(f.type==='quantity'){
   const u=f.unit;
   if(!allowed(u,['id','label','symbol','decimal_places'])||!uuid(u.id)||!text(u.label,160)||!text(u.symbol,24)||!Number.isInteger(u.decimal_places)||u.decimal_places<0||u.decimal_places>6||(own(f,'min')&&!finite(f.min))||(own(f,'max')&&!finite(f.max))||(own(f,'min')&&own(f,'max')&&f.min>f.max))bad(path,'invalid_unit');
  }
  if(['single_select','multi_select'].includes(f.type)){
   const ids=new Set();if(!Array.isArray(f.options)||f.options.length<2||f.options.length>30)bad(path,'invalid_options');
   else for(const option of f.options){if(!allowed(option,['id','label'])||!identifier(option.id)||ids.has(option.id)||!translated(option.label,160))bad(path,'invalid_option');else ids.add(option.id);}
  }
  if(own(f,'visible_if')){const c=f.visible_if,source=object(c)?seen.get(c.field):null;
   if(!allowed(c,['field','equals'])||!own(c,'equals')||!source||!['boolean','single_select'].includes(source.type)||(source.type==='boolean'?typeof c.equals!=='boolean':!source.options?.some(o=>o.id===c.equals)))bad(path,'invalid_condition');
  }
  seen.set(f.id,f);
 });
 return {ok:errors.length===0,errors};
}
export function formFieldVisibility(schema,answers){
 const visible=Object.create(null);for(const f of schema.fields){const c=f.visible_if;visible[f.id]=!c||Boolean(visible[c.field]&&own(answers,c.field)&&answers[c.field]===c.equals);}return visible;
}
function dateValid(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const d=new Date(value+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;}
function decimalPlaces(n){const [base,exponent='0']=String(n).toLowerCase().split('e');return Math.max(0,(base.split('.')[1]?.length||0)-Number(exponent));}
export function validateFormAnswers(schema,answers){
 const definition=validateFormDefinition(schema);if(!definition.ok)return definition;
 try{if(new TextEncoder().encode(JSON.stringify(answers)).length>48000)throw Error('size');}catch{return {ok:false,errors:[{path:'answers',code:'invalid_answers'}]};}
 if(!object(answers)||Object.keys(answers).length>50)return {ok:false,errors:[{path:'answers',code:'invalid_answers'}]};
 const errors=[],bad=(id,code)=>errors.push({path:'answers.'+id,code}),fields=new Map(schema.fields.map(f=>[f.id,f]));
 for(const id of Object.keys(answers))if(!fields.has(id))bad(id,'unknown_field');
 const visible=formFieldVisibility(schema,answers);
 const photoIds=new Set();let photoCount=0;
 for(const f of schema.fields){
  const present=own(answers,f.id),v=answers[f.id];
  if(!visible[f.id]){if(present)bad(f.id,'hidden_field');continue;}
  const absent=!present||v===null||v===''||(Array.isArray(v)&&v.length===0);
  if(absent){if(f.required)bad(f.id,'required');else if(present&&v!==null&&v!==''&&!(Array.isArray(v)&&['multi_select','photo'].includes(f.type)))bad(f.id,'invalid_value');continue;}
  if(f.type==='photo'){
   if(!Array.isArray(v)||v.length>f.max_photos||v.some(x=>!uuid(x)||photoIds.has(x))||new Set(v).size!==v.length)bad(f.id,'invalid_photo');
   if(Array.isArray(v))for(const x of v){photoIds.add(x);photoCount++;}
  }
  if(f.type==='quantity'&&(!allowed(v,['value','unit_id'])||v.unit_id!==f.unit.id||!finite(v.value)||(own(f,'min')&&v.value<f.min)||(own(f,'max')&&v.value>f.max)||decimalPlaces(v.value)>f.unit.decimal_places))bad(f.id,'invalid_quantity');
  if(f.type==='location'&&(!allowed(v,['latitude','longitude','accuracy_m','captured_at'])||!Number.isFinite(v.latitude)||Math.abs(v.latitude)>90||!Number.isFinite(v.longitude)||Math.abs(v.longitude)>180||!Number.isFinite(v.accuracy_m)||v.accuracy_m<0||v.accuracy_m>100000||typeof v.captured_at!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(v.captured_at)||!dateValid(v.captured_at.slice(0,10))||!Number.isFinite(Date.parse(v.captured_at))||new Date(v.captured_at).toISOString().slice(0,19)!==v.captured_at.slice(0,19)))bad(f.id,'invalid_location');
  if(f.type==='text'&&(typeof v!=='string'||v.trim().length<(f.min_length??0)||v.length>f.max_length||(f.required&&!v.trim())))bad(f.id,'invalid_text');
  if(f.type==='number'&&(!finite(v)||(own(f,'min')&&v<f.min)||(own(f,'max')&&v>f.max)||decimalPlaces(v)>f.decimal_places))bad(f.id,'invalid_number');
  if(f.type==='boolean'&&typeof v!=='boolean')bad(f.id,'invalid_boolean');
  if(f.type==='date'&&!dateValid(v))bad(f.id,'invalid_date');
  if(f.type==='datetime'&&(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(v)||!dateValid(v.slice(0,10))||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,19)!==v.slice(0,19)))bad(f.id,'invalid_datetime');
  if(f.type==='single_select'&&!f.options.some(o=>o.id===v))bad(f.id,'invalid_option');
  if(f.type==='multi_select'&&(!Array.isArray(v)||v.length>f.options.length||new Set(v).size!==v.length||v.some(x=>!f.options.some(o=>o.id===x))))bad(f.id,'invalid_options');
 }
 if(photoCount>6)errors.push({path:'answers',code:'photo_limit'});
 return {ok:errors.length===0,errors};
}
export function formLabel(labels,language='es'){return labels?.[language.slice(0,2)]||labels?.es||'';}
