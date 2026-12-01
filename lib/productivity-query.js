const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s);
function instant(s){const m=typeof s==='string'&&/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,6}))?(Z|[+-]\d{2}:\d{2})$/.exec(s);if(!m||!Number.isFinite(Date.parse(m[1]+m[3]))||!Number.isFinite(Date.parse(m[1]+'Z'))||new Date(m[1]+'Z').toISOString().slice(0,19)!==m[1])throw Error('invalid_request');return BigInt(Date.parse(m[1]+m[3]))*1000n+BigInt((m[2]||'').padEnd(6,'0'));}
export function productivityQuery(q){
 if(!q||Object.keys(q).some(k=>!['route','org_id','order_ids','group_by','from','to'].includes(k))||!uuid(q.org_id)||typeof q.order_ids!=='string'||q.order_ids.length>1849)throw Error('invalid_request');
 const orders=q.order_ids.split(',').map(x=>x.toLowerCase()),groupBy=q.group_by??'order',from=q.from??null,to=q.to??null;
 if(orders.length<1||orders.length>50||orders.some(x=>!uuid(x))||new Set(orders).size!==orders.length||!['order','person','crew','activity','geofence'].includes(groupBy)||(from===null)!==(to===null)||from!==null&&instant(from)>=instant(to))throw Error('invalid_request');
 return {org:q.org_id.toLowerCase(),orders:orders.sort(),groupBy,from,to};
}
