import {it,expect,vi} from 'vitest';
import fs from 'node:fs';
const {operations}=vi.hoisted(()=>({operations:vi.fn()}));
vi.mock('../../server/operations/index.js',()=>({default:operations}));
import handler from '../../api/auth/index.js';
it('routes Operations through the existing shared function without disturbing visits/incidents',async()=>{
 const {routes}=JSON.parse(fs.readFileSync('vercel.json','utf8'));
 expect(routes.find(r=>r.src&&new RegExp('^'+r.src+'$').test('/api/operations')).dest).toBe('/api/auth?route=operations');
 for(const route of ['visits','incidents'])expect(routes.find(r=>r.src==='/api/'+route).dest).toBe('/api/auth?route='+route);
 const req={query:{route:'operations'},headers:{authorization:'Bearer t'},body:{id:'stable'}},res={};
 await handler(req,res);expect(operations).toHaveBeenCalledWith(req,res);
});
