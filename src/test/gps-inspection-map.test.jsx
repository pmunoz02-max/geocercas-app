import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
vi.mock('react-leaflet',()=>({MapContainer:({children})=><div>{children}</div>,TileLayer:()=>null,CircleMarker:({children,eventHandlers})=><button aria-label="GPS point" onClick={()=>eventHandlers?.click()}>{children}</button>,Polyline:()=>null,GeoJSON:()=>null,Tooltip:({children})=><span>{children}</span>,useMap:()=>({invalidateSize:()=>{},fitBounds:()=>{}})}));
import CoverageMap from '../components/CoverageMap';
afterEach(cleanup);
const result={points:[{id:'point',lat:0,lng:0,user_id:'person',recorded_at:'2026-12-11T19:00:00Z',accuracy:10}],segments:[],geofences:[]},w={title:'GPS',inspectHint:'Inspect this point',pointAccuracy:'Accuracy',unknownName:'Unknown'};
it('passes exactly the clicked observation ID with a visible hint',()=>{const pick=vi.fn();render(<CoverageMap result={result} people={new Map()} w={w} language="es" onInspect={pick}/>);expect(screen.getByRole('button',{name:'GPS point'})).toHaveTextContent('Inspect this point');fireEvent.click(screen.getByRole('button',{name:'GPS point'}));expect(pick).toHaveBeenCalledWith('point');});
it('leaves historical geometry-only maps without inspection controls',()=>{render(<CoverageMap result={{points:[],segments:[],geofences:[]}} people={new Map()} w={w} language="es"/>);expect(screen.queryByRole('button')).not.toBeInTheDocument();});
