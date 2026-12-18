/* BAKTUS ÉLECT - lightweight Supabase REST/Auth client.
   Local implementation avoids dependence on a third-party CDN for the admin login.
   It uses only the public anon/publishable key from supabase-config.js. */
(function(){
  const APP_SCOPE=location.pathname.includes('/admin-app/')?'admin-app':(location.pathname.includes('/app/')?'client-app':'site');
  const STORAGE='baktus-supabase-session-v2-'+APP_SCOPE;
  const cfg=window.SUPABASE_CONFIG||window.BAKTUS_SUPABASE||{};
  function base(){return String(cfg.url||'').replace(/\/$/,'')}
  function headers(access){const h={'apikey':cfg.anonKey,'Content-Type':'application/json','Accept':'application/json'};if(access)h.Authorization='Bearer '+access;return h}
  async function request(url,options={}){
    let r;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      r = await fetch(url, {...options, signal: controller.signal});
    } catch(e) {
      const x = new Error(e?.name === 'AbortError' ? 'La demande a dépassé 20 secondes. Vérifiez votre connexion Internet puis réessayez.' : 'Connexion réseau impossible. Vérifiez votre Internet puis réessayez.');
      x.code = e?.name === 'AbortError' ? 'REQUEST_TIMEOUT' : 'NETWORK_ERROR';
      throw x;
    } finally { clearTimeout(timer); }
    const txt=await r.text();let data=null;try{data=txt?JSON.parse(txt):null}catch(e){data=txt||null}
    if(!r.ok){const msg=(data&&data.msg)||(data&&data.message)||(data&&data.error_description)||(data&&data.error)||(typeof data==='string'?data:'HTTP '+r.status);const e=new Error(msg);e.status=r.status;e.code=data?.code||data?.error_code;throw e}
    return data;
  }
  function saveSession(session){if(session?.expires_in&&!session.expires_at)session.expires_at=Math.floor(Date.now()/1000)+Number(session.expires_in);try{localStorage.setItem(STORAGE,JSON.stringify(session))}catch(e){};return session}
  function readSession(){try{const x=localStorage.getItem(STORAGE);return x?JSON.parse(x):null}catch(e){return null}}
  function clearSession(){try{localStorage.removeItem(STORAGE)}catch(e){}}
  async function validSession(){let s=readSession();if(!s)return null;const exp=Number(s.expires_at||0);if(exp && exp>Date.now()/1000+60)return s;if(!s.refresh_token){clearSession();return null;}try{const fresh=await request(base()+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:headers(),body:JSON.stringify({refresh_token:s.refresh_token})});return saveSession(fresh)}catch(e){clearSession();return null}}
  function auth(){
    return {
      async signUp({email,password,options={}}){
        try{const data=await request(base()+'/auth/v1/signup',{method:'POST',headers:headers(),body:JSON.stringify({email,password,data:options.data||{}})});if(data?.access_token)saveSession(data);return {data:{user:data?.user||null,session:data?.access_token?data:null},error:null}}catch(error){return {data:{user:null,session:null},error}}
      },
      async signInWithPassword({email,password}){
        try{
          const data=await request(base()+'/auth/v1/token?grant_type=password',{method:'POST',headers:headers(),body:JSON.stringify({email,password})});
          if(data?.access_token) saveSession(data);
          return {data:{user:data?.user||null,session:data||null},error:null};
        }catch(e){return {data:{user:null,session:null},error:e}}
      },
      async getSession(){return {data:{session:await validSession()},error:null}},
      async updateUser(attributes){try{const s=await validSession();if(!s?.access_token)throw new Error('Votre session a expiré. Reconnectez-vous.');const data=await request(base()+'/auth/v1/user',{method:'PUT',headers:headers(s.access_token),body:JSON.stringify(attributes)});return {data:{user:data},error:null}}catch(error){return {data:{user:null},error}}},
      async setSession(session){saveSession(session);return {data:{session},error:null}},
      async signOut(){const s=readSession();try{if(s?.access_token)await request(base()+'/auth/v1/logout',{method:'POST',headers:headers(s.access_token)})}catch(e){}clearSession();return {error:null}},
      async resetPasswordForEmail(email,{redirectTo}={}){
        try{await request(base()+'/auth/v1/recover',{method:'POST',headers:headers(),body:JSON.stringify({email,redirect_to:redirectTo})});return {error:null}}
        catch(e){return {error:e}}
      }
    }
  }
  function builder(table){
    let op='select', body=null, filters=[], orderSpec=null, limitN=null, selectSpec='*';
    const b={
      select(s='*'){op='select';selectSpec=s;return b},
      insert(v){op='insert';body=v;return b},
      update(v){op='update';body=v;return b},
      eq(col,val){filters.push([col,val]);return b},
      order(col,{ascending=true}={}){orderSpec={col,ascending};return b},
      limit(n){limitN=n;return b},
      then(resolve,reject){return b.exec().then(resolve,reject)},
      catch(reject){return b.exec().catch(reject)},
      async exec(){
        try{
          const session=await validSession(); const access=session?.access_token;
          let url=base()+'/rest/v1/'+encodeURIComponent(table); const qs=[];
          if(op==='select'){
            qs.push('select='+encodeURIComponent(selectSpec));
            filters.forEach(([c,v])=>qs.push(encodeURIComponent(c)+'=eq.'+encodeURIComponent(String(v))));
            if(orderSpec) qs.push('order='+encodeURIComponent(orderSpec.col)+'.'+(orderSpec.ascending?'asc':'desc'));
            if(limitN!=null) qs.push('limit='+encodeURIComponent(limitN));
            if(qs.length) url+='?'+qs.join('&');
            const data=await request(url,{method:'GET',headers:headers(access)});return {data:Array.isArray(data)?data:(data==null?[]:[data]),error:null};
          }
          filters.forEach(([c,v])=>qs.push(encodeURIComponent(c)+'=eq.'+encodeURIComponent(String(v))));
          if(qs.length) url+='?'+qs.join('&');
          const data=await request(url,{method:op==='insert'?'POST':'PATCH',headers:{...headers(access),'Prefer':op==='insert'?'return=representation':'return=representation'},body:JSON.stringify(body)});
          return {data:Array.isArray(data)?data:data,error:null};
        }catch(error){return {data:null,error}}
      }
    };return b;
  }
  function createClient(url,anonKey){
    // Keep config supplied by supabase-config.js authoritative.
    return {auth:auth(),from:(table)=>builder(table),rpc:async(name,args={})=>{
      try{const session=await validSession();const data=await request(base()+'/rest/v1/rpc/'+encodeURIComponent(name),{method:'POST',headers:headers(session?.access_token),body:JSON.stringify(args||{})});return {data,error:null}}
      catch(error){return {data:null,error}}
    }};
  }
  window.supabase={createClient};
})();
