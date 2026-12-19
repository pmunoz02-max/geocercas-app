// Commercial proposal only. Never import into checkout, entitlements or quota enforcement.
export const proposedPlans = [
 {id:'free',monthlyUsd:0,trackers:2,geofences:1,records:100,gpsPoints:5000,storageGb:0.025,transferGb:0.1,generatedReports:0,gpsRetentionDays:30},
 {id:'team',monthlyUsd:29,trackers:10,geofences:25,records:5000,gpsPoints:300000,storageGb:2,transferGb:5,generatedReports:10,gpsRetentionDays:90},
 {id:'operations',monthlyUsd:99,trackers:50,geofences:250,records:25000,gpsPoints:1500000,storageGb:10,transferGb:25,generatedReports:50,gpsRetentionDays:180},
 {id:'enterprise100',monthlyUsd:169,trackers:100,geofences:250,records:50000,gpsPoints:3000000,storageGb:20,transferGb:50,generatedReports:100,gpsRetentionDays:365},
];
export const proposedFreeAdmission={maxActiveOrganizations:200,incrementalMonthlyBudgetUsd:100,alerts:[80,95,100],inactiveDays:60,noticeDays:30};
export const proposalStatus='draft-not-for-checkout';
export const agrotracksReference={source:'User supplied quote; not independently verified',platformMonthlyUsd:40,perMonitoredUserMonthlyUsd:12,taxIncluded:false};
export function proposalEnabled(development,search,hostname=''){
 const params=new URLSearchParams(search);
 if(hostname==='preview.tugeocercas.com')return params.get('current')!=='1';
 return development===true&&params.get('proposal')==='1';
}
