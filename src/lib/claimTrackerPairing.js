// Use only the configured Supabase client, never scan storage for another project's token.
export async function claimTrackerPairing(code,{auth,fetcher=fetch}){
 const session=await auth.getSession();
 let token=session.data?.session?.access_token;
 if(session.error||!token)throw Error('Inicia sesión con la cuenta tracker en Preview y vuelve a introducir el código.');
 const body=JSON.stringify({action:'claim_pairing_code',pairing_code:code});
 const send=()=>fetcher('/api/accept-tracker-invite',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body});
 let response=await send();
 // A 401 is returned before claiming the code. Never retry successful or uncertain writes.
 if(response.status===401){
  const refreshed=await auth.refreshSession();token=refreshed.data?.session?.access_token;
  if(refreshed.error||!token)throw Error('Tu sesión de Preview venció. Inicia sesión nuevamente con la cuenta tracker.');
  if(refreshed.data.session.user?.id!==session.data.session.user?.id)throw Error('La cuenta cambió. Inicia sesión con la cuenta tracker e inténtalo otra vez.');
  response=await send();
 }
 const data=await response.json().catch(()=>({}));
 if(!response.ok||!data?.ok)throw Error(response.status===401?'Tu sesión de Preview no es válida. Inicia sesión nuevamente con la cuenta tracker.':data?.message||data?.code||data?.error||'claim_pairing_code_failed');
 return data;
}
