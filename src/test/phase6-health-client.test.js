import {it,expect,vi} from 'vitest';
import {trackerHealthClient} from '../lib/trackerHealthClient';
const org='10000000-0000-4000-8000-000000000001',actor='20000000-0000-4000-8000-000000000001',subject='30000000-0000-4000-8000-000000000001';
const value=()=>({schema_version:1,kind:'tracker_health',org_id:org,actor_id:actor,subject_id:subject,queried_at:'2026-12-31T00:00:00Z',service:{state:'unknown'},communication:{state:'no_evidence'},persistence:{state:'no_evidence'},synchronization:{state:'unknown',pending:null},pipeline:{evaluation:'unknown',events:'unknown'}});
const context=()=>({orgId:org,userId:actor,token:'synthetic',role:'owner',runtime:false});
it('issues one scoped GET and retains no result cache',async()=>{
 const request=vi.fn(async()=>new Response(JSON.stringify(value()))),read=trackerHealthClient({getContext:context,request});
 await read(subject);await read(subject);expect(request).toHaveBeenCalledTimes(2);
 for(const [url,options] of request.mock.calls){expect(url).toContain('route=tracking-health');expect(options.method).toBe('GET');expect(options.cache).toBe('no-store');expect(options.body).toBeUndefined();expect(options.headers['x-health-user']).toBe(actor);}
});
it.each(['orgId','userId','token','role','runtime'])('rejects late responses on %s change',async key=>{
 let current=context();const request=async()=>{current={...current,[key]:key==='runtime'?true:'changed'};return new Response(JSON.stringify(value()));};
 await expect(trackerHealthClient({getContext:()=>current,request})(subject)).rejects.toThrow('health_context_changed');
});
it.each([401,403,500,503])('preserves HTTP %s without exposing its body',async status=>{
 const read=trackerHealthClient({getContext:context,request:async()=>new Response('SECRET SQL coordinates',{status})});await expect(read(subject)).rejects.toMatchObject({status,message:'tracker_health_unavailable'});
});
it('rejects fabricated confirmations and corrupt responses',async()=>{
 for(const body of ['not json',JSON.stringify({...value(),org_id:actor}),JSON.stringify({...value(),service:{state:'running'}}),JSON.stringify({...value(),synchronization:{state:'complete',pending:0}}),' '.repeat(8193)]) {
  await expect(trackerHealthClient({getContext:context,request:async()=>new Response(body)})(subject)).rejects.toThrow();
 }
});
it('runtime requests use only their own actor and never an administrative fallback',async()=>{
 const runtime={...context(),userId:subject,role:'tracker',runtime:true};const request=vi.fn(async()=>new Response(JSON.stringify({...value(),actor_id:subject})));
 const read=trackerHealthClient({getContext:()=>runtime,request});await read(subject);expect(request.mock.calls[0][1].headers['x-tracker-runtime']).toBe('1');
 await expect(read(actor)).rejects.toThrow('health_context_changed');expect(request).toHaveBeenCalledTimes(1);
});
it('does not issue an already aborted read',async()=>{
 const request=vi.fn(),controller=new AbortController();controller.abort();await expect(trackerHealthClient({getContext:context,request})(subject,controller.signal)).rejects.toThrow();expect(request).not.toHaveBeenCalled();
});
