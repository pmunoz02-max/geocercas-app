// Administrative catalog only. No writes, UUID reuse, reactivation or payload normalization.
export const validOperationsUnitCode=code=>typeof code==='string'&&/^[a-z][a-z0-9_]{0,39}$/.test(code);
export function operationsUnitCodeIssue(code,items,orgId){
 if(!validOperationsUnitCode(code))return 'invalid';
 const found=items.filter(unit=>unit?.org_id===orgId&&unit.code===code);
 if(found.some(unit=>unit.active===false))return 'inactive';
 if(found.some(unit=>unit.active===true))return 'active';
 return null;
}
export async function readOperationsUnitCatalog(api,orgId,isCurrent=()=>true){
 const items=[],ids=new Set(),cursors=new Set();let cursor;
 do{
  if(!isCurrent())throw Error('cancelled');
  const page=await api(null,{mode:'units',...(cursor?{cursor}:{})});
  if(!isCurrent())throw Error('cancelled');
  if(!Array.isArray(page?.items))throw Error('invalid_response');
  for(const unit of page.items){
   if(!unit||unit.org_id!==orgId||typeof unit.id!=='string'||!unit.id||!validOperationsUnitCode(unit.code)||typeof unit.active!=='boolean'||ids.has(unit.id))throw Error('invalid_response');
   ids.add(unit.id);items.push(unit);
  }
  cursor=page.next_cursor;
  if(cursor){if(typeof cursor!=='string'||cursors.has(cursor)||cursors.size>=999)throw Error('incomplete');cursors.add(cursor);}
 }while(cursor);
 return items;
}
export function cachedOperationsUnitCatalog(value,scope,orgId){
 if(value?.scope!==scope||value?.orgId!==orgId||value?.complete!==true||!Array.isArray(value.items))return [];
 return value.items.filter(unit=>unit?.org_id===orgId&&typeof unit.id==='string'&&validOperationsUnitCode(unit.code)&&typeof unit.active==='boolean');
}
