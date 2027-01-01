import {it,expect,vi} from 'vitest';
import {readOrganizationSelection} from '../lib/organizationContext';
const actor='actor',id='admin-org';
function db(rows=[{org_id:id,role:'admin',revoked_at:null}],error=null){
 const members={select:vi.fn().mockReturnThis(),eq:vi.fn().mockReturnThis(),is:vi.fn().mockReturnThis(),order:vi.fn(async()=>({data:rows,error}))};
 const names={select:vi.fn().mockReturnThis(),in:vi.fn(async()=>({data:[]}))};
 return {auth:{getUser:vi.fn(async()=>({data:{user:{id:actor}}}))},from:vi.fn(table=>{if(table==='memberships')return members;if(table==='organizations')return names;throw Error('legacy source');})};
}
const noCookie={ok:true,status:200,data:{authenticated:false}};
it('SDK selection without cookie revalidates actual memberships before selecting admin role',async()=>{const client=db();const result=await readOrganizationSelection(client,actor,noCookie,id);expect(result).toMatchObject({status:'ready',role:'admin',currentOrg:{id}});expect(client.auth.getUser).toHaveBeenCalledOnce();expect(client.from.mock.calls.map(c=>c[0])).toEqual(['memberships','organizations']);});
it.each([401,403,503])('HTTP %s never triggers SDK fallback',async status=>{const client=db();expect((await readOrganizationSelection(client,actor,{ok:false,status},id)).status).toBe(status===503?'unavailable':'denied');expect(client.auth.getUser).not.toHaveBeenCalled();});
it('explicit expired cookie never triggers SDK fallback',async()=>{const client=db();expect((await readOrganizationSelection(client,actor,{...noCookie,data:{authenticated:false,reason:'INVALID_OR_EXPIRED_TOKEN'}},id)).status).toBe('denied');expect(client.auth.getUser).not.toHaveBeenCalled();});
it('SDK revocation cannot be hidden by choosing a different available membership',async()=>{const client=db([{org_id:'other',role:'owner',revoked_at:null}]);expect((await readOrganizationSelection(client,actor,noCookie,id)).status).toBe('denied');});
it('SDK membership denial is not absence',async()=>{const client=db([],{code:'42501'});expect((await readOrganizationSelection(client,actor,noCookie,id)).status).toBe('denied');});
it('invalid HTTP JSON is unavailable with no alternate lookup',async()=>{const client=db();expect((await readOrganizationSelection(client,actor,{ok:true,status:200,data:null},id)).status).toBe('unavailable');expect(client.auth.getUser).not.toHaveBeenCalled();});
it('fresh cookie membership remains actor-bound without SDK lookup',async()=>{const client=db();const result=await readOrganizationSelection(client,actor,{ok:true,status:200,data:{authenticated:true,user:{id:actor},organizations:[{id,role:'admin'}]}},id);expect(result.status).toBe('ready');expect(client.auth.getUser).not.toHaveBeenCalled();});
