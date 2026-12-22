// Browser seam for the audited protocol, NOT a validator of arbitrary JS objects.
// The client accepts text only and validates exclusively the parser's own frozen
// JSON tree. Such a tree cannot contain a Proxy. Node keeps util.types.isProxy.
export const nodeTypes=Object.freeze({isProxy:()=>false});
export const TextDecoder=globalThis.TextDecoder;
const encoder=new TextEncoder();
export const Buffer=Object.freeze({isBuffer:()=>false,byteLength:text=>encoder.encode(text).byteLength});
