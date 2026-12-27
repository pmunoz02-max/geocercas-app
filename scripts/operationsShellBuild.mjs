import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import path from 'node:path';
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
// Every application chunk (including lazy imports), stylesheet and font belongs
// to this immutable release. Maps, PDFs and user data never enter the cache.
export function operationsShellBuild(){return {name:'operations-release-shell',apply:'build',writeBundle(options){
 const dir=options.dir||'dist',files={};
 for(const file of readdirSync(path.join(dir,'assets')).sort())if(/\.(?:js|css|woff2?|ttf|otf)$/.test(file))files['/assets/'+file]=digest(readFileSync(path.join(dir,'assets',file)));
 for(const file of ['index.html','forms-offline.html','incident-responses-offline.html','shift-captures-offline.html','incident-responses-offline-assets.json','shift-captures-offline-assets.json'])files['/'+file]=digest(readFileSync(path.join(dir,file)));
 const release={id:digest(JSON.stringify(files)),files};
 const template=readFileSync('public/operations-sw.js','utf8');
 if(!template.includes('/* GEOFIELD_RELEASE */ null'))throw Error('shell_template_missing');
 writeFileSync(path.join(dir,'operations-sw.js'),template.replace('/* GEOFIELD_RELEASE */ null',JSON.stringify(release)));
 }};}
