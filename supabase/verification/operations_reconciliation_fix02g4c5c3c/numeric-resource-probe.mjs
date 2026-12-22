import {validateHistoricalReconciliation as validate} from '../../../server/operations/reconciliationValidation.js';
const brand=new WeakMap(),n=Object.freeze(Object.create(null));brand.set(n,'1'+'0'.repeat(100000)+'1');
const numberText=v=>v&&typeof v==='object'&&brand.has(v)?brand.get(v):typeof v==='number'?String(v):null;
const id='00000000-0000-0000-0000-000000000001';
const request={org_id:id,operation_id:id,action:'attach_photo',data:{id,progress_id:id,sha256:'a'.repeat(64),mime_type:'image/png',byte_size:1,attached_at:'2000-01-01',location:{n}}};
console.log(JSON.stringify({stage:'before',rss:process.memoryUsage().rss,lexeme_length:brand.get(n).length}));
const before=performance.now();const result=validate(request,{numberText});
console.log(JSON.stringify({elapsed_ms:performance.now()-before,ok:result.ok,issues:result.issues}));
