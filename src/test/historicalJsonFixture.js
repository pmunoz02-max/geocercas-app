export const org='10000000-0000-4000-8000-000000000001';
export const user='00000000-0000-4000-8000-000000000001';
export const operation='00000000-0000-0000-0000-000000000099';
export const id='00000000-0000-0000-0000-000000000001';
export const reference='00000000-0000-0000-0000-000000000002';
export const previewEnv={VERCEL_ENV:'preview',SUPABASE_URL:'https://mujwsfhkocsuuahlrssn.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'synthetic-service-key'};
export function identityDb({role='owner',runtime=false}={}){
 const rows={organizations:{data:{id:org,active:true,suspended:false}},memberships:{data:[{org_id:org,user_id:user,role,revoked_at:null}]},org_members:{data:[{org_id:org,user_id:user,role,is_active:true}]},tracker_runtime_sessions:{data:{org_id:org,tracker_user_id:user,expires_at:'2099-01-01T00:00:00Z',revoked_at:null,active:true}}};
 return {rows,auth:{getUser:async()=>runtime?{error:{code:'bad_jwt',status:401}}:{data:{user:{id:user}}}},from(table){const q={select:()=>q,eq:()=>q,is:()=>q,maybeSingle:async()=>rows[table],then:(yes,no)=>Promise.resolve(rows[table]).then(yes,no)};return q;}};
}
export const identityRequest={headers:{authorization:'Bearer synthetic'}};
export const envelope=(action,data)=>'{"org_id":"'+org+'","operation_id":"'+operation+'","action":"'+action+'","data":'+data+'}';
export const samples=[
 {family:'C',action:'save_order',data:'{ "id":"'+id+'", "activity_id":"'+reference+'", "unit_id":"'+reference+'", "title":"Prueba \\u00f1", "target_quantity":2.000000, "expected_version":null, "scheduled_start":null }'},
 {family:'W',action:'save_crew',data:'{"id":"'+id+'","expected_version":0e0,"name":"Histórica","active":true}'},
 {family:'E',action:'record_progress',data:'{"id":"'+id+'","work_order_id":"'+reference+'","session_id":"'+reference+'","expected_version":1,"quantity":2.000000,"note":" Original "}'},
 {family:'D',action:'record_progress',data:'{"id":"'+id+'","work_order_id":"'+reference+'","session_id":"'+reference+'","expected_version":1,"quantity":2.000000,"captured_at":"01/02/2001 PST"}'},
 {family:'P',action:'attach_photo',data:'{"id":"'+id+'","progress_id":"'+reference+'","sha256":"'+'a'.repeat(64)+'","mime_type":"image/png","byte_size":1,"attached_at":"2000-01-01","location":{"large":9007199254740993,"precise":99999999999999.999999,"negativeZero":-0,"exponent":0.01e2}}'},
];
export function responseRaw(action='save_order',{actor=user,organization=org,status='confirmed',receipt='{"quantity":2.000000,"version":9223372036854775807}'}={}){
 return '{"contract_version":1,"observed_at":"2000-01-01T00:00:00Z","scope":{"org_id":"'+organization+'","actor_id":"'+actor+'"},"operation_id":"'+operation+'","action":"'+action+'","request":{"status":"'+status+'","payload_match":true,"receipt":'+receipt+'},"entities":[],"prerequisites":[],"warnings":[],"photo_evidence":null,"can_dispatch":false}';
}
