'use strict';
const $=id=>document.getElementById(id);
const MOODS={sunny:['☀️','开心'],happy:['🌷','幸福'],calm:['☁️','平静'],sad:['🌧️','低落'],tired:['🌙','疲惫']};
const asDate=(y,m,d)=>[y,String(m).padStart(2,'0'),String(d).padStart(2,'0')].join('-');
function chinaToday(){const p=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const get=t=>p.find(x=>x.type===t).value;return get('year')+'-'+get('month')+'-'+get('day')}
let privatePhrase=null;
let selected=chinaToday(), month=selected.slice(0,7), entries=[], currentRole=null, userId=null, mood='calm', dirty=false,busy=false,loadNumber=0,loaded=false;
const utf8=new TextEncoder(), decoder=new TextDecoder();
const bytesTo64=b=>btoa(Array.from(new Uint8Array(b),n=>String.fromCharCode(n)).join(''));
const from64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function deriveKey(phrase,salt){
 if(!window.crypto?.subtle)throw Error('当前浏览器不支持安全加密，请使用 HTTPS 下的现代浏览器。');
 const key=await crypto.subtle.importKey('raw',utf8.encode(phrase),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},key,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function encryptPrivate(data,date,phrase){const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),key=await deriveKey(phrase,salt);const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:utf8.encode('DearWency:diary:v1:'+date)},key,utf8.encode(JSON.stringify(data)));return {v:1,salt:bytesTo64(salt),iv:bytesTo64(iv),ct:bytesTo64(ct)}}
async function decryptPrivate(row,phrase){const p=row.encrypted_payload;if(!p||p.v!==1)throw Error('未知加密格式');const key=await deriveKey(phrase,from64(p.salt));const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:from64(p.iv),additionalData:utf8.encode('DearWency:diary:v1:'+row.diary_date)},key,from64(p.ct));return JSON.parse(decoder.decode(plain))}
function show(el,v){$(el).classList.toggle('hide',!v)}
function status(id,t){$(id).textContent=t}
function currentVisibility(){return document.querySelector('input[name=visibility]:checked').value}
function setMood(value){mood=MOODS[value]?value:'calm';document.querySelectorAll('#moods button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mood===mood)))}
Object.entries(MOODS).forEach(([k,[e,l]])=>{const b=document.createElement('button');b.type='button';b.dataset.mood=k;b.innerHTML='<b>'+e+'</b>'+l;b.onclick=()=>{dirty=true;setMood(k)};$('moods').append(b)});
function setBusy(v){busy=v;['save','delete','prev','next','todayBtn','jump','title','body'].forEach(id=>$(id).disabled=v);document.querySelectorAll('.day,.history-item,#moods button,input[name=visibility]').forEach(b=>b.disabled=v)}
function permitLeave(){return !dirty||confirm('当前日记还有未保存的修改，确定离开吗？')}
function nextMonth(y,m){const d=new Date(Date.UTC(y,m,1));return asDate(d.getUTCFullYear(),d.getUTCMonth()+1,1)}
function renderCalendar(){
 const [y,m]=month.split('-').map(Number),first=new Date(Date.UTC(y,m-1,1)).getUTCDay(),length=new Date(Date.UTC(y,m,0)).getUTCDate(),box=$('calendar');box.replaceChildren();status('month',y+' 年 '+m+' 月');
 ['日','一','二','三','四','五','六'].forEach(t=>{const el=document.createElement('div');el.className='weekday';el.textContent=t;box.append(el)});
 for(let i=0;i<first;i++)box.append(document.createElement('div'));
 const map=new Map(entries.map(x=>[x.diary_date,x]));
 for(let d=1;d<=length;d++){const date=asDate(y,m,d),entry=map.get(date),b=document.createElement('button');b.className='day'+(entry?' has':'')+(date===selected?' sel':'')+(date===chinaToday()?' today':'');b.textContent=d;b.disabled=busy;b.setAttribute('aria-label',date+(entry?' 有日记':''));if(entry){const small=document.createElement('small');small.textContent=entry.visibility==='private'?'🔒':(MOODS[entry.mood]?.[0]||'•');b.append(small)}b.onclick=()=>choose(date);box.append(b)}
 $('jump').value=selected;
 status('recordCount',loaded?(currentRole==='wency'?'本月 '+entries.length+' 篇':'本月共享 '+entries.length+' 篇'):'');
}
function renderHistory(){
 const root=$('history');root.replaceChildren();status('historyCount',loaded?entries.length+' 篇':'');
 if(!loaded||!entries.length){const p=document.createElement('p');p.className='small';p.textContent=loaded?(currentRole==='shawn'?'本月还没有分享给你的日记。':'本月的故事，等你慢慢写下。'):'暂未获取日记。';root.append(p);return}
 entries.forEach(x=>{const b=document.createElement('button');b.className='history-item';b.disabled=busy;const info=document.createElement('span');info.textContent=(x.visibility==='private'?'🔒':(MOODS[x.mood]?.[0]||''))+' '+x.diary_date.slice(5)+' · '+(x.visibility==='private'?'私人日记':x.title||x.body.slice(0,22));const badge=document.createElement('small');badge.textContent=x.visibility==='shared'?'已分享':'私人';b.append(info,badge);b.onclick=()=>choose(x.diary_date);root.append(b)});
}
let editGeneration=0;
async function renderEntry(){
 const gen=++editGeneration;
 const x=entries.find(r=>r.diary_date===selected);const date=selected;
 show('editor',loaded&&currentRole==='wency');show('reader',loaded&&currentRole==='shawn');dirty=false;
 if(currentRole==='wency'){
   status('editDate',date);status('editState',x?'已记录':'未记录');$('title').value='';$('body').value='';show('delete',!!x);status('saveMsg','');
   document.querySelector('input[name=visibility][value="'+(x?.visibility==='shared'?'shared':'private')+'"]').checked=true;setMood('calm');status('charCount','0 / 10000');
   if(x?.visibility==='private'){
     if(!privatePhrase){show('editor',false);status('keyMsg','这一天有加密日记，请先输入口令解锁。');return}
     show('editor',false);
     try{const plain=await decryptPrivate(x,privatePhrase);if(gen!==editGeneration||date!==selected||currentRole!=='wency')return;show('editor',true);$('title').value=plain.title||'';$('body').value=plain.body;setMood(plain.mood);status('charCount',$('body').value.length+' / 10000');status('keyMsg','已解锁私人日记。')}
     catch(e){if(gen!==editGeneration)return;status('keyMsg','无法解密：请核对私人保护口令。内容未被改动。');return}
   }else{$('title').value=x?.title||'';$('body').value=x?.body||'';setMood(x?.mood||'calm');status('charCount',$('body').value.length+' / 10000')}
 }else{status('readDate',selected);status('readMood',x?(MOODS[x.mood]?.join(' ')||''):'暂无分享');status('readTitle',x?.title||'');status('readBody',x?x.body:'这一天没有分享给你的日记。')}
}
$('keyUnlock').onclick=async()=>{
 if(currentRole!=='wency'||busy)return;
 const phrase=$('privateKey').value;
 if(phrase.length<12){status('keyMsg','请输入至少 12 个字符的私人保护口令。');return}
 const wasDirty=dirty;
 privatePhrase=phrase;$('privateKey').value='';status('keyMsg','口令仅保留在当前页面，关闭页面后需重新输入。');
 // Avoid silently replacing a wrong phrase if any accessible encrypted entry exists.
 setBusy(true);try{const witness=await DW.rest('diary_entries?select=diary_date,encrypted_payload&visibility=eq.private&limit=1',{},true);if(witness?.length)await decryptPrivate(witness[0],phrase)}
 catch(e){privatePhrase=null;status('keyMsg','无法验证口令或网络异常，请核对后重试。');return}finally{setBusy(false)}
 if(!wasDirty)await renderEntry();
};
async function loadMonth(){
 const seq=++loadNumber;setBusy(true);loaded=false;entries=[];show('editor',false);show('reader',false);status('calMsg','正在读取云端日记…');renderCalendar();renderHistory();
 const [y,m]=month.split('-').map(Number);
 try{const rows=await DW.rest('diary_entries?select=id,diary_date,mood,title,body,visibility,encrypted_payload&diary_date=gte.'+month+'-01&diary_date=lt.'+nextMonth(y,m)+'&order=diary_date.desc',{},true);if(seq!==loadNumber||!currentRole)return;entries=rows||[];loaded=true;status('calMsg','');renderEntry()}
 catch(e){if(seq!==loadNumber)return;status('calMsg',e.message+' 请重新打开当月或登录重试。')}
 finally{if(seq===loadNumber){setBusy(false);renderCalendar();renderHistory()}}
}
function choose(date){
 if(busy||!date||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!permitLeave()){$('jump').value=selected;return}
 const changed=date.slice(0,7)!==month;selected=date;month=date.slice(0,7);if(changed||!loaded)loadMonth();else{renderCalendar();renderEntry()}
}
function shift(delta){const [y,m]=month.split('-').map(Number),d=new Date(Date.UTC(y,m-1+delta,1));choose(asDate(d.getUTCFullYear(),d.getUTCMonth()+1,1))}
$('prev').onclick=()=>shift(-1);$('next').onclick=()=>shift(1);$('todayBtn').onclick=()=>choose(chinaToday());$('jump').onchange=e=>choose(e.target.value);
['title','body'].forEach(id=>$(id).oninput=()=>{dirty=true;status('charCount',$('body').value.length+' / 10000')});document.querySelectorAll('input[name=visibility]').forEach(x=>x.onchange=()=>dirty=true);
async function openDiary(s){if(!['shawn','wency'].includes(s.role))throw Error('该账号没有日记权限');currentRole=s.role;userId=s.user.id;$('password').value='';show('loginCard',false);show('book',true);show('logout',true);show('keyCard',currentRole==='wency');status('roleLabel',currentRole==='wency'?'🔒 Wency 的日记本':'♡ Shawn · 共享日记');await loadMonth()}
$('loginForm').onsubmit=async e=>{e.preventDefault();$('login').disabled=true;status('loginMsg','正在验证身份…');try{const s=await DW.login($('email').value.trim(),$('password').value);await openDiary(s)}catch(e){status('loginMsg',e.message)}finally{$('login').disabled=false}};
$('logout').onclick=()=>{if(busy||!permitLeave())return;loadNumber++;editGeneration++;privatePhrase=null;$('privateKey').value='';status('keyMsg','');show('keyCard',false);DW.logout();currentRole=null;userId=null;entries=[];dirty=false;loaded=false;setBusy(false);$('title').value='';$('body').value='';$('password').value='';$('calendar').replaceChildren();$('history').replaceChildren();['readDate','readMood','readTitle','readBody','saveMsg','calMsg','loginMsg'].forEach(id=>status(id,''));show('book',false);show('logout',false);show('loginCard',true)};
$('save').onclick=async()=>{
 if(busy||!loaded||currentRole!=='wency')return;const body=$('body').value.trim();if(!body){status('saveMsg','先写一点今天的故事吧。');return}
 setBusy(true);status('saveMsg','正在保存…');const payload={owner_id:userId,diary_date:selected,mood,title:$('title').value.trim(),body,visibility:currentVisibility(),encrypted_payload:null,updated_at:new Date().toISOString()};
 try{if(payload.visibility==='private'){
    if(!privatePhrase)throw Error('请先设置或解锁私人保护口令。');
    payload.encrypted_payload=await encryptPrivate({mood:payload.mood,title:payload.title,body:payload.body},selected,privatePhrase);
    payload.mood='calm';payload.title='';payload.body='[encrypted]';
   }
   const rows=await DW.rest('diary_entries?on_conflict=owner_id,diary_date',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=representation'},body:JSON.stringify(payload)},true);if(!rows?.length)throw Error('未收到保存确认');entries=entries.filter(x=>x.diary_date!==selected).concat(rows[0]).sort((a,b)=>b.diary_date.localeCompare(a.diary_date));renderCalendar();renderHistory();await renderEntry();status('saveMsg','✓ 已保存到云端 · '+(rows[0].visibility==='private'?'仅 Wency 可见':'Shawn 可以阅读'))}
 catch(e){status('saveMsg','保存失败，内容仍在编辑框：'+e.message)}finally{setBusy(false)}
};
$('delete').onclick=async()=>{if(busy||!loaded||currentRole!=='wency')return;const x=entries.find(r=>r.diary_date===selected);if(!x||!confirm('确定删除这一天的日记？删除后无法恢复。'))return;setBusy(true);try{const rows=await DW.rest('diary_entries?id=eq.'+x.id,{method:'DELETE',headers:{Prefer:'return=representation'}},true);if(!rows?.length)throw Error('未收到删除确认');entries=entries.filter(r=>r.id!==x.id);renderCalendar();renderHistory();renderEntry();status('saveMsg','已删除。')}catch(e){status('saveMsg','删除失败：'+e.message)}finally{setBusy(false)}};
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
if(!DW.ready())status('loginMsg','尚未配置云端数据库。请先按照部署说明完成连接，日记不会写入本地或公开存储。');

if(DW.ready())(async()=>{$('login').disabled=true;status('loginMsg','正在恢复登录…');try{const s=await DW.restore();if(s)await openDiary(s);else status('loginMsg','在自己的设备登录后，最长 100 天无需重新输入账号密码。')}catch(e){status('loginMsg',e.message)}finally{$('login').disabled=false}})();

function checkRememberedSession(){if(currentRole&&!DW.active())location.reload()}
window.addEventListener('storage',checkRememberedSession);
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();else checkRememberedSession()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkRememberedSession()});
setInterval(checkRememberedSession,60000);
