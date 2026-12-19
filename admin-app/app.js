const $=s=>document.querySelector(s);
const branchNames={academy:"BAKTUS ACADEMY",tech:"BAKTUS TECH STORE",services:"BAKTUS ÉLECT SERVICES",digital:"BAKTUS DIGITAL"};
let welcomeIndex=0,currentBranch="academy",client=null,items=[],currentAdmin=null,isGeneralAdmin=false,adminCheckTimer=null;
const cfg=window.SUPABASE_CONFIG||{};
client=window.supabase?.createClient(cfg.url,cfg.anonKey);
function renderWelcome(){document.querySelectorAll(".welcome-step").forEach((el,i)=>el.classList.toggle("active",i===welcomeIndex));$("#welcomePrev").disabled=welcomeIndex===0;$("#welcomeNext").textContent=welcomeIndex===1?"Accéder à la connexion →":"Suivant →";$("#welcomeCount").textContent=`Étape ${welcomeIndex+1} sur 2`;}
$("#welcomePrev").addEventListener("click",()=>{welcomeIndex=Math.max(0,welcomeIndex-1);renderWelcome()});
$("#welcomeNext").addEventListener("click",()=>{if(welcomeIndex===1){showPanel("login");return;}welcomeIndex++;renderWelcome()});
$("#backWelcome").addEventListener("click",()=>{document.querySelectorAll(".panel").forEach(p=>p.classList.remove("open"));$("#welcome").scrollIntoView({behavior:"smooth",block:"start"})});
function showPanel(id){document.querySelectorAll(".panel").forEach(p=>p.classList.remove("open"));$("#"+id).classList.add("open");$("#"+id).scrollIntoView({behavior:"smooth",block:"start"})}
function msg(el,text,ok=false){el.textContent=text;el.classList.toggle("ok",ok)}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
$("#loginForm").addEventListener("submit",async e=>{
 e.preventDefault();const out=$("#loginMsg");msg(out,"Connexion en cours…");
 if(!client){msg(out,"Configuration Supabase introuvable. Vérifiez supabase-config.js.");return;}
 const fd=new FormData(e.target);
 const {data,error}=await client.auth.signInWithPassword({email:fd.get("email"),password:fd.get("password")});
 if(error){msg(out,"Connexion impossible : "+error.message);return;}
 const {data:allowed,error:checkError}=await client.rpc("is_app_admin");
 if(checkError||allowed!==true){await client.auth.signOut();msg(out,"Accès refusé : ce compte n’est pas autorisé ou son accès est suspendu dans app_admin_users.");return;}
 await enterDashboard(data.user);
});
async function enterDashboard(user){
 currentAdmin=user;const {data:general}=await client.rpc("is_general_app_admin");isGeneralAdmin=general===true;
 $("#who").textContent=(user?.email||"Administrateur")+(isGeneralAdmin?" · Directeur général":" · Administrateur");
 $("#adminControl").hidden=!isGeneralAdmin;showPanel("dashboard");await loadItems();
 if(isGeneralAdmin) await loadAdmins();
 clearInterval(adminCheckTimer);
 adminCheckTimer=setInterval(async()=>{
  const {data:ok,error}=await client.rpc("is_app_admin");
  if(error||ok!==true){clearInterval(adminCheckTimer);await client.auth.signOut();showPanel("login");msg($("#loginMsg"),"Votre accès administrateur a été suspendu ou révoqué par le directeur général.");}
 },45000);
}
async function loadAdmins(){
 if(!isGeneralAdmin)return;const holder=$("#adminUsersList");holder.innerHTML='<div class="empty">Chargement…</div>';
 const {data,error}=await client.from("app_admin_users").select("user_id,email,role,is_general_admin,is_active,created_at").order("created_at",{ascending:true});
 if(error){holder.innerHTML='<div class="empty">Impossible de charger la liste. Vérifiez la migration SQL BAKTUS.</div>';return;}
 if(!data?.length){holder.innerHTML='<div class="empty">Aucun administrateur enregistré.</div>';return;}
 holder.innerHTML=data.map(a=>`<article class="admin-user"><div><strong>${esc(a.email||'Administrateur')}</strong><small>${esc(a.role||'admin')}${a.is_general_admin?' · Directeur général':''}</small><span class="admin-state ${a.is_active?'active':'inactive'}">${a.is_active?'Accès actif':'Accès suspendu'}</span></div>${a.is_general_admin?'<span class="protected-label">Compte principal</span>':`<button class="btn ${a.is_active?'btn-danger':'btn-gold'} admin-toggle" type="button" data-user="${esc(a.user_id)}" data-active="${a.is_active?'true':'false'}">${a.is_active?'Suspendre l’accès':'Réactiver l’accès'}</button>`}</article>`).join('');
 holder.querySelectorAll('[data-user]').forEach(btn=>btn.addEventListener('click',()=>toggleAdmin(btn.dataset.user,btn.dataset.active==='true')));
}
async function toggleAdmin(userId,active){
 if(!isGeneralAdmin||!confirm(active?'Suspendre cet administrateur ? Il perdra immédiatement l’accès aux données de l’application.':'Réactiver cet administrateur ?'))return;
 const {error}=await client.from('app_admin_users').update({is_active:!active,updated_at:new Date().toISOString()}).eq('user_id',userId);
 if(error){alert('Modification refusée : '+error.message);return;}await loadAdmins();
}
$("#refreshAdmins")?.addEventListener("click",loadAdmins);
$("#revokeOthers")?.addEventListener("click",async()=>{
 if(!isGeneralAdmin||!confirm("Suspendre l’accès de TOUS les autres administrateurs ? Ils ne pourront plus utiliser les données de gestion jusqu’à leur réactivation."))return;
 const {error}=await client.from("app_admin_users").update({is_active:false,updated_at:new Date().toISOString()}).neq("user_id",currentAdmin.id).eq("is_general_admin",false);
 if(error){alert("Opération refusée : "+error.message);return;}await loadAdmins();alert("Les accès des autres administrateurs ont été suspendus.");
});
async function logout(){await client?.auth.signOut();$("#loginForm").reset();showPanel("login")}
$("#logout").addEventListener("click",logout);
function setBranch(branch){currentBranch=branch;document.querySelectorAll(".branch-tab").forEach(b=>b.classList.toggle("active",b.dataset.branch===branch));$("#branchTitle").textContent=branchNames[branch];resetForm();loadItems()}
document.querySelectorAll(".branch-tab").forEach(b=>b.addEventListener("click",()=>setBranch(b.dataset.branch)));
async function loadItems(){
 const holder=$("#items");holder.innerHTML='<div class="empty">Chargement…</div>';
 const {data,error}=await client.from("app_content").select("*").eq("branch",currentBranch).order("created_at",{ascending:false});
 if(error){holder.innerHTML='<div class="empty">Impossible de charger les contenus. Vérifiez que le script APP-ADMIN-SUPABASE-SETUP.sql a été exécuté dans Supabase.</div>';msg($("#contentMsg"),error.message);return;}
 items=data||[];const active=items.filter(x=>x.active!==false);
 $("#totalCount").textContent=items.length;
 if(!active.length){holder.innerHTML='<div class="empty">Aucun contenu publié dans cette branche. Utilisez le formulaire pour ajouter le premier contenu.</div>';return;}
 holder.innerHTML=active.map(x=>`<article class="item"><div class="item-top"><div><h3>${esc(x.title)}</h3><p>${esc(x.description||"Sans description")}</p><div class="item-meta">${esc(x.content_type||"Contenu")}${x.price?" · "+esc(x.price):""}</div></div></div><div class="item-actions"><button class="btn btn-outline" type="button" data-edit="${esc(x.id)}">Modifier</button><button class="btn btn-outline" type="button" data-archive="${esc(x.id)}">Archiver</button></div></article>`).join("");
 holder.querySelectorAll("[data-edit]").forEach(b=>b.addEventListener("click",()=>editItem(b.dataset.edit)));
 holder.querySelectorAll("[data-archive]").forEach(b=>b.addEventListener("click",()=>archiveItem(b.dataset.archive)));
}
function resetForm(){ $("#contentForm").reset();$("#contentId").value="";$("#saveContent").textContent="Enregistrer le contenu";$("#cancelEdit").hidden=true; }
function editItem(id){const x=items.find(i=>i.id===id);if(!x)return;$("#contentId").value=x.id;$("#contentType").value=x.content_type||"annonce";$("#contentTitle").value=x.title||"";$("#contentDescription").value=x.description||"";$("#contentPrice").value=x.price||"";$("#contentImage").value=x.image_url||"";$("#contentUrl").value=x.resource_url||"";$("#saveContent").textContent="Enregistrer les modifications";$("#cancelEdit").hidden=false;$("#contentForm").scrollIntoView({behavior:"smooth",block:"center"});}
$("#cancelEdit").addEventListener("click",resetForm);
$("#contentForm").addEventListener("submit",async e=>{
 e.preventDefault();const out=$("#contentMsg"),id=$("#contentId").value;const payload={branch:currentBranch,content_type:$("#contentType").value,title:$("#contentTitle").value.trim(),description:$("#contentDescription").value.trim(),price:$("#contentPrice").value.trim()||null,image_url:$("#contentImage").value.trim()||null,resource_url:$("#contentUrl").value.trim()||null,active:true,updated_at:new Date().toISOString()};
 if(!payload.title){msg(out,"Le titre est obligatoire.");return;}
 $("#saveContent").disabled=true;msg(out,"Enregistrement…");
 const result=id?await client.from("app_content").update(payload).eq("id",id):await client.from("app_content").insert(payload);
 $("#saveContent").disabled=false;
 if(result.error){msg(out,"Erreur : "+result.error.message);return;}
 msg(out,id?"Modifications enregistrées.":"Contenu ajouté avec succès.",true);resetForm();await loadItems();
});
async function archiveItem(id){if(!confirm("Archiver ce contenu ? Il ne sera plus affiché dans cette liste."))return;const {error}=await client.from("app_content").update({active:false,updated_at:new Date().toISOString()}).eq("id",id);if(error){msg($("#contentMsg"),"Erreur : "+error.message);return;}msg($("#contentMsg"),"Contenu archivé.",true);await loadItems()}
$("#refresh").addEventListener("click",loadItems);
renderWelcome();
(async()=>{if(!client)return;const {data}=await client.auth.getSession();if(!data.session)return;const {data:allowed,error}=await client.rpc("is_app_admin");if(!error&&allowed===true){await enterDashboard(data.session.user);}else{await client.auth.signOut();showPanel("login");msg($("#loginMsg"),"Session non autorisée, expirée ou suspendue. Veuillez vous reconnecter.");}})();
