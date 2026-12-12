import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
vi.mock('react-i18next',()=>({useTranslation:()=>({i18n:{language:'es'}})}));
vi.mock('../components/CoverageMap',()=>({default:({result,onInspect})=><div>{result.points.length>0&&onInspect&&<button onClick={()=>onInspect(result.points[0].id)}>Pick mapped observation</button>}</div>}));
import CoveragePanel from '../components/CoveragePanel';
import {org,position,id,sample} from './gps-observed-attribution-fixture';
afterEach(cleanup);
it('opens inspection from the displayed map and clears it when analysis filters change',async()=>{
 const api=vi.fn(async q=>q.mode==='setup'?{people:[],activities:[],geofences:[],latest_recorded_at:'2026-12-11T19:00:00.000Z'}:q.mode==='position_attribution'?sample():{complete:true,org_id:org,points:[{id:position,user_id:id,lat:0,lng:0,recorded_at:'2026-12-11T19:00:00.000Z',accuracy:10}],segments:[],geofences:[],summary:{kind:'observed_gps_presence',context_hash:'a'.repeat(32),quality_options:{maxAccuracyM:50,maxGapSeconds:300,maxSpeedKmh:180},received:1,accepted:1,rejected:0,breaks:{signal_gap:0,speed_jump:0,ambiguous_time:0},excluded:{},unknown_mock_state:0,excluded_without_receipt:0,estimated_point_distance_m:0,window_from:q.from,window_to:q.to,snapshot_at:new Date().toISOString()}});
 render(<CoveragePanel orgId={org} userId={id} transport={api}/>);await waitFor(()=>expect(screen.getByRole('button',{name:'Consultar mapa',exact:true})).toBeEnabled());fireEvent.click(screen.getByRole('button',{name:'Consultar mapa',exact:true}));fireEvent.click(await screen.findByRole('button',{name:'Pick mapped observation'}));expect(await screen.findByLabelText('Observación del mapa')).toHaveValue(position);expect(api).toHaveBeenCalledTimes(2);fireEvent.click(screen.getByRole('button',{name:'Consultar diagnóstico'}));expect(await screen.findByRole('status')).toHaveTextContent('Coincidencia histórica única');fireEvent.change(screen.getByLabelText('Precisión máxima (m)'),{target:{value:'100'}});expect(screen.queryByRole('status')).not.toBeInTheDocument();expect(screen.queryByLabelText('Observación del mapa')).not.toBeInTheDocument();
});
