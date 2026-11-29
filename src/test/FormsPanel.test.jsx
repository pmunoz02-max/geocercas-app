import React from 'react';
import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
vi.mock('../lib/authFetch',()=>({authFetch:vi.fn()}));
vi.mock('react-i18next',()=>({useTranslation:()=>({i18n:{language:'es'}})}));
import FormsPanel from '../components/FormsPanel';
import {listFormsJournal} from '../lib/formsJournal';
const definition={schema_version:1,title:{es:'Inspection'},fields:[{id:'ok',type:'boolean',label:{es:'Correcto'},required:true}]};
const version={id:'version',form_id:'form',version_number:1,revision:1,status:'draft',schema_hash:'a'.repeat(64),definition};
beforeEach(()=>localStorage.clear());afterEach(cleanup);
function api(manager=true){return vi.fn(async(body,q)=>{
 if(body)return {ok:true,data:{form_id:'form',version_id:'version',id:'response'}};
 if(q.mode==='orders')return {manager,items:[{id:'order',title:'Test order',status:'ready'}],next_cursor:null};
 if(q.mode==='catalog')return {items:[{id:'form',code:'inspection',active:true,revision:1}],next_cursor:null};
 if(q.mode==='versions')return {items:[version],next_cursor:null};
 if(q.mode==='version')return {version};
 if(q.mode==='assignments')return {items:[{id:'assignment',form_id:'form',form_version_id:'version',version_number:1,active:true,title:{es:'Inspection'}}],next_cursor:null};
 if(q.mode==='capture')return {assignment:{id:'assignment'},version:{...version,status:'published'},can_submit:true};
 if(q.mode==='response')return {version:{...version,status:'published'},response:{id:'response',answers:{ok:false},captured_at:'2026-11-28T12:00:00Z',received_at:'2026-11-28T12:00:01Z'}};
 return {items:[],next_cursor:null};
});}
describe('Forms workflow and durable uncertainty',()=>{
 it('does not expose administrative editors to a web tracker',async()=>{render(<FormsPanel advanced={false} orgId="org" userId="user" transport={api(false)}/>);await screen.findByText('Test order · Lista');expect(screen.queryByRole('button',{name:'Nuevo formulario'})).not.toBeInTheDocument();});
 it('blocks publication of unsaved draft edits',async()=>{render(<FormsPanel advanced={false} orgId="org" userId="user" transport={api()}/>);const catalog=await screen.findByLabelText('Formularios');await waitFor(()=>expect(screen.getByRole('button',{name:'Nuevo formulario'})).toBeInTheDocument());fireEvent.change(catalog,{target:{value:'form'}});const label=await screen.findByLabelText('Etiqueta (ES)');fireEvent.change(label,{target:{value:'Nuevo texto'}});expect(screen.getByRole('button',{name:'Publicar versión'})).toBeDisabled();expect(screen.getByText('Guarda el borrador antes de publicar los cambios.')).toBeInTheDocument();});
 it('preserves an uncertain submit and retries the same UUID and original answers',async()=>{const call=api(false),original=call.getMockImplementation();let posts=0;call.mockImplementation((body,q)=>body?(++posts===1?Promise.reject(Error('timeout')):Promise.resolve({ok:true,data:{id:'response'}})):original(body,q));render(<FormsPanel advanced={false} orgId="org" userId="user" transport={call}/>);const select=await screen.findByLabelText('Órdenes de trabajo');await screen.findByText('Test order · Lista');fireEvent.change(select,{target:{value:'order'}});fireEvent.click(await screen.findByRole('button',{name:'Responder formulario'}));fireEvent.change(await screen.findByLabelText(/Correcto/),{target:{value:'false'}});fireEvent.click(screen.getByRole('button',{name:'Guardar respuesta'}));await screen.findByRole('button',{name:'Reintentar la misma petición'});expect(listFormsJournal('org','user')).toHaveLength(1);const saved=listFormsJournal('org','user')[0];expect(saved.data.answers).toEqual({ok:false});fireEvent.click(screen.getByRole('button',{name:'Reintentar la misma petición'}));await waitFor(()=>expect(listFormsJournal('org','user')).toEqual([]));const calls=call.mock.calls.filter(([body])=>body);expect(calls).toHaveLength(2);expect(calls[0][0]).toEqual(calls[1][0]);expect(calls[1][0].operation_id).toBe(saved.operation_id);});
 it('does not call a confirmed answer a failed save when only the subsequent refresh fails',async()=>{const call=api(false),original=call.getMockImplementation();let committed=false;call.mockImplementation((body,q)=>{if(body){committed=true;return Promise.resolve({ok:true,data:{id:'response'}});}if(committed&&q.mode==='orders')return Promise.reject(Error('refresh failed'));return original(body,q);});render(<FormsPanel advanced={false} orgId="org" userId="user" transport={call}/>);const select=await screen.findByLabelText('Órdenes de trabajo');await screen.findByText('Test order · Lista');fireEvent.change(select,{target:{value:'order'}});fireEvent.click(await screen.findByRole('button',{name:'Responder formulario'}));fireEvent.change(await screen.findByLabelText(/Correcto/),{target:{value:'false'}});fireEvent.click(screen.getByRole('button',{name:'Guardar respuesta'}));await screen.findByText('El servidor confirmó la petición. Actualiza la vista antes de registrar otra; no repitas el registro.');expect(listFormsJournal('org','user')).toEqual([]);expect(screen.queryByRole('button',{name:'Guardar respuesta'})).not.toBeInTheDocument();expect(call.mock.calls.filter(([body])=>body)).toHaveLength(1);});
});
