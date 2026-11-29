import {it,expect,vi,afterEach} from 'vitest';
vi.mock('../lib/authFetch',()=>({authFetch:vi.fn()}));
import {authFetch} from '../lib/authFetch';
import {formsClient} from '../lib/formsClient';
afterEach(()=>vi.clearAllMocks());
it('encodes stored photo bytes without changing the original operation or retaining binary JSON keys',async()=>{authFetch.mockResolvedValue({ok:true,json:async()=>({ok:true})});const body={org_id:'org',operation_id:'stable',action:'attach_form_photo',data:{id:'photo',response_id:'response',field_id:'image',mime_type:'image/png',sha256:'hash',bytes:new Uint8Array([1,2,3])}};await formsClient('org','user')(body);const sent=JSON.parse(authFetch.mock.calls[0][1].body);expect(sent.operation_id).toBe('stable');expect(sent.data.base64).toBe('AQID');expect(sent.data.bytes).toBeUndefined();expect(body.data.bytes).toEqual(new Uint8Array([1,2,3]));});
it('never falls back to browser auth from an unsupported Android bridge',async()=>{window.Android={};try{await expect(formsClient('org','user')()).rejects.toThrow('forms_web_only');expect(authFetch).not.toHaveBeenCalled();}finally{delete window.Android;}});
