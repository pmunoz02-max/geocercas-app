import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
vi.mock('react-i18next',()=>({useTranslation:()=>({i18n:{language:'es'}})}));
vi.mock('../components/CoverageMap',()=>({default:()=> <div>Mapa de prueba</div>}));
vi.mock('../lib/coverageExport',async original=>({...await original(),downloadCoverageSummary:vi.fn()}));
import {downloadCoverageSummary} from '../lib/coverageExport';
import CoveragePanel from '../components/CoveragePanel';
afterEach(()=>{cleanup();vi.clearAllMocks();});
it('downloads the displayed snapshot without another request and removes export after a filter change',async()=>{
 const api=vi.fn(async q=>q.mode==='setup'?{people:[],geofences:[],latest_recorded_at:'2026-12-02T15:00:00Z'}:{complete:true,org_id:'org',points:[{id:'p',lat:0,lng:0}],segments:[],geofences:[],summary:{kind:'observed_gps_presence',context_hash:'a'.repeat(32),window_from:q.from,window_to:q.to,snapshot_at:'2026-12-11T15:00:00Z',quality_options:{maxAccuracyM:50,maxGapSeconds:300,maxSpeedKmh:180},received:1,accepted:1,rejected:0,unknown_mock_state:0,excluded_without_receipt:0,estimated_point_distance_m:0,breaks:{signal_gap:0,speed_jump:0,ambiguous_time:0},excluded:{}}});
 render(<CoveragePanel orgId="org" userId="owner" transport={api}/>);
 expect(screen.queryByText('Descargar resumen CSV')).not.toBeInTheDocument();
 await waitFor(()=>expect(screen.getByText('Consultar mapa')).toBeEnabled());fireEvent.click(screen.getByText('Consultar mapa'));
 fireEvent.click(await screen.findByText('Descargar resumen CSV'));
 expect(downloadCoverageSummary).toHaveBeenCalledTimes(1);expect(downloadCoverageSummary.mock.calls[0][0]).toContain('"grid_resolution_m","100"');expect(api).toHaveBeenCalledTimes(2);
 fireEvent.change(screen.getByLabelText('Resolución nominal (m)'),{target:{value:'50'}});fireEvent.click(screen.getByText('Descargar resumen CSV'));expect(downloadCoverageSummary.mock.calls[1][0]).toContain('"grid_resolution_m","50"');expect(api).toHaveBeenCalledTimes(2);
 fireEvent.change(screen.getByLabelText('Precisión máxima (m)'),{target:{value:'100'}});expect(screen.queryByText('Descargar resumen CSV')).not.toBeInTheDocument();
});
