// Portable evidence only: decoding never opens storage or inserts queue work.
export const OPERATIONS_EXPORT_FORMAT='geofield.operations.evidence';
export const OPERATIONS_EXPORT_VERSION=1;
const marker='__geofield_operations_export';
const fail=()=>{throw Error('invalid_operations_export');};
const own=(value,key)=>Object.hasOwn(value,key);
const object=value=>value!==null&&typeof value==='object';
const define=(target,key,value)=>Object.defineProperty(target,key,{value,enumerable:true,writable:true,configurable:true});
function base64(bytes){let result='';for(let start=0;start<bytes.length;start+=16384)result+=String.fromCharCode(...bytes.subarray(start,start+16384));return btoa(result);}
function bytes(value,length){
 if(typeof value!=='string'||!Number.isSafeInteger(length)||length<0||value.length%4!==0||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value))return fail();
 const decoded=Uint8Array.from(atob(value),char=>char.charCodeAt(0));if(decoded.length!==length||base64(decoded)!==value)return fail();return decoded;
}
const views=()=>Object.fromEntries(['Int8Array','Uint8Array','Uint8ClampedArray','Int16Array','Uint16Array','Int32Array','Uint32Array','Float32Array','Float64Array','BigInt64Array','BigUint64Array','DataView'].filter(name=>typeof globalThis[name]==='function').map(name=>[name,globalThis[name]]));
async function blobBytes(value){
 if(typeof value.arrayBuffer==='function')return new Uint8Array(await value.arrayBuffer());
 return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(new Uint8Array(reader.result));reader.onerror=()=>reject(reader.error);reader.readAsArrayBuffer(value);});
}
async function encodeGraph(root){
 const seen=new Map(),nodes=[];
 async function encode(value){
  if(value===undefined)return {t:'undefined'};
  if(typeof value==='number'&&(!Number.isFinite(value)||Object.is(value,-0)))return {t:'number',v:Object.is(value,-0)?'-0':String(value)};
  if(typeof value==='bigint')return {t:'bigint',v:String(value)};
  if(!object(value)){if(['function','symbol'].includes(typeof value))throw Error('unsupported_export_value');return {t:'value',v:value};}
  if(seen.has(value))return {t:'ref',v:seen.get(value)};
  const index=nodes.length;seen.set(value,index);nodes.push(null);
  const tag=Object.prototype.toString.call(value);let node;
  if(tag==='[object ArrayBuffer]')node={t:'buffer',length:value.byteLength,data:base64(new Uint8Array(value))};
  else if(ArrayBuffer.isView(value))node={t:'view',kind:tag.slice(8,-1),buffer:await encode(value.buffer),offset:value.byteOffset,length:tag==='[object DataView]'?value.byteLength:value.length};
  else if(tag==='[object Blob]'||tag==='[object File]'){
   const data=await blobBytes(value);node={t:tag==='[object File]'?'file':'blob',mime:value.type,length:data.length,data:base64(data)};
   if(node.t==='file')Object.assign(node,{name:value.name,lastModified:value.lastModified});
  }else if(tag==='[object Date]')node={t:'date',value:await encode(value.getTime())};
  else if(tag==='[object RegExp]')node={t:'regexp',source:value.source,flags:value.flags,lastIndex:value.lastIndex};
  else if(tag==='[object Map]'){node={t:'map',entries:[]};for(const [key,item] of value)node.entries.push([await encode(key),await encode(item)]);}
  else if(tag==='[object Set]'){node={t:'set',entries:[]};for(const item of value)node.entries.push(await encode(item));}
  else if(Array.isArray(value)||tag==='[object Object]'){
   node={t:Array.isArray(value)?'array':'object',entries:[]};if(Array.isArray(value))node.length=value.length;
   for(const key of Object.keys(value))node.entries.push([key,await encode(value[key])]);
  }else throw Error('unsupported_export_value');
  nodes[index]=node;return {t:'ref',v:index};
 }
 return {root:await encode(root),nodes};
}
function decodeGraph(graph){
 if(!object(graph)||!Array.isArray(graph.nodes))return fail();
 const restored=new Map(),pending=new Set();
 function decode(item){
  if(!object(item))return fail();
  if(item.t==='undefined')return undefined;
  if(item.t==='value'){if(item.v===null||['string','boolean'].includes(typeof item.v)||typeof item.v==='number'&&Number.isFinite(item.v))return item.v;return fail();}
  if(item.t==='number'){if(!['-0','NaN','Infinity','-Infinity'].includes(item.v))return fail();return item.v==='-0'?-0:Number(item.v);}
  if(item.t==='bigint'){if(typeof item.v!=='string'||! /^-?\d+$/.test(item.v))return fail();return BigInt(item.v);}
  if(item.t!=='ref'||!Number.isSafeInteger(item.v)||item.v<0||item.v>=graph.nodes.length)return fail();
  const index=item.v;if(restored.has(index))return restored.get(index);if(pending.has(index))return fail();pending.add(index);
  const node=graph.nodes[index];if(!object(node))return fail();let value;
  if(node.t==='buffer')value=bytes(node.data,node.length).buffer;
  else if(node.t==='view'){
   const Ctor=views()[node.kind],buffer=decode(node.buffer);if(!Ctor||Object.prototype.toString.call(buffer)!=='[object ArrayBuffer]'||!Number.isSafeInteger(node.offset)||node.offset<0||!Number.isSafeInteger(node.length)||node.length<0)return fail();
   value=new Ctor(buffer,node.offset,node.length);
  }else if(node.t==='blob'||node.t==='file'){
   const data=bytes(node.data,node.length);if(typeof node.mime!=='string')return fail();
   if(node.t==='file'){if(typeof File!=='function'||typeof node.name!=='string'||!Number.isFinite(node.lastModified))return fail();value=new File([data],node.name,{type:node.mime,lastModified:node.lastModified});}
   else value=new Blob([data],{type:node.mime});
  }else if(node.t==='date')value=new Date(decode(node.value));
  else if(node.t==='regexp'){value=new RegExp(node.source,node.flags);value.lastIndex=node.lastIndex;}
  else if(node.t==='map')value=new Map();
  else if(node.t==='set')value=new Set();
  else if(node.t==='array'){if(!Number.isSafeInteger(node.length)||node.length<0||node.length>4294967295)return fail();value=new Array(node.length);}
  else if(node.t==='object')value={};else return fail();
  restored.set(index,value);pending.delete(index);
  if(['array','object','map','set'].includes(node.t)){
   if(!Array.isArray(node.entries))return fail();
   if(node.t==='set')for(const entry of node.entries)value.add(decode(entry));
   else for(const entry of node.entries){if(!Array.isArray(entry)||entry.length!==2)return fail();if(node.t==='map')value.set(decode(entry[0]),decode(entry[1]));else{if(typeof entry[0]!=='string'||own(value,entry[0]))return fail();define(value,entry[0],decode(entry[1]));}}
  }
  return value;
 }
 return decode(graph.root);
}
// Familiar JSON fields remain readable by old tools. The graph is authoritative.
function legacyProjection(root){
 const ancestors=[];
 return JSON.parse(JSON.stringify(root,function(_key,value){
  if(typeof value==='bigint')return {exportType:'BigInt',value:String(value)};
  if(object(value)){while(ancestors.length&&ancestors[ancestors.length-1]!==this)ancestors.pop();if(ancestors.includes(value))return {exportType:'Reference'};ancestors.push(value);}
  return value;
 }));
}
export async function serializeOperationExport(record,{source='persisted'}={}){
 const graph=await encodeGraph(record),compatibility=legacyProjection(record);
 return JSON.stringify({...compatibility,[marker]:{format:OPERATIONS_EXPORT_FORMAT,version:OPERATIONS_EXPORT_VERSION,source,graph}},null,2);
}
export function readOperationExport(text){
 const parsed=typeof text==='string'?JSON.parse(text):text;
 if(!object(parsed)||Array.isArray(parsed))return fail();
 const envelope=parsed[marker];
 if(!envelope||envelope.format!==OPERATIONS_EXPORT_FORMAT)return structuredClone(parsed);
 if(envelope.version!==OPERATIONS_EXPORT_VERSION)return fail();
 const record=decodeGraph(envelope.graph);if(!object(record)||Array.isArray(record))return fail();return record;
}
