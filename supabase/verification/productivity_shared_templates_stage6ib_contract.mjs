import fs from 'node:fs';
import {productivityTemplateResponse} from '../../lib/productivity-template-api.js';
const f=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
productivityTemplateResponse(f.receipt,{org:f.org,mode:'operation',id:f.receipt.version.operation_id},f.actor);
for(const [page,after]of [[f.page,null],[f.page2,f.page.next_after]])productivityTemplateResponse(page,{org:f.org,mode:'list',id:null,after,before:null},f.actor);
productivityTemplateResponse(f.history,{org:f.org,mode:'detail',id:f.history.template_id,after:null,before:null},f.actor);
for(const [page,before]of [[f.history_page,null],[f.history_page2,f.history_page.next_before_version]])productivityTemplateResponse(page,{org:f.org,mode:'detail',id:page.template_id,after:null,before},f.actor);
console.log(JSON.stringify({native_sql_to_js_contract:true,responses:6}));
