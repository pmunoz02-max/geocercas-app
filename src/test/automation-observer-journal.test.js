// @vitest-environment node
import {it,expect} from 'vitest';
import {mkdtemp,readFile,writeFile,appendFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {spawn} from 'node:child_process';import {once} from 'node:events';
import {createObserverJournal,recoverObserverJournal} from '../../lib/automation-observer-journal.js';
const org='5500b0ab-fa37-4232-89ae-31d70ccc56a9',user='e0075bde-e518-4898-aabe-c34ecc3deb29';
const sample=i=>({index:i,checked_at:new Date().toISOString(),read_ok:false,error:'observer_read_failed'});
async function setup(fn){const dir=await mkdtemp(join(tmpdir(),'observer-journal-test-'));expect(resolve(dir).startsWith(resolve(tmpdir()))).toBe(true);const path=join(dir,'samples.jsonl');let j;try{j=await createObserverJournal(path,{org,user});await fn(j,path);}finally{await j?.close();await rm(dir,{recursive:true,force:true});}}
it('syncs each sample before final report and recovers without network',async()=>setup(async(j,p)=>{await j.sample(sample(0));const r=await recoverObserverJournal(p);expect(r.records).toHaveLength(1);expect(r.complete).toBe(false);expect(r.network_requests).toBe(0);}));
it('finished three samples reconstruct complete run',async()=>setup(async(j,p)=>{for(let i=0;i<3;i++)await j.sample(sample(i));await j.finish(true,'completed');const r=await recoverObserverJournal(p);expect(r.complete).toBe(true);expect(r.records).toHaveLength(3);await expect(j.sample(sample(3))).rejects.toThrow('journal_already_finished');}));
it('truncated tail preserves committed prefix including incomplete UTF8',async()=>setup(async(j,p)=>{await j.sample(sample(0));await j.close();await appendFile(p,Buffer.from([123,34,0xc3]));const r=await recoverObserverJournal(p);expect(r.records).toHaveLength(1);expect(r.truncated_tail_bytes).toBe(3);expect(r.complete).toBe(false);}));
it('detects tampering and never skips a corrupt committed line',async()=>setup(async(j,p)=>{await j.sample(sample(0));await j.close();const text=await readFile(p,'utf8');await writeFile(p,text.replace('observer_read_failed','observer_forbidden'));await expect(recoverObserverJournal(p)).rejects.toThrow('journal_hash_mismatch');}));
it('detects removed or reordered entries',async()=>setup(async(j,p)=>{await j.sample(sample(0));await j.sample(sample(1));await j.close();const lines=(await readFile(p,'utf8')).trim().split('\n');await writeFile(p,[lines[0],lines[2],lines[1]].join('\n')+'\n');await expect(recoverObserverJournal(p)).rejects.toThrow('journal_chain_mismatch');}));
it('external anchor checked only when supplied',async()=>setup(async(j,p)=>{const r=await recoverObserverJournal(p);expect(r.external_anchor_checked).toBe(false);await expect(recoverObserverJournal(p,{expectedSha256:'0'.repeat(64)})).rejects.toThrow('journal_anchor_mismatch');expect((await recoverObserverJournal(p,{expectedSha256:r.journal_sha256})).external_anchor_checked).toBe(true);}));
it('rejects credential-bearing payload before disk',async()=>setup(async(j,p)=>{await expect(j.sample({...sample(0),access_token:'secret'})).rejects.toThrow('invalid_journal_sample');expect(await readFile(p,'utf8')).not.toContain('secret');}));
it('does not overwrite existing journal',async()=>setup(async(_j,p)=>{await expect(createObserverJournal(p,{org,user})).rejects.toMatchObject({code:'EEXIST'});}));
it('requires all samples before complete and preserves partial status',async()=>setup(async(j,p)=>{await j.sample(sample(0));await expect(j.finish(true,'completed')).rejects.toThrow('invalid_journal_finish');await j.finish(false,'aborted');expect((await recoverObserverJournal(p)).complete).toBe(false);}));
it('recovers synced sample after actual child process termination',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'observer-journal-kill-'));expect(resolve(dir).startsWith(resolve(tmpdir()))).toBe(true);const path=join(dir,'crash.jsonl');
 const child=spawn(process.execPath,['src/test/fixtures/observer-journal-worker.mjs',path],{stdio:['ignore','pipe','pipe']});
 try{await Promise.race([once(child.stdout,'data'),new Promise((_,reject)=>setTimeout(()=>reject(Error('worker_timeout')),5000).unref())]);const exited=once(child,'exit');child.kill('SIGKILL');await exited;const r=await recoverObserverJournal(path);expect(r.records).toHaveLength(1);expect(r.complete).toBe(false);expect(r.network_requests).toBe(0);}
 finally{child.kill();await rm(dir,{recursive:true,force:true});}
});
