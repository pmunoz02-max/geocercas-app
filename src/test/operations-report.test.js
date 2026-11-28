import {describe,it,expect,vi} from 'vitest';
import {collectOperationsReport,operationsReportCsv} from '../lib/operationsReport';
const id='order',order={id,version:4,title:'Order, "A"',target_quantity:2},detail={manager:true,order,unit:{id:'unit',symbol:'u'}};
const session={id:'session',actor_id:'actor',participant_id:'participant'};
const entry={id:'entry',session_id:'session',declared_quantity:1,approved_quantity:0.5,review_status:'approved',note:'=HYPERLINK("bad")',review_note:'two\nlines'};
function api(){return vi.fn(async(_,q)=>q.mode==='order'?detail:q.mode==='execution_device'?{items:[session],next_cursor:null}:{items:[entry],next_cursor:null,totals:{scope:'order',declared:1,approved:0.5,rejected:0}});}
describe('Complete Operations order reports',()=>{
 it('exports more than one page without counting a participant more than once per entry',async()=>{
  const call=api(),items=Array.from({length:150},(_,i)=>({...entry,id:'entry-'+i}));
  call.mockImplementation(async(_,q)=>q.mode==='order'?detail:q.mode==='execution_device'?{items:[session],next_cursor:null}:q.cursor?{items:items.slice(100),next_cursor:null,totals:{scope:'order'}}:{items:items.slice(0,100),next_cursor:'cursor',totals:{scope:'order',declared:150,approved:75,rejected:0}});
  const r=await collectOperationsReport(call,id);expect(r.entries).toHaveLength(150);expect(new Set(r.entries.map(x=>x.id)).size).toBe(150);expect(r.entries[0].participant_id).toBe('participant');expect(r.totals.approved).toBe(75);
 });
 it('refuses concurrent declaration or review changes instead of exporting a mixed snapshot',async()=>{const call=api();let reads=0;const original=call.getMockImplementation();call.mockImplementation((b,q)=>q.mode==='order'?{...detail,order:{...order,version:++reads===1?4:5}}:original(b,q));await expect(collectOperationsReport(call,id)).rejects.toThrow('report_changed');});
 it('refuses repeated cursors or duplicate entries',async()=>{const call=api(),original=call.getMockImplementation();call.mockImplementation((b,q)=>q.mode==='progress_device'?{items:[entry],next_cursor:'same',totals:{scope:'order'}}:original(b,q));await expect(collectOperationsReport(call,id)).rejects.toThrow('report_changed');});
 it('does not accept tracker scope or missing session attribution',async()=>{const call=api();call.mockResolvedValueOnce({...detail,manager:false});await expect(collectOperationsReport(call,id)).rejects.toThrow('forbidden');const missing=api(),original=missing.getMockImplementation();missing.mockImplementation((b,q)=>q.mode==='execution_device'?{items:[],next_cursor:null}:original(b,q));await expect(collectOperationsReport(missing,id)).rejects.toThrow('report_incomplete');});
 it('cancels after identity or selected order is removed',async()=>{const call=api();await expect(collectOperationsReport(call,id,()=>false)).rejects.toThrow('report_cancelled');expect(call).toHaveBeenCalledTimes(1);});
 it('propagates a denied page and never returns a partial export',async()=>{const call=api(),original=call.getMockImplementation();call.mockImplementation((b,q)=>q.mode==='progress_device'?Promise.reject(Error('forbidden')):original(b,q));await expect(collectOperationsReport(call,id)).rejects.toThrow('forbidden');});
 it('escapes spreadsheet formulas, quotes, commas and multiline text without adding private photo links',async()=>{const r=await collectOperationsReport(api(),id),csv=operationsReportCsv(r,{});expect(csv).toContain('"Order, ""A"""');expect(csv).toContain('"\'=HYPERLINK(""bad"")"');expect(csv).toContain('"two\nlines"');expect(csv).toContain('"0.5"');expect(csv).not.toContain('https://');expect(csv.charCodeAt(0)).toBe(0xFEFF);});
});
