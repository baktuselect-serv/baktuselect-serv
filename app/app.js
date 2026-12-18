const $=s=>document.querySelector(s);const cfg=window.SUPABASE_CONFIG||{};const client=window.supabase?.createClient(cfg.url,cfg.anonKey);const APP_URL=location.origin+location.pathname;
function showPanel(id){document.querySelectorAll('.form-panel,.account-panel').forEach(x=>x.classList.remove('open'));$('#welcome').style.display='none';const el=$('#'+id);if(el)el.classList.add('open');window.scrollTo({top:0,behavior:'smooth'});}
function backWelcome(){document.querySelectorAll('.form-panel,.account-panel').forEach(x=>x.classList.remove('open'));$('#welcome').style.display='block';window.scrollTo({top:0,behavior:'smooth'});}
function note(id,t,ok=false){$(id).textContent=t;$(id).style.color=ok?'#16734f':'#9b3038';}
function friendly(e){
 const m=e?.message||String(e||'Erreur inconnue');
 if(/invalid login credentials/i.test(m))return 'Adresse e-mail ou mot de passe incorrect.';
 if(/email not confirmed/i.test(m))return 'Confirmez votre adresse e-mail avant de vous connecter.';
 if(/user already registered|already been registered/i.test(m))return 'Cette adresse e-mail possède déjà un compte. Utilisez « Se connecter » ou « Mot de passe oublié ».';
 if(/password.*(weak|length)|weak password/i.test(m))return 'Mot de passe refusé : vérifiez les exigences affichées (8 caractères minimum).';
 if(/rate limit|too many requests/i.test(m))return 'Trop de tentatives. Attendez quelques minutes avant de réessayer.';
 if(/failed to fetch|network|timeout|aborted/i.test(m))return 'Le serveur Supabase ne répond pas. Vérifiez votre connexion Internet puis réessayez. Si le problème continue, communiquez ce message au support.';
 if(e?.status===400)return 'Supabase a refusé les informations (HTTP 400). Vérifiez l’adresse e-mail et les exigences du mot de passe.';
 if(e?.status===429)return 'Trop de demandes vers le serveur. Réessayez dans quelques minutes.';
 return m;
}
function paintAccount(user){const meta=user?.user_metadata||{};$('#clientName').textContent=meta.full_name||'Client BAKTUS';$('#clientEmail').textContent=user?.email||'';$('#settingsForm').elements.name.value=meta.full_name||'';$('#settingsForm').elements.phone.value=meta.phone||'';$('#settingsForm').elements.email.value=user?.email||'';showPanel('account');}
$('#signupForm').addEventListener('submit',async e=>{
 e.preventDefault();
 if(!client)return note('#signupMsg','Configuration Supabase introuvable.');
 const form=e.target,submit=form.querySelector('button[type="submit"]'),f=new FormData(form);
 const email=String(f.get('email')||'').trim().toLowerCase(),password=String(f.get('password')||'');
 if(password.length<8)return note('#signupMsg','Le mot de passe doit contenir au moins 8 caractères.');
 submit.disabled=true;submit.textContent='Création en cours…';note('#signupMsg','Connexion sécurisée à Supabase…',true);
 try{
   const {data,error}=await client.auth.signUp({email,password,options:{data:{full_name:String(f.get('name')).trim(),phone:String(f.get('phone')).trim()}}});
   if(error){note('#signupMsg',friendly(error));return;}
   if(data.session&&data.user){form.reset();paintAccount(data.user);}
   else if(data.user){form.reset();note('#signupMsg','Compte créé. Consultez votre Gmail pour confirmer votre adresse, puis connectez-vous.',true);showPanel('login');}
   else {note('#signupMsg','Supabase n’a pas confirmé la création du compte. Vérifiez si cette adresse existe déjà, puis essayez de vous connecter ou de réinitialiser le mot de passe.');}
 }catch(error){note('#signupMsg',friendly(error));}
 finally{submit.disabled=false;submit.textContent='Créer mon compte';}
});
$('#loginForm').addEventListener('submit',async e=>{e.preventDefault();if(!client)return note('#loginMsg','Configuration Supabase introuvable.');const f=new FormData(e.target);note('#loginMsg','Connexion en cours…');const {data,error}=await client.auth.signInWithPassword({email:String(f.get('email')).trim(),password:f.get('password')});if(error){note('#loginMsg',friendly(error));return;}e.target.reset();paintAccount(data.user);});
$('#recoverForm').addEventListener('submit',async e=>{e.preventDefault();const email=String(new FormData(e.target).get('email')).trim();note('#recoverMsg','Envoi en cours…');const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo:APP_URL});note('#recoverMsg',error?friendly(error):'Si cette adresse correspond à un compte, un lien de réinitialisation sera envoyé.',!error);});
$('#settingsForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target);note('#settingsMsg','Enregistrement…');const {data,error}=await client.auth.updateUser({data:{full_name:String(f.get('name')).trim(),phone:String(f.get('phone')).trim()}});note('#settingsMsg',error?friendly(error):'Vos informations ont été mises à jour.',!error);if(!error)paintAccount(data.user);});
async function updatePassword(form,msgId){const password=new FormData(form).get('password');const {error}=await client.auth.updateUser({password});note(msgId,error?friendly(error):'Mot de passe mis à jour avec succès.',!error);if(!error)form.reset();}
$('#passwordForm').addEventListener('submit',e=>{e.preventDefault();updatePassword(e.target,'#passwordMsg')});$('#newPasswordForm').addEventListener('submit',e=>{e.preventDefault();updatePassword(e.target,'#newPasswordMsg')});
$('#logoutBtn').addEventListener('click',async()=>{await client?.auth.signOut();showPanel('login');note('#loginMsg','Vous êtes déconnecté.',true)});
document.querySelectorAll('[data-toggle-password]').forEach(btn=>btn.addEventListener('click',()=>{
 const input=document.getElementById(btn.dataset.togglePassword);if(!input)return;
 const visible=input.type==='password';input.type=visible?'text':'password';btn.textContent=visible?'Masquer':'Afficher';btn.setAttribute('aria-label',visible?'Masquer le mot de passe':'Afficher le mot de passe');
}));
function showSettings(){showPanel('settings')}
(async()=>{const hash=new URLSearchParams(location.hash.slice(1));if(hash.get('access_token')){await client.auth.setSession({access_token:hash.get('access_token'),refresh_token:hash.get('refresh_token'),expires_in:Number(hash.get('expires_in')||3600),token_type:hash.get('token_type')||'bearer'});history.replaceState({},'',location.pathname);if(hash.get('type')==='recovery'){showPanel('newPassword');return;}}const {data}=await client.auth.getSession();if(data.session?.user){paintAccount(data.session.user);}else{backWelcome();}})();