const prefix=(org,user,archived=false)=>'geofield.forms.'+(archived?'archive:':'pending:')+org+':'+user+':';
export function listFormsJournal(org,user,archived=false){
 const start=prefix(org,user,archived),items=[];
 for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(!key?.startsWith(start))continue;const body=JSON.parse(localStorage.getItem(key));if(body.org_id!==org||key!==start+body.operation_id)throw Error('invalid_journal');items.push(body);}
 return items.sort((a,b)=>a.operation_id.localeCompare(b.operation_id));
}
export function storeFormsJournal(org,user,body){
 if(body.org_id!==org||!body.operation_id||listFormsJournal(org,user).length)throw Error('pending_operation');
 // One key per UUID also preserves simultaneous intents from two tabs.
 localStorage.setItem(prefix(org,user)+body.operation_id,JSON.stringify(body));
}
export function confirmFormsJournal(org,user,operation){localStorage.removeItem(prefix(org,user)+operation);}
export function archiveFormsJournal(org,user,operation){const key=prefix(org,user)+operation,raw=localStorage.getItem(key);if(!raw)throw Error('not_found');localStorage.setItem(prefix(org,user,true)+operation,raw);localStorage.removeItem(key);}
