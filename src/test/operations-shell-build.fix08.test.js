// @vitest-environment node
import {it,expect} from 'vitest';import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import path from 'node:path';import {createHash} from 'node:crypto';
import {operationsShellBuild} from '../../scripts/operationsShellBuild.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
it('build pins every emitted entry/lazy chunk, CSS/font and exact document without maps or private data',()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'geofield-fix08-'));
 try{mkdirSync(path.join(dir,'assets'));for(const name of ['main-hash.js','lazy-hash.js','offline-hash.js','style-hash.css','font-hash.woff2','main-hash.js.map'])writeFileSync(path.join(dir,'assets',name),'bytes:'+name);
 for(const file of ['index.html','forms-offline.html','incident-responses-offline.html','shift-captures-offline.html','incident-responses-offline-assets.json','shift-captures-offline-assets.json'])writeFileSync(path.join(dir,file),'document:'+file);
 operationsShellBuild().writeBundle({dir});const code=readFileSync(path.join(dir,'operations-sw.js'),'utf8'),release=JSON.parse(code.match(/const RELEASE=(.*);/)[1]);
 expect(Object.keys(release.files)).toHaveLength(11);expect(release.files['/assets/lazy-hash.js']).toBe(hash('bytes:lazy-hash.js'));expect(release.files['/forms-offline.html']).toBe(hash('document:forms-offline.html'));expect(Object.keys(release.files).some(p=>p.endsWith('.map')||p.startsWith('/api/'))).toBe(false);
 expect(release.id).toBe(hash(JSON.stringify(release.files)));const initial=code;operationsShellBuild().writeBundle({dir});expect(readFileSync(path.join(dir,'operations-sw.js'),'utf8')).toBe(initial);
 writeFileSync(path.join(dir,'assets/lazy-hash.js'),'changed bytes');operationsShellBuild().writeBundle({dir});expect(JSON.parse(readFileSync(path.join(dir,'operations-sw.js'),'utf8').match(/const RELEASE=(.*);/)[1]).id).not.toBe(release.id);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
