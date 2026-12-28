import React from 'react';
import { render, cleanup, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import L from 'leaflet';
vi.mock('@/lib/supabaseClient',()=>({supabase:{auth:{getSession:vi.fn()}}}));
vi.mock('@/context/auth.js',()=>({useAuth:()=>({})}));
import GeoMap, { drawGeocercaOnGroup } from '../components/GeoMap';
const outer=[[0,0],[4,0],[4,4],[0,0]], hole=[[1,1],[2,1],[2,2],[1,1]];
it.each([{type:'Polygon',coordinates:[outer,hole]},{type:'MultiPolygon',coordinates:[[outer,hole],[[[8,8],[9,8],[9,9],[8,8]]]]}])('preserves all rings/components for $type',geometry=>{const row={id:'original-id',name:'zone',geojson:geometry};const before=structuredClone(row);const group=L.featureGroup();expect(drawGeocercaOnGroup(group,row,false,true)).toBe(true);expect(group.getLayers()[0].getLayers()[0].toGeoJSON().geometry).toEqual(geometry);expect(row).toEqual(before);expect(group.getLayers()[0]._dbId).toBe(row.id);});
it('preserves circle zero coordinates and exact radius',()=>{const group=L.featureGroup();drawGeocercaOnGroup(group,{id:'circle',lat:0,lng:0,radius_m:123.5},false,true);expect(group.getLayers()[0].getRadius()).toBe(123.5);expect(group.getLayers()[0].getLatLng()).toMatchObject({lat:0,lng:0});});
it('keeps legacy array geometry compatible',()=>{const group=L.featureGroup();expect(drawGeocercaOnGroup(group,{id:'legacy',polygon:[{lat:0,lng:0},{lat:1,lng:0},{lat:1,lng:1}]},false,true)).toBe(true);});
it('uses literal text for catalog names',()=>{const group=L.featureGroup();drawGeocercaOnGroup(group,{id:'circle',name:'<img src=x onerror=alert(1)>',lat:0,lng:0,radius_m:1},false,true);const content=group.getLayers()[0].getTooltip().getContent();expect(content.textContent).toBe('<img src=x onerror=alert(1)>');expect(content.querySelector('img')).toBeNull();});

it('draws an immediately available catalog on initial React-Leaflet mount',async()=>{
 const screen=render(<GeoMap preserveCatalogGeometry orgId="org-a" geocercas={[{id:'p',name:'P',geojson:{type:'Polygon',coordinates:[outer]}}]}/>);
 try { await waitFor(()=>expect(screen.container.querySelector('.leaflet-interactive')).not.toBeNull()); }
 finally { cleanup(); }
});

it('draws the historical FeatureCollection circle as a circle with its original radius',()=>{
 const group=L.featureGroup();
 drawGeocercaOnGroup(group,{id:'historical-circle',geojson:{type:'FeatureCollection',features:[{type:'Feature',properties:{shape:'circle',center:{lat:0,lng:0},radius_m:1500},geometry:{type:'Polygon',coordinates:[outer]}}]}},false,true);
 expect(group.getLayers()[0]).toBeInstanceOf(L.Circle);
 expect(group.getLayers()[0].getRadius()).toBe(1500);
});
