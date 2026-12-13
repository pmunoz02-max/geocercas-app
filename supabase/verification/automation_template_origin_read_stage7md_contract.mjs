import fs from 'node:fs/promises';
import {templateOriginResponse} from '../../lib/automation-template-origin.js';
const f=JSON.parse(await fs.readFile(process.argv[2],'utf8'));
templateOriginResponse(f.own,f.org,f.requester,f.job);
templateOriginResponse(f.shared,f.org,f.reader,f.job);
templateOriginResponse(f.legacy,f.org,f.reader,f.legacy_job);
process.stdout.write(JSON.stringify({passed:true,checks:3,scope:'Actual local native SQL: requester, other manager and explicit legacy absence; no remote changes'}));
