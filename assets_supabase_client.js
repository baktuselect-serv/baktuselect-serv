/* BAKTUS ÉLECT — client Supabase REST/Auth local, compatible avec V22 et l'espace Admin séparé. */
(function(){
  'use strict';
  const STORAGE='baktus-supabase-session-v1';
  const cfg=window.SUPABASE_CONFIG||window.BAKTUS_SUPABASE||{};
  const base=()=>String(cfg.url||'').replace(/\/$/,'');
  function headers(access){const h={'apikey':cfg.anonKey,'Content-Type':'application/json','Accept':'application/json'};if(access)h.Authorization='Bearer '+access;return h;}
  async function requestMeta(url,options={}){
    let response;
    try{response=await fetch(url,options);}catch(e){const x=new Error('Impossible de contacter Supabase. Vérifiez la connexion Internet.');x.code='NETWORK_ERROR';throw x;}
    const raw=options.method==='HEAD'?'':await response.text();let data=null;
    if(raw){try{data=JSON.parse(raw);}catch(e){data=raw;}}
    if(!response.ok){const message=(data&&data.message)||(data&&data.error_description)||(data&&data.error)||(typeof data==='string'?data:'HTTP '+response.status);const error=new Error(message);error.status=response.status;error.code=data?.code||data?.error_code;throw error;}
    return {data,headers:response.headers};
  }
  async function request(url,options={}){return (await requestMeta(url,options)).data;}
  function saveSession(session){try{sessionStorage.setItem(STORAGE,JSON.stringify(session));}catch(e){}return session;}
  function readSession(){try{const value=sessionStorage.getItem(STORAGE);return value?JSON.parse(value):null;}catch(e){return null;}}
  function clearSession(){try{sessionStorage.removeItem(STORAGE);}catch(e){}}
  function auth(){return {
    async signInWithPassword({email,password}){try{const data=await request(base()+'/auth/v1/token?grant_type=password',{method:'POST',headers:headers(),body:JSON.stringify({email,password})});if(data?.access_token)saveSession(data);return {data:{user:data?.user||null,session:data||null},error:null};}catch(error){return {data:{user:null,session:null},error};}},
    async getSession(){return {data:{session:readSession()},error:null};},
    async getUser(){try{const session=readSession();if(!session?.access_token)return {data:{user:null},error:null};const user=await request(base()+'/auth/v1/user',{headers:headers(session.access_token)});return {data:{user},error:null};}catch(error){return {data:{user:null},error};}},
    async signOut(){clearSession();return {error:null};},
    async resetPasswordForEmail(email,{redirectTo}={}){try{await request(base()+'/auth/v1/recover',{method:'POST',headers:headers(),body:JSON.stringify({email,redirect_to:redirectTo})});return {error:null};}catch(error){return {error};}}
  };}
  function builder(table){let op='select',body=null,filters=[],orderSpec=null,limitN=null,selectSpec='*',selectOptions={};
    const b={
      select(spec='*',options={}){op='select';selectSpec=spec;selectOptions=options||{};return b;},
      insert(value){op='insert';body=value;return b;},
      update(value){op='update';body=value;return b;},
      delete(){op='delete';body=null;return b;},
      eq(column,value){filters.push([column,value]);return b;},
      order(column,{ascending=true}={}){orderSpec={column,ascending};return b;},
      limit(value){limitN=value;return b;},
      then(resolve,reject){return b.exec().then(resolve,reject);},
      catch(reject){return b.exec().catch(reject);},
      async exec(){try{
        const session=readSession(),access=session?.access_token;let url=base()+'/rest/v1/'+encodeURIComponent(table);const params=[];
        if(op==='select')params.push('select='+encodeURIComponent(selectSpec));
        filters.forEach(([column,value])=>params.push(encodeURIComponent(column)+'=eq.'+encodeURIComponent(String(value))));
        if(orderSpec)params.push('order='+encodeURIComponent(orderSpec.column)+'.'+(orderSpec.ascending?'asc':'desc'));
        if(limitN!=null)params.push('limit='+encodeURIComponent(limitN));
        if(params.length)url+='?'+params.join('&');
        if(op==='select'&&selectOptions.head){const result=await requestMeta(url,{method:'HEAD',headers:{...headers(access),'Prefer':selectOptions.count==='exact'?'count=exact':''}});const range=result.headers.get('content-range')||'';const match=range.match(/\/(\d+)$/);return {data:null,error:null,count:match?Number(match[1]):0};}
        const method=op==='select'?'GET':op==='insert'?'POST':op==='update'?'PATCH':'DELETE';
        const h={...headers(access)};if(op!=='select')h.Prefer='return=representation';
        const data=await request(url,{method,headers:h,...(body!==null?{body:JSON.stringify(body)}:{})});
        return {data:Array.isArray(data)?data:(data==null?[]:data),error:null};
      }catch(error){return {data:null,error,count:null};}}
    };return b;
  }
  function createClient(){return {auth:auth(),from:table=>builder(table),rpc:async(name,args={})=>{try{const session=readSession();const data=await request(base()+'/rest/v1/rpc/'+encodeURIComponent(name),{method:'POST',headers:headers(session?.access_token),body:JSON.stringify(args||{})});return {data,error:null};}catch(error){return {data:null,error};}}};}
  window.supabase={createClient};
})();
