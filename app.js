(()=>{'use strict';
const cfg=window.SUPABASE_CONFIG||window.BAKTUS_SUPABASE||{};
const $=s=>document.querySelector(s);
const connection=$('#connection');
let session=null, activeTable='services', rows=[], authMode='login', mandatoryAuth=true;

const TABLES={
 services:{label:'Services',order:'created_at.desc',cols:['title','description','image_url','display_order','active'],create:['title','description','image_url','display_order','active']},
 projects:{label:'Réalisations',order:'created_at.desc',cols:['title','category','description','nature','solutions','results','display_order','published'],create:['title','category','description','nature','solutions','results','display_order','published']},
 project_photos:{label:'Photos des réalisations',order:'created_at.desc',cols:['project_id','storage_path','alt_text','display_order','published'],create:['project_id','storage_path','alt_text','display_order','published']},
 inspections:{label:'Inspections',order:'created_at.desc',cols:['client','company','address','phone','email','services','description','status','technician_notes','diagnosis','recommendations'],create:[]},
 quotes:{label:'Demandes de devis',order:'created_at.desc',cols:['name','company','phone','email','service','description','status'],create:[]},
 messages:{label:'Messages',order:'created_at.desc',cols:['name','phone','email','message','read','archived'],create:[]},
 social_settings:{label:'Réseaux sociaux',order:'updated_at.desc',cols:['platform','url','active'],create:['platform','url','active']},
 translations:{label:'Traductions',order:'',cols:['lang','key','value'],create:['lang','key','value']},
 site_visits:{label:'Visites du site',order:'visited_at.desc',cols:['visitor_id','visited_at','path','page','referrer','browser','language','device','screen_width'],create:[]}
};

function authHeaders(extra={}) {
 return {
  apikey:cfg.anonKey,
  Authorization:'Bearer '+(session?.access_token||cfg.anonKey),
  'Content-Type':'application/json',
  ...extra
 };
}

async function api(path,opts={}) {
 if(!cfg.url||!cfg.anonKey) throw Error('Configuration Supabase introuvable dans supabase-config.js.');
 const res=await fetch(cfg.url+path,{
  ...opts,
  headers:authHeaders(opts.headers||{})
 });
 const raw=await res.text();
 let data=null;
 try{data=raw?JSON.parse(raw):null}catch{data=raw}
 if(!res.ok){
  const msg=data&&typeof data==='object'
   ?(data.message||data.msg||data.error_description||data.error)
   :data;
  throw Error(msg||('Erreur Supabase HTTP '+res.status));
 }
 return data;
}

function setMessage(el,msg,isError=true) {
 if(!el)return;
 el.textContent=msg;
 el.style.color=isError?'#a33':'#28734b';
}

function modal(open) {
 const m=$('#loginModal');
 if(!m)return;
 if(!open&&mandatoryAuth&&!session)return;
 m.classList.toggle('open',open);
 m.setAttribute('aria-hidden',String(!open));
}

function setAuthMode(mode) {
 authMode=mode;
 const registering=mode==='register';
 $('#authTitle').textContent=registering?'Créer un compte client':'Connexion';
 $('#authIntro').textContent=registering
  ?'Créez votre espace personnel BAKTUS pour accéder à l’application.'
  :'Connectez-vous à votre compte BAKTUS.';
 $('#registerNameField').classList.toggle('hidden',!registering);
 $('#registerPhoneField').classList.toggle('hidden',!registering);
 $('#registerName').required=registering;
 $('#password').autocomplete=registering?'new-password':'current-password';
 $('#authSubmit').textContent=registering?'Créer mon compte':'Se connecter';
 $('#authModeToggle').textContent=registering?'J’ai déjà un compte':'Créer un compte client';
 $('#loginMessage').textContent='';
}

function enforceAuthGate() {
 mandatoryAuth=!session;
 const close=$('#loginClose');
 if(close){
  close.classList.toggle('hidden',mandatoryAuth);
  close.disabled=mandatoryAuth;
 }
 if(mandatoryAuth){
  document.body.classList.add('baktus-auth-required');
  setAuthMode('register');
  modal(true);
 }else{
  document.body.classList.remove('baktus-auth-required');
 }
}

function addStyles() {
 if($('#baktusAdminStyles'))return;
 const s=document.createElement('style');
 s.id='baktusAdminStyles';
 s.textContent=`
#staffPanel{margin-top:24px}
.admin-head{display:flex;justify-content:space-between;align-items:center;gap:15px;flex-wrap:wrap}
.admin-head h3{margin:0}
.admin-note{font-size:12px;color:#6d7479}
.admin-layout{display:grid;grid-template-columns:190px minmax(0,1fr);gap:18px;margin-top:18px}
.admin-nav{display:grid;align-content:start;gap:7px}
.admin-nav button,.admin-action{border:1px solid #e4e1d9;background:#fff;border-radius:10px;padding:10px 12px;text-align:left;font-weight:700;font-size:12px;cursor:pointer;color:#24282b}
.admin-nav button.active{background:#202b35;color:#fff;border-color:#202b35}
.admin-main{min-width:0;background:#fff;border:1px solid #e4e1d9;border-radius:14px;padding:16px}
.admin-toolbar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px}
.admin-toolbar h4{margin:0}
.admin-toolbar>div{display:flex;gap:8px;flex-wrap:wrap}
.admin-action{background:#c7a45a;border-color:#c7a45a;text-align:center}
.admin-action.secondary{background:#fff;border-color:#ddd}
.admin-table-wrap{overflow:auto;max-width:100%}
.admin-table{border-collapse:collapse;width:100%;font-size:12px;min-width:520px}
.admin-table th,.admin-table td{padding:10px;border-bottom:1px solid #eee;text-align:left;vertical-align:top;max-width:220px;overflow-wrap:anywhere}
.admin-table th{background:#f7f5f0;position:sticky;top:0}
.admin-empty,.admin-error{padding:18px;background:#f7f5f0;border-radius:10px;font-size:13px;color:#626970}
.admin-error{color:#a33;background:#fff1ef}
.admin-row-actions{display:flex;gap:6px}
.admin-row-actions button{border:1px solid #ddd;background:#fff;border-radius:7px;padding:5px 8px;font-size:11px;cursor:pointer}
.admin-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(115px,1fr));gap:9px;margin:14px 0}
.admin-stat{background:#f7f5f0;padding:12px;border-radius:10px}
.admin-stat b{display:block;font-size:22px}
.admin-stat span{font-size:11px;color:#687078}
.admin-status{font-size:12px;color:#687078;margin:8px 0}
.admin-search{max-width:220px;border:1px solid #ddd;border-radius:9px;padding:9px;font:inherit;font-size:12px}
#loginModal{z-index:99999}
#loginModal.open{display:flex}
body.baktus-auth-required{overflow:hidden}
body.baktus-auth-required #loginModal{position:fixed;inset:0;background:rgba(10,15,20,.88);backdrop-filter:blur(5px);align-items:center;justify-content:center;padding:18px}
body.baktus-auth-required #loginModal .modal-card{max-height:92vh;overflow:auto}
body.baktus-auth-required #loginClose{display:none!important}
@media(max-width:700px){
 .admin-layout{grid-template-columns:1fr}
 .admin-nav{grid-template-columns:repeat(2,minmax(0,1fr))}
 .admin-main{padding:11px}
}`;
 document.head.appendChild(s);
}

function esc(v) {
 return String(v??'').replace(/[&<>"']/g,c=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
 }[c]));
}

function buildDashboard() {
 addStyles();
 const host=$('#staffPanel');
 host.innerHTML=`
<div class="admin-head">
 <div><h3>Espace de gestion</h3><p class="admin-note">Administration BAKTUS ÉLECT SARLU · Accès directeur confirmé</p></div>
 <button id="adminRefresh" class="admin-action secondary" type="button">Actualiser</button>
</div>
<div id="adminStats" class="admin-stats"><div class="admin-stat"><b>—</b><span>Chargement…</span></div></div>
<div class="admin-layout">
 <nav id="adminNav" class="admin-nav" aria-label="Menus de gestion"></nav>
 <section class="admin-main"><div id="adminContent"><p class="admin-empty">Chargement des données…</p></div></section>
</div>`;
 $('#adminRefresh').addEventListener('click',()=>{
  loadStats();
  loadTable(activeTable);
 });
 const nav=$('#adminNav');
 Object.entries(TABLES).forEach(([key,t])=>{
  const b=document.createElement('button');
  b.type='button';
  b.textContent=t.label;
  b.dataset.table=key;
  b.addEventListener('click',()=>loadTable(key));
  nav.appendChild(b);
 });
}

async function verifyAdmin() {
 try{
  await api('/rest/v1/rpc/bootstrap_admin',{method:'POST',body:'{}'});
 }catch(e){}
 const ok=await api('/rest/v1/rpc/is_admin',{method:'POST',body:'{}'});
 return ok===true;
}

async function loadStats() {
 const box=$('#adminStats');
 if(!box)return;
 const keys=['services','projects','quotes','inspections','messages','site_visits'];
 const results=await Promise.all(keys.map(async k=>{
  try{
   const d=await api('/rest/v1/'+k+'?select=id&limit=1000');
   return [k,Array.isArray(d)?(d.length===1000?'1000+':d.length):'—'];
  }catch{return [k,'—'];}
 }));
 box.innerHTML=results.map(([k,n])=>
  `<div class="admin-stat"><b>${esc(n)}</b><span>${esc(TABLES[k].label)}</span></div>`
 ).join('');
}

function renderTable(key,data) {
 const t=TABLES[key],content=$('#adminContent');
 let cols=t.cols.filter(c=>data.length===0||c in data[0]);
 if(data.length&&cols.length===0)
  cols=Object.keys(data[0]).filter(c=>!['id','created_at','updated_at'].includes(c));
 const canEdit=key!=='site_visits';
 let html=`<div class="admin-toolbar">
 <h4>${esc(t.label)}</h4>
 <div><input id="adminSearch" class="admin-search" placeholder="Rechercher…">
 ${t.create.length?'<button id="adminAdd" class="admin-action" type="button">+ Ajouter</button>':''}</div>
 </div>
 <p class="admin-status">${data.length} élément(s) affiché(s). ${canEdit?'Modification et suppression disponibles.':'Consultation des statistiques.'}</p>`;
 if(!data.length){
  html+='<div class="admin-empty">Aucune donnée à afficher dans cette rubrique pour le moment.</div>';
 }else{
  html+='<div class="admin-table-wrap"><table class="admin-table"><thead><tr>'+
   cols.map(c=>`<th>${esc(c)}</th>`).join('')+
   (canEdit?'<th>Actions</th>':'')+
   '</tr></thead><tbody>'+
   data.map((r,i)=>'<tr>'+
    cols.map(c=>`<td>${esc(typeof r[c]==='object'?JSON.stringify(r[c]):r[c])}</td>`).join('')+
    (canEdit?`<td><div class="admin-row-actions"><button type="button" data-edit="${i}">Modifier</button><button type="button" data-delete="${i}">Supprimer</button></div></td>`:'')+
   '</tr>').join('')+
   '</tbody></table></div>';
 }
 content.innerHTML=html;
 const search=$('#adminSearch');
 if(search)search.addEventListener('input',()=>{
  const q=search.value.toLowerCase();
  content.querySelectorAll('tbody tr').forEach(tr=>
   tr.style.display=tr.textContent.toLowerCase().includes(q)?'':'none'
  );
 });
 if(t.create.length)$('#adminAdd').addEventListener('click',()=>createRow(key));
 content.querySelectorAll('[data-edit]').forEach(b=>
  b.addEventListener('click',()=>editRow(key,data[Number(b.dataset.edit)]))
 );
 content.querySelectorAll('[data-delete]').forEach(b=>
  b.addEventListener('click',()=>deleteRow(key,data[Number(b.dataset.delete)]))
 );
}

async function loadTable(key) {
 activeTable=key;
 document.querySelectorAll('#adminNav button').forEach(b=>
  b.classList.toggle('active',b.dataset.table===key)
 );
 const c=$('#adminContent');
 c.innerHTML='<p class="admin-empty">Chargement de '+esc(TABLES[key].label)+'…</p>';
 try{
  const order=TABLES[key].order;
  const q='/rest/v1/'+key+'?select=*'+(order?'&order='+order:'')+'&limit=200';
  rows=await api(q);
  renderTable(key,Array.isArray(rows)?rows:[]);
 }catch(e){
  c.innerHTML=`<div class="admin-error">Impossible de charger cette rubrique : ${esc(e.message)}<br><br>Vérifiez les autorisations RLS de la table « ${esc(key)} » dans Supabase.</div>`;
 }
}

function parsePromptValue(col,current) {
 const raw=prompt('Nouvelle valeur pour « '+col+' » :',current==null?'':(typeof current==='object'?JSON.stringify(current):String(current)));
 if(raw===null)return {cancel:true};
 if(['active','published','read','archived'].includes(col)){
  if(!['true','false'].includes(raw.trim().toLowerCase()))throw Error('Entrez true ou false.');
  return {value:raw.trim().toLowerCase()==='true'};
 }
 if(['display_order','screen_width','inspection_fee','travel_fee'].includes(col)){
  if(raw.trim()==='')return {value:null};
  const n=Number(raw);
  if(!Number.isFinite(n))throw Error('Valeur numérique invalide.');
  return {value:n};
 }
 if(['services'].includes(col)&&raw.trim().startsWith('[')){
  try{return {value:JSON.parse(raw)}}catch{throw Error('Format JSON invalide.');}
 }
 return {value:raw===''?null:raw};
}

async function editRow(key,row) {
 const patch={};
 try{
  for(const col of TABLES[key].cols){
   if(!(col in row))continue;
   const result=parsePromptValue(col,row[col]);
   if(result.cancel)return;
   patch[col]=result.value;
  }
  if(!Object.keys(patch).length)return;
  await api('/rest/v1/'+key+'?id=eq.'+encodeURIComponent(row.id),{
   method:'PATCH',
   headers:{Prefer:'return=minimal'},
   body:JSON.stringify(patch)
  });
  await loadTable(key);
  setMessage($('#accountStatus'),'Modification enregistrée.',false);
 }catch(e){alert('Modification non effectuée : '+e.message);}
}

async function createRow(key) {
 const fields=TABLES[key].create,payload={};
 try{
  for(const col of fields){
   const raw=prompt('Valeur de « '+col+' » :',(['active','published'].includes(col)?'true':(['display_order'].includes(col)?'0':'')));
   if(raw===null)return;
   if(['active','published'].includes(col))payload[col]=raw.trim().toLowerCase()==='true';
   else if(col==='display_order')payload[col]=Number(raw)||0;
   else payload[col]=raw||null;
  }
  await api('/rest/v1/'+key,{
   method:'POST',
   headers:{Prefer:'return=minimal'},
   body:JSON.stringify(payload)
  });
  await loadTable(key);
 }catch(e){alert('Ajout non effectué : '+e.message);}
}

async function deleteRow(key,row) {
 if(!confirm('Confirmer la suppression de cet élément ? Cette action est définitive.'))return;
 try{
  await api('/rest/v1/'+key+'?id=eq.'+encodeURIComponent(row.id),{
   method:'DELETE',
   headers:{Prefer:'return=minimal'}
  });
  await loadTable(key);
 }catch(e){alert('Suppression non effectuée : '+e.message);}
}

function setSession(s) {
 session=s;
 if(s)localStorage.setItem('baktus_app_session',JSON.stringify(s));
 else localStorage.removeItem('baktus_app_session');

 $('#loginOpen').classList.toggle('hidden',!!s);
 $('#logout').classList.toggle('hidden',!s);
 $('#account').classList.toggle('hidden',!s);

 if(s){
  mandatoryAuth=false;
  $('#loginClose').classList.remove('hidden');
  $('#userEmail').textContent=s.user?.email||'Compte connecté';
  $('#accountStatus').textContent='Vérification des autorisations…';
  $('#account').scrollIntoView({behavior:'smooth'});
  modal(false);
  activateAccount().catch(e=>{
   $('#staffPanel').classList.add('hidden');
   $('#customerProfile').classList.add('hidden');
   $('#accountStatus').textContent='Impossible de vérifier les autorisations : '+e.message;
  });
 }else{
  $('#staffPanel').classList.add('hidden');
  $('#customerProfile').classList.add('hidden');
  $('#account').classList.add('hidden');
  enforceAuthGate();
 }
}

async function activateAccount() {
 const admin=await verifyAdmin();
 if(admin){
  $('#userRole').textContent='Rôle : Directeur';
  $('#accountStatus').textContent='Accès directeur vérifié par Supabase.';
  $('#customerProfile').classList.add('hidden');
  $('#staffPanel').classList.remove('hidden');
  buildDashboard();
  await Promise.all([loadStats(),loadTable('services')]);
  return;
 }
 $('#userRole').textContent='Rôle : Client';
 $('#staffPanel').classList.add('hidden');
 $('#customerProfile').classList.remove('hidden');
 $('#accountStatus').textContent='Compte client actif. Vos informations personnelles sont affichées ci-dessous.';
 const uid=session?.user?.id;
 if(!uid)throw Error('Identifiant utilisateur introuvable. Reconnectez-vous.');
 const profiles=await api('/rest/v1/customer_profiles?id=eq.'+encodeURIComponent(uid)+'&select=full_name,phone');
 const profile=Array.isArray(profiles)?profiles[0]:null;
 $('#customerName').textContent=profile?.full_name||session.user?.user_metadata?.full_name||'Non renseigné';
 $('#customerPhone').textContent=profile?.phone||session.user?.user_metadata?.phone||'Non renseigné';
}

$('#loginOpen').addEventListener('click',()=>{
 setAuthMode('login');
 modal(true);
});

$('#loginClose').addEventListener('click',()=>{
 if(session)modal(false);
});

$('#loginModal').addEventListener('click',e=>{
 if(e.target===$('#loginModal')&&session)modal(false);
});

$('#authModeToggle').addEventListener('click',()=>{
 setAuthMode(authMode==='login'?'register':'login');
});

$('#loginForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const msg=$('#loginMessage');
 const email=$('#email').value.trim();
 const password=$('#password').value;

 if(password.length<8){
  setMessage(msg,'Le mot de passe doit contenir au moins 8 caractères.',true);
  return;
 }

 setMessage(msg,authMode==='register'?'Création du compte…':'Connexion en cours…',false);
 $('#authSubmit').disabled=true;

 try{
  let d;

  if(authMode==='register'){
   const full_name=$('#registerName').value.trim();
   if(!full_name)throw Error('Veuillez saisir votre nom complet.');

   d=await api('/auth/v1/signup',{
    method:'POST',
    headers:{Authorization:'Bearer '+cfg.anonKey},
    body:JSON.stringify({
     email,
     password,
     data:{
      full_name,
      phone:$('#registerPhone').value.trim()
     }
    })
   });

   if(!d.access_token){
    setMessage(msg,'Compte créé. Vérifiez votre boîte e-mail pour confirmer votre adresse, puis connectez-vous ici.',false);
    return;
   }
  }else{
   d=await api('/auth/v1/token?grant_type=password',{
    method:'POST',
    headers:{Authorization:'Bearer '+cfg.anonKey},
    body:JSON.stringify({email,password})
   });
  }

  if(!d.access_token)throw Error('Authentification non confirmée.');
  d.expires_at=d.expires_at||Math.floor(Date.now()/1000)+(d.expires_in||3600);
  setSession(d);

 }catch(err){
  setMessage(msg,err.message,true);
 }finally{
  $('#authSubmit').disabled=false;
 }
});

$('#logout').addEventListener('click',async()=>{
 try{
  if(session?.access_token)await api('/auth/v1/logout',{method:'POST'});
 }catch{}
 setSession(null);
 $('#userRole').textContent='Compte déconnecté';
});

document.querySelectorAll('[data-module]').forEach(b=>
 b.addEventListener('click',()=>{
  if(!session){
   enforceAuthGate();
   return;
  }
  const key=b.dataset.module,m=modules[key];
  if(!m)return;
  $('#detailEyebrow').textContent=m.eyebrow;
  $('#detailTitle').textContent=m.title;
  $('#detailText').textContent=m.text;
  $('#detailContent').replaceChildren(...m.items.map(([a,z])=>{
   const el=document.createElement('article');
   el.className='detail-tile';
   const h=document.createElement('b');
   h.textContent=a;
   const p=document.createElement('p');
   p.textContent=z;
   el.append(h,p);
   return el;
  }));
  $('#detail').classList.remove('hidden');
  $('#univers').classList.add('hidden');
  $('#detail').scrollIntoView({behavior:'smooth'});
 })
);

const modules={
 academy:{
  eyebrow:'APPRENDRE & PROGRESSER',
  title:'BAKTUS ACADEMY',
  text:'Formations et ressources numériques.',
  items:[
   ['Formations','Cours et parcours d’apprentissage.'],
   ['Ressources','Livres, guides et supports pédagogiques.'],
   ['Suivi','Inscriptions et progression.']
  ]
 },
 store:{
  eyebrow:'ÉQUIPEMENTS & ACCESSOIRES',
  title:'BAKTUS TECH STORE',
  text:'Boutique d’équipements et accessoires techniques.',
  items:[
   ['Électricité & énergie','Matériel électrique et solaire.'],
   ['Climatisation & froid','Équipements et composants.'],
   ['Sécurité & communication','Vidéosurveillance, VoIP et accessoires.']
  ]
 },
 services:{
  eyebrow:'EXPERTISE TECHNIQUE',
  title:'BAKTUS ÉLECT SERVICES',
  text:'Prestations techniques réalisées par BAKTUS ÉLECT SARLU.',
  items:[
   ['Électricité & solaire','Installations et maintenance.'],
   ['Climatisation & froid','Froid domestique et industriel.'],
   ['Sécurité & systèmes','Vidéosurveillance, VoIP, mise à la terre et lumière architecture.']
  ]
 },
 digital:{
  eyebrow:'CRÉATION &
