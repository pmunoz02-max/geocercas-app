import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {candidateResponse} from '../../../lib/automation-occurrence-candidates.js';
const out=resolve(process.argv[2]);
const pages=JSON.parse(readFileSync(resolve(out,'GEOFIELD_AUTOMATION_STAGE7LE_SELECTION_FIXTURES.json'),'utf8'));
assert.ok(pages.length>5);
for(const page of pages){
 assert.equal(candidateResponse(page,{org:page.org_id,limit:page.limit,cursor:null},page.user_id),page);
}
const result={stage:'7L-E',postgres_selections_validated:pages.length,existing_candidate_contract_unchanged:true,failed:0};
writeFileSync(resolve(out,'GEOFIELD_AUTOMATION_STAGE7LE_CONTRACTS.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result));
