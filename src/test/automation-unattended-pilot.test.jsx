import React from 'react';
import {afterEach,it,expect,vi} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {runUnattendedPilot,pilotOrg as org} from '../../server/automation/unattended-pilot.js';
import {createUnattendedHandler} from '../../server/automation/unattended-api.js';
import UnattendedPilot from '../components/UnattendedPilot';
const actor='e0075bde-e518-4898-aabe-c34ecc3deb29',op='80000000-0000-4000-8000-000000000001';
function fixture(){
 const p={org_id:org,enabled:true,actor_id:actor,version:'1',daily_jobs:1,daily_bytes:2097152,templates:[op],expires_at:'1970-01-01T00:01:00Z'};
 const calls=[];let enabled=true;
 const db={rpc:vi.fn(async(name,args)=>{calls.push(name);if(name==='read_operation_unattended')return {data:{...p,enabled}};enabled=false;return {data:{org_id:org,enabled:false,version:'2'}};})};
 const run=vi.fn(async()=>{calls.push('run');return {state:'bounded',results:[{run:op,state:'succeeded'}]};});
 return {p,db,run,calls};
}
afterEach(()=>{cleanup();localStorage.clear();});
it('uses one server wake and closes the exact policy in finally',async()=>{
 const f=fixture();const v=await runUnattendedPilot(f.db,{org,actor,operation:op},{run:f.run,now:()=>0});
 expect(v.closed).toBe(true);expect(f.run).toHaveBeenCalledWith(f.db,expect.objectContaining({org,wake:op,maxJobs:1,deadlineMs:35000}));expect(f.calls).toEqual(['read_operation_unattended','run','configure_operation_unattended']);
 expect(f.db.rpc.mock.calls.at(-1)[1]).toMatchObject({p_org:org,p_actor:actor,p_expected_version:'1',p_config:{enabled:false,daily_jobs:1,daily_bytes:2097152}});
});
it('failure or caller cancellation still uses independent cleanup',async()=>{
 const f=fixture(),c=fixture();f.run.mockRejectedValue(Error('interrupted'));const abort=new AbortController();abort.abort();
 const v=await runUnattendedPilot(f.db,{org,actor,operation:op,signal:abort.signal},{run:f.run,cleanupDb:()=>c.db,now:()=>0});expect(v.closed).toBe(true);expect(v.result.state).toBe('uncertain');expect(c.db.rpc).toHaveBeenCalledWith('configure_operation_unattended',expect.anything());
});
it('lost close response is confirmed by reading; unknown closure is explicit',async()=>{
 const f=fixture();let close=false;f.db.rpc.mockImplementation(async name=>{if(name==='read_operation_unattended')return {data:{...f.p,enabled:!close}};close=true;return {error:{code:'57014'}};});
 expect((await runUnattendedPilot(f.db,{org,actor,operation:op},{run:f.run,now:()=>0})).closed).toBe(true);
 const g=fixture();g.db.rpc.mockImplementationOnce(async()=>({data:g.p})).mockRejectedValue(Error('network'));expect((await runUnattendedPilot(g.db,{org,actor,operation:op},{run:g.run,now:()=>0})).closed).toBe(false);
});
it('closed, foreign, broad or other-delegate windows do not generate',async()=>{
 const f=fixture();await expect(runUnattendedPilot(f.db,{org:op,actor,operation:op},{run:f.run,now:()=>0})).rejects.toMatchObject({code:'42501'});
 for(const patch of [{daily_jobs:2},{daily_bytes:4194304},{actor_id:op},{expires_at:'1970-01-02T00:00:00Z'}]){
  f.db.rpc.mockResolvedValueOnce({data:{...f.p,...patch}});await expect(runUnattendedPilot(f.db,{org,actor,operation:op},{run:f.run,now:()=>0})).rejects.toMatchObject({code:'42501'});
 }
 f.db.rpc.mockResolvedValueOnce({data:{...f.p,enabled:false}});expect((await runUnattendedPilot(f.db,{org,actor,operation:op},{run:f.run,now:()=>0})).closed).toBe(true);expect(f.run).not.toHaveBeenCalled();
});
it('HTTP requires a real administrative identity and closed run_once input',async()=>{
 const pilot=vi.fn(async()=>({kind:'unattended_pilot',closed:true}));const identify=vi.fn(async()=>({manager:true,userId:actor}));const makeDb=vi.fn(()=>({}));
 const handler=createUnattendedHandler({makeDb,identify,preview:()=>true,pilot});
 const req={method:'POST',query:{},headers:{authorization:'Bearer verified','content-type':'application/json'},body:{org_id:org,operation_id:op,action:'run_once'}};
 const response=()=>({setHeader:vi.fn(),status:vi.fn().mockReturnThis(),json:vi.fn()});let res=response();await handler(req,res);expect(res.status).toHaveBeenCalledWith(200);expect(pilot.mock.calls[0][1]).toMatchObject({org,actor,operation:op});
 pilot.mockClear();res=response();await handler({...req,body:{...req.body,actor_id:op}},res);expect(res.status).toHaveBeenCalledWith(400);
 identify.mockResolvedValueOnce({manager:false,userId:actor});res=response();await handler(req,res);expect(res.status).toHaveBeenCalledWith(403);expect(pilot).not.toHaveBeenCalled();
});
it('the visible button persists its wake before sending and reports closure',async()=>{
 const request=vi.fn(async(_url,options)=>{expect(localStorage.getItem('geofield-unattended-pilot:'+org+':'+actor)).toBe(op);expect(JSON.parse(options.body)).toEqual({org_id:org,operation_id:op,action:'run_once'});return {ok:true,json:async()=>({kind:'unattended_pilot',org_id:org,user_id:actor,operation_id:op,closed:true,result:{state:'bounded',results:[{state:'succeeded'}]}})};});
 render(<UnattendedPilot orgId={org} userId={actor} request={request}/>);expect(request).not.toHaveBeenCalled();fireEvent.click(screen.getByText('Piloto de automatización desatendida'));fireEvent.change(await screen.findByLabelText('Identificador del piloto'),{target:{value:op}});fireEvent.click(await screen.findByRole('button',{name:'Ejecutar un informe y cerrar'}));expect(await screen.findByText('Informe confirmado. Ventana cerrada.')).toBeTruthy();expect(request).toHaveBeenCalledTimes(1);
});
