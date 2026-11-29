export async function prepareFormPhoto(file){
 if(!file||!['image/jpeg','image/png'].includes(file.type)||file.size<1||file.size>2097152)throw Error('invalid_photo');
 const bytes=new Uint8Array(await file.arrayBuffer()),png=[137,80,78,71,13,10,26,10];
 if(file.type==='image/png'?!png.every((v,i)=>bytes[i]===v):!(bytes[0]===255&&bytes[1]===216&&bytes[2]===255))throw Error('invalid_photo');
 return new Blob([bytes],{type:file.type});
}
export function declaredFormLocation(){return new Promise((resolve,reject)=>{
 if(!navigator.geolocation){reject(Error('location_unavailable'));return;}
 navigator.geolocation.getCurrentPosition(p=>{try{const c=p.coords;if(!Number.isFinite(c.latitude)||Math.abs(c.latitude)>90||!Number.isFinite(c.longitude)||Math.abs(c.longitude)>180||!Number.isFinite(c.accuracy)||c.accuracy<0||c.accuracy>100000||!Number.isFinite(p.timestamp))throw Error('location_unavailable');resolve({latitude:c.latitude,longitude:c.longitude,accuracy_m:c.accuracy,captured_at:new Date(p.timestamp).toISOString()});}catch{reject(Error('location_unavailable'));}},()=>reject(Error('location_unavailable')),{enableHighAccuracy:true,timeout:12000,maximumAge:0});
});}
