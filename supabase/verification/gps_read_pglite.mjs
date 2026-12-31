// Optional PostgreSQL WASM runner. Test-only dependency is outside app package.json.
import {PGlite} from '../../outputs/gps-read-pglite/node_modules/@electric-sql/pglite/dist/index.js';
import readline from 'node:readline';
const db=new PGlite();await db.waitReady;
console.log(JSON.stringify({ready:true,version:(await db.query('SELECT version() AS v')).rows[0].v}));
for await(const line of readline.createInterface({input:process.stdin,crlfDelay:Infinity})){
 try{await db.exec('ROLLBACK;RESET ROLE;RESET request.jwt.claim.sub;');const r=await db.exec(JSON.parse(line).sql);const lines=[];for(const x of r)for(const row of x.rows||[])lines.push(Object.values(row).map(v=>v===true?'t':v===false?'f':v===null?'':String(v)).join('|'));console.log(JSON.stringify({ok:true,value:lines.join('\n')}));}
 catch(e){console.log(JSON.stringify({ok:false,error:e.code+': '+e.message}));}
}
await db.close();
