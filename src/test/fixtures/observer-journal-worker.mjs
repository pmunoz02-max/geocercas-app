import {createObserverJournal} from '../../../lib/automation-observer-journal.js';
const journal=await createObserverJournal(process.argv[2],{org:'5500b0ab-fa37-4232-89ae-31d70ccc56a9',user:'e0075bde-e518-4898-aabe-c34ecc3deb29'});
await journal.sample({index:0,checked_at:new Date().toISOString(),read_ok:false,error:'observer_read_failed'});
console.log('sample_synced');
setInterval(()=>{},1000);
