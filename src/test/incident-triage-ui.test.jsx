import 'fake-indexeddb/auto';
import React from 'react';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {afterEach,beforeEach,it,expect,vi} from 'vitest';
import IncidentTriagePanel from '../components/IncidentTriagePanel';
import {triageScope,pendingTriage,preserveTriage,settleTriage,archivedTriage,triageRequest} from '../lib/incidentTriageClient';
import {incidentTriageWords} from '../lib/incidentTriageWords';
let org,user,id,person,state,events,request,posts,journal,mode;
const reply=(data,status=200)=>({ok:status<400,status,json:async()=>data});
const envelope=data=>({schema_version:1,kind:'incident_triage',org_id:org,user_id:user,...data});
beforeEach(()=>{
 org=crypto.randomUUID();user=crypto.randomUUID();id=crypto.randomUUID();person={id:crypto.randomUUID(),nombre:'Piloto',apellido:'Persona'};posts=[];events=[];journal=new Map();mode='ok';
 state={org_id:org,incident_id:id,priority:'unassigned',responsible_id:null,responsible_snapshot:null,version:0,updated_by:null,updated_at:null};
 request=vi.fn(async(url,options={})=>{
  if(options.method==='POST'){
   const body=JSON.parse(options.body);posts.push(body);
   if(mode==='conflict')return reply({error:'triage_version_conflict'},409);
   if(journal.has(body.operation_id))return reply(journal.get(body.operation_id));
   const previous={...state};state={...state,priority:body.data.priority,responsible_id:body.data.responsible_id,responsible_snapshot:body.data.responsible_id?person:null,version:state.version+1,updated_by:user,updated_at:'2026-11-30T18:00:00Z'};
   events.unshift({org_id:org,incident_id:id,version:state.version,operation_id:body.operation_id,actor_id:user,before_state:previous,after_state:{...state},reason:body.data.reason,received_at:state.updated_at});
   const result=envelope({ok:true,id,operation_id:body.operation_id,version:state.version,incident_version:1,priority:state.priority,responsible_id:state.responsible_id,responsible_snapshot:state.responsible_snapshot,updated_by:user,updated_at:state.updated_at});journal.set(body.operation_id,result);
   if(mode==='lost'){mode='ok';throw Error('connection lost');}return reply(result);
  }
  const query=new URL(url,'https://test.invalid').searchParams;
  if(query.get('mode')==='responsibles')return reply(envelope({items:[person],has_more:false,next_id:null}));
  return reply(envelope({state:{...state},events:[...events],has_more:false,next_version:null}));
 });
});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
function view(extra={}){return render(<IncidentTriagePanel org={org} user={user} incident={{id,version:1,status:'detected'}} request={request} manager enabled language="es" {...extra}/>);}
async function choose(){await screen.findByRole('option',{name:'Piloto Persona'});await waitFor(()=>expect(screen.getByLabelText('Prioridad').disabled).toBe(false));fireEvent.change(screen.getByLabelText('Prioridad'),{target:{value:'high'}});fireEvent.change(screen.getByLabelText('Responsable'),{target:{value:person.id}});}
it('requires a reason in red before writing or creating a pending command',async()=>{
 view();await choose();fireEvent.click(screen.getByRole('button',{name:'Guardar prioridad y responsable'}));await screen.findByRole('alert');expect(screen.getByRole('alert').className).toContain('text-red-700');expect(posts).toHaveLength(0);expect(await pendingTriage(triageScope(org,user,id))).toBeNull();
});
it('saves both versions and displays confirmed priority, responsible and audit',async()=>{
 view();await choose();fireEvent.change(screen.getByLabelText('Motivo del cambio'),{target:{value:'Pilot test'}});fireEvent.click(screen.getByRole('button',{name:'Guardar prioridad y responsable'}));await screen.findByText('Cambio confirmado por el servidor.');
 expect(posts).toHaveLength(1);expect(posts[0].data).toMatchObject({expected_version:0,expected_incident_version:1,priority:'high',responsible_id:person.id});expect(await pendingTriage(triageScope(org,user,id))).toBeNull();expect(screen.getByText('Pilot test')).toBeTruthy();
});
it('retains a lost-response command across remount and retries the identical UUID once',async()=>{
 mode='lost';const first=view();await choose();fireEvent.change(screen.getByLabelText('Motivo del cambio'),{target:{value:'Lost response'}});fireEvent.click(screen.getByRole('button',{name:'Guardar prioridad y responsable'}));await screen.findByText('Cambio pendiente en este dispositivo');await screen.findByRole('alert');
 const original=posts[0],scope=triageScope(org,user,id);expect((await pendingTriage(scope)).command).toEqual(original);first.unmount();view();await screen.findByText('Cambio pendiente en este dispositivo');await waitFor(()=>expect(screen.getByText('Reintentar el mismo cambio').disabled).toBe(false));fireEvent.click(screen.getByText('Reintentar el mismo cambio'));await screen.findByText('Cambio confirmado por el servidor.');expect(posts[1]).toEqual(original);expect(events).toHaveLength(1);expect(await pendingTriage(scope)).toBeNull();
});
it('preserves conflict command versions during refresh and archives before a different intent',async()=>{
 mode='conflict';view();await choose();fireEvent.change(screen.getByLabelText('Motivo del cambio'),{target:{value:'Conflict'}});fireEvent.click(screen.getByRole('button',{name:'Guardar prioridad y responsable'}));await screen.findByText(incidentTriageWords.es.conflict);const scope=triageScope(org,user,id),original=(await pendingTriage(scope)).command;
 state={...state,priority:'low',version:1};await waitFor(()=>expect(screen.getByText('Actualizar gestión').disabled).toBe(false));fireEvent.click(screen.getByText('Actualizar gestión'));await waitFor(()=>expect(screen.getByText('Actualizar gestión').disabled).toBe(false));expect((await pendingTriage(scope)).command).toEqual(original);expect(posts).toHaveLength(1);
 fireEvent.click(screen.getByText('Archivar conservando el comando'));await waitFor(()=>expect(screen.queryByText('Cambio pendiente en este dispositivo')).toBeNull());expect((await archivedTriage(scope))[0].command).toEqual(original);expect(await pendingTriage(scope)).toBeNull();
});
it('shows history without edit or staff directory to trackers',async()=>{
 view({manager:false});await screen.findByText('Sin cambios de gestión registrados.');expect(screen.queryByLabelText('Prioridad')).toBeNull();expect(request.mock.calls.some(([url])=>url.includes('responsibles'))).toBe(false);
});
it.each([{enabled:false},{incident:null}])('blocks editing disabled or closed incidents %j',async extra=>{
 view(extra.incident===null?{incident:{id,version:1,status:'closed'}}:extra);await screen.findByText('Sin cambios de gestión registrados.');expect(screen.queryByLabelText('Motivo del cambio')).toBeNull();
});
it('retains historical responsible display absent from current eligible staff',async()=>{
 const old={id:crypto.randomUUID(),nombre:'Nombre histórico',apellido:null};state={...state,priority:'low',responsible_id:old.id,responsible_snapshot:old,version:1};view();await screen.findByRole('option',{name:/Nombre histórico/});expect(screen.getByLabelText('Responsable').value).toBe(old.id);
});
it('cancels reads and isolates retained commands on account change',async()=>{
 const scope=triageScope(org,user,id),command={org_id:org,operation_id:crypto.randomUUID(),action:'set',data:{id,expected_version:0,expected_incident_version:1,priority:'high',responsible_id:null,reason:'Keep'}};await preserveTriage(scope,command);
 const first=view();await screen.findByText('Cambio pendiente en este dispositivo');first.unmount();const other=crypto.randomUUID();const second=view({user:other});await screen.findByRole('alert');expect(screen.queryByText('Cambio pendiente en este dispositivo')).toBeNull();expect((await pendingTriage(scope)).command).toEqual(command);second.unmount();
});
it('never overwrites a pending command from a competing tab or removes it with a different UUID',async()=>{
 const scope=triageScope(org,user,id),command={org_id:org,operation_id:crypto.randomUUID(),action:'set',data:{id,expected_version:0,expected_incident_version:1,priority:'high',responsible_id:null,reason:'First'}};
 const [a,b]=await Promise.all([preserveTriage(scope,command),preserveTriage(scope,{...command,operation_id:crypto.randomUUID()})]);expect(a.command).toEqual(b.command);expect(await settleTriage(scope,crypto.randomUUID())).toBe(false);expect(await pendingTriage(scope)).not.toBeNull();
});
it.each(['es','en','fr'])('provides translated editing and history in %s',async language=>{
 view({language});await screen.findByText(incidentTriageWords[language].empty);expect(screen.getByLabelText(incidentTriageWords[language].priority)).toBeTruthy();
});
it.each(['user','org','operation','version','snapshot'])('does not acknowledge an invalid %s response',async field=>{
 const command={org_id:org,operation_id:crypto.randomUUID(),action:'set',data:{id,expected_version:0,expected_incident_version:1,priority:'high',responsible_id:person.id,reason:'Keep'}};
 const response=envelope({ok:true,id,operation_id:command.operation_id,version:1,incident_version:1,priority:'high',responsible_id:person.id,responsible_snapshot:person,updated_by:user,updated_at:'2026-11-30T18:00:00Z'});
 if(field==='user')response.user_id=crypto.randomUUID();if(field==='org')response.org_id=crypto.randomUUID();if(field==='operation')response.operation_id=crypto.randomUUID();if(field==='version')response.version=2;if(field==='snapshot')response.responsible_snapshot={...person,id:crypto.randomUUID()};
 await expect(triageRequest(async()=>reply(response),org,user,null,command)).rejects.toThrow('invalid_response');
});

it('aborts an in-flight read and ignores its late response after unmount',async()=>{
 let release;const slow=vi.fn(()=>new Promise(resolve=>{release=resolve;}));const first=view({request:slow});await waitFor(()=>expect(slow).toHaveBeenCalled());first.unmount();expect(slow.mock.calls[0][1].signal.aborted).toBe(true);release(reply(envelope({state,events:[],has_more:false,next_version:null})));
});
it('blocks writes if local command preservation is unavailable',async()=>{
 vi.spyOn(indexedDB,'open').mockImplementation(()=>{throw Error('blocked storage');});view();await screen.findByRole('alert');await screen.findByRole('option',{name:'Piloto Persona'});expect(screen.getByRole('button',{name:'Guardar prioridad y responsable'}).closest('fieldset').disabled).toBe(true);expect(posts).toHaveLength(0);
});
