import {it,expect} from 'vitest';
import {templateAutomationPlan,templateAutomationReceipt} from '../../lib/automation-template-request.js';
const uuid=n=>`${String(n).padStart(8,'0')}-0000-4000-8000-000000000001`;
const org=uuid(1),user=uuid(2),operation=uuid(3),order=uuid(4),revision=uuid(5),template=uuid(6),job=uuid(7),author=uuid(8),stamp='2026-12-13T10:00:00.000001Z';
const definition={schema_version:1,kind:'summary',query:{order_ids:[order],group_by:'crew',period:null},output:{format:'xlsx',language:'es',time_zone:'America/Guayaquil'}};
const request={schema_version:1,format:'xlsx',group_by:'crew',language:'es',time_zone:'America/Guayaquil',from:null,to:null,orders:[{id:order,version:'9007199254740993'}]};
const plan=()=>({schema_version:1,kind:'shared_template_export_plan',org_id:org,actor_id:user,template:{id:template,version_id:revision,version:'1',definition_sha256:'a'.repeat(64)},request:structuredClone(request)});
function receipt(){return {schema_version:1,kind:'template_automation_receipt',org_id:org,actor_id:user,execution_enabled:false,
 origin:{id:uuid(9),org_id:org,job_id:job,operation_id:operation,actor_id:user,template_id:template,template_version_id:revision,template_version:'1',definition_sha256:'a'.repeat(64),request_sha256:'b'.repeat(64),binding_sha256:'c'.repeat(64),linked_at:stamp},
 template_version:{id:revision,org_id:org,template_id:template,version:'1',previous_version_id:null,operation_id:uuid(10),actor_id:author,status:'active',name:'Shared report',reason:'Synthetic',definition:structuredClone(definition),definition_sha256:'a'.repeat(64),received_at:stamp},
 request_receipt:{schema_version:1,kind:'automation_request',org_id:org,user_id:user,execution_enabled:false,job:{id:job,org_id:org,operation_id:operation,requested_by:user,kind:'productivity_export',status:'requested',request:structuredClone(request),request_sha256:'b'.repeat(64),requested_at:stamp},orders:[{work_order_id:order,expected_version:'9007199254740993'}],events:[{id:uuid(11),version:1,type:'requested',actor_id:user,recorded_at:stamp,request_sha256:'b'.repeat(64)}]}};}
const read=(r=receipt(),p=plan())=>templateAutomationReceipt(r,{org,user,operation,plan:p});
it('accepts shared template authored by another manager and stable immutable receipt',()=>expect(read()).toEqual(receipt()));
it('recovery validates without current plan',()=>expect(read(receipt(),null)).toEqual(receipt()));
it('keeps exact source version without mutation',()=>{const p=plan(),before=JSON.stringify(p);expect(templateAutomationPlan(p,org,user).request.orders[0].version).toBe('9007199254740993');expect(JSON.stringify(p)).toBe(before);});
it.each([
 p=>p.extra=true,p=>p.org_id=user,p=>p.actor_id=author,p=>p.template.version=1,p=>p.template.version_id='bad',p=>p.template.definition_sha256='bad',p=>p.request.format='pdf',p=>p.request.orders[0].version=1,p=>p.request.orders[0].version='9223372036854775808',p=>p.request.orders[0].id='AAAAAAAA-0000-4000-8000-000000000001'
].map(change=>({change})))('rejects invalid plan $change',({change})=>{const p=plan();change(p);expect(()=>templateAutomationPlan(p,org,user)).toThrow();});
it.each([
 r=>r.execution_enabled=true,r=>r.actor_id=author,r=>r.extra=true,r=>r.origin.job_id=uuid(12),r=>r.origin.operation_id=uuid(12),r=>r.origin.actor_id=author,r=>r.origin.template_version=1,r=>r.origin.template_version_id=uuid(12),r=>r.origin.definition_sha256='d'.repeat(64),r=>r.origin.request_sha256='d'.repeat(64),r=>r.origin.binding_sha256='bad',r=>r.origin.linked_at='2026-12-12T10:00:00.000001Z',r=>r.template_version.status='retired',r=>r.template_version.definition.output.format='csv',r=>r.request_receipt.job.requested_by=author,r=>r.request_receipt.orders[0].expected_version='1',r=>r.request_receipt.events=[],r=>r.template_version.reason='',r=>r.template_version.definition.query.order_ids=[uuid(12)]
].map(change=>({change})))('rejects inconsistent receipt $change',({change})=>{const r=receipt();change(r);expect(()=>read(r)).toThrow('invalid_response');});
it('rejects receipt belonging to a different reviewed plan',()=>{const p=plan();p.request.language='fr';expect(()=>read(receipt(),p)).toThrow('invalid_response');});
