import 'fake-indexeddb/auto';
import {it,expect,vi,afterEach} from 'vitest';
import {createCommandJournal} from '../lib/commandJournal';
import {INCIDENT_RESPONSE_DB} from '../lib/incidentResponseClient';
import {INCIDENT_RESPONSE_CACHE_DB} from '../lib/incidentResponseOffline';
import {clearIndexedDb} from '../pages/Logout';
vi.mock('../lib/supabaseClient.js',()=>({supabase:{auth:{}}}));
const journal=createCommandJournal(INCIDENT_RESPONSE_DB);
async function createCache(){const db=await new Promise((resolve,reject)=>{const r=indexedDB.open(INCIDENT_RESPONSE_CACHE_DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('captures');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});db.close();}
async function removeJournal(){await new Promise(resolve=>{const r=indexedDB.deleteDatabase(INCIDENT_RESPONSE_DB);r.onsuccess=resolve;});}
afterEach(async()=>{vi.restoreAllMocks();await removeJournal();});
it('the real logout cleanup keeps pending and archived photo bytes but removes prepared definitions',async()=>{await removeJournal();const body={operation_id:crypto.randomUUID(),data:{answers:{n:0,ok:false}}},photos=[{data:{base64:'original photo bytes'}}];await journal.reserve('account-one',body,{photos});await journal.reserve('account-two',{operation_id:crypto.randomUUID()},{photos});await journal.archive('account-two');await createCache();await clearIndexedDb();expect((await journal.pending('account-one')).photos).toEqual(photos);expect((await journal.archives('account-two'))[0].photos).toEqual(photos);expect((await indexedDB.databases()).some(x=>x.name===INCIDENT_RESPONSE_CACHE_DB)).toBe(false);});
it('preserves the response database if the retention check cannot read storage',async()=>{await journal.reserve('account-one',{operation_id:crypto.randomUUID()},{photos:[{data:{base64:'keep'}}]});const original=indexedDB.open.bind(indexedDB);const spy=vi.spyOn(indexedDB,'open').mockImplementation((name,...args)=>{if(name===INCIDENT_RESPONSE_DB)throw Error('blocked');return original(name,...args);});await clearIndexedDb();spy.mockRestore();expect((await journal.pending('account-one')).photos[0].data.base64).toBe('keep');});
it('removes an empty response journal at logout',async()=>{await journal.pending('empty');await clearIndexedDb();expect((await indexedDB.databases()).some(x=>x.name===INCIDENT_RESPONSE_DB)).toBe(false);});
