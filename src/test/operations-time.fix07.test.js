import {describe,it,expect} from 'vitest';
import {operationsTime,operationsTimeZone} from '../lib/operationsTime';
import {localTimeZone,localReportTime} from '../lib/reportTime';
describe('FIX-07 display-only time',()=>{
 it.each(['es','en','fr'])('reuses existing formatting with configured zone %s',lang=>{const value='2026-06-01T12:30:00Z';expect(operationsTime(value,lang,'America/Guayaquil')).toBe(localReportTime(value,lang,'America/Guayaquil'));expect(value).toBe('2026-06-01T12:30:00Z');});
 it('uses device zone when configuration is missing or invalid',()=>{expect(operationsTimeZone()).toBe(localTimeZone());expect(operationsTimeZone('invalid/zone')).toBe(localTimeZone());});
 it.each([null,undefined,'','invalid','2026-02-30T12:00:00Z','2026-01-01','2026-01-01T12:00:00','2026-01-01T99:00:00Z'])('invalid or floating dates are not invented: %s',value=>expect(operationsTime(value)).toBe('—'));
 it('distinguishes the repeated DST hour by offset',()=>{const a=operationsTime('2026-11-01T05:30:00Z','en','America/New_York'),b=operationsTime('2026-11-01T06:30:00Z','en','America/New_York');expect(a).toContain('GMT-4');expect(b).toContain('GMT-5');expect(a).not.toBe(b);});
 it('handles the spring DST jump',()=>{expect(operationsTime('2026-03-08T06:59:59Z','en','America/New_York')).toContain('01:59:59');expect(operationsTime('2026-03-08T07:00:00Z','en','America/New_York')).toContain('03:00:00');});
 it('equivalent offsets render the same instant',()=>expect(operationsTime('2026-06-01T12:00:00Z','fr','Europe/Paris')).toBe(operationsTime('2026-06-01T07:00:00-05:00','fr','Europe/Paris')));
});
