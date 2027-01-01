import {describe,it,expect,vi} from 'vitest';
import {resolveOrganizationContext as resolve, readClientOrganizationContext as read, trackerOrganizationHint as hint, organizationFailure} from '../lib/organizationContext';
const user={id:'actor',app_metadata:{role:'owner'},user_metadata:{role:'admin'}};
const orgs=[{id:'own',role:'owner'},{id:'invited',role:'tracker'},{id:'managed',role:'admin'}];
const data={user,organizations:orgs,current_org_id:'own',role:'owner'};
const run=(payload=data,opts={})=>resolve(payload,{actorId:user.id,...opts});
describe('organization context contract',()=>{
 it('uses the selected organization role, never another organization global role',()=>{expect(run(data,{preferredOrgId:'managed'})).toMatchObject({role:'admin',currentOrg:{id:'managed'}});});
 it('invited tracker wins over owner/admin/default and stored preference',()=>{expect(run(data,{trackerMode:true,trackerOrgId:'invited',preferredOrgId:'own'})).toMatchObject({status:'ready',role:'tracker',currentOrg:{id:'invited'}});});
 it('does not mutate organizations, payload, or user metadata',()=>{const payload=structuredClone(data),before=structuredClone(payload);run(payload,{trackerMode:true,trackerOrgId:'invited'});expect(payload).toEqual(before);});
 it.each(['foreign','own','managed'])('cannot grant tracker from invitation hint %s',id=>expect(run(data,{trackerMode:true,trackerOrgId:id}).status).toBe('denied'));
 it('requires existing tracker even when owner is authenticated',()=>expect(run({...data,organizations:[orgs[0]]},{trackerMode:true}).status).toBe('denied'));
 it('uses tracker membership on tracker routes without overriding global preference',()=>expect(run(data,{trackerMode:true,preferredOrgId:'own'}).role).toBe('tracker'));
 it('unknown preference cannot manufacture membership',()=>expect(run(data,{preferredOrgId:'foreign'}).currentOrg.id).toBe('own'));
 it('session-local verified tracker selection works for Forms',()=>expect(run(data,{selectedOrgId:'invited',preferredOrgId:'own'}).role).toBe('tracker'));
 it('role metadata cannot replace absent memberships',()=>expect(run({...data,organizations:[]}).status).toBe('absent'));
 it('org id alone does not prove a membership',()=>expect(run({user,org_id:'own',role:'owner'}).status).toBe('unavailable'));
 it('rejects cross actor payload',()=>expect(run({...data,user:{id:'other'}}).status).toBe('denied'));
 it.each(['root','manager',null])('rejects unknown role %s',role=>expect(run({...data,organizations:[{id:'own',role}]}).status).toBe('denied'));
 it('contradictory same-org roles do not collapse to last role',()=>expect(run({...data,organizations:[...orgs,{id:'own',role:'tracker'}]}).status).toBe('denied'));
 it('same role duplicates remain a single organization',()=>expect(run({...data,organizations:[...orgs,orgs[0]]}).organizations).toHaveLength(3));
 it('membership errors embedded in HTTP 200 are not absence',()=>{expect(run({...data,organizations:[],memberships_error:{code:'08006'}}).status).toBe('unavailable');expect(run({...data,memberships_error:{code:'42501'}}).status).toBe('denied');});
 it.each([401,403])('HTTP %s means denied',status=>expect(organizationFailure(null,status)).toBe('denied'));
 it.each([0,429,500,503])('HTTP %s means unavailable',status=>expect(organizationFailure(null,status)).toBe('unavailable'));
 it('accepts invite org aliases only on tracker routes',()=>{for(const key of ['org_id','organization_id','orgId'])expect(hint('/tracker-gps','?'+key+'=invited')).toBe('invited');expect(hint('/operaciones','?org_id=invited')).toBeNull();});
 it('conflicting or empty org hints fail closed without selecting another tracker',()=>{for(const query of ['?org_id=own&orgId=invited','?org_id=own&org_id=invited','?org_id=']){const trackerOrgId=hint('/tracker-invite',query);expect(trackerOrgId).toBe(false);expect(run(data,{trackerMode:true,trackerOrgId}).status).toBe('denied');}});
});
function db(result,identity={data:{user}},metadata={data:[]}){
 const query={select:vi.fn().mockReturnThis(),eq:vi.fn().mockReturnThis(),is:vi.fn().mockReturnThis(),order:vi.fn(async()=>result)};
 const names={select:vi.fn().mockReturnThis(),in:vi.fn(async()=>metadata)};
 return {auth:{getUser:vi.fn(async()=>identity)},from:vi.fn(table=>{if(table==='memberships')return query;if(table==='organizations')return names;throw Error('legacy fallback forbidden');}),query};
}
describe('authenticated SDK context',()=>{
 it('verifies identity and scopes active memberships by actor',async()=>{const client=db({data:[{org_id:'invited',role:'tracker',revoked_at:null}]});expect(await read(client,user.id)).toMatchObject({status:'ready',role:'tracker'});expect(client.query.eq).toHaveBeenCalledWith('user_id',user.id);expect(client.query.is).toHaveBeenCalledWith('revoked_at',null);});
 it('does not query memberships when identity differs',async()=>{const client=db({data:[]},{data:{user:{id:'other'}}});expect((await read(client,user.id)).status).toBe('denied');expect(client.from).not.toHaveBeenCalled();});
 it.each([{code:'42501'},{status:403}])('does not hide denied identity',async error=>{const client=db({data:[]},{error});expect((await read(client,user.id)).status).toBe('denied');expect(client.from).not.toHaveBeenCalled();});
 it.each([{data:[],error:{code:'42501'}},{data:[],error:{code:'08006'}},{data:null},{data:[]}])('never queries legacy sources after failed/empty read',async result=>{const client=db(result);const actual=await read(client,user.id);expect(actual.status).toBe(result.error?.code==='42501'?'denied':result.error||result.data===null?'unavailable':'absent');expect(client.from.mock.calls.map(c=>c[0])).toEqual(['memberships']);});
 it('revoked memberships cannot return a role',async()=>{const client=db({data:[{org_id:'own',role:'owner',revoked_at:'2027-01-01'}]});expect((await read(client,user.id)).status).toBe('absent');});
 it('optional organization names cannot grant or replace a membership',async()=>{const client=db({data:[{org_id:'invited',role:'tracker',revoked_at:null}]},undefined,{data:[{id:'own',name:'Other'}]});expect((await read(client,user.id)).organizations).toEqual([{id:'invited',role:'tracker',is_default:undefined,name:'',slug:null}]);});
 it('metadata query denial cannot be used to expand access',async()=>{const client=db({data:[{org_id:'invited',role:'tracker',revoked_at:null}]},undefined,{error:{code:'42501'}});expect((await read(client,user.id)).organizations).toHaveLength(1);});
});
