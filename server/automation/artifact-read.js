export async function publicArtifactRead(value,org,user,job){
 const {validateArtifact}=await import('./worker.js');
 const keys=['schema_version','kind','org_id','user_id','job_id','artifact'];
 if(!value||Object.keys(value).length!==keys.length||keys.some(k=>!Object.hasOwn(value,k))||value.schema_version!==1||value.kind!=='automation_artifact'||value.org_id!==org||value.user_id!==user||value.job_id!==job)throw Error('invalid_source');
 const a=validateArtifact(value.artifact,org,job);
 return {...value,artifact:{id:a.id,format:a.format,byte_size:a.byte_size,sha256:a.sha256,source_sha256:a.source_sha256,verified_at:a.verified_at}};
}
