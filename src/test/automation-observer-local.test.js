// @vitest-environment node
import {it,expect} from 'vitest';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {startLocalObserver} from '../../server/automation/observer-local.js';
import {runObserver} from '../../lib/automation-observer.js';
import {assessHealth} from '../../lib/automation-observer.js';
import fixture from './fixtures/automation-trigger/health.json';
const org='5500b0ab-fa37-4232-89ae-31d70ccc56a9',user='e0075bde-e518-4898-aabe-c34ecc3deb29',now=()=>Date.parse('2026-12-04T14:00:00Z');
const token='eyJhbGciOiJIUzI1NiJ9.'+Buffer.from(JSON.stringify({iss:'https://mujwsfhkocsuuahlrssn.supabase.co/auth/v1',sub:user,role:'authenticated',aud:'authenticated',exp:Math.floor(now()/1000)+3600})).toString('base64url')+'.syntheticSignature';
async function setup(fn){const dir=await mkdtemp(join(tmpdir(),'observer-test-')),output=join(dir,'report.json');let p;try{p=await startLocalObserver({org,user,output,publishableKey:'sb_publishable_synthetic',now,request:async()=>assessHealth(fixture,fixture.org_id,fixture.user_id,Date.parse(fixture.queried_at)),run:args=>runObserver({...args,sleep:async()=>{}})});await fn(p,output);}finally{await p?.close();await p?.done;await rm(dir,{recursive:true,force:true});}}
it('binds loopback, private route and denies unknown capabilities',async()=>setup(async p=>{expect(p.origin).toMatch(/^http:\/\/127\.0\.0\.1:/);expect((await fetch(p.origin+'/wrong/')).status).toBe(404);const page=await fetch(p.url);expect(page.headers.get('cache-control')).toBe('no-store');expect(page.headers.get('content-security-policy')).toContain("form-action 'none'");expect(await page.text()).toContain('directamente a Supabase');}));
it('rejects foreign origin before accepting token',async()=>setup(async p=>{const r=await fetch(p.url+'session',{method:'POST',headers:{Origin:'https://attacker.invalid','Content-Type':'application/json'},body:JSON.stringify({access_token:token})});expect(r.status).toBe(403);expect(p.status().state).toBe('awaiting_login');}));
it('does not accept password or arbitrary body fields',async()=>setup(async p=>{const r=await fetch(p.url+'session',{method:'POST',headers:{Origin:p.origin,'Content-Type':'application/json'},body:JSON.stringify({password:'not-a-real-password'})});expect(r.status).toBe(400);expect(p.status().state).toBe('awaiting_login');}));
it('one-shot handoff produces three sanitized samples without credential persistence',async()=>setup(async(p,output)=>{const r=await fetch(p.url+'session',{method:'POST',headers:{Origin:p.origin,'Content-Type':'application/json'},body:JSON.stringify({access_token:token})});expect(r.status).toBe(202);const done=await p.done;expect(done.samples).toBe(3);const text=await readFile(output,'utf8');expect(text).not.toContain(token);expect(text).not.toContain('refresh_token');expect(JSON.parse(text).actions_executed).toBe(0);}));
it('rejects a secret administrative key as public browser config',async()=>{await expect(startLocalObserver({org,user,output:'unused',publishableKey:'sb_secret_never_real'})).rejects.toThrow('public_preview_config_required');});
