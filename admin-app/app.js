const $=s=>document.querySelector(s);
const branchNames={academy:"BAKTUS ACADEMY",tech:"BAKTUS TECH STORE",services:"BAKTUS ÉLECT SERVICES",digital:"BAKTUS DIGITAL"};
const statusNames={draft:"Brouillon",pending_approval:"En attente du Directeur général",published:"Publié",rejected:"Refusé",archived:"Archivé"};
let welcomeIndex=0,currentBranch="academy",client=null,items=[],currentAdmin=null,isGeneralAdmin=false,adminCheckTimer=null;
const cfg=window.SUPABASE_CONFIG||{};
client=window.supabase?.createClient(cfg.url,cfg.anonKey,{auth:{storageKey:'baktus-admin-session-v1'}});

function renderWelcome(){
 document.querySelectorAll(".welcome-step").forEach((el,i)=>el.classList.toggle("active",i===welcomeIndex));
 $("#welcomePrev").disabled=welcomeIndex===0;
 $("#welcomeNext").textContent=welcomeIndex===1?"Accéder à la connexion →":"Suivant →";
 $("#welcomeCount").textContent=`Étape ${welcomeIndex+1} sur 2`;
}
$("#welcomePrev").addEventListener("click",()=>{welcomeIndex=Math.max(0,welcomeIndex-1);renderWelcome()});
$("#welcomeNext").addEventListener("click",()=>{if(welcomeIndex===1){showPanel("login");return;}welcomeIndex++;renderWelcome()});
$("#backWelcome").addEventListener("click",()=>{document.querySelectorAll(".panel").forEach(p=>p.classList.remove("open"));$("#welcome").scrollIntoView({behavior:"smooth",block:"start"})});
function showPanel(id){document.querySelectorAll(".panel").forEach(p=>p.classList.remove("open"));$("#"+id).classList.add("open");$("#"+id).scrollIntoView({behavior:"smooth",block:"start"})}
function msg(el,text,ok=false){el.textContent=text;el.classList.toggle("ok",ok)}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function friendly(error){return error?.message||"Une erreur est survenue."}

$("#loginForm").addEventListener("submit",async e=>{
 e.preventDefault();const out=$("#loginMsg");msg(out,"Connexion en cours…");
 if(!client){msg(out,"Configuration Supabase introuvable. Vérifiez supabase-config.js.");return;}
 const fd=new FormData(e.target);
 const {data,error}=await client.auth.signInWithPassword({email:fd.get("email"),password:fd.get("password")});
 if(error){msg(out,"Connexion impossible : "+friendly(error));return;}
 const {data:allowed,error:checkError}=await client.rpc("is_app_admin");
 if(checkError||allowed!==true){await client.auth.signOut();msg(out,"Accès refusé : ce compte n’est pas autorisé ou son accès est suspendu.");return;}
 await enterDashboard(data.user);
});

async function enterDashboard(user){
 currentAdmin=user;
 const {data:general,error}=await client.rpc("is_general_app_admin");
 if(error){await client.auth.signOut();msg($("#loginMsg"),"Impossible de vérifier le rôle. Exécutez la migration SQL sécurisée.");return;}
 isGeneralAdmin=general===true;
 $("#who").textContent=(user?.email||"Administrateur")+(isGeneralAdmin?" · Directeur général":" · Administrateur");
 $("#adminControl").hidden=!isGeneralAdmin;
 $("#approvalPanel").hidden=!isGeneralAdmin;
 $("#auditPanel").hidden=!isGeneralAdmin;
 showPanel("dashboard");
 await loadItems();
 if(isGeneralAdmin){await loadAdmins();await loadPendingApprovals();await loadAudit();}
 clearInterval(adminCheckTimer);
 adminCheckTimer=setInterval(async()=>{
  const {data:ok,error}=await client.rpc("is_app_admin");
  if(error||ok!==true){clearInterval(adminCheckTimer);await client.auth.signOut();showPanel("login");msg($("#loginMsg"),"Votre accès administrateur a été suspendu. Reconnectez-vous après autorisation.");}
 },30000);
}

async function loadAdmins(){
 if(!isGeneralAdmin)return;
 const holder=$("#adminUsersList");holder.innerHTML='<div class="empty">Chargement…</div>';
 const {data,error}=await client.from("app_admin_users").select("user_id,email,role,is_general_admin,is_active,created_at").order("created_at",{ascending:true});
 if(error){holder.innerHTML='<div class="empty">Impossible de charger la liste. Vérifiez la migration SQL sécurisée.</div>';return;}
 if(!data?.length){holder.innerHTML='<div class="empty">Aucun administrateur enregistré.</div>';return;}
 holder.innerHTML=data.map(a=>`<article class="admin-user"><div><strong>${esc(a.email||"Administrateur")}</strong><small>${esc(a.role||"admin")}${a.is_general_admin?" · Directeur général":""}</small><span class="admin-state ${a.is_active?"active":"inactive"}">${a.is_active?"Accès actif":"Accès suspendu"}</span></div>${a.is_general_admin?'<span class="protected-label">Compte principal protégé</span>':`<div class="admin-user-actions"><button class="btn ${a.is_active?"btn-danger":"btn-gold"} admin-toggle" type="button" data-user="${esc(a.user_id)}" data-active="${a.is_active?"true":"false"}">${a.is_active?"Suspendre":"Réactiver"}</button><button class="btn btn-outline admin-remove" type="button" data-remove="${esc(a.user_id)}">Retirer</button></div>`}</article>`).join("");
 holder.querySelectorAll("[data-user]").forEach(btn=>btn.addEventListener("click",()=>toggleAdmin(btn.dataset.user,btn.dataset.active==="true")));
 holder.querySelectorAll("[data-remove]").forEach(btn=>btn.addEventListener("click",()=>removeAdmin(btn.dataset.remove)));
}
async function toggleAdmin(userId,active){
 if(!isGeneralAdmin||!confirm(active?"Suspendre cet administrateur ? Son accès aux données sera bloqué.":"Réactiver cet administrateur ?"))return;
 const {error}=await client.rpc("set_app_admin_active",{p_user_id:userId,p_active:!active});
 if(error){alert("Modification refusée : "+friendly(error));return;}
 await loadAdmins();
}
async function removeAdmin(userId){
 if(!isGeneralAdmin||!confirm("Retirer définitivement les droits ADMIN de cette personne ? Son compte Supabase Auth ne sera pas supprimé."))return;
 const {error}=await client.rpc("remove_app_admin",{p_user_id:userId});
 if(error){alert("Retrait refusé : "+friendly(error));return;}
 await loadAdmins();
}
$("#refreshAdmins")?.addEventListener("click",loadAdmins);
$("#addAdminForm")?.addEventListener("submit",async e=>{
 e.preventDefault();if(!isGeneralAdmin)return;
 const email=$("#newAdminEmail").value.trim().toLowerCase();
 const {error}=await client.rpc("add_app_admin_by_email",{p_email:email});
 if(error){alert("Ajout impossible : "+friendly(error));return;}
 e.target.reset();alert("Administrateur ajouté. Il peut maintenant se connecter à l’application ADMIN.");await loadAdmins();
});
$("#revokeOthers")?.addEventListener("click",async()=>{
 if(!isGeneralAdmin||!confirm("Suspendre l’accès de TOUS les autres administrateurs ?"))return;
 const {data,error}=await client.from("app_admin_users").select("user_id,is_general_admin").eq("is_general_admin",false).eq("is_active",true);
 if(error){alert(friendly(error));return;}
 for(const a of (data||[])){
  const result=await client.rpc("set_app_admin_active",{p_user_id:a.user_id,p_active:false});
  if(result.error){alert("Arrêt en cours : "+friendly(result.error));break;}
 }
 await loadAdmins();alert("Traitement des suspensions terminé. Les jetons Auth ne sont pas supprimés par cette action.");
});

async function recordAdminEvent(action){
 try{
  await client.rpc("record_app_admin_event",{p_action:action,p_details:{user_agent:navigator.userAgent,language:navigator.language||null,time_zone:Intl.DateTimeFormat().resolvedOptions().timeZone||null,screen:`${screen.width}x${screen.height}`}});
 }catch(error){console.warn("Journal ADMIN :",error);}
}
async function logout(){
 clearInterval(adminCheckTimer);
 if(currentAdmin){await recordAdminEvent("logout");}
 await client?.auth.signOut();currentAdmin=null;isGeneralAdmin=false;$("#loginForm").reset();showPanel("login");
}
$("#logout").addEventListener("click",logout);
function setBranch(branch){currentBranch=branch;document.querySelectorAll(".branch-tab").forEach(b=>b.classList.toggle("active",b.dataset.branch===branch));$("#branchTitle").textContent=branchNames[branch];resetForm();loadItems()}
document.querySelectorAll(".branch-tab").forEach(b=>b.addEventListener("click",()=>setBranch(b.dataset.branch)));

function itemCard(x,approval=false){
 const canEdit=isGeneralAdmin||x.status!=="published"&&x.submitted_by===currentAdmin?.id;
 const controls=[];
 if(approval&&isGeneralAdmin){
  controls.push(`<button class="btn btn-gold" type="button" data-approve="${esc(x.id)}">Approuver et publier</button>`);
  controls.push(`<button class="btn btn-danger" type="button" data-reject="${esc(x.id)}">Refuser</button>`);
 }else{
  if(canEdit)controls.push(`<button class="btn btn-outline" type="button" data-edit="${esc(x.id)}">Modifier / resoumettre</button>`);
  if(x.status!=="published"&&(isGeneralAdmin||x.submitted_by===currentAdmin?.id))controls.push(`<button class="btn btn-outline" type="button" data-archive="${esc(x.id)}">Archiver</button>`);
 }
 return `<article class="item"><div class="item-top"><div><h3>${esc(x.title)}</h3><p>${esc(x.description||"Sans description")}</p><div class="item-meta">${esc(x.content_type||"Contenu")}${x.price?" · "+esc(x.price):""}</div><span class="workflow-status status-${esc(x.status||"draft")}">${esc(statusNames[x.status]||"À vérifier")}</span>${x.rejection_reason?`<p class="reject-reason">Motif : ${esc(x.rejection_reason)}</p>`:""}</div></div><div class="item-actions">${controls.join("")}</div></article>`;
}
function wireItemActions(holder){
 holder.querySelectorAll("[data-edit]").forEach(b=>b.addEventListener("click",()=>editItem(b.dataset.edit)));
 holder.querySelectorAll("[data-archive]").forEach(b=>b.addEventListener("click",()=>archiveItem(b.dataset.archive)));
 holder.querySelectorAll("[data-approve]").forEach(b=>b.addEventListener("click",()=>approveItem(b.dataset.approve)));
 holder.querySelectorAll("[data-reject]").forEach(b=>b.addEventListener("click",()=>rejectItem(b.dataset.reject)));
}
async function loadItems(){
 const holder=$("#items");holder.innerHTML='<div class="empty">Chargement…</div>';
 const {data,error}=await client.from("app_content").select("*").eq("branch",currentBranch).order("created_at",{ascending:false});
 if(error){holder.innerHTML='<div class="empty">Impossible de charger les contenus. Exécutez la migration SQL sécurisée.</div>';msg($("#contentMsg"),friendly(error));return;}
 items=data||[];$("#totalCount").textContent=items.length;
 if(!items.length){holder.innerHTML='<div class="empty">Aucun contenu enregistré dans cette branche.</div>';}
 else {holder.innerHTML=items.map(x=>itemCard(x,false)).join("");wireItemActions(holder);}
}
async function loadPendingApprovals(){
 if(!isGeneralAdmin)return;
 const holder=$("#pendingItems");holder.innerHTML='<div class="empty">Chargement…</div>';
 const {data,error}=await client.from("app_content").select("*").eq("status","pending_approval").order("created_at",{ascending:true});
 if(error){holder.innerHTML='<div class="empty">Impossible de charger les demandes en attente.</div>';return;}
 if(!data?.length){holder.innerHTML='<div class="empty">Aucune publication en attente de validation.</div>';return;}
 holder.innerHTML=data.map(x=>itemCard(x,true)).join("");wireItemActions(holder);
}
$("#refreshApprovals")?.addEventListener("click",loadPendingApprovals);
async function loadAudit(){
 if(!isGeneralAdmin)return;
 const holder=$("#auditLog");holder.innerHTML='<div class="empty">Chargement…</div>';
 const {data,error}=await client.from("app_admin_audit").select("id,actor_id,actor_email,action,target_type,target_id,details,created_at").order("created_at",{ascending:false}).limit(100);
 if(error){holder.innerHTML='<div class="empty">Journal indisponible. Vérifiez les droits de lecture.</div>';return;}
 if(!data?.length){holder.innerHTML='<div class="empty">Aucune action enregistrée pour le moment.</div>';return;}
 const labels={login_success:"Connexion administrateur",logout:"Déconnexion administrateur",content_created:"Création de contenu",content_modified:"Modification de contenu",content_deleted:"Suppression de contenu",submit_content:"Soumission pour validation",approve_content:"Publication approuvée",reject_content:"Publication refusée",archive_content:"Contenu archivé",add_admin:"Administrateur ajouté",suspend_admin:"Accès administrateur suspendu",reactivate_admin:"Accès administrateur réactivé",remove_admin_access:"Droits administrateur retirés"};
 holder.innerHTML=data.map(a=>{
  const d=a.details||{};const before=d.before||null,after=d.after||null;
  const details=[];
  if(d.title)details.push(`Titre : ${d.title}`);
  if(after?.title)details.push(`Titre : ${after.title}`);
  if(d.branch||after?.branch)details.push(`Branche : ${d.branch||after.branch}`);
  if(d.user_agent)details.push(`Appareil/navigateur : ${d.user_agent}`);
  if(d.time_zone)details.push(`Fuseau : ${d.time_zone}`);
  if(before&&after){const changed=Object.keys(after).filter(k=>JSON.stringify(before[k])!==JSON.stringify(after[k])&& !["updated_at"].includes(k));if(changed.length)details.push(`Champs modifiés : ${changed.join(", ")}`);}
  return `<article class="admin-user"><div><strong>${esc(labels[a.action]||a.action)}</strong><small>Compte : ${esc(a.actor_email||a.actor_id||"Inconnu")} · ${esc(a.target_type||"")}${a.target_id?" · "+esc(a.target_id):""}</small><span class="admin-state">${esc(a.created_at?new Date(a.created_at).toLocaleString("fr-FR",{dateStyle:"full",timeStyle:"medium"}):"Date inconnue")}</span>${details.length?`<small>${details.map(esc).join(" · ")}</small>`:""}</div></article>`;
 }).join("");
}
$("#refreshAudit")?.addEventListener("click",loadAudit);
async function approveItem(id){
 if(!isGeneralAdmin||!confirm("Confirmer la publication officielle de ce contenu ?"))return;
 const {error}=await client.rpc("approve_app_content",{p_id:String(id)});
 if(error){alert("Approbation impossible : "+friendly(error));return;}
 await Promise.all([loadItems(),loadPendingApprovals()]);
}
async function rejectItem(id){
 if(!isGeneralAdmin)return;
 const reason=prompt("Motif du refus (facultatif) :")||"";
 const {error}=await client.rpc("reject_app_content",{p_id:String(id),p_reason:reason});
 if(error){alert("Refus impossible : "+friendly(error));return;}
 await Promise.all([loadItems(),loadPendingApprovals()]);
}
function resetForm(){ $("#contentForm").reset();$("#contentId").value="";$("#saveContent").textContent="Soumettre pour validation";$("#cancelEdit").hidden=true; }
function editItem(id){
 const x=items.find(i=>String(i.id)===String(id));if(!x)return;
 if(!isGeneralAdmin&&(x.status==="published"||x.submitted_by!==currentAdmin?.id)){alert("Vous ne pouvez modifier que vos propres contenus non publiés.");return;}
 $("#contentId").value=x.id;$("#contentType").value=x.content_type||"annonce";$("#contentTitle").value=x.title||"";$("#contentDescription").value=x.description||"";$("#contentPrice").value=x.price||"";$("#contentImage").value=x.image_url||"";$("#contentUrl").value=x.resource_url||"";
 $("#saveContent").textContent="Resoumettre pour validation";$("#cancelEdit").hidden=false;$("#contentForm").scrollIntoView({behavior:"smooth",block:"center"});
}
$("#cancelEdit").addEventListener("click",resetForm);
$("#contentForm").addEventListener("submit",async e=>{
 e.preventDefault();const out=$("#contentMsg"),id=$("#contentId").value;
 const args={p_id:id||null,p_branch:currentBranch,p_content_type:$("#contentType").value,p_title:$("#contentTitle").value.trim(),p_description:$("#contentDescription").value.trim(),p_price:$("#contentPrice").value.trim(),p_image_url:$("#contentImage").value.trim(),p_resource_url:$("#contentUrl").value.trim()};
 if(!args.p_title){msg(out,"Le titre est obligatoire.");return;}
 $("#saveContent").disabled=true;msg(out,"Transmission au Directeur général pour validation…");
 const {error}=await client.rpc("submit_app_content",args);
 $("#saveContent").disabled=false;
 if(error){msg(out,"Erreur : "+friendly(error));return;}
 msg(out,"Contenu soumis. Il ne sera visible aux clients qu’après approbation du Directeur général.",true);
 resetForm();await loadItems();if(isGeneralAdmin)await loadPendingApprovals();
});
async function archiveItem(id){
 if(!confirm("Archiver ce contenu ? Il ne sera plus visible aux clients."))return;
 const {error}=await client.rpc("archive_app_content",{p_id:String(id)});
 if(error){msg($("#contentMsg"),"Archivage refusé : "+friendly(error));return;}
 msg($("#contentMsg"),"Contenu archivé.",true);await loadItems();if(isGeneralAdmin)await loadPendingApprovals();
}
$("#refresh").addEventListener("click",loadItems);
renderWelcome();
(async()=>{
 if(!client)return;
 const {data}=await client.auth.getSession();if(!data.session)return;
 const {data:allowed,error}=await client.rpc("is_app_admin");
 if(!error&&allowed===true){await enterDashboard(data.session.user);}
 else{await client.auth.signOut();showPanel("login");msg($("#loginMsg"),"Session non autorisée, expirée ou suspendue. Veuillez vous reconnecter.");}
})();
