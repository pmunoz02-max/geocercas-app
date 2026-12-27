import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import OperationsFeedback from '../components/OperationsFeedback';
import {operationsWords} from '../lib/operationsWords';
afterEach(cleanup);
const feedback={entries:[{id:'new-pilot',action:'create_unit',tone:'error',error:{code:'request_failed',status:409}}],dismiss:vi.fn()};
for(const from of ['es','en','fr'])for(const to of ['es','en','fr'])it(`does not duplicate a ${from} conflict after switching to ${to}`,()=>{
 const w=operationsWords[to];render(<OperationsFeedback feedback={feedback} message={operationsWords[from].conflict} syncState="conflict" syncConflict w={w}/>);
 expect(screen.getAllByRole('alert')).toHaveLength(1);expect(screen.getByRole('alert')).toHaveTextContent(w.feedbackActions.create_unit);if(from!==to)expect(screen.queryByText(operationsWords[from].conflict,{exact:true})).not.toBeInTheDocument();
});
it('keeps a dismissed generic error dismissed across language changes',()=>{
 const f={entries:[],dismiss:vi.fn()},view=render(<OperationsFeedback feedback={f} message={operationsWords.es.notSaved} w={operationsWords.es}/>);
 fireEvent.click(screen.getByRole('button',{name:operationsWords.es.feedbackDismiss}));expect(screen.queryByRole('alert')).not.toBeInTheDocument();
 view.rerender(<OperationsFeedback feedback={f} message={operationsWords.es.notSaved} w={operationsWords.fr}/>);expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
it('translates exact transport aliases without duplicating operation errors',()=>{
 const key=Object.keys(operationsWords.es.transportErrors)[0],w=operationsWords.en;
 render(<OperationsFeedback feedback={feedback} message={operationsWords.es.transportErrors[key]} w={w}/>);expect(screen.getAllByRole('alert')).toHaveLength(1);
});
it('never derives green confirmation from a translated legacy message',()=>{
 const f={entries:[],dismiss:vi.fn()},view=render(<OperationsFeedback feedback={f} message={operationsWords.es.local} w={operationsWords.fr}/>);
 expect(screen.getByRole('status')).toHaveAttribute('data-feedback-tone','pending');expect(screen.getByRole('status')).toHaveTextContent(operationsWords.fr.local);
 view.rerender(<OperationsFeedback feedback={f} message={operationsWords.es.synced} w={operationsWords.fr}/>);expect(document.querySelector('[data-feedback-tone="success"]')).toBeNull();
});

for(const lang of ['es','en','fr'])it(`does not duplicate the remaining historical conflict after local archive in ${lang}`,()=>{
 const w=operationsWords[lang];render(<OperationsFeedback feedback={{entries:[],dismiss:vi.fn()}} message={operationsWords.es.conflict} syncState="conflict" syncConflict w={w}/>);
 expect(screen.getAllByRole('alert')).toHaveLength(1);expect(screen.getByRole('alert')).toHaveTextContent(w.conflict);expect(screen.queryByText(w.syncConflict)).not.toBeInTheDocument();
});
