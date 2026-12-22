// FIX-02A: copied identifiers/shape from the documented Preview web pilot.
// These factories return detached test data. They never read the browser or Supabase.
export const historicalOrg='5500b0ab-fa37-4232-89ae-31d70ccc56a9';
export const historicalUser='e0075bde-e518-4898-aabe-c34ecc3deb29';
export const historicalScope=historicalOrg+':'+historicalUser;
export const testUuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
export function historicalUnitConflicts(){
 return [
  {key:historicalScope+':op:9a8a4bd4-b7df-42da-86e4-50ec2de9a718',scope:historicalScope,type:'operation',state:'conflict',created:1797775969986,revision:'f56a33f7-90ac-4266-aa9b-61fc5d268660',sessionKey:null,error:'request_failed',photos:[],body:{org_id:historicalOrg,operation_id:'9a8a4bd4-b7df-42da-86e4-50ec2de9a718',action:'create_unit',data:{id:'bd364d01-fdc8-4719-928d-74c479532396',code:'kg',label:'Kilogramo',symbol:'kg',dimension:'custom',decimal_places:2}}},
  {key:historicalScope+':op:728e299d-8b05-4a4a-be07-8b03b69602da',scope:historicalScope,type:'operation',state:'conflict',created:1797824856844,revision:'c4493738-73d5-4acf-b9c0-d7f308511874',sessionKey:null,error:'request_failed',error_status:409,photos:[],body:{org_id:historicalOrg,operation_id:'728e299d-8b05-4a4a-be07-8b03b69602da',action:'create_unit',data:{id:'51a6f749-178e-464f-8dcc-3cd5914255a6',code:'tm',label:'Tonelada Metrica',symbol:'TM',dimension:'custom',decimal_places:2}}},
 ];
}
// Synthetic evidence belongs to a progress operation, NOT to the real kg/tm attempts.
export function historicalProgressWithEvidence(){
 const operation=testUuid(30),entry=testUuid(31),session=testUuid(32),order=testUuid(33);
 return {key:historicalScope+':legacy:'+operation,scope:historicalScope,type:'operation',state:'conflict',created:1700000000000,revision:testUuid(34),sessionKey:session,orderId:order,error:'version_conflict',error_status:409,
  body:{org_id:historicalOrg,operation_id:operation,action:'record_progress',data:{id:entry,session_id:session,work_order_id:order,expected_version:1,quantity:3,note:'Synthetic historical evidence'}},
  photos:[{id:testUuid(35),operation_id:testUuid(36),photo:{base64:'c3ludGhldGljLWV2aWRlbmNl',type:'image/png',attached_at:'2026-12-20T12:00:00.000Z'}}],
  photoErrors:{[testUuid(35)]:{status:409,code:'version_conflict',message:'Synthetic diagnostic',failed_at:'2026-12-20T12:00:01.000Z'}},archivedPhotos:[]};
}
export function dependentOrder(unit,index=100){
 return {org_id:historicalOrg,operation_id:testUuid(index),action:'save_order',data:{id:testUuid(index+1),title:'SYNTHETIC FIX-02A',activity_id:testUuid(90),unit_id:unit,target_quantity:10}};
}
