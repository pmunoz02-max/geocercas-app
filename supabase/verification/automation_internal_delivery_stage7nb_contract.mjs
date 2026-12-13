import fs from 'node:fs/promises';import {validateInternalReportPlan,internalReportReceipt} from '../../lib/automation-internal-delivery-receipt.js';
const f=JSON.parse(await fs.readFile(process.argv[2],'utf8'));
validateInternalReportPlan(f.plan,{org:f.org,user:f.sender,kind:'delivery'});
validateInternalReportPlan(f.ack_plan,{org:f.org,user:f.recipient,kind:'acknowledgement'});
internalReportReceipt(f.receipt,{org:f.org,user:f.sender,kind:'delivery',operation:f.operation,plan:f.plan});
internalReportReceipt(f.ack_receipt,{org:f.org,user:f.recipient,kind:'acknowledgement',operation:f.ack_operation,plan:f.ack_plan});
internalReportReceipt(f.receipt,{org:f.org,user:f.sender,kind:'delivery',operation:f.operation});
internalReportReceipt(f.ack_receipt,{org:f.org,user:f.recipient,kind:'acknowledgement',operation:f.ack_operation});
process.stdout.write(JSON.stringify({passed:true,checks:6,scope:'Actual native local RPC receipts and plans, no real file transfer or remote messages'}));
