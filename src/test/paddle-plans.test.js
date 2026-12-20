import {it,expect} from 'vitest';
import {paddlePlansEnabled,paddlePlanCards} from '../config/paddlePlans';
import {PRICING,PLAN_LIMITS} from '../config/pricing';

it('enables only Paddle sandbox on the exact Preview hostname',()=>{
 expect(paddlePlansEnabled('paddle','sandbox','preview.tugeocercas.com')).toBe(true);
 for(const args of [['paddle','live','preview.tugeocercas.com'],['paddle','sandbox','app.tugeocercas.com'],['dodo','sandbox','preview.tugeocercas.com'],['disabled','sandbox','preview.tugeocercas.com']])expect(paddlePlansEnabled(...args)).toBe(false);
});
it('keeps all four prices and effective tracker/geofence allowances aligned with existing billing codes',()=>{
 expect(paddlePlanCards.map(p=>p.code)).toEqual(['free','pro','enterprise','enterprise_100']);
 for(const card of paddlePlanCards){
  expect(card.monthlyUsd).toBe(PRICING[card.code].monthlyUsd);
  expect(card.trackers).toBe(PLAN_LIMITS[card.code].max_trackers);
  expect(card.geofences).toBe(PLAN_LIMITS[card.code].max_geocercas);
 }
});
