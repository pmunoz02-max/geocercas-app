import {validateHistoricalReconciliation as validate} from '../../../server/operations/reconciliationValidation.js';
const brand=new WeakMap(),id='00000000-0000-0000-0000-000000000001';
const numberText=v=>v&&typeof v==='object'&&brand.has(v)?brand.get(v):typeof v==='number'?String(v):null;
const rows=[],rss_before=process.memoryUsage().rss,start=performance.now();
for(const zeros of [1000,10000,50000,100000])for(const mode of ['interior','trailing','mixed']){
 const lex=mode==='interior'?'1'+'0'.repeat(zeros)+'1':mode==='trailing'?'1'+'0'.repeat(zeros):'1'+'0'.repeat(zeros)+'1'+'0'.repeat(zeros/10);
 const n=Object.freeze(Object.create(null));brand.set(n,lex);
 const data=Object.freeze({id,progress_id:id,sha256:'a'.repeat(64),mime_type:'image/png',byte_size:1,attached_at:'2000-01-01',location:Object.freeze({n})});
 const request=Object.freeze({org_id:id,operation_id:id,action:'attach_photo',data});
 const before=performance.now(),result=validate(request,{numberText});
 rows.push({zeros,mode,lexeme_length:lex.length,elapsed_ms:performance.now()-before,ok:result.ok,preserved:brand.get(n)===lex,issues:result.issues});
}
console.log(JSON.stringify({elapsed_ms:performance.now()-start,rss_before,rss_after:process.memoryUsage().rss,rows}));
