import {it,expect} from 'vitest';
import {planUsageCsv} from '../lib/planUsageCsv';
const org='10000000-0000-4000-8000-000000000001',user='20000000-0000-4000-8000-000000000001';
function source(){return {schema_version:1,kind:'plan_usage',org_id:org,user_id:user,
 queried_at:'2026-12-19T15:00:00+00:00',from:'2026-12-01T00:00:00+00:00',reset_at:'2027-01-01T00:00:00+00:00',
 metrics:{records:{status:'measured',value:'4000'},geofences:{status:'measured',value:'0'},trackers:{status:'measured',value:'2'},gpsPoints:{status:'not_measured',value:null},storageBytes:{status:'not_measured',value:null},transferBytes:{status:'not_measured',value:null},generatedReports:{status:'measured',value:'10'}},
 components:{forms:'4000',incidents:'0',actions:'0',visits:'0',progress:'0',captures:'0'},enforcement_enabled:false,billing_changed:false};}
function rows(csv){return csv.slice(1).split('\r\n').map(line=>Array.from(line.matchAll(/"((?:""|[^"])*)"(?:,|$)/g),m=>m[1].replaceAll('""','"')));}
it.each(['es','en','fr'])('preserves unknown versus zero and exact comparison values in %s',lang=>{
 const csv=planUsageCsv(source(),org,user,'team',lang,'America/Guayaquil'),data=rows(csv),metric=k=>data.find(row=>row[0]===k);
 expect(csv.startsWith('\uFEFF')).toBe(true);expect(csv).not.toContain(user);expect(csv).toContain('America/Guayaquil');expect(csv).toContain('2026-12-19T15:00:00+00:00');
 expect(metric('gpsPoints').slice(2,8)).toEqual(['not_measured','','300000','','','not_measured']);
 expect(metric('geofences').slice(2,8)).toEqual(['measured','0','25','25','0.00','normal']);
 expect(metric('records').slice(2,8)).toEqual(['measured','4000','5000','1000','80.00','warning']);
 expect(metric('generatedReports').slice(2,8)).toEqual(['measured','10','10','0','100.00','limit']);
 expect(metric('comparison_only')[1]).toBe('true');expect(metric('billing_changed')[1]).toBe('false');
 expect(metric('cost_status')[1]).toBe('not_measured');
});
it('binds exports to the visible organization and identity and handles a zero report allowance without division',()=>{
 expect(()=>planUsageCsv(source(),user,user,'team')).toThrow('invalid_source');
 expect(()=>planUsageCsv(source(),org,org,'team')).toThrow('invalid_source');
 expect(()=>planUsageCsv(source(),org,user,'unknown')).toThrow('invalid_plan');
 const report=rows(planUsageCsv(source(),org,user,'free','es','UTC')).find(r=>r[0]==='generatedReports');
 expect(report.slice(3,8)).toEqual(['10','0','0','','limit']);
 const corrupted=source();corrupted.metrics.gpsPoints.value='0';expect(()=>planUsageCsv(corrupted,org,user,'team')).toThrow('invalid_source');
});
it('exports exact storage bytes and the independent observation timestamp',()=>{
 const data=source();data.metrics.storageBytes={status:'measured',value:'9007199254740993',observed_at:'2026-12-19T15:00:01Z'};
 const row=rows(planUsageCsv(data,org,user,'team','es','America/Guayaquil')).find(r=>r[0]==='storageBytes');
 expect(row[3]).toBe('9007199254740993');expect(row[9]).toBe('2026-12-19T15:00:01Z');expect(row[10]).not.toBe('');
 data.metrics.storageBytes.status='not_measured';data.metrics.storageBytes.value=null;
 const unknown=rows(planUsageCsv(data,org,user,'team','es','UTC')).find(r=>r[0]==='storageBytes');expect(unknown[3]).toBe('');expect(unknown[9]).toBe('2026-12-19T15:00:01Z');
});

it('exports scope and verified rights separately from reference limits without inventing GPS',()=>{
 const rights={__source:'org_entitlements',org_id:org,plan_code:'enterprise_100',max_trackers:87,max_geocercas:250};
 const data=rows(planUsageCsv(source(),org,user,'team','en','UTC',rights));const metric=k=>data.find(r=>r[0]===k);
 expect(metric('effective_plan_code')[1]).toBe('enterprise_100');expect(metric('effective_max_trackers')[1]).toBe('87');expect(metric('proposed_plan_id')[1]).toBe('team');
 expect(metric('gpsPoints')[3]).toBe('');expect(metric('transferBytes')[3]).toBe('');expect(metric('records').slice(-2)).toEqual(['partial','six_confirmed_record_sources']);
 expect(rows(planUsageCsv(source(),org,user,'team','en','UTC',{...rights,org_id:user})).find(r=>r[0]==='effective_plan_status')[1]).toBe('unknown');
});
