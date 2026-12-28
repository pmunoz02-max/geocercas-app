import React from 'react';
import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
import {render,fireEvent,waitFor,cleanup} from '@testing-library/react';
import L from 'leaflet';
import {geofenceQuotaMessage} from '../lib/geofenceErrors.js';
const h=vi.hoisted(()=>({lang:'es'}));
vi.mock('@/auth/AuthProvider.jsx',()=>({useAuthSafe:()=>({currentOrg:{id:'org-test'}})}));
vi.mock('@/hooks/useOrgEntitlements.js',()=>({default:()=>({maxGeocercas:1,refresh:async()=>{}})}));
vi.mock('@/components/Billing/UpgradeToProButton',()=>({default:()=>null}));
vi.mock('react-i18next',()=>({useTranslation:()=>({t:(key,options)=>options?.defaultValue||key,i18n:{language:h.lang}})}));
vi.mock('../lib/geofencesApi.js',()=>({listGeofences:vi.fn(),getGeofence:vi.fn(),upsertGeofence:vi.fn(),deleteGeofence:vi.fn()}));
import NuevaGeocerca from '../components/geocercas/NuevaGeocerca.jsx';
import {listGeofences,getGeofence,upsertGeofence,deleteGeofence} from '../lib/geofencesApi.js';
const geometry={type:'FeatureCollection',features:[{type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[[[0,0],[1,0],[1,1],[0,0]]]}}]};
beforeEach(()=>{vi.clearAllMocks();const row={id:'existing-id',org_id:'org-test',name:'AAA',active:true,geojson:geometry};listGeofences.mockResolvedValue([row]);getGeofence.mockResolvedValue(row);upsertGeofence.mockRejectedValue(Object.assign(Error('plan_limit_exceeded'),{status:409,code:'P0001',outcome:'rejected',automatic_retry:false,payload:{error:'plan_limit_exceeded',outcome:'rejected'}}));});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
describe('FIX02 visible quota rejection',()=>{
 for(const lang of ['es','en','fr'])it('shows safe clear '+lang+' message without resending or deactivation',async()=>{h.lang=lang;const screen=render(<NuevaGeocerca/>);await screen.findByText('AAA');fireEvent.click(screen.getByRole('button',{name:'Show on map'}));await waitFor(()=>expect(screen.getAllByDisplayValue('AAA')[0]).toBeTruthy());vi.spyOn(L.GeoJSON.prototype,'toGeoJSON').mockReturnValue(structuredClone(geometry));fireEvent.click(screen.getAllByRole('button',{name:'Guardar geocerca'})[0]);await screen.findByText(geofenceQuotaMessage(lang));expect(upsertGeofence).toHaveBeenCalledTimes(1);expect(deleteGeofence).not.toHaveBeenCalled();expect(upsertGeofence.mock.calls[0][0].id).toBe('existing-id');expect(upsertGeofence.mock.calls[0][0]).not.toHaveProperty('active');expect(screen.queryByText('Geofence saved successfully.')).toBeNull();});
});
