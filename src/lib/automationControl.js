export function executionPlan(e,now=Date.now()){
 const terminal=!!e&&['succeeded','failed','cancelled','conflict','exhausted'].includes(e.state);
 if(terminal)return {cancel:false,start:false,slot:null};
 if(!e||e.state==='ready')return {cancel:true,start:true,slot:1};
 const expired=e.state==='reserved'&&Number.isFinite(Date.parse(e.lease_until))&&now>=Date.parse(e.lease_until)+(e.attempts<=1?30000:120000);
 const due=e.state==='retry_wait'&&Number.isFinite(Date.parse(e.next_attempt_at))&&now>=Date.parse(e.next_attempt_at);
 return {cancel:true,start:e.attempts<3&&(expired||due),slot:e.attempts+(expired||due?1:0)};
}
