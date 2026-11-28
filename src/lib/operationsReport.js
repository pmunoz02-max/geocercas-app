// Fresh, complete reads only. Order versions change with declarations and reviews.
export async function collectOperationsReport(api,id,isCurrent=()=>true){
 const check=()=>{if(!isCurrent())throw Error('report_cancelled');};
 const start=await api(null,{mode:'order',id});check();
 if(start.manager!==true)throw Error('forbidden');
 async function pages(mode){const items=[],ids=new Set(),cursors=new Set();let cursor;
  do{check();const page=await api(null,{mode,id,...(cursor?{cursor}:{})});check();
   if(!Array.isArray(page.items))throw Error('invalid_response');
   for(const row of page.items){if(!row.id||ids.has(row.id))throw Error('report_changed');ids.add(row.id);items.push(row);}
   cursor=page.next_cursor;if(cursor){if(cursors.has(cursor)||cursors.size>=999)throw Error('report_incomplete');cursors.add(cursor);}
  }while(cursor);return items;
 }
 const sessions=await pages('execution_device'),entries=await pages('progress_device');
 const bindings=[];let bindingCursor;const seenBindings=new Set(),bindingCursors=new Set();
 do{check();const page=await api(null,{mode:'crew_bindings',id,...(bindingCursor?{cursor:bindingCursor}:{})});check();if(!Array.isArray(page.items))throw Error('report_incomplete');for(const row of page.items){if(!row.participant_id||seenBindings.has(row.participant_id))throw Error('report_changed');seenBindings.add(row.participant_id);bindings.push(row);}bindingCursor=page.next_cursor;if(bindingCursor){if(bindingCursors.has(bindingCursor)||bindingCursors.size>=999)throw Error('report_incomplete');bindingCursors.add(bindingCursor);}}while(bindingCursor);
 const byParticipant=new Map(bindings.map(b=>[b.participant_id,b]));
 const end=await api(null,{mode:'order',id});check();
 if(end.manager!==true||end.order.id!==id||start.order.id!==id||start.order.version!==end.order.version)throw Error('report_changed');
 const summary=await api(null,{mode:'progress_device',id});check();
 const final=await api(null,{mode:'order',id});check();
 if(final.manager!==true||final.order.version!==start.order.version||summary.totals?.scope!=='order')throw Error('report_changed');
 const bySession=new Map(sessions.map(s=>[s.id,s]));
 if(entries.some(e=>!bySession.has(e.session_id)))throw Error('report_incomplete');
 return {generated_at:new Date().toISOString(),order:end.order,unit:end.unit,totals:summary.totals,
  entries:entries.map(e=>({...e,actor_id:bySession.get(e.session_id).actor_id,participant_id:bySession.get(e.session_id).participant_id,crew_id:byParticipant.get(bySession.get(e.session_id).participant_id)?.crew_id??'',crew_name_snapshot:byParticipant.get(bySession.get(e.session_id).participant_id)?.crew_name_snapshot??''}))};
}
export function operationsReportCsv(report,labels){
 const cell=value=>{let s=String(value??'');if(/^[=+\-@\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 const fields=['id','session_id','participant_id','actor_id','crew_id','crew_name_snapshot','declared_quantity','approved_quantity','review_status','device_captured_at','recorded_at','reviewed_at','note','review_note'];
 const header=['order_id','order_title','unit_id','unit_symbol','target_quantity','generated_at',...fields].map(k=>labels[k]||k);
 const rows=report.entries.map(e=>[report.order.id,report.order.title,report.unit?.id,report.unit?.symbol,report.order.target_quantity,report.generated_at,...fields.map(k=>e[k])]);
 return '\uFEFF'+[header,...rows].map(row=>row.map(cell).join(',')).join('\r\n');
}
