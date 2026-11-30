import {it,expect,vi,afterEach} from 'vitest';
vi.mock('../lib/authFetch',()=>({authFetch:vi.fn()}));
import {authFetch} from '../lib/authFetch';
import {coverageClient,coveragePeriod,coverageQuery} from '../lib/coverageClient';
import {coverageWords} from '../lib/coverageWords';
afterEach(()=>{vi.clearAllMocks();vi.useRealTimers();delete window.Android;});
it('uses web auth and expected identity, with no native or credential fallback',async()=>{authFetch.mockResolvedValue({ok:true,json:async()=>({ok:true})});await coverageClient('org','owner')({mode:'setup'});expect(authFetch.mock.calls[0][0]).toBe('/api/coverage?mode=setup&org_id=org');expect(authFetch.mock.calls[0][1].headers).toEqual({'x-coverage-user':'owner'});window.Android={};await expect(coverageClient('org','owner')({mode:'setup'})).rejects.toThrow('web_manager_required');expect(authFetch).toHaveBeenCalledTimes(1);});
it('aborts overlong requests even if session hydration has not completed',async()=>{vi.useFakeTimers();authFetch.mockImplementation(()=>new Promise(()=>{}));const request=coverageClient('org','owner')({mode:'setup'}),check=expect(request).rejects.toThrow('coverage_timeout');await vi.advanceTimersByTimeAsync(35001);await check;expect(authFetch.mock.calls[0][1].signal.aborted).toBe(true);});
it('builds a local-time input period and transmits UTC with explicit instants',()=>{const filters={...coveragePeriod('2026-11-28T20:00:00.123456Z'),accuracy:50,gap:300,speed:180};const query=coverageQuery(filters);expect(query.from).toMatch(/Z$/);expect(Date.parse(query.to)-Date.parse(query.from)).toBe(3600000);expect(()=>coverageQuery({...filters,gap:0})).toThrow('invalid_request');});
it('has identical translation keys in ES, EN and FR',()=>{for(const lang of ['en','fr']){expect(Object.keys(coverageWords[lang]).sort()).toEqual(Object.keys(coverageWords.es).sort());expect(Object.keys(coverageWords[lang].reasons).sort()).toEqual(Object.keys(coverageWords.es.reasons).sort());}});

it('does not allow a query object to overwrite the selected organization',async()=>{authFetch.mockResolvedValue({ok:true,json:async()=>({ok:true})});await coverageClient('selected-org','owner')({mode:'setup',org_id:'other'});expect(new URL(authFetch.mock.calls[0][0],'https://preview.tugeocercas.com').searchParams.get('org_id')).toBe('selected-org');});
