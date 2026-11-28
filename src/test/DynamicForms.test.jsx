import React from 'react';
import {afterEach,describe,it,expect,vi} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import DynamicFormRenderer,{pruneFormAnswers} from '../components/DynamicFormRenderer';
import DynamicFormEditor from '../components/DynamicFormEditor';
import {formsWords} from '../lib/formsWords';
import {formResponseCsv} from '../lib/formResponseCsv';
afterEach(cleanup);
const w=formsWords.es;
const schema={schema_version:1,title:{es:'Inspection'},fields:[{id:'issue',type:'boolean',label:{es:'Issue'},required:true},{id:'detail',type:'text',label:{es:'Detail'},required:true,max_length:100,visible_if:{field:'issue',equals:true}}]};
describe('Dynamic form controls and editor',()=>{
 it('renders conditional questions and removes hidden answers explicitly',()=>{const submit=vi.fn();render(<DynamicFormRenderer definition={schema} language="es" w={w} onSubmit={submit}/>);fireEvent.change(screen.getByLabelText(/Issue/),{target:{value:'true'}});fireEvent.change(screen.getByLabelText(/Detail/),{target:{value:'private details'}});fireEvent.change(screen.getByLabelText(/Issue/),{target:{value:'false'}});expect(screen.queryByLabelText(/Detail/)).not.toBeInTheDocument();fireEvent.click(screen.getByRole('button',{name:w.submit}));expect(submit).toHaveBeenCalledWith({issue:false});});
 it('does not treat unanswered required booleans as false',()=>{const submit=vi.fn();render(<DynamicFormRenderer definition={schema} language="es" w={w} onSubmit={submit}/>);fireEvent.click(screen.getByRole('button',{name:w.submit}));expect(submit).not.toHaveBeenCalled();expect(screen.getByRole('alert')).toHaveTextContent(w.validation);});
 it('keeps the original response read-only',()=>{render(<DynamicFormRenderer definition={schema} language="es" w={w} initialAnswers={{issue:false}} disabled/>);expect(screen.getByLabelText(/Issue/)).toBeDisabled();expect(screen.queryByRole('button',{name:w.submit})).not.toBeInTheDocument();});
 it('rejects an empty visual definition before saving',()=>{const save=vi.fn();render(<DynamicFormEditor w={w} language="es" onSave={save}/>);fireEvent.click(screen.getByRole('button',{name:w.saveDraft}));expect(save).not.toHaveBeenCalled();expect(screen.getByRole('alert')).toHaveTextContent(w.validation);});
 it('edits localized questions without replacing their stable IDs',()=>{const save=vi.fn(),dirty=vi.fn();render(<DynamicFormEditor w={w} language="es" initialDefinition={schema} onSave={save} onDirty={dirty}/>);fireEvent.change(screen.getAllByLabelText('Etiqueta (ES)')[0],{target:{value:'Problema'}});fireEvent.click(screen.getByRole('button',{name:w.saveDraft}));expect(save.mock.calls[0][0].fields[0].id).toBe('issue');expect(save.mock.calls[0][0].fields[0].label.es).toBe('Problema');expect(dirty).toHaveBeenCalled();});
 it('exports the original question label and selected option while protecting CSV formulas',()=>{const detail={version:{id:'version-1',version_number:1,definition:{schema_version:1,title:{es:'Original'},fields:[{id:'note',label:{es:'Original label'},type:'text'}]}},response:{id:'response',answers:{note:'=1+1'},schema_hash:'hash'}};const csv=formResponseCsv(detail,'es',w);expect(csv).toContain('Original label [note]');expect(csv).toContain("'=1+1");expect(csv.split('\r\n')).toHaveLength(2);});
 it('keeps all ES/EN/FR labels defined and uses no executable condition expressions',()=>{for(const words of Object.values(formsWords))for(const [key,value] of Object.entries(words))expect(value,key).toBeDefined();expect(pruneFormAnswers(schema,{issue:false,detail:'hidden'})).toEqual({issue:false});});
});
