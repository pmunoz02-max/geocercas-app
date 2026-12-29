import {describe,it,expect} from 'vitest';
import {readPositionResponse} from '../lib/trackerPositionResponse.js';
import {readGpsSample} from '../../lib/gps-sample.js';
const response=(status,data,invalid=false)=>({status,ok:status>=200&&status<300,json:async()=>{if(invalid)throw Error('bad JSON');return data;}});
describe('GPS confirmation boundary',()=>{
 it.each([400,401,403,409,429,500,503])('preserves status %i on invalid JSON',async status=>{await expect(readPositionResponse(response(status,null,true))).rejects.toMatchObject({status,code:'position_request_failed'});});
 it('preserves a safe specific server code',async()=>{await expect(readPositionResponse(response(400,{error:'invalid_accuracy',detail:'secret'}))).rejects.toMatchObject({code:'invalid_accuracy',status:400});});
 it('rejects internal text as a public message',async()=>{await expect(readPositionResponse(response(500,{error:'SQL secret stack trace'}))).rejects.toThrow('position_request_failed');});
 it.each([null,{},[],{ok:false},{ok:true,stored:null},{ok:true,stored:'true'}])('does not confirm invalid response %j',async data=>{await expect(readPositionResponse(response(200,data))).rejects.toThrow('invalid_position_response');});
 it('does not acknowledge points excluded by the existing gate',async()=>{await expect(readPositionResponse(response(200,{ok:true,stored:false,reason:'outside_assigned_geofence'}))).rejects.toThrow('position_not_stored');});
 it.each([{ok:true},{ok:true,stored:true,duplicate:false},{ok:true,stored:true,duplicate:true}])('retains legitimate existing response %j',async data=>{expect(await readPositionResponse(response(200,data))).toBe(data);});
 it('does not mutate an original sample or its timestamp',()=>{const body=Object.freeze({lat:'0',lng:'0',accuracy:null,at:'2026-12-01T01:02:03.123456+05:30'});expect(readGpsSample(body).recorded_at).toBe(body.at);expect(body.lat).toBe('0');});
});
