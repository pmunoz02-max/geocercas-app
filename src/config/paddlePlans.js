// Preserve the existing server-side plan codes and Paddle price mapping.
export const paddlePlanCards = Object.freeze([
 {code:'free',monthlyUsd:0,trackers:2,geofences:1},
 {code:'pro',monthlyUsd:29,trackers:10,geofences:25},
 {code:'enterprise',monthlyUsd:99,trackers:50,geofences:250},
 {code:'enterprise_100',monthlyUsd:169,trackers:100,geofences:250},
]);

// This release enables Preview only. A live rollout remains a separate decision.
export function paddlePlansEnabled(provider,environment,hostname){
 return provider==='paddle' && environment==='sandbox' && hostname==='preview.tugeocercas.com';
}
