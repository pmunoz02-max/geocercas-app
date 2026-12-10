import {it,expect} from 'vitest';
import {formsTrackerOrg,formsOrgKey} from '../lib/formsOrgSelection';
const orgs=[{id:'a',role:'tracker'},{id:'b',role:'owner'}];
it('allows only listed tracker memberships on Forms',()=>{expect(formsTrackerOrg('/formularios',orgs,'a')).toEqual(orgs[0]);expect(formsTrackerOrg('/formularios',orgs,'missing')).toBeNull();expect(formsTrackerOrg('/formularios',orgs,'b')).toBeNull();});
it('allows a listed tracker to select Incidents organization without accepting another role or unknown organization',()=>{expect(formsTrackerOrg('/incidencias',orgs,'a')).toEqual(orgs[0]);expect(formsTrackerOrg('/incidencias',orgs,'b')).toBeNull();expect(formsTrackerOrg('/incidencias',orgs,'foreign')).toBeNull();});
it('does not override GPS or other screens and scopes storage by user',()=>{for(const path of ['/tracker','/tracker-gps','/tracker/gps','/operaciones','/','/incidencias-extra'])expect(formsTrackerOrg(path,orgs,'a')).toBeNull();expect(formsOrgKey('u1')).not.toBe(formsOrgKey('u2'));expect(formsOrgKey(null)).toBeNull();});

it('allows Shift Captures only for an existing tracker membership',()=>{expect(formsTrackerOrg('/fichajes',orgs,'a')).toEqual(orgs[0]);expect(formsTrackerOrg('/fichajes',orgs,'b')).toBeNull();expect(formsTrackerOrg('/fichajes',orgs,'foreign')).toBeNull();expect(formsTrackerOrg('/fichajes-extra',orgs,'a')).toBeNull();});
