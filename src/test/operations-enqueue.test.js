import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {indexedDB,IDBKeyRange} from 'fake-indexeddb';
import {acknowledgeOperation,archiveOperationsOrder,cacheOperations,cacheOperationsCrews,cachedOperations,cachedOperationsSession,enqueueOperation,flushOperations,markOperation,queueOperation,records} from '../lib/operationsOffline';
import {operationsReceipt} from './operationsReceiptFixture';

const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const org=uuid(1),user=uuid(2),scope=org+':'+user;
const progress=(n,version=1,session='session')=>({org_id:org,operation_id:uuid(n),action:'record_progress',data:{id:uuid(n+100),session_id:session,work_order_id:'order',expected_version:version,quantity:2}});
const unit=(n,code='kg')=>({org_id:org,operation_id:uuid(n),action:'create_unit',data:{id:uuid(n+100),code,label:'Unit',symbol:code,dimension:'custom',decimal_places:0}});
const order=(n,unitId)=>({org_id:org,operation_id:uuid(n),action:'save_order',data:{id:uuid(n+100),title:'Order',unit_id:unitId,activity_id:'activity',target_quantity:2}});
const transition=(n,action='pause',version=1,session='session',order='order')=>({org_id:org,operation_id:uuid(n),action,data:{id:session,work_order_id:order,expected_version:version}});
const sessionCache=(version,id='session',order='order',actor=user)=>({id,org_id:org,actor_id:actor,work_order_id:order,version,state:'active'});
const active=async value=>(await records(value||scope)).filter(row=>row.type==='operation');
let descriptor;

beforeEach(async()=>{
 globalThis.indexedDB=indexedDB;globalThis.IDBKeyRange=IDBKeyRange;descriptor=Object.getOwnPropertyDescriptor(navigator,'locks');
 await new Promise((resolve,reject)=>{const request=indexedDB.deleteDatabase('geofield-operations-v1');request.onsuccess=resolve;request.onerror=()=>reject(request.error);});
});
afterEach(()=>{if(descriptor)Object.defineProperty(navigator,'locks',descriptor);else delete navigator.locks;vi.restoreAllMocks();});

function locks(enabled){
 if(!enabled){Object.defineProperty(navigator,'locks',{configurable:true,value:undefined});return null;}
 const request=vi.fn(async(_name,callback)=>callback());
 Object.defineProperty(navigator,'locks',{configurable:true,value:{request}});
 return request;
}

describe('atomic Operations enqueue',()=>{
 it.each([false,true])('serializes concurrent same-version writes with Web Locks=%s',async enabled=>{
  const lock=locks(enabled),a=progress(1),b=progress(2);
  const results=await Promise.all([enqueueOperation(scope,a),enqueueOperation(scope,b)]);
  expect(results.filter(result=>result.queued)).toHaveLength(1);
  const rejected=results.find(result=>!result.queued);
  expect(rejected.blocker.reason).toBe('pending');
  const stored=await active();
  expect(stored).toHaveLength(1);
  expect(stored[0].body.operation_id).toBe(results.find(result=>result.queued).row.body.operation_id);
  expect(stored[0].body.data.expected_version).toBe(1);
  expect(lock?.mock.calls??[]).toEqual([]);
 });

 it.each([false,true])('allows concurrent independent operations and distinct versions with Web Locks=%s',async enabled=>{
  locks(enabled);
  const results=await Promise.all([enqueueOperation(scope,progress(1,1)),enqueueOperation(scope,progress(2,2)),enqueueOperation(scope,progress(3,1,'other-session'))]);
  expect(results.every(result=>result.queued)).toBe(true);
  expect((await active()).map(row=>row.body.operation_id).sort()).toEqual([uuid(1),uuid(2),uuid(3)]);
 });

 it.each([false,true])('replays identical UUID/body/photos without adding a second row with Web Locks=%s',async enabled=>{
  locks(enabled);
  const body=progress(1),photos=[{id:'photo',operation_id:uuid(20),photo:{base64:'bytes',type:'image/png'}},{id:'other-photo',operation_id:uuid(21),photo:{base64:'other'}}];
  const results=await Promise.all([enqueueOperation(scope,body,photos),enqueueOperation(scope,{...body,data:{...body.data}},[photos[1],{...photos[0],photo:{type:'image/png',base64:'bytes'}}])]);
  expect(results.every(result=>result.queued)).toBe(true);
  expect(results.filter(result=>result.existing)).toHaveLength(1);
  expect(results[0].row).toEqual(results[1].row);
  expect(await active()).toHaveLength(1);
  expect((await active())[0].photos).toEqual(photos);
 });

 it('rejects changed bodies or photos for the same UUID without overwriting evidence',async()=>{
  const body=progress(1),photo={id:'photo',operation_id:uuid(20),photo:{base64:'original'}};
  await enqueueOperation(scope,body,[photo]);
  const changed=await enqueueOperation(scope,{...body,data:{...body.data,quantity:3}},[photo]);
  const changedPhoto=await enqueueOperation(scope,body,[{...photo,photo:{base64:'changed'}}]);
  expect(changed).toMatchObject({queued:false,blocker:{code:'operation_conflict'}});
  expect(changedPhoto).toMatchObject({queued:false,blocker:{code:'operation_conflict'}});
  expect((await active())[0]).toMatchObject({body,photos:[photo]});
 });

 it('checks historical and pending dependencies in the same transaction without blocking independent units',async()=>{
  const kg=unit(1),dependent=order(2,kg.data.id),independent=order(3,uuid(999));
  const row=await queueOperation(scope,kg);
  const pending=await enqueueOperation(scope,dependent);
  expect(pending).toMatchObject({queued:false,blocker:{reason:'pending'}});
  await markOperation(row,'conflict','request_failed');
  const conflicted=await enqueueOperation(scope,dependent);
  expect(conflicted).toMatchObject({queued:false,blocker:{reason:'conflict'}});
  expect(await enqueueOperation(scope,independent)).toMatchObject({queued:true});
  expect((await active()).map(item=>item.body.operation_id)).toEqual([kg.operation_id,independent.operation_id]);
 });

 it('keeps identical UUIDs scoped and does not reopen an archived operation',async()=>{
  const body=progress(1),otherScope=org+':'+uuid(3),otherOrg=uuid(4)+':'+user;
  expect(await enqueueOperation(scope,body)).toMatchObject({queued:true});
  expect(await enqueueOperation(otherScope,body)).toMatchObject({queued:true});
  expect(await enqueueOperation(otherOrg,{...body,org_id:uuid(4)})).toMatchObject({queued:true});
  await archiveOperationsOrder(scope,body.operation_id);
  expect(await enqueueOperation(scope,body)).toMatchObject({queued:false,blocker:{reason:'archived',code:'operation_archived'}});
  expect((await active(otherScope))).toHaveLength(1);
  expect((await active(otherOrg))).toHaveLength(1);
 });

 it('preserves the existing dispatch Web Lock separately from transactional enqueue',async()=>{
  const lock=locks(true),body=progress(1);
  await enqueueOperation(scope,body);
  expect(lock).not.toHaveBeenCalled();
  await flushOperations(scope,async sent=>operationsReceipt(sent,user));
  expect(lock).toHaveBeenCalledWith('operations:'+scope,expect.any(Function));
 });

 it.each([false,true])('rejects a stale second tab after acknowledgment without rewriting its UUID/body with Web Locks=%s',async enabled=>{
  locks(enabled);
  const first=progress(1);
  await enqueueOperation(scope,first);
  await flushOperations(scope,async sent=>operationsReceipt(sent,user));
  expect(await cachedOperations(scope,'session:order')).toMatchObject({id:'session',work_order_id:'order',version:2});
  const stale=progress(2,1),otherStale=progress(4,1),current=progress(3,2);
  const [rejected,rejectedAgain,accepted]=await Promise.all([enqueueOperation(scope,stale),enqueueOperation(scope,otherStale),enqueueOperation(scope,current)]);
  expect(rejected).toMatchObject({queued:false,blocker:{resource:'session',id:'session',reason:'conflict',code:'version_conflict',expectedVersion:1,confirmedVersion:2}});
  expect(rejectedAgain).toMatchObject({queued:false,blocker:{code:'version_conflict',expectedVersion:1,confirmedVersion:2}});
  expect(stale.data.expected_version).toBe(1);
  expect(accepted).toMatchObject({queued:true});
  expect((await active()).map(row=>row.body.operation_id)).toEqual([current.operation_id]);
  expect(await enqueueOperation(scope,current)).toMatchObject({queued:true,existing:true});
 });

 it('checks only matching session, order, organization and user identities in the cache',async()=>{
  const candidate=progress(1);
  await cacheOperations(scope,'session:order',sessionCache(8,'other-session'));
  expect(await enqueueOperation(scope,candidate)).toMatchObject({queued:true});
  await archiveOperationsOrder(scope,candidate.operation_id);
  await cacheOperations(scope,'session:order',sessionCache(8,'session','other-order'));
  expect(await enqueueOperation(scope,progress(2))).toMatchObject({queued:true});
  await archiveOperationsOrder(scope,uuid(2));
  await cacheOperations(scope,'session:order',{...sessionCache(8),org_id:uuid(99)});
  expect(await enqueueOperation(scope,progress(3))).toMatchObject({queued:true});
  await archiveOperationsOrder(scope,uuid(3));
  await cacheOperations(scope,'session:order',sessionCache(8,'session','order',uuid(99)));
  expect(await enqueueOperation(scope,progress(4))).toMatchObject({queued:true});
  await archiveOperationsOrder(scope,uuid(4));
  await cacheOperations(org+':'+uuid(99),'session:order',sessionCache(8));
  await cacheOperations(scope,'session:order',{id:'session',work_order_id:'order',version:'8'});
  expect(await enqueueOperation(scope,progress(5))).toMatchObject({queued:true});
 });

 it('uses verified versions from order detail/list and binding order identity without rewriting bodies',async()=>{
  const publish=(n,version)=>({org_id:org,operation_id:uuid(n),action:'publish',data:{id:'order',expected_version:version}});
  await cacheOperations(scope,'list',{items:[{id:'other',org_id:org,version:99},{id:'order',org_id:org,version:3}]});
  await cacheOperations(scope,'order:order',{d:{order:{id:'order',org_id:org,version:2},participants:[{id:'participant',org_id:org,work_order_id:'order'}]}});
  expect(await enqueueOperation(scope,publish(1,2))).toMatchObject({queued:false,blocker:{resource:'order',id:'order',code:'version_conflict',confirmedVersion:3}});
  const binding={org_id:org,operation_id:uuid(2),action:'bind_participant_crew',data:{id:'participant',crew_id:'crew',expected_version:2}};
  expect(await enqueueOperation(scope,binding,[],'order')).toMatchObject({queued:false,blocker:{resource:'order',id:'order',code:'version_conflict'}});
  expect(await enqueueOperation(scope,{...binding,operation_id:uuid(3)},[],'wrong-order')).toMatchObject({queued:true});
  expect(await enqueueOperation(scope,{...binding,operation_id:uuid(8)},[],undefined,{scope,participantOrders:{participant:'order'}})).toMatchObject({queued:false,blocker:{resource:'order',id:'order',code:'version_conflict'}});
  expect(await enqueueOperation(scope,publish(4,3))).toMatchObject({queued:true});
  expect((await active()).find(row=>row.body.operation_id===uuid(4)).body.data.expected_version).toBe(3);
 });

 it('requires a matching scope for participant mappings before checking order versions',async()=>{
  await cacheOperations(scope,'order:wrong',{d:{order:{id:'wrong',org_id:org,version:9}}});
  const binding=n=>({org_id:org,operation_id:uuid(n),action:'bind_participant_crew',data:{id:'participant',crew_id:'crew',expected_version:2}});
  for(const [n,context] of [[1,{participantOrders:{participant:'wrong'}}],[2,{scope:'other-org:user',participantOrders:{participant:'wrong'}}],[3,{scope,participantOrders:{participant:{orderId:'wrong',scope:'org:other-user'}}}]]){
   const body=binding(n);expect(await enqueueOperation(scope,body,[],undefined,context)).toMatchObject({queued:true});await archiveOperationsOrder(scope,body.operation_id);
  }
  expect(await enqueueOperation(scope,binding(4),[],undefined,{scope,participantOrders:{participant:'wrong'}})).toMatchObject({queued:false,blocker:{code:'version_conflict',id:'wrong',confirmedVersion:9}});
 });

 it('uses same-scope queued participant evidence over incorrect external mappings and ignores ambiguity',async()=>{
  await cacheOperations(scope,'order:order',{d:{order:{id:'order',org_id:org,version:9}}});
  const participant=(n,order)=>({org_id:org,operation_id:uuid(n),action:'set_participant',data:{id:order,participant_id:'participant',personal_id:'person',active:true,expected_version:1}});
  await queueOperation(scope,participant(1,'order'));
  const binding=n=>({org_id:org,operation_id:uuid(n),action:'bind_participant_crew',data:{id:'participant',crew_id:'crew',expected_version:2}});
  expect(await enqueueOperation(scope,binding(2),[],undefined,{scope,participantOrders:{participant:'wrong'}})).toMatchObject({queued:false,blocker:{code:'version_conflict',id:'order',confirmedVersion:9}});
  await queueOperation(scope,participant(3,'other-order'));
  expect(await enqueueOperation(scope,binding(4),[],undefined,{scope,participantOrders:{participant:'order'}})).toMatchObject({queued:false,blocker:{reason:'pending'}});
 });

 it('checks progress review and existing crew caches only for matching identities',async()=>{
  const review=(n,version)=>({org_id:org,operation_id:uuid(n),action:'review_progress',data:{id:'entry',work_order_id:'order',expected_version:version,status:'approved',approved_quantity:2}});
  await cacheOperations(scope,'order:order',{p:{items:[{id:'entry',org_id:org,session_id:'session',version:2},{id:'other',org_id:org,version:99}]}});
  expect(await enqueueOperation(scope,review(1,1))).toMatchObject({queued:false,blocker:{resource:'progress',id:'entry',code:'version_conflict',confirmedVersion:2}});
  expect(await enqueueOperation(scope,review(2,2))).toMatchObject({queued:true});
  const crew={org_id:org,operation_id:uuid(3),action:'set_crew_member',data:{id:'crew',personal_id:'person',active:true,expected_version:2}};
  await cacheOperations(scope,'crew:crew',{id:'crew',org_id:uuid(99),version:9});
  expect(await enqueueOperation(scope,crew)).toMatchObject({queued:true});
  await archiveOperationsOrder(scope,crew.operation_id);
  await cacheOperations(scope,'crew:crew',{id:'crew',org_id:org,version:3});
  expect(await enqueueOperation(scope,{...crew,operation_id:uuid(4)})).toMatchObject({queued:false,blocker:{resource:'crew',id:'crew',code:'version_conflict'}});
  expect(await enqueueOperation(scope,{...crew,operation_id:uuid(5),data:{...crew.data,expected_version:3}})).toMatchObject({queued:true});
 });

 it('preserves offline operation without cache and allows future projected versions unchanged',async()=>{
  expect(await enqueueOperation(scope,transition(1,'pause',4))).toMatchObject({queued:true});
  await cacheOperations(scope,'session:order',sessionCache(2));
  expect(await enqueueOperation(scope,transition(2,'resume',5))).toMatchObject({queued:true});
  expect(await enqueueOperation(scope,transition(3,'finish',1))).toMatchObject({queued:false,blocker:{code:'version_conflict'}});
  expect((await active()).map(row=>row.body.data.expected_version)).toEqual([4,5]);
 });

 it('updates existing order, progress and crew caches on acknowledgment without creating missing caches',async()=>{
  const publish={org_id:org,operation_id:uuid(1),action:'publish',data:{id:'order',expected_version:1}};
  await cacheOperations(scope,'order:order',{d:{order:{id:'order',org_id:org,version:1}}});
  await cacheOperations(scope,'list',{items:[{id:'order',org_id:org,version:1}]});
  const row=await enqueueOperation(scope,publish);
  await acknowledgeOperation(row.row,operationsReceipt(publish,user));
  expect(await cachedOperations(scope,'order:order')).toMatchObject({d:{order:{version:2}}});
  expect(await cachedOperations(scope,'list')).toMatchObject({items:[{id:'order',version:2}]});
  expect(await enqueueOperation(scope,{...publish,operation_id:uuid(2)})).toMatchObject({queued:false,blocker:{code:'version_conflict'}});
  const review={org_id:org,operation_id:uuid(3),action:'review_progress',data:{id:'entry',work_order_id:'order',expected_version:1,status:'approved',approved_quantity:2}};
  await cacheOperations(scope,'order:order',{p:{items:[{id:'entry',org_id:org,version:1}]}});
  const reviewRow=await enqueueOperation(scope,review);
  await acknowledgeOperation(reviewRow.row,operationsReceipt(review,user));
  expect(await cachedOperations(scope,'order:order')).toMatchObject({p:{items:[{id:'entry',version:2}]}});
  expect(await enqueueOperation(scope,{...review,operation_id:uuid(4)})).toMatchObject({queued:false,blocker:{code:'version_conflict'}});
  const crew={org_id:org,operation_id:uuid(5),action:'set_crew_member',data:{id:'crew',personal_id:'person',active:true,expected_version:1}};
  await cacheOperations(scope,'crew:crew',{id:'crew',org_id:org,version:1});
  const crewRow=await enqueueOperation(scope,crew);
  await acknowledgeOperation(crewRow.row,operationsReceipt(crew,user));
  expect(await cachedOperations(scope,'crew:crew')).toMatchObject({version:2});
  expect(await enqueueOperation(scope,{...crew,operation_id:uuid(6)})).toMatchObject({queued:false,blocker:{code:'version_conflict'}});
  const independent={...publish,operation_id:uuid(7),data:{...publish.data,id:'other-order'}};
  const independentRow=await enqueueOperation(scope,independent);
  await acknowledgeOperation(independentRow.row,operationsReceipt(independent,user));
  expect(await cachedOperations(scope,'order:other-order')).toBeUndefined();
 });

 it('does not let a malformed same-key session cache suppress a valid acknowledgment',async()=>{
  await cacheOperations(scope,'session:order',{id:'wrong-session',work_order_id:'order',version:99});
  const body=progress(1),row=await enqueueOperation(scope,body);
  await acknowledgeOperation(row.row,operationsReceipt(body,user));
  expect(await cachedOperations(scope,'session:order')).toMatchObject({id:'session',work_order_id:'order',version:2});
 });

 it('does not treat an existing cached order as new when save_order omits expected_version',async()=>{
  const body={org_id:org,operation_id:uuid(1),action:'save_order',data:{id:'order',title:'Order',unit_id:'unit',activity_id:'activity',target_quantity:2}};
  expect(await enqueueOperation(scope,body)).toMatchObject({queued:true});
  await archiveOperationsOrder(scope,body.operation_id);
  await cacheOperations(scope,'order:order',{d:{order:{id:'order',org_id:org,version:2}}});
  expect(await enqueueOperation(scope,{...body,operation_id:uuid(2)})).toMatchObject({queued:false,blocker:{code:'version_conflict',confirmedVersion:2}});
  expect(await enqueueOperation(scope,{...body,operation_id:uuid(3),data:{...body.data,expected_version:2}})).toMatchObject({queued:true});
 });

 it('keeps each own session isolated when one order has multiple sessions',async()=>{
  const first=progress(1,1,'session-a'),second=progress(2,1,'session-b');
  const a=await enqueueOperation(scope,first);await acknowledgeOperation(a.row,operationsReceipt(first,user));
  const b=await enqueueOperation(scope,second);await acknowledgeOperation(b.row,operationsReceipt(second,user));
  expect(await cachedOperations(scope,'session:order')).toMatchObject({id:'session-a',version:2});
  expect(await cachedOperations(scope,'session:session-a')).toMatchObject({id:'session-a',version:2});
  expect(await cachedOperations(scope,'session:session-b')).toMatchObject({id:'session-b',version:2});
  expect((await records(scope)).filter(row=>row.type==='cache'&&['session:session-a','session:session-b'].includes(row.id)).map(row=>row.scope)).toEqual([scope,scope]);
  expect(await cachedOperationsSession(scope,'order','session-a')).toMatchObject({version:2});
  expect(await cachedOperationsSession(scope,'order','session-b')).toMatchObject({version:2});
  expect(await enqueueOperation(scope,progress(3,1,'session-a'))).toMatchObject({queued:false,blocker:{code:'version_conflict',confirmedVersion:2}});
  expect(await enqueueOperation(scope,progress(4,1,'session-b'))).toMatchObject({queued:false,blocker:{code:'version_conflict',confirmedVersion:2}});
  expect(await enqueueOperation(scope,progress(5,2,'session-b'))).toMatchObject({queued:true});
 });

 it('does not let a review replace another worker session in the reviewer scope',async()=>{
  const own=progress(1,4,'own-session'),row=await enqueueOperation(scope,own);
  await acknowledgeOperation(row.row,operationsReceipt(own,user));
  const review={org_id:org,operation_id:uuid(2),action:'review_progress',data:{id:'entry',work_order_id:'order',expected_version:1,status:'approved',approved_quantity:2}};
  const receipt=operationsReceipt(review,uuid(99));receipt.session.id='other-session';receipt.session.version=99;receipt.progress.session_id='other-session';
  const reviewRow=await enqueueOperation(scope,review);await acknowledgeOperation(reviewRow.row,receipt);
  expect(await cachedOperations(scope,'session:order')).toMatchObject({id:'own-session',version:5,actor_id:user});
  expect(await cachedOperationsSession(scope,'order','other-session')).toBeUndefined();
  expect((await records(scope)).some(row=>row.type==='cache'&&row.id==='session:other-session')).toBe(false);
  expect(await enqueueOperation(scope,progress(3,4,'own-session'))).toMatchObject({queued:false,blocker:{code:'version_conflict',confirmedVersion:5}});
 });

 it('never regresses a session across legacy, session-specific and composite caches',async()=>{
  await cacheOperations(scope,'session:order',sessionCache(5,'session','order'));
  await cacheOperations(scope,'session:session',sessionCache(7,'session','order'));
  await cacheOperations(scope,'session:order:session',sessionCache(6,'session','order'));
  const body=progress(1,4),row=await enqueueOperation(scope,body);
  expect(row).toMatchObject({queued:false,blocker:{code:'version_conflict',confirmedVersion:7}});
  const queued=await queueOperation(scope,progress(2,4));
  await acknowledgeOperation(queued,operationsReceipt(queued.body,user));
  expect(await cachedOperationsSession(scope,'order','session')).toMatchObject({version:7});
  expect(await cachedOperations(scope,'session:session')).toMatchObject({version:7});
 });

 it('uses historical caches with missing actor only for matching session/order identities',async()=>{
  await cacheOperations(scope,'session:order',{id:'session',work_order_id:'order',version:4});
  expect(await cachedOperations(scope,'session:order')).toMatchObject({id:'session',version:4});
  expect(await cachedOperationsSession(scope,'order','session')).toMatchObject({version:4});
  expect(await cachedOperationsSession(scope,'other-order','session')).toBeUndefined();
  expect(await enqueueOperation(scope,progress(1,3))).toMatchObject({queued:false,blocker:{code:'version_conflict',confirmedVersion:4}});
  await cacheOperations(scope,'session:order',{id:'session',work_order_id:'order',actor_id:uuid(99),version:9});
  expect(await cachedOperations(scope,'session:order')).toBeUndefined();
  expect(await enqueueOperation(scope,progress(2,3))).toMatchObject({queued:true});
 });

 it('does not confuse an order alias with a session alias when IDs collide',async()=>{
  await cacheOperations(scope,'session:shared',sessionCache(4,'other-session','shared'));
  const body=progress(1,1,'shared');
  body.data.work_order_id='different-order';
  const row=await enqueueOperation(scope,body);
  await acknowledgeOperation(row.row,operationsReceipt(body,user));
  expect(await cachedOperationsSession(scope,'different-order','shared')).toMatchObject({version:2});
  expect(await cachedOperationsSession(scope,'shared','other-session')).toMatchObject({version:4});
  expect(await cachedOperations(scope,'session:shared')).toBeUndefined();
 });

 it('persists a new crew receipt without prior cache and rejects a stale second tab',async()=>{
  const crew={org_id:org,operation_id:uuid(1),action:'save_crew',data:{id:'crew',expected_version:0,name:'Alpha',active:true}};
  const row=await enqueueOperation(scope,crew);await acknowledgeOperation(row.row,operationsReceipt(crew,user));
  expect(await cachedOperations(scope,'crew:crew')).toMatchObject({id:'crew',org_id:org,name:'Alpha',active:true,version:1});
  expect(await enqueueOperation(scope,{...crew,operation_id:uuid(2),data:{...crew.data,expected_version:0}})).toMatchObject({queued:false,blocker:{resource:'crew',id:'crew',code:'version_conflict',confirmedVersion:1}});
  expect(await enqueueOperation(scope,{...crew,operation_id:uuid(3),data:{...crew.data,expected_version:1}})).toMatchObject({queued:true});
 });

 it('persists membership receipts without prior cache and preserves crew metadata on replay',async()=>{
  const crew={org_id:org,operation_id:uuid(1),action:'set_crew_member',data:{id:'crew',expected_version:2,personal_id:'person',active:true}};
  const row=await enqueueOperation(scope,crew);await acknowledgeOperation(row.row,operationsReceipt(crew,user));
  expect(await cachedOperations(scope,'crew:crew')).toEqual({id:'crew',org_id:org,version:3});
  await cacheOperationsCrews(scope,[{id:'crew',org_id:org,name:'Alpha',active:true,version:2}]);
  expect(await cachedOperations(scope,'crew:crew')).toMatchObject({id:'crew',org_id:org,name:'Alpha',active:true,version:3});
  await acknowledgeOperation(row.row,operationsReceipt(crew,user));
  expect(await cachedOperations(scope,'crew:crew')).toMatchObject({name:'Alpha',active:true,version:3});
  expect(await enqueueOperation(scope,{...crew,operation_id:uuid(2)})).toMatchObject({queued:false,blocker:{code:'version_conflict',confirmedVersion:3}});
 });

 it('persists authorized crew reads by scope and UUID without accepting foreign or malformed versions',async()=>{
  const rows=[{id:'crew-a',org_id:org,name:'Alpha',active:true,version:2},{id:'crew-b',name:'Beta',active:true,version:1},{id:'foreign',org_id:uuid(99),version:99},{id:'invalid',org_id:org,version:'9'}];
  expect(await cacheOperationsCrews(scope,rows)).toEqual([{id:'crew-a',org_id:org,name:'Alpha',active:true,version:2},{id:'crew-b',org_id:org,name:'Beta',active:true,version:1}]);
  expect(await cachedOperations(scope,'crew:crew-a')).toMatchObject({version:2});
  expect(await cachedOperations(scope,'crew:crew-b')).toMatchObject({org_id:org,version:1});
  expect(await cachedOperations(scope,'crew:foreign')).toBeUndefined();
  expect(await cachedOperations(org+':'+uuid(99),'crew:crew-a')).toBeUndefined();
  await cacheOperations(scope,'crew:crew-a',{id:'crew-a',org_id:uuid(99),version:99});
  expect(await cachedOperations(scope,'crew:crew-a')).toBeUndefined();
 });

 it('never regresses crew versions from stale reads or receipts and preserves newer metadata',async()=>{
  await cacheOperationsCrews(scope,[{id:'crew',org_id:org,name:'Alpha',active:true,version:2}]);
  const body={org_id:org,operation_id:uuid(1),action:'save_crew',data:{id:'crew',expected_version:2,name:'Beta',active:false}};
  const row=await enqueueOperation(scope,body);await acknowledgeOperation(row.row,operationsReceipt(body,user));
  expect(await cachedOperations(scope,'crew:crew')).toMatchObject({name:'Beta',active:false,version:3});
  expect(await cacheOperationsCrews(scope,[{id:'crew',org_id:org,name:'Stale',active:true,version:2}])).toEqual([{id:'crew',org_id:org,name:'Beta',active:false,version:3}]);
  await acknowledgeOperation(row.row,operationsReceipt(body,user));
  expect(await cachedOperations(scope,'crew:crew')).toMatchObject({name:'Beta',active:false,version:3});
  const concurrent={...body,operation_id:uuid(2),data:{...body.data,id:'concurrent'}};
  const concurrentRow=await enqueueOperation(scope,concurrent);
  await Promise.all([cacheOperationsCrews(scope,[{id:'concurrent',org_id:org,name:'Stale',active:true,version:2}]),acknowledgeOperation(concurrentRow.row,operationsReceipt(concurrent,user))]);
  expect(await cachedOperations(scope,'crew:concurrent')).toMatchObject({name:'Beta',active:false,version:3});
 });

 it('does not create crew cache from an invalid receipt',async()=>{
  const body={org_id:org,operation_id:uuid(1),action:'save_crew',data:{id:'crew',expected_version:0,name:'Alpha',active:true}};
  const row=await enqueueOperation(scope,body),response=operationsReceipt(body,user);
  response.data.version=2;
  await expect(acknowledgeOperation(row.row,response)).rejects.toMatchObject({code:'invalid_response'});
  expect(await cachedOperations(scope,'crew:crew')).toBeUndefined();
  expect(await active()).toHaveLength(1);
 });
});
