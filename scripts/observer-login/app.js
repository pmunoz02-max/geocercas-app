const form=document.querySelector('#login'),status=document.querySelector('#status');
form.addEventListener('submit',async event=>{
 event.preventDefault();const button=form.querySelector('button');button.disabled=true;
 try{
  if(!document.querySelector('#consent').checked)throw Error();
  const config=await fetch('config',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json();});
  const password=document.querySelector('#password'),email=document.querySelector('#email').value;
  const body=JSON.stringify({email,password:password.value});password.value='';
  status.textContent='Iniciando sesión directamente en Supabase Preview…';
  const auth=await fetch('https://mujwsfhkocsuuahlrssn.supabase.co/auth/v1/token?grant_type=password',{
   method:'POST',redirect:'error',headers:{apikey:config.publishableKey,'Content-Type':'application/json'},body});
  if(!auth.ok)throw Error();
  const session=await auth.json(),access_token=session.access_token;
  session.refresh_token='';session.access_token='';
  if(typeof access_token!=='string')throw Error();
  const result=await fetch('session',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({access_token})});
  if(!result.ok)throw Error();
  form.remove();status.textContent='Piloto iniciado. Ya puedes cerrar esta pestaña; el proceso local continuará las tres lecturas.';
 }catch{document.querySelector('#password').value='';status.textContent='No se pudo iniciar el piloto. Revisa la cuenta y contraseña de Preview o pide reiniciar el canal local. No pegues tokens en el chat.';button.disabled=false;}
});
