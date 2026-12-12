import 'fake-indexeddb/auto';import {it,expect,vi} from 'vitest';
vi.mock('../lib/supabaseClient.js',()=>({supabase:{auth:{}}}));
import {clearIndexedDb} from '../pages/Logout';import {productivityPresetStore} from '../lib/productivityPresets';
it('retains only query preferences through logout without exposing them to another account',async()=>{const org='10000000-0000-4000-8000-000000000001',user='20000000-0000-4000-8000-000000000001',other='30000000-0000-4000-8000-000000000001';const s=productivityPresetStore(),p=await s.save(org,user,'Retained template',{order_ids:other,group_by:'order'});await clearIndexedDb();expect(await s.list(org,user)).toEqual([p]);expect(await s.list(org,other)).toEqual([]);await s.remove(org,user,p.id);});
