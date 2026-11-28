import {describe,it,expect,vi} from 'vitest';
import fs from 'node:fs';
import authRouter from '../../api/auth/index.js';
describe('Forms route isolation',()=>{
 it('uses the existing auth function without adding a Vercel function',()=>{const config=JSON.parse(fs.readFileSync('vercel.json','utf8'));expect(config.routes.find(r=>r.src==='/api/forms')?.dest).toBe('/api/auth?route=forms');});
 it('returns 404 in Production before identity or database access',async()=>{const old={env:process.env.VERCEL_ENV,url:process.env.SUPABASE_URL};process.env.VERCEL_ENV='production';process.env.SUPABASE_URL='https://wpaixkvokdkudymgjoua.supabase.co';try{const res={setHeader:vi.fn(),status:vi.fn().mockReturnThis(),json:vi.fn()};await authRouter({method:'GET',query:{route:'forms',org_id:'11111111-1111-4111-8111-111111111111'},headers:{}},res);expect(res.status).toHaveBeenCalledWith(404);}finally{if(old.env===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=old.env;if(old.url===undefined)delete process.env.SUPABASE_URL;else process.env.SUPABASE_URL=old.url;}});
});
