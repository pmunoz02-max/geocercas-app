import {beforeEach,describe,it,expect,vi} from 'vitest';
import {listFormsJournal,storeFormsJournal,confirmFormsJournal,archiveFormsJournal} from '../lib/formsJournal';
beforeEach(()=>localStorage.clear());
const body={org_id:'org',operation_id:'operation',action:'submit_form_response',data:{answers:{ok:false},schema_hash:'a'.repeat(64)}};
describe('Forms online request journal',()=>{
 it('survives reload without changing operation, answer bytes or schema hash',()=>{storeFormsJournal('org','user',body);expect(listFormsJournal('org','user')).toEqual([body]);expect(listFormsJournal('org','other')).toEqual([]);expect(listFormsJournal('other','user')).toEqual([]);});
 it('blocks new intent while awaiting confirmation',()=>{storeFormsJournal('org','user',body);expect(()=>storeFormsJournal('org','user',{...body,operation_id:'second'})).toThrow('pending_operation');expect(listFormsJournal('org','user')).toEqual([body]);});
 it('clears only the exact confirmed operation',()=>{storeFormsJournal('org','user',body);confirmFormsJournal('org','user','different');expect(listFormsJournal('org','user')).toHaveLength(1);confirmFormsJournal('org','user','operation');expect(listFormsJournal('org','user')).toEqual([]);});
 it('archives a failed request without deleting its original payload',()=>{storeFormsJournal('org','user',body);archiveFormsJournal('org','user','operation');expect(listFormsJournal('org','user')).toEqual([]);expect(listFormsJournal('org','user',true)).toEqual([body]);});
 it('does not start a request if durable storage fails',()=>{const spy=vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw Error('quota');});try{expect(()=>storeFormsJournal('org','user',body)).toThrow('quota');}finally{spy.mockRestore();}});
});
