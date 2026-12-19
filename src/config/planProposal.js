// Commercial proposal only. Never import into checkout, entitlements or quota enforcement.
export const proposedPlans = [
 {id:'free',monthlyUsd:0,trackers:2,managers:1,geofences:1,forms:1,records:300,gpsPoints:50000,storageGb:0.1,transferGb:0.5,generatedReports:0},
 {id:'team',monthlyUsd:19,trackers:10,managers:3,geofences:25,forms:5,records:5000,gpsPoints:300000,storageGb:2,transferGb:10,generatedReports:30},
 {id:'operations',monthlyUsd:49,trackers:30,managers:10,geofences:100,forms:25,records:25000,gpsPoints:1000000,storageGb:10,transferGb:50,generatedReports:150},
];
export const proposalStatus='draft-not-for-checkout';
export const agrotracksReference={source:'User supplied quote; not independently verified',platformMonthlyUsd:40,perMonitoredUserMonthlyUsd:12,taxIncluded:false};
export function proposalEnabled(development,search){return development===true&&new URLSearchParams(search).get('proposal')==='1';}
