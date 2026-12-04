import {recoverObserverJournal} from './automation-observer-journal.js';
import {uuid} from './automation-primitives.js';
const terminal=new Set(['closed','closed_incomplete','missing','evidence_invalid','clock_skew','unreadable']);
export async function inspectObserver({path,org,user,startedAt,now=Date.now(),expectedRun,read=recoverObserverJournal}){
 if(!uuid(org)||!uuid(user)||!Number.isFinite(startedAt)||!Number.isFinite(now)||now<startedAt-30000)throw Error('invalid_supervisor_context');
 const result=(status,reason,extra={})=>({checked_at:new Date(now).toISOString(),status,reason,review_required:!['waiting','reporting','closed'].includes(status),...extra,actions_executed:0,network_requests:0});
 let r;
 try{r=await read(path);}catch(e){
  if(e.code==='ENOENT')return result(now>startedAt+655000?'missing':'waiting','journal_not_present');
  if(e.code==='EACCES'||e.code==='EPERM')return result('unreadable','journal_access_denied');
  if(e.message==='journal_no_complete_start')return result(now>startedAt+655000?'missing':'waiting','journal_start_incomplete');
  return result('evidence_invalid','journal_validation_failed');
 }
 if(!r.chain_consistent||r.context.org_id!==org||r.context.user_id!==user||r.context.project!=='mujwsfhkocsuuahlrssn'||expectedRun&&r.context.run_id!==expectedRun)return result('evidence_invalid','journal_context_changed');
 const start=Date.parse(r.context.started_at),last=r.records.at(-1),lastAt=last?Date.parse(last.checked_at):start;
 const closedAt=r.finished?Date.parse(r.finished.finished_at):null;
 if(!Number.isFinite(start)||!Number.isFinite(lastAt)||start>now+30000||lastAt>now+30000||closedAt!==null&&(!Number.isFinite(closedAt)||closedAt>now+30000))return result('clock_skew','clock_or_timestamp_mismatch');
 const readFailures=r.records.filter(s=>!s.read_ok).length,diagnosticReviews=r.records.filter(s=>s.read_ok&&s.diagnostic.state==='review').length;
 const details={run_id:r.context.run_id,samples_recorded:r.records.length,samples_expected:r.context.samples_expected,
  journal_sha256:r.journal_sha256,partial_tail_bytes:r.truncated_tail_bytes,read_failures:readFailures,diagnostic_reviews:diagnosticReviews};
 if(r.finished&&r.truncated_tail_bytes===0)return result(r.complete?'closed':'closed_incomplete',r.complete?'explicit_close':'explicit_incomplete_close',{...details,review_required:!r.complete||readFailures>0||diagnosticReviews>0});
 // Startup includes the manual login window (10min), first GET (25s), and grace (30s).
 // Subsequent silence allows the 60s interval, GET25s and grace30s.
 const wait=r.records.length===0?655000:r.records.length===r.context.samples_expected?55000:r.context.interval_ms+55000;
 const deadline=lastAt+wait;
 if(now>deadline)return result('missing',r.records.length===r.context.samples_expected?'final_close_overdue':'sample_overdue',{...details,deadline:new Date(deadline).toISOString()});
 return result(r.records.length?'reporting':'waiting',r.truncated_tail_bytes?'partial_append_pending':'within_expected_window',{...details,deadline:new Date(deadline).toISOString(),review_required:readFailures>0||diagnosticReviews>0});
}

export async function superviseObserver({path,org,user,checks=1,pollMs=10000,now=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms)),read=recoverObserverJournal,onCheck=()=>{}}){
 if(!Number.isInteger(checks)||checks<1||checks>90||!Number.isInteger(pollMs)||pollMs<10000||pollMs>60000)throw Error('invalid_supervisor_limits');
 const startedAt=now(),records=[];let run;
 for(let i=0;i<checks;i++){
  if(i)await sleep(pollMs);
  const r=await inspectObserver({path,org,user,startedAt,now:now(),expectedRun:run,read});
  if(r.run_id)run??=r.run_id;
  records.push(r);await onCheck(r);
  if(terminal.has(r.status))break;
 }
 return {protocol:'geofield-observer-supervisor-1',project:'mujwsfhkocsuuahlrssn',org_id:org,user_id:user,
  records,checks_requested:checks,checks_recorded:records.length,poll_ms:pollMs,
  observer_closed:['closed','closed_incomplete'].includes(records.at(-1).status),
  review_required:records.some(r=>r.review_required),supervision_ended:true,
  continuous_monitoring:false,actions_executed:0,network_requests:0};
}
