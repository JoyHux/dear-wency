// Only public API keys belong here. Remembered sessions use local browser storage.
// Private diary decryption phrases and account passwords are never stored.
window.DW = (() => {
 const cfg=window.DEAR_WENCY_CONFIG||{}, key=cfg.SUPABASE_ANON_KEY||'';
 const base=(cfg.SUPABASE_URL||'').replace(/\/$/,'');
 const maxAge=100*24*60*60*1000, storeKey='dearWencyAuth100:'+base;
 let session=null, storageOK=false, generation=0, queue=Promise.resolve();
 try{const probe=storeKey+':probe';localStorage.setItem(probe,'1');localStorage.removeItem(probe);storageOK=true}catch{}
 function ready(){return /^https:\/\/[a-z0-9.-]+\.supabase\.co$/i.test(base)&&!base.includes('YOUR_PROJECT')&&(key.startsWith('sb_publishable_')||key.split('.').length===3)&&!key.startsWith('sb_secret_')}
 function headers(token){const h={apikey:key,'Content-Type':'application/json'};if(token)h.Authorization='Bearer '+token;else if(key.split('.').length===3)h.Authorization='Bearer '+key;return h}
 async function request(path,opt={},token=null){
   if(!ready())throw Error('云端尚未配置，请先完成 Supabase 部署。');
   const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),15000);
   try{
     const r=await fetch(base+path,{...opt,cache:'no-store',signal:ctrl.signal,headers:{...headers(token),...(opt.headers||{})}});
     const txt=await r.text();let data;try{data=txt?JSON.parse(txt):null}catch{data=null}
     if(!r.ok){const e=Error(r.status===401?'登录已过期或账号密码错误。':r.status===403?'没有操作权限。':data?.message||data?.msg||data?.error_description||'云端请求失败 ('+r.status+')');e.status=r.status;throw e}
     return data;
   }catch(e){if(e.name==='AbortError')throw Error('网络请求超时，请稍后重试。');throw e}finally{clearTimeout(timer)}
 }
 function readStored(){
   if(!storageOK)return session;
   try{const s=JSON.parse(localStorage.getItem(storeKey)||'null');return s&&typeof s.token==='string'&&typeof s.refresh==='string'&&s.user?.id&&Number.isFinite(s.expiresAt)&&Number.isFinite(s.deadline)&&s.sid?s:null}catch{return null}
 }
 function writeStored(s){session=s;if(storageOK){try{if(s)localStorage.setItem(storeKey,JSON.stringify(s));else localStorage.removeItem(storeKey)}catch{storageOK=false}}}
 function serial(fn){
   if(typeof navigator!=='undefined'&&navigator.locks?.request)return navigator.locks.request(storeKey,fn);
   const next=queue.then(fn,fn);queue=next.catch(()=>{});return next;
 }
 function expired(s){return !s||Date.now()>=s.deadline;}
 function newSession(val,prior){
   if(!val?.access_token||!val?.refresh_token||!val?.user?.id)throw Error('未收到有效登录凭证');
   if(prior&&val.user.id!==prior.user.id)throw Error('身份验证异常，请重新登录。');
   const exp=Number(val.expires_at)*1000||Date.now()+Number(val.expires_in||3600)*1000;
   if(!Number.isFinite(exp)||exp<=Date.now())throw Error('登录凭证已过期，请重新登录。');
   return {token:val.access_token,refresh:val.refresh_token,user:{id:val.user.id},role:prior?.role||null,
     expiresAt:exp,deadline:prior?.deadline||Date.now()+maxAge,sid:prior?.sid||String(Date.now())+':'+Math.random().toString(36).slice(2)};
 }
 async function verifyRole(s){
   const rows=await request('/rest/v1/garden_members?select=member_role&user_id=eq.'+encodeURIComponent(s.user.id),{},s.token);
   if(!['shawn','wency'].includes(rows?.[0]?.member_role))throw Error('该账号尚未绑定花园权限。');
   return rows[0].member_role;
 }
 async function revoke(s){if(!s?.token)return;try{await request('/auth/v1/logout?scope=local',{method:'POST'},s.token)}catch{}}
 async function login(email,password,expectedRole=null){
   return serial(async()=>{
     const generationAtStart=generation;
     const val=await request('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email,password})});
     const s=newSession(val,null);
     try{s.role=await verifyRole(s);if(expectedRole&&s.role!==expectedRole)throw Error('只有 Shawn 可以进入留言后台。')}
     catch(e){await revoke(s);throw e}
     if(generation!==generationAtStart){await revoke(s);throw Error('登录已取消。')}
     writeStored(s);return s;
   });
 }
 async function access(expectedSid=null,force=false){
   return serial(async()=>{
     const s=readStored();
     if(expectedSid&&(!s||s.sid!==expectedSid)){session=null;throw Error('登录状态已改变，请重新打开页面登录。')}
     if(expired(s)){writeStored(null);if(s)void revoke(s);return null}
     const generationAtStart=generation;
     if(!force&&s.expiresAt-Date.now()>60000){session=s;return s}
     let next;
     try{const val=await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:JSON.stringify({refresh_token:s.refresh})});next=newSession(val,s)}
     catch(e){
       const newer=readStored();
       if(newer?.sid===s.sid&&newer.refresh!==s.refresh&&!expired(newer)&&newer.expiresAt-Date.now()>60000){session=newer;return newer}
       if([400,401,403,422].includes(e.status)&&(!newer||newer.refresh===s.refresh)){writeStored(null);return null}
       throw e;
     }
     const latest=readStored();
     if(generation!==generationAtStart||!latest||latest.sid!==s.sid){void revoke(next);return null}
     if(expired(next)){writeStored(null);void revoke(next);return null}
     writeStored(next);return next;
   });
 }
 async function restore(expectedRole=null){
   if(!ready())return null;
   let s=await access();
   if(!s)return null;
   const sid=s.sid;
   let role;
   try{role=await verifyRole(s)}
   catch(e){if(e.status!==401)throw e;s=await access(sid,true);if(!s)return null;role=await verifyRole(s)}
   // If the role does not match this page, leave the existing login intact.
   if(expectedRole&&role!==expectedRole)return null;
   const latest=readStored();if(!latest||latest.sid!==sid||expired(latest))return null;
   session={...latest,role};return session;
 }
 function logout(){
   generation++;const old=session||readStored();writeStored(null);
   void revoke(old);
 }
 async function rest(path,opt={},authenticated=false){
   if(!authenticated)return request('/rest/v1/'+path,opt,null);
   if(!session)throw Error('请先登录。');
   const sid=session.sid;
   let s=await access(sid);
   if(!s)throw Error('登录已过期，请重新登录。');
   try{return await request('/rest/v1/'+path,opt,s.token)}
   catch(e){
     if(e.status!==401)throw e;
     s=await access(sid,true);if(!s)throw Error('登录已过期，请重新登录。');
     return request('/rest/v1/'+path,opt,s.token);
   }
 }
 // Private photo operations use the same refreshable, allowlisted session as diary.
 async function media(operation,path,file=null){
   if(!session)throw Error('请先登录。');
   if(!/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(path))throw Error('图片路径无效。');
   const sid=session.sid,bucket='dear-wency-media',obj=path.split('/').map(encodeURIComponent).join('/');
   async function run(s){
     const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),40000);
     const h={apikey:key,Authorization:'Bearer '+s.token};
     let endpoint='/storage/v1/object/'+bucket+'/'+obj, method='GET',body;
     if(operation==='download')endpoint='/storage/v1/object/authenticated/'+bucket+'/'+obj;
     else if(operation==='upload'){method='POST';body=file;h['Content-Type']=file.type;h['x-upsert']='false'}
     else if(operation==='delete'){method='DELETE';endpoint='/storage/v1/object/'+bucket;h['Content-Type']='application/json';body=JSON.stringify({prefixes:[path]})}
     else throw Error('无效图片操作。');
     try{
       const r=await fetch(base+endpoint,{method,body,headers:h,cache:'no-store',signal:ctrl.signal});
       if(!r.ok){const e=Error('图片操作失败 ('+r.status+')');e.status=r.status;throw e}
       return operation==='download'?await r.blob():null;
     }catch(e){if(e.name==='AbortError')throw Error('图片请求超时，请稍后重试。');throw e}finally{clearTimeout(timer)}
   }
   let s=await access(sid);if(!s)throw Error('登录已过期，请重新登录。');
   try{return await run(s)}catch(e){if(e.status!==401)throw e;s=await access(sid,true);if(!s)throw Error('登录已过期，请重新登录。');return run(s)}
 }
 function active(){const s=readStored();return !!session&&!!s&&session.sid===s.sid&&!expired(s)}
 return {ready,login,restore,logout,rest,media,active,session:()=>session,canRemember:()=>storageOK};
})();
