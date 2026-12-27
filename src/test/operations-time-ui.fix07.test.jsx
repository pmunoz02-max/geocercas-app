import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import OperationsCrews from '../components/OperationsCrews';
import OperationReconciliation from '../components/OperationReconciliation';
import {operationsTime} from '../lib/operationsTime';
import {operationsWords} from '../lib/operationsWords';
afterEach(cleanup);
for(const language of ['es','en','fr']){
 it(`${language}: crew history uses the configured zone and retains original timestamps`,async()=>{
  const member={id:'m',personal_id:'p',joined_at:'2026-11-01T05:30:00Z',left_at:'2026-11-01T06:30:00Z'},snapshot=structuredClone(member),write=vi.fn();const api=vi.fn(async(_,q)=>({items:q.mode==='crews'?[{id:'crew',name:'Crew',active:true,version:1}]:[member],next_cursor:null})),w=operationsWords[language];
  render(<OperationsCrews api={api} people={[{id:'p',nombre:'Person'}]} onWrite={write} w={w} language={language} timeZone="America/New_York"/>);await waitFor(()=>expect(screen.getByLabelText(w.crewSelect)).not.toBeDisabled());fireEvent.change(screen.getByLabelText(w.crewSelect),{target:{value:'crew'}});
  await screen.findByText((_,el)=>el.tagName==='P'&&el.textContent.includes(operationsTime(member.joined_at,language,'America/New_York'))&&el.textContent.includes(operationsTime(member.left_at,language,'America/New_York')));expect(member).toEqual(snapshot);expect(write).not.toHaveBeenCalled();
 });
 it(`${language}: local conflict decisions use the same formatter without querying or mutating`,()=>{
  const scope='org:user',record={key:scope+':op:op',scope,revision:'r',state:'conflict',body:{operation_id:'op'},localHistory:{decisions:[{id:'d',at:'2026-06-01T12:30:00Z'}]}},snapshot=structuredClone(record),query=vi.fn();render(<OperationReconciliation record={record} scope={scope} query={query} language={language} timeZone="Europe/Paris"/>);expect(screen.getByText(operationsTime(record.localHistory.decisions[0].at,language,'Europe/Paris'))).toBeInTheDocument();expect(record).toEqual(snapshot);expect(query).not.toHaveBeenCalled();
 });
}
