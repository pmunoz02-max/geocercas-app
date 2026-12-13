import {it,expect} from 'vitest';
import {sharedProductivityDefinition} from '../../lib/productivity-shared-template';
const org='10000000-0000-4000-8000-000000000001',order='30000000-0000-4000-8000-000000000001';
const period={from:'2026-11-28T00:00:00.000001Z',to:'2026-11-29T00:00:00.000000Z'};
const sample=()=>({schema_version:1,kind:'summary',query:{order_ids:[order],group_by:'crew',period:null},output:{format:'xlsx',language:'es',time_zone:'America/Guayaquil'}});
it('canonicalizes filters without storing results or identity',()=>{const x=sample();x.query.order_ids=[order.toUpperCase(),org];const out=sharedProductivityDefinition(x,org);expect(out.query.order_ids).toEqual([org,order]);expect(x.query.order_ids[0]).toBe(order.toUpperCase());expect(Object.keys(out)).toEqual(['schema_version','kind','query','output']);});
it('preserves microseconds and normalizes offsets',()=>{const x=sample();x.query.period={...period,from:'2026-11-27T19:00:00.000001-05:00'};expect(sharedProductivityDefinition(x,org).query.period).toEqual(period);});
it.each(['csv','xlsx','pdf'])('accepts existing export format %s',format=>{const x=sample();x.output.format=format;expect(sharedProductivityDefinition(x,org).output.format).toBe(format);});
it.each(['es','en','fr'])('accepts language %s',language=>{const x=sample();x.output.language=language;expect(sharedProductivityDefinition(x,org).output.language).toBe(language);});
it('retains two explicit periods without relative scheduling',()=>{const x=sample();x.kind='comparison';x.query={order_ids:[order],group_by:'order',a:period,b:{from:period.to,to:'2026-11-30T00:00:00Z'}};expect(sharedProductivityDefinition(x,org).query.b.to).toBe('2026-11-30T00:00:00.000000Z');});
it.each([
 x=>x.results={},x=>x.actor_id=org,x=>x.schema_version=2,x=>x.kind=null,x=>x.output.format='html',x=>x.output.format=null,x=>x.output.language=null,x=>x.output.time_zone='Invalid/Zone',x=>x.output.time_zone='posix/UTC',x=>x.query.group_by=null,x=>x.query.order_ids=[],x=>x.query.order_ids=[order,order],x=>x.query.order_ids=['invalid'],x=>x.query.order_ids=order,x=>x.query.period={...period,from:'2026-02-30T00:00:00Z'},x=>x.query.period={...period,to:period.from},x=>x.query.period={...period,extra:1},x=>x.query.relative_days=30,x=>x.output.token='secret'
])('rejects invalid or secret-bearing definitions',change=>{const x=sample();change(x);expect(()=>sharedProductivityDefinition(x,org)).toThrow('invalid_template');});
it('rejects overlap and future comparison',()=>{const x=sample();x.kind='comparison';x.query={order_ids:[order],group_by:'order',a:period,b:period};expect(()=>sharedProductivityDefinition(x,org)).toThrow();x.query.b={from:period.to,to:'2099-01-01T00:00:00Z'};expect(()=>sharedProductivityDefinition(x,org)).toThrow();});
