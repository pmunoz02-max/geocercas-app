import React from 'react';
import {it,expect,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {operationsUsageCsv} from '../lib/operationsUsageCsv';
import Panel from '../components/OperationsUsage';
import {usageWords} from '../lib/operationsUsageWords';
import fixture from './fixtures/operations-usage.json';
afterEach(cleanup);
it.each(['es','en','fr'])('exports exact counts and unknown costs in %s',language=>{
 const csv=operationsUsageCsv(fixture,fixture.org_id,fixture.user_id,language,'America/Guayaquil');
 expect(csv.startsWith('\uFEFF')).toBe(true);expect(csv).toContain('"cost_amount",""');expect(csv).toContain('"currency",""');
 expect(csv).toContain('"cost_status","not_measured"');expect(csv).toContain(fixture.queried_at);
 expect(csv).toContain('America/Guayaquil');expect(csv).toContain(usageWords[language].note);
 for(const [k,v] of Object.entries(fixture.counts))expect(csv).toContain(`"${k}","${usageWords[language].metrics[k]}","${v}"`);
 expect(csv).not.toContain(fixture.user_id);
});
it('rejects wrong organization and fabricated cost',()=>{
 expect(()=>operationsUsageCsv(fixture,fixture.user_id,fixture.user_id)).toThrow('invalid_source');
 expect(()=>operationsUsageCsv({...fixture,cost_amount:0},fixture.org_id,fixture.user_id)).toThrow('invalid_source');
});
it('exports only a confirmed visible result and clears on period change',async()=>{
 render(<Panel orgId={fixture.org_id} userId={fixture.user_id} transport={async()=>fixture}/>);
 expect(screen.queryByText(usageWords.es.exportCsv)).toBeNull();fireEvent.click(screen.getByText(usageWords.es.load));
 await screen.findByText(usageWords.es.exportCsv);fireEvent.change(screen.getByLabelText(usageWords.es.days),{target:{value:'7'}});
 expect(screen.queryByText(usageWords.es.exportCsv)).toBeNull();
});
