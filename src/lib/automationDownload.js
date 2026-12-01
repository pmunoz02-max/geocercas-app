export async function verifyAutomationDownload(response,manifest){
 if(!response.ok)throw Error('download_failed');
 const length=response.headers.get('content-length'),size=Number(length),expectedType=manifest.format==='csv'?'text/csv':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
 if(length!==null&&!response.headers.get('content-encoding')&&(!Number.isInteger(size)||size<1||size>2097152||size!==manifest.byte_size)||response.headers.get('x-content-sha256')!==manifest.sha256||response.headers.get('content-type')?.split(';')[0]!==expectedType)throw Error('download_manifest_mismatch');
 const bytes=await response.arrayBuffer();const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
 if(bytes.byteLength!==manifest.byte_size||digest!==manifest.sha256)throw Error('download_hash_mismatch');return {bytes,sha256:digest};
}
