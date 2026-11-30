import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {validateManagementReportPage,reportReceipt} from '../../lib/incident-management-report';
import {loadManagementIncidentReport,incidentResponsibleOptions,managementCsvHeaders,managementCsvValues,managementReportWords} from '../lib/incidentManagementReport';
import {filterIncidentReport,incidentCsv} from '../lib/incidentReport';
import {incidentTriageWords} from '../lib/incidentTriageWords';
import IncidentReports from '../components/IncidentReports';
import {incidentWords} from '../lib/incidentWords';
import {reportRow,reportPage,reportReply,reportOrg as org,reportUser as user,reportId} from './helpers/incidentManagementReport';
vi.mock('../components/IncidentVisualizations',()=>({IncidentMap:()=>null,IncidentObservationChart:()=>null}));
afterEach(()=>{cleanup();vi.restoreAllMocks();});
const signal=()=>new AbortController().signal;
it('loads every page once, including 205 timestamp ties, and preserves cursor precision',async()=>{
 const rows=Array.from({length:205},(_,i)=>reportRow(205-i)),request=vi.fn(async url=>{const cursor=new URL(url,'https://example.test').searchParams.get('before_id');const start=cursor?rows.findIndex(row=>row.id===cursor)+1:0;return reportReply(reportPage(rows.slice(start,start+100),start+100<rows.length));});
 const result=await loadManagementIncidentReport(request,org,user,signal());expect(result.items.map(row=>row.id)).toEqual(rows.map(row=>row.id));expect(result.pages).toBe(3);expect(request).toHaveBeenCalledTimes(3);expect(new URL(request.mock.calls[1][0],'https://example.test').searchParams.get('before')).toBe('2026-11-30T10:00:00.000001+00:00');expect(request.mock.calls[0][1].headers['x-incident-triage-user']).toBe(user);
});
it('orders distinct microseconds within the same millisecond without collapsing records',()=>{
 const a=reportRow(1),b=reportRow(2);a.received_at='2026-11-30T10:00:00.000002+00:00';b.received_at='2026-11-30T10:00:00.000001+00:00';expect(validateManagementReportPage(reportPage([a,b]),org,user).items).toHaveLength(2);expect(reportReceipt(a.received_at)-reportReceipt(b.received_at)).toBe(1n);
});
it.each(['user','org','missing_management','wrong_management_scope','invalid_version','missing_snapshot','wrong_snapshot','wrong_cursor','duplicate','reversed','invalid_date','missing_page_marker','wrong_kind'])('fails closed on %s',async change=>{
 const rows=Array.from({length:100},(_,i)=>reportRow(100-i)),page=reportPage(rows,true);
 if(change==='user')page.user_id=reportId(999);if(change==='org')page.org_id=reportId(999);if(change==='missing_management')delete rows[0].management;
 if(change==='wrong_management_scope')rows[0].management.incident_id=reportId(999);if(change==='invalid_version')rows[0].management.version=0.5;
 if(change==='missing_snapshot')rows[0].management.responsible_id=reportId(900);
 if(change==='wrong_snapshot'){rows[0].management={...rows[0].management,version:1,priority:'high',responsible_id:reportId(900),responsible_snapshot:{id:reportId(901),nombre:'Wrong',apellido:null},updated_by:user,updated_at:page.generated_at};}
 if(change==='wrong_cursor')page.next.before_id=reportId(999);if(change==='duplicate')rows[1]={...rows[0]};if(change==='reversed')rows.reverse();if(change==='invalid_date')page.generated_at='2026-02-30T12:00:00Z';if(change==='missing_page_marker')delete page.has_more;if(change==='wrong_kind')page.kind='incident_triage';
 await expect(loadManagementIncidentReport(async()=>reportReply(page),org,user,signal())).rejects.toThrow();
});
it('rejects a failed later page instead of returning or exporting partial history',async()=>{
 const first=reportPage(Array.from({length:100},(_,i)=>reportRow(200-i)),true),request=vi.fn().mockResolvedValueOnce(reportReply(first)).mockResolvedValueOnce(reportReply({error:'retry_later'},503));await expect(loadManagementIncidentReport(request,org,user,signal())).rejects.toThrow('report_failed');
});
it('rejects repeated and overlapping pages rather than silently deduplicating',async()=>{
 const page=reportPage(Array.from({length:100},(_,i)=>reportRow(200-i)),true);await expect(loadManagementIncidentReport(async()=>reportReply(page),org,user,signal())).rejects.toThrow('invalid_report_response');
});
it('stops at the export cap without declaring 10,000 rows complete when more exist',async()=>{
 let page=0;const request=vi.fn(async()=>{const high=10000-page++*100;return reportReply(reportPage(Array.from({length:100},(_,i)=>reportRow(high-i)),true));});await expect(loadManagementIncidentReport(request,org,user,signal())).rejects.toThrow('report_limit');expect(request).toHaveBeenCalledTimes(100);
});
it('does not send a request after cancellation',async()=>{const task=new AbortController();task.abort();const request=vi.fn();await expect(loadManagementIncidentReport(request,org,user,task.signal)).rejects.toThrow('cancelled');expect(request).not.toHaveBeenCalled();});
const person=reportId(900),assigned=()=>reportRow(2,{version:1,priority:'high',responsible_id:person,responsible_snapshot:{id:person,nombre:'Nombre histórico',apellido:null},updated_by:user,updated_at:'2026-11-30T11:00:00.123456Z'});
it('combines priority, responsible, source and other filters while keeping unset versions distinct',()=>{
 const rows=[assigned(),reportRow(1,{version:2,updated_by:user,updated_at:'2026-11-30T11:00:00Z'})];
 expect(filterIncidentReport(rows,{priority:'high',responsible:person,status:'detected'})).toEqual([rows[0]]);expect(filterIncidentReport(rows,{responsible:'__none__',priority:'unassigned'})[0].management.version).toBe(2);expect(filterIncidentReport(rows,{priority:'urgent'})).toEqual([]);
});
it('groups historical names by responsible ID and distinguishes equal names with different IDs',()=>{
 const one=assigned(),two=assigned();two.id=reportId(3);two.management={...two.management,responsible_id:reportId(901),responsible_snapshot:{...two.management.responsible_snapshot,id:reportId(901)}};const renamed=assigned();renamed.management.responsible_snapshot={...renamed.management.responsible_snapshot,nombre:'Otro nombre histórico'};
 expect(incidentResponsibleOptions([one,two])).toHaveLength(2);expect(incidentResponsibleOptions([one,renamed]).at(0)[1]).toContain('Otro nombre histórico');
});
it('exports snapshot names, raw codes, versions, UTC and local dates with formula escaping',()=>{
 const row=assigned();row.management.responsible_snapshot.nombre='=FORMULA';row.report_page_generated_at='2026-11-30T12:00:00Z';const words={...managementReportWords.es,priorities:incidentTriageWords.es.priorities},meta={generated_from:'2026-11-30T12:00:00Z',generated_to:'2026-11-30T12:01:00Z'};
 const values=managementCsvValues(row,words,'es',meta),headers=managementCsvHeaders(words,'America/Guayaquil');expect(headers).toHaveLength(values.length);expect(values).toContain('high');expect(values).toContain(person);expect(values).toContain(1);expect(values).toContain(row.management.updated_at);expect(incidentCsv([headers,values])).toContain("'=FORMULA");
});
it('renders the batch results and filters table/map/CSV scope together',async()=>{
 const request=vi.fn(async()=>reportReply(reportPage([assigned(),reportRow(1)])));render(<IncidentReports org={org} user={user} request={request} words={incidentWords.es} language="es" onOpen={()=>{}} catalog management/>);await screen.findByText('Resultados: 2');expect(request.mock.calls[0][0]).toContain('mode=report');fireEvent.change(screen.getByLabelText('Prioridad'),{target:{value:'high'}});expect(screen.getByText('Resultados: 1')).toBeTruthy();fireEvent.change(screen.getByLabelText('Responsable'),{target:{value:'__none__'}});expect(screen.getByText('Resultados: 0')).toBeTruthy();expect(screen.getByText('Exportar CSV').disabled).toBe(true);fireEvent.click(screen.getByText('Limpiar filtros'));expect(screen.getByText('Resultados: 2')).toBeTruthy();
});
it('keeps export disabled and displays a red error when any page fails',async()=>{
 const request=vi.fn().mockResolvedValueOnce(reportReply(reportPage(Array.from({length:100},(_,i)=>reportRow(200-i)),true))).mockResolvedValueOnce(reportReply({error:'request_failed'},503));render(<IncidentReports org={org} user={user} request={request} words={incidentWords.es} language="es" onOpen={()=>{}} catalog management/>);await screen.findByRole('alert');expect(screen.getByRole('alert').className).toContain('text-red-700');expect(screen.getByText('Exportar CSV').disabled).toBe(true);expect(screen.queryByText('Resultados: 100')).toBeNull();
});
it('aborts the batch request when its identity-scoped view is removed',async()=>{
 let finish;const request=vi.fn(()=>new Promise(resolve=>{finish=resolve;}));const view=render(<IncidentReports org={org} user={user} request={request} words={incidentWords.es} language="es" onOpen={()=>{}} catalog management/>);await waitFor(()=>expect(request).toHaveBeenCalled());view.unmount();expect(request.mock.calls[0][1].signal.aborted).toBe(true);finish(reportReply(reportPage([])));
});
