// Spherical cylindrical equal-area grid, standard parallel 30 degrees.
// Fixed global origin: cells do not move when the selected sample changes.
const R=6371008.8,C=Math.cos(Math.PI/6),RAD=Math.PI/180,X=R*C*Math.PI,Y=R/C;
export function observationGrid(result,size=100){
 if(result?.complete!==true||!Array.isArray(result.points)||result.points.length>10000||![50,100,250].includes(size))throw Error('invalid_observation_grid');
 const cells=new Map(),ids=new Set();
 for(const p of result.points){
  if(!p.id||ids.has(p.id)||!Number.isFinite(p.lat)||!Number.isFinite(p.lng)||Math.abs(p.lat)>90||Math.abs(p.lng)>180)throw Error('invalid_observation_grid');
  ids.add(p.id);
  const lon=p.lng===180?-180:p.lng,x=R*C*lon*RAD,y=R*Math.sin(p.lat*RAD)/C;
  const col=Math.floor((x+X)/size),row=Math.floor(Math.min(2*Y-1e-8,y+Y)/size),key=col+':'+row;
  if(!cells.has(key)){
   const west=-X+col*size,east=Math.min(X,west+size),south=-Y+row*size,north=Math.min(Y,south+size);
   const lng=v=>v/(R*C)/RAD,lat=v=>Math.asin(Math.max(-1,Math.min(1,v*C/R)))/RAD;
   cells.set(key,{id:key,count:0,geometry:{type:'Polygon',coordinates:[[[lng(west),lat(south)],[lng(east),lat(south)],[lng(east),lat(north)],[lng(west),lat(north)],[lng(west),lat(south)]]]}});
  }
  cells.get(key).count++;
 }
 const ordered=[...cells.values()].sort((a,b)=>a.id.localeCompare(b.id));
 return {kind:'occupied_observation_cells',size,observation_count:ids.size,cell_count:ordered.length,max_count:Math.max(0,...ordered.map(c=>c.count)),cells:ordered};
}
