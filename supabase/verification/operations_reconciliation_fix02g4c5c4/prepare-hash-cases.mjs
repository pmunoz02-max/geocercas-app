import fs from 'node:fs';
import {parseHistoricalJson} from '../../../server/operations/historicalJson.js';
import {historicalRpcBody,resolveHistoricalRpcIdentity} from '../../../server/operations/reconciliationJsonTransport.js';
import {samples,envelope,identityDb,identityRequest,org} from '../../../src/test/historicalJsonFixture.js';
const cases=[...samples,{...samples[0],label:'scale_two',data:samples[0].data.replace('2.000000','2.0')},{...samples[0],label:'integer_two',data:samples[0].data.replace('2.000000','2')},{...samples[0],label:'exponent_two',data:samples[0].data.replace('2.000000','20e-1')},{...samples[0],label:'bigint_version',data:samples[0].data.replace('"expected_version":null','"expected_version":9223372036854775807')}];
for(const c of cases){const document=parseHistoricalJson(envelope(c.action,c.data));const identity=await resolveHistoricalRpcIdentity(identityDb(),identityRequest,org);if(!identity.ok)throw Error('synthetic identity failed');c.body=historicalRpcBody(document,identity.context);}
fs.writeFileSync(new URL('./hash-inputs.json',import.meta.url),JSON.stringify(cases,null,2));
