import {types as nodeTypes} from 'node:util';
import {TextDecoder} from 'node:util';

export const HISTORICAL_JSON_LIMITS=Object.freeze({bytes:262144,depth:64,nodes:65536,numberUnits:200000});
const documents=new WeakMap(),numbers=new WeakMap(),failures=new WeakMap();
const codes=Object.freeze({invalid_json:400,invalid_utf8:400,duplicate_json_key:400,invalid_json_input:400,json_too_large:413,json_limit:413,invalid_document:400,lossless_serialization_required:400,invalid_request:400,authentication_required:401,forbidden:403,reconciliation_unavailable:503,invalid_response:503,request_failed:500,not_available:404,invalid_rpc_request:422});
export class HistoricalJsonError extends Error {
 constructor(code){const safe=typeof code==='string'&&Object.hasOwn(codes,code)?code:'request_failed';super(safe);this.name='HistoricalJsonError';this.code=safe;this.status=codes[safe];failures.set(this,{status:this.status,error:safe});Object.freeze(this);}
}
export const isHistoricalJsonError=error=>failures.has(error);
export function historicalJsonError(error){const entry=failures.get(error);return entry?{...entry}:{status:500,error:'request_failed'};}
const fail=code=>{throw new HistoricalJsonError(code);};
const requireLosslessSerialization=()=>fail('lossless_serialization_required');
export const historicalNumberText=value=>numbers.get(value)??null;
function document(value){const entry=documents.get(value);if(!entry)fail('invalid_document');return entry;}
export const historicalJsonValue=value=>document(value).value;
export const historicalJsonSource=value=>document(value).source;
export function historicalJsonFragment(doc,value){const entry=document(doc),span=entry.spans.get(value);if(!span)fail('invalid_document');return entry.source.slice(span[0],span[1]);}

// This entry point accepts raw UTF-8 bytes or text only, never an already parsed object.
export function parseHistoricalJson(input){
 let source;
 if(typeof input==='string'){
  if(input.length>HISTORICAL_JSON_LIMITS.bytes||Buffer.byteLength(input,'utf8')>HISTORICAL_JSON_LIMITS.bytes)fail('json_too_large');
  if(!input.isWellFormed())fail('invalid_utf8');source=input;
 }else{
  if(nodeTypes.isProxy(input)||!Buffer.isBuffer(input))fail('invalid_json_input');
  if(input.byteLength>HISTORICAL_JSON_LIMITS.bytes)fail('json_too_large');
  try{source=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(input);}catch{fail('invalid_utf8');}
 }
 let at=0,nodes=0;const spans=new WeakMap();
 const digit=c=>c>='0'&&c<='9';
 const white=()=>{while(at<source.length&&[' ','\n','\r','\t'].includes(source[at]))at++;};
 function string(){
  const start=at++;let closed=false;
  while(at<source.length){const c=source[at++];if(c==='"'){closed=true;break;}if(c==='\\'){if(at>=source.length)fail('invalid_json');at++;}else if(c.charCodeAt(0)<32)fail('invalid_json');}
  if(!closed)fail('invalid_json');
  let decoded;
  // Native JSON.parse is used ONLY for a quoted string, never a numeric token/document.
  try{decoded=JSON.parse(source.slice(start,at));}catch{fail('invalid_json');}
  if(decoded.includes('\0')||!decoded.isWellFormed())fail('invalid_json');return decoded;
 }
 function numeric(){
  const start=at;if(source[at]==='-')at++;
  if(source[at]==='0')at++;
  else {if(!(source[at]>='1'&&source[at]<='9'))fail('invalid_json');while(digit(source[at]))at++;}
  if(source[at]==='.') {at++;if(!digit(source[at]))fail('invalid_json');while(digit(source[at]))at++;}
  if(source[at]==='e'||source[at]==='E'){at++;if(source[at]==='+'||source[at]==='-')at++;if(!digit(source[at]))fail('invalid_json');while(digit(source[at]))at++;}
  if(at-start>HISTORICAL_JSON_LIMITS.numberUnits)fail('json_limit');
  const value=Object.create(null);Object.defineProperty(value,'toJSON',{value:requireLosslessSerialization});Object.freeze(value);numbers.set(value,source.slice(start,at));spans.set(value,[start,at]);return value;
 }
 function value(depth){
  if(depth>HISTORICAL_JSON_LIMITS.depth||++nodes>HISTORICAL_JSON_LIMITS.nodes)fail('json_limit');
  white();const start=at,c=source[at];
  if(c==='"')return string();
  if(c==='-'||digit(c))return numeric();
  for(const [token,literal] of [['true',true],['false',false],['null',null]])if(source.startsWith(token,at)){at+=token.length;return literal;}
  if(c!=='{'&&c!=='[')fail('invalid_json');
  at++;const array=c==='[',result=array?[]:Object.create(null),keys=new Set(),end=array?']':'}';white();
  if(source[at]!==end){
   while(true){
    let key;
    if(!array){if(source[at]!=='"')fail('invalid_json');key=string();if(keys.has(key))fail('duplicate_json_key');keys.add(key);white();if(source[at++]!==':')fail('invalid_json');}
    const child=value(depth+1);if(array)result.push(child);else result[key]=child;
    white();if(source[at]===end)break;if(source[at++]!==',')fail('invalid_json');white();
   }
  }
  if(source[at++]!==end)fail('invalid_json');
  Object.freeze(result);spans.set(result,[start,at]);return result;
 }
 const parsed=value(0);white();if(at!==source.length)fail('invalid_json');
 const token=Object.create(null);Object.defineProperty(token,'toJSON',{value:requireLosslessSerialization});Object.freeze(token);documents.set(token,{source,value:parsed,spans});return token;
}
