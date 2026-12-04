import {readFile} from 'node:fs/promises';
import {startLocalObserver} from '../server/automation/observer-local.js';
const [config,output]=process.argv.slice(2);
if(!config||!output)throw Error('public_config_and_output_required');
const c=JSON.parse(await readFile(config,'utf8'));
const pilot=await startLocalObserver({...c,output});
console.log(JSON.stringify({login_url:pilot.url,local_only:true,samples:3}));
console.log(JSON.stringify(await pilot.done));
