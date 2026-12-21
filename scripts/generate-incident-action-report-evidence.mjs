import {mkdir,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';

const root=fileURLToPath(new URL('../',import.meta.url));
const defaultOutput=fileURLToPath(new URL('../outputs/GEOFIELD_INCIDENTS_STAGE5KD_SYNTHETIC.csv',import.meta.url));
const args=process.argv.slice(2),outputArg=args[0]==='--output'?args[1]:args[0]?.startsWith('--output=')?args[0].slice(9):args[0];
if(args.includes('--help')||args.length>2||args[0]==='--output'&&!args[1]){
 console.log('Usage: node scripts/generate-incident-action-report-evidence.mjs [--output <path>]');
 process.exit(args.includes('--help')?0:1);
}
const output=outputArg?resolve(process.cwd(),outputArg):defaultOutput;
const server=await createServer({root,server:{middlewareMode:true,hmr:false},appType:'custom',optimizeDeps:{noDiscovery:true}});
try{
 // The client checks for Android bridges; synthetic collection runs as web manager.
 globalThis.window??={};
 const {actionReportCsv}=await server.ssrLoadModule('/src/lib/incidentActionReportExport.js');
 const {collectActionReport}=await server.ssrLoadModule('/src/lib/incidentActionReportClient.js');
 const {org,user,row,requestFor}=await server.ssrLoadModule('/src/test/fixtures/action-report.js');
 const request=requestFor(Array.from({length:212},(_,index)=>row(index+1)));
 const value=await collectActionReport(request,org,user,{},new AbortController().signal);
 const csv=actionReportCsv(value,{org,user,language:'es',zone:'America/Guayaquil'});
 await mkdir(dirname(output),{recursive:true});
 await writeFile(output,csv,'utf8');
 console.log(output);
}finally{await server.close();}
