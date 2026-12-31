import React from 'react';
import {it,expect,vi,beforeEach,afterEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup,act} from '@testing-library/react';
const mocks=vi.hoisted(()=>({auth:null}));
vi.mock('../context/auth.js',()=>({useAuth:()=>mocks.auth}));
vi.mock('../lib/supabaseClient',()=>({getMemoryAccessToken:()=> 'synthetic'}));
import TrackerHealthPanel from '../components/TrackerHealthPanel';
import {trackerHealthWords} from '../lib/trackerHealthWords';
const org='10000000-0000-4000-8000-000000000001',actor='20000000-0000-4000-8000-000000000001',subject='30000000-0000-4000-8000-000000000001';
const data=()=>({schema_version:1,kind:'tracker_health',org_id:org,actor_id:actor,subject_id:subject,queried_at:'2026-12-31T00:00:00Z',service:{state:'unknown'},communication:{state:'observed',seen_at:'2026-12-30T23:00:00Z'},persistence:{state:'no_evidence'},synchronization:{state:'unknown',pending:null},pipeline:{evaluation:'unknown',events:'unknown'}});
const props={orgId:org,actorId:actor,subjectId:subject};
beforeEach(()=>{mocks.auth={currentOrgId:org,user:{id:actor},currentRole:'owner'};});afterEach(cleanup);
it.each(['es','en','fr'])('manual read separates all signals in %s',async language=>{
 const w=trackerHealthWords[language],transport=vi.fn(async()=>data());render(<TrackerHealthPanel {...props} language={language} transport={transport}/>);
 expect(transport).not.toHaveBeenCalled();fireEvent.click(screen.getByText(w.load));
 await screen.findByText(w.observed);expect(screen.getByText(w.no_evidence)).toBeInTheDocument();
 for(const key of ['service','communication','persistence','synchronization'])expect(screen.getByText(w[key])).toBeInTheDocument();
 expect(screen.getAllByText(w.unknown).length).toBeGreaterThanOrEqual(2);expect(screen.getByText(w.notice)).toBeInTheDocument();
});
it('prevents duplicate concurrent reads and clears data across organizations',async()=>{
 let resolve;const transport=vi.fn(()=>new Promise(r=>resolve=r));const v=render(<TrackerHealthPanel {...props} transport={transport}/>);
 fireEvent.click(screen.getByText(trackerHealthWords.es.load));fireEvent.click(screen.getByText(trackerHealthWords.es.busy));expect(transport).toHaveBeenCalledTimes(1);
 mocks.auth={...mocks.auth,currentOrgId:subject};v.rerender(<TrackerHealthPanel {...props} orgId={subject} transport={transport}/>);
 await act(async()=>resolve(data()));expect(screen.queryByText(trackerHealthWords.es.observed)).toBeNull();expect(transport.mock.calls[0][1].aborted).toBe(true);
});
it('a start request is never an attested running service',()=>{
 render(<TrackerHealthPanel {...props} startRequested transport={vi.fn()}/>);expect(screen.getByText(trackerHealthWords.es.start_requested)).toBeInTheDocument();expect(screen.queryByText('Servicio activo')).toBeNull();
});
it('no selected tracker means no request and no invented zero pending count',()=>{
 const transport=vi.fn();render(<TrackerHealthPanel {...props} subjectId={null} transport={transport}/>);expect(screen.getByRole('button')).toBeDisabled();expect(transport).not.toHaveBeenCalled();expect(screen.getByText(trackerHealthWords.es.choose)).toBeInTheDocument();
});
it('rejects foreign or malformed responses without rendering their details',async()=>{
 render(<TrackerHealthPanel {...props} transport={async()=>({...data(),actor_id:subject,lat:'private coordinate'})}/>);fireEvent.click(screen.getByText(trackerHealthWords.es.load));expect(await screen.findByRole('alert')).toHaveTextContent(trackerHealthWords.es.error);expect(screen.queryByText(/private coordinate/)).toBeNull();
});
it('drops a snapshot on role revocation',async()=>{
 const v=render(<TrackerHealthPanel {...props} transport={async()=>data()}/>);fireEvent.click(screen.getByText(trackerHealthWords.es.load));await screen.findByText(trackerHealthWords.es.observed);
 mocks.auth={...mocks.auth,currentRole:'tracker'};v.rerender(<TrackerHealthPanel {...props} transport={async()=>data()}/>);expect(screen.queryByText(trackerHealthWords.es.observed)).toBeNull();expect(screen.getByRole('button')).toBeDisabled();
});

it.each(['es','en','fr'])('older Android shows update guidance instead of authorization denial in %s',async language=>{
 const w=trackerHealthWords[language];render(<TrackerHealthPanel {...props} language={language} transport={async()=>{throw Object.assign(Error('android_update_required'),{status:426});}}/>);
 fireEvent.click(screen.getByText(w.load));expect(await screen.findByRole('alert')).toHaveTextContent(w.update);expect(screen.queryByText(w.denied)).toBeNull();
});
