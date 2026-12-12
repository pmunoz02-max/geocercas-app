import {crewHistoryQuery} from '../../lib/crew-observed-context';
import {localCoverageInput} from './coverageClient';
export function crewPanelQuery(f,org){
 let q={mode:f.mode,org_id:org};
 if(f.mode==='position_crew_context'){q.position=f.position.trim();q.accuracy=f.accuracy;}
 else{const date=new Date(f.at);if(!Number.isFinite(date.getTime())||localCoverageInput(date)!==f.at)throw Error('invalid_request');q.at=date.toISOString();if(f.mode==='crew_history')q.membership=f.membership;else q.user=(f.person==='manual'?f.manualUser.trim():f.person);}
 const normalized=crewHistoryQuery(q);return {mode:normalized.mode,...(normalized.at?{at:normalized.at}:{}),...(normalized.user?{user:normalized.user}:{}),...(normalized.membership?{membership:normalized.membership}:{}),...(normalized.position?{position:normalized.position,accuracy:String(normalized.maxAccuracy)}:{})};
}
