import React from 'react';
import {describe,it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {IDBFactory} from 'fake-indexeddb';
import OperationsPanel from '../components/OperationsPanel';
import {queueOperation,markOperation,records} from '../lib/operationsOffline';
import {operationsWords} from '../lib/operationsWords';
import {operationsReconciliationWords} from '../lib/operationsReconciliationWords';
vi.mock('react-i18next',()=>({useTranslation:()=>({i18n:{language:'es'}})}));
vi.mock('../lib/operationsTransport',()=>({operationsTransport:vi.fn()}));
afterEach(cleanup);

describe('5C integration in the existing Operations conflict list',()=>{
 it('keeps export/archive and does not modify or resend the conflict during a diagnostic',async()=>{
  const previous=globalThis.indexedDB;globalThis.indexedDB=new IDBFactory();
  const org='10000000-0000-4000-8000-000000000001',user='20000000-0000-4000-8000-000000000001',scope=org+':'+user,op='30000000-0000-4000-8000-000000000001';
  try{
   const queued=await queueOperation(scope,{org_id:org,operation_id:op,action:'save_crew',data:{id:op,expected_version:0,name:'Generic crew',active:true}});await markOperation(queued,'conflict','request_failed',409);
   const before=(await records(scope)).find(r=>r.type==='operation');
   const api=vi.fn(async(body)=>{if(body)throw Error('unexpected writer');return {manager:false,settings:{enabled:true},items:[],next_cursor:null};});
   api.reconcileHistorical=vi.fn(async()=>({status:'inconclusive',reason:'historical_payload_required',scope,readOnly:true,canDispatch:false,localStateChanged:false}));
   render(<OperationsPanel orgId={org} identityUser={user} transport={api}/>);
   const check=await screen.findByRole('button',{name:operationsReconciliationWords.es.query});await waitFor(()=>expect(check).not.toBeDisabled());
   expect(screen.getByRole('button',{name:operationsWords.es.export})).toBeEnabled();expect(screen.getByRole('button',{name:operationsWords.es.archiveOperation})).toBeEnabled();
   fireEvent.click(check);await screen.findByText(operationsReconciliationWords.es.historical_payload_required);
   expect(api.reconcileHistorical).toHaveBeenCalledExactlyOnceWith(before.key,undefined);
   expect((await records(scope)).find(r=>r.type==='operation')).toEqual(before);expect(api.mock.calls.some(([body])=>body!==null&&body!==undefined)).toBe(false);
   expect(screen.getByRole('button',{name:operationsWords.es.export})).toBeEnabled();expect(screen.getByRole('button',{name:operationsWords.es.archiveOperation})).toBeEnabled();
  }finally{cleanup();globalThis.indexedDB=previous;}
 });
});
