(() => {
'use strict';
const $=id=>document.getElementById(id);
const $all=(s,parent=document)=>Array.from(parent.querySelectorAll(s));
const tabs=['pet','garden','home','mail','life','album'];
const plants={
 melaleuca:{name:'白千层',icon:'🤍',meaning:'温柔守护，自在生长'},
 senna:{name:'黄槐决明',icon:'🌼',meaning:'把阳光和好心情送给你'},
 tabebuia:{name:'紫花风铃木',icon:'🪻',meaning:'期待重逢，珍惜相遇'},
 mussaenda:{name:'粉纸扇',icon:'🌸',meaning:'柔软而明亮的日子'},
 jasmine:{name:'茉莉花',icon:'💮',meaning:'清雅、温柔与思念'},
 memory:{name:'纪念花',icon:'🌷',meaning:'3.0 留下的第一批花'}
};
const decor={
 bench:{name:'庭院长椅',icon:'🪑',price:35,area:'yard'},lamp:{name:'暖光路灯',icon:'🏮',price:25,area:'yard'},
 fountain:{name:'小喷泉',icon:'⛲',price:70,area:'yard'},jasminepot:{name:'茉莉盆栽',icon:'🪴',price:30,area:'yard'},
 rug:{name:'柔软地毯',icon:'🟫',price:30,area:'room'},sofa:{name:'双人沙发',icon:'🛋️',price:65,area:'room'},
 bookshelf:{name:'小书柜',icon:'📚',price:45,area:'room'},catbed:{name:'豆豆的猫窝',icon:'🧺',price:40,area:'room'}
};
const mailKinds={letter:'信件',gift:'定时礼物',capsule:'时光胶囊',heart:'想你'};
const listConfig={archive:{table:'dw4_flower_archive',order:'archived_at.desc,id.desc'},mail:{table:'dw4_mail',order:'created_at.desc,id.desc'},date:{table:'dw4_dates',order:'target_date.asc,id.asc'},wish:{table:'dw4_wishes',order:'done.asc,created_at.desc,id.desc'},memory:{table:'dw4_memories',order:'memory_date.desc,created_at.desc,id.desc'}};
const pageSize=30,pages={archive:0,mail:0,date:0,wish:0,memory:0},lists={};
let current='pet',world=null,garden=null,customSeeds=[],role=null,uid=null,busy=false,selectedPlot=0,selectedSlot=0,objectUrls=[],version=0,mediaPending=0,authEpoch=0;
function el(tag,cls='',txt=''){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=='')n.textContent=txt;return n}
function button(txt,fn,cls=''){const n=el('button',cls,txt);n.type='button';n.addEventListener('click',fn);return n}
function clear(id){const n=$(id);n.replaceChildren();return n}
function empty(n,t){n.append(el('p','empty',t))}
function speciesInfo(key){return plants[key]||(typeof key==='string'&&key.startsWith('custom:')?{name:key.slice(7),icon:'🌺',meaning:'我们在现实中遇见过的花'}:plants.memory)}
function name(r){return r==='wency'?'Wency':r==='shawn'?'Shawn':'成员'}
function other(){return role==='shawn'?'Wency':'Shawn'}
function beijingNow(){return new Date(Date.now()+8*3600000).toISOString()}
function today(){return beijingNow().slice(0,10)}
function bj(t){if(!t)return '';const d=new Date(t);return isNaN(d)?'':new Date(+d+8*3600000).toISOString().replace('T',' ').slice(0,16)}
function dayDiff(date){return Math.round((Date.parse(date+'T00:00:00Z')-Date.parse(today()+'T00:00:00Z'))/86400000)}
function dateText(d){const diff=dayDiff(d);return diff===0?'就是今天 ♡':diff>0?'还有 '+diff+' 天':'已经过去 '+(-diff)+' 天'}
function isFuture(t){return Date.parse(t)>Date.now()}
function status(msg='',bad=false){const n=$('status');n.hidden=!msg;n.textContent=msg;n.classList.toggle('bad',bad)}
function loginStatus(msg='',bad=false){$('login-status').textContent=msg;$('login-status').classList.toggle('bad',bad)}
function json(method,data){return {method,headers:{Prefer:'return=minimal'},...(data===undefined?{}:{body:JSON.stringify(data)})}}
const rest=(path,opt={})=>DW.rest(path,opt,true);
const rpc=(key,args={})=>rest('rpc/'+key,{method:'POST',body:JSON.stringify(args)});
function assertSession(epoch=authEpoch){if(epoch!==authEpoch||!uid||!DW.active())throw Error('登录已改变，请重新登录。')}
function revokeUrls(){objectUrls.forEach(x=>URL.revokeObjectURL(x));objectUrls=[];version++;$all('.photo-dialog').forEach(d=>d.remove())}
function setBusy(value){busy=value;$('app').setAttribute('aria-busy',String(value));$('refresh').disabled=value}
async function work(fn){if(busy||!uid||mediaPending)return;setBusy(true);status('同步中…');try{assertSession();const msg=await fn();assertSession();status(typeof msg==='string'?msg:'已同步 ♡')}catch(e){status(e.message||'操作失败，请重试。',true);if(!DW.active())exitLocal('登录已失效，请重新登录。',false)}finally{setBusy(false);updateDisabled()}}
function updateDisabled(){
 if(!world)return;
 $('green-plant').disabled=busy||!world.greenhouse?.[selectedPlot]||world.greenhouse[selectedPlot].stage!==0;
 $('green-water').disabled=busy||!world.greenhouse?.[selectedPlot]||world.greenhouse[selectedPlot].stage<1||world.greenhouse[selectedPlot].stage>6;
 $('green-archive').disabled=busy||world.greenhouse?.[selectedPlot]?.stage!==7;
 $('expand').disabled=busy||world.greenhouseLevel>=2;
 $('unlock-home').disabled=busy||world.home;
}
function exitLocal(msg='',callLogout=true){authEpoch++;if(callLogout)DW.logout();uid=null;role=null;world=null;garden=null;customSeeds=[];revokeUrls();Object.keys(lists).forEach(k=>delete lists[k]);Object.keys(pages).forEach(k=>pages[k]=0);$('app').hidden=true;$('login-box').hidden=false;$('logout').hidden=true;$('password').value='';['mail-list','locked-mail','wish-list','date-list','memory-list','archive-list','main-archive','next-date','inventory','shop','yard-slots','room-slots','green-plots','pet-last','species-list','green-seed','green-selection'].forEach(clear);['mail-form','wish-form','date-form','memory-form'].forEach(id=>$(id).reset());setDefaults();loginStatus(msg,true)}
function weatherArt(){
 const now=beijingNow(),month=Number(now.slice(5,7)),hour=Number(now.slice(11,13)),night=hour<6||hour>=18;
 const season=month>=3&&month<=5?'春日':month>=6&&month<=8?'夏日':month>=9&&month<=11?'秋日':'冬日';
 $('cover').classList.toggle('night',night);$('yard-scene').classList.toggle('night',night);document.body.dataset.season=month>=3&&month<=5?'spring':month>=6&&month<=8?'summer':month>=9&&month<=11?'autumn':'winter';
 $('season').textContent=season+' · '+(night?'月光亮起来了，豆豆在等你。':'今天也把日子慢慢种成花。');
}
function resetMail(){ $('mail-time').value=beijingNow().slice(0,16);$('mail-time-label').hidden=$('mail-kind').value==='letter';$('mail-time').required=$('mail-kind').value!=='letter' }
function resetMemory(){ $('memory-date').value=today();$('flower-label').hidden=$('memory-type').value!=='flower';$('flower-name').required=$('memory-type').value==='flower' }
function setDefaults(){resetMail();resetMemory();$('date-value').value=today()}
function tabFromHash(){const h=location.hash.slice(1);return tabs.includes(h)?h:'pet'}
function navigate(tab,scroll=true){
 if(!tabs.includes(tab))return;
 if(!uid){location.hash=tab;return}
 if(busy||mediaPending)return;
 if(current==='album'&&tab!=='album')revokeUrls();
 current=tab;if(location.hash!=='#'+tab)history.replaceState(null,'','#'+tab);
 tabs.forEach(t=>$(t).hidden=t!==tab);
 $all('#nav [data-tab]').forEach(b=>{if(b.dataset.tab===tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
 if(scroll)window.scrollTo({top:0,behavior:'auto'});
 work(async()=>{await loadWorld();await loadTab();return '已同步 ♡'});
}
async function enter(s){
 authEpoch++;uid=s.user.id;role=s.role;current=tabFromHash();$('who').textContent=name(role)+'，欢迎回家';$('logout').hidden=false;$('login-box').hidden=true;$('app').hidden=false;weatherArt();navigate(current,false)
}
async function loadWorld(action_name='read',item='',slot=null){
 const epoch=authEpoch;
 const r=await rpc('dw4_world_action',{action_name,item,slot});assertSession(epoch);
 if(!r?.state||!r?.garden)throw Error('4.0 尚未初始化，请先运行升级 SQL。');
 world=r.state;garden=r.garden;customSeeds=Array.isArray(r.customSeeds)?r.customSeeds:[];renderSpecies();renderWorld();
 return [r.message||'',r.bonus?'主花园成长奖励 +'+r.bonus+' 币':''].filter(Boolean).join(' · ')
}
async function loadList(key){
 const epoch=authEpoch,cfg=listConfig[key],offset=pages[key]*pageSize;
 let filter='';
 if(key==='memory'&&$('album-filter').value!=='all')filter='&category=eq.'+encodeURIComponent($('album-filter').value);
 const rows=await rest(cfg.table+'?select=*&order='+cfg.order+'&limit='+(pageSize+1)+'&offset='+offset+filter);
 assertSession(epoch);
 if(!Array.isArray(rows))throw Error('数据格式异常');
 if(!rows.length&&pages[key]>0){pages[key]--;return loadList(key)}
 lists[key]={rows:rows.slice(0,pageSize),more:rows.length>pageSize};renderList(key)
}
async function loadNext(){
 const epoch=authEpoch;
 const rows=await rest('dw4_dates?select=title,target_date&target_date=gte.'+today()+'&order=target_date.asc&limit=1');
 assertSession(epoch);const n=clear('next-date'),r=rows?.[0];
 if(!r){empty(n,'还没有约定日期。一起挑一个期待的日子吧！');return}
 n.append(el('h3','',r.title));const b=el('div','bigday',String(dayDiff(r.target_date)));b.append(el('span','', '天'));n.append(b,el('p','muted small',r.target_date+' · '+dateText(r.target_date)));
}
async function loadLocked(){
 const epoch=authEpoch,rows=await rpc('dw4_locked_mail');assertSession(epoch);const n=clear('locked-mail');
 if(!rows?.length){empty(n,'暂时没有等待开启的惊喜。');return}
 rows.forEach(r=>{const card=el('div','entry');card.append(el('h3','','🔒 '+(mailKinds[r.kind]||'惊喜')),el('p','muted small','开启：'+bj(r.opens_at)+'（北京时间）'));n.append(card)})
}
async function loadTab(){
 if(current==='pet')await loadNext();
 else if(current==='garden')await loadList('archive');
 else if(current==='mail'){await loadLocked();await loadList('mail')}
 else if(current==='life'){await loadList('date');await loadList('wish')}
 else if(current==='album')await loadList('memory');
}
function pageControls(key){
 const n=clear(key+'-pages'),x=lists[key];if(!x||(!x.more&&!pages[key]))return;
 const prev=button('‹ 上一页',()=>work(async()=>{pages[key]--;await loadList(key)}));prev.disabled=pages[key]===0;
 const next=button('下一页 ›',()=>work(async()=>{pages[key]++;await loadList(key)}));next.disabled=!x.more;
 n.append(prev,el('span','',String(pages[key]+1)),next)
}
function renderWorld(){
 if(!world||!garden)return;
 $('coins').textContent=world.coins;const level=Math.floor(world.bond/10)+1;
 $('pet-level').textContent='Lv.'+level+' · 亲密度 '+world.bond;
 $('bond-bar').style.width=(world.bond%10*10)+'%';
 const verbs={feed:'喂了零食',pet:'摸了摸豆豆',play:'陪豆豆玩'};
 $('pet-last').textContent=world.lastPetBy?'最近：'+world.lastPetBy+' '+(verbs[world.lastPet]||'来过'):'豆豆刚刚搬进新家，来陪它玩吧。';
 $all('#pet-actions button').forEach(b=>{const got=world.petToday.includes(role+':'+b.dataset.action);b.querySelector('small').textContent=got?'今日已奖励':'亲密度 +1 · 5 币'});
 $('main-count').textContent=garden.beds.filter(v=>Number(v)>0).length;
 $('green-count').textContent=world.greenhouse.length;
 renderMainArchive();renderGreen();renderHome();updateDisabled()
}
function renderMainArchive(){
 const n=clear('main-archive');let count=0;
 garden.beds.forEach((stage,i)=>{if(Number(stage)!==7)return;count++;const sp=speciesInfo(garden.species[i]),card=el('div','entry row'),a=el('div');a.append(el('h3','',sp.icon+' '+sp.name+' · '+(i+1)+'号花圃'),el('div','meta',(garden.owners[i]||'共同种植')));card.append(a,button('收藏 +8 币',()=>{if(!confirm('把这株盛开的花永久收藏，并清空此花圃继续种植？'))return;work(async()=>{const m=await loadWorld('garden_archive','',i);await loadList('archive');return m})},'quiet'));n.append(card)});
 if(!count)empty(n,'还没有盛开的花可以收藏，等它们慢慢长大。')
}
function growthIcon(p){return p.stage===0?'＋':p.stage<=2?'🌱':p.stage<=4?'🌿':p.stage<=6?'🪴':speciesInfo(p.species).icon}
function renderGreen(){
 const gh=world.greenhouse,lev=world.greenhouseLevel;
 $('green-info').textContent=lev?'已扩建 '+lev+'/2 · '+gh.length+' 块地 · 今天已种 '+world.greenPlanted+'/2':'第一次扩建获得 12 块新的花圃';
 $('expand').textContent=lev===0?'建造 · 100 币':lev===1?'扩建 · 180 币':'已满级';
 $('green-empty').hidden=gh.length>0;$('green-controls').hidden=!gh.length;
 if(selectedPlot>=gh.length)selectedPlot=0;
 const n=clear('green-plots');
 gh.forEach((p,i)=>{const b=button('',()=>{selectedPlot=i;renderGreen();updateDisabled()},'plot'+(i===selectedPlot?' selected':''));b.append(el('span','plant',growthIcon(p)),el('span','number','G'+(i+1)+(p.stage?' · '+p.stage+'/7':'')));b.setAttribute('aria-label','温室 '+(i+1)+' 号 '+(p.stage?speciesInfo(p.species).name+' '+p.stage+'级':'空地'));b.setAttribute('aria-pressed',String(i===selectedPlot));n.append(b)});
 if(gh.length){const p=gh[selectedPlot];$('green-selection').textContent='G'+(selectedPlot+1)+' · '+(p.stage?speciesInfo(p.species).name+' · '+p.stage+'/7 · '+p.owner+(p.watered===today()?' · 今日已照顾':''):'空地，可播种')}
}
function renderHome(){
 $('unlock-home').textContent=world.home?'已建成 ♡':'建造 · 150 币';
 $('home-locked').hidden=world.home;$('room-scene').hidden=!world.home;
 if(!world.home&&selectedSlot>=4)selectedSlot=0;
 function area(id,start){const n=clear(id);for(let i=start;i<start+4;i++){const d=decor[world.decor[String(i)]],b=button('',()=>{selectedSlot=i;renderHome()},'scene-slot'+(selectedSlot===i?' selected':''));b.append(el('b','',d?d.icon:'＋'),el('small','',d?d.name:'位置 '+(i%4+1)));b.setAttribute('aria-pressed',String(selectedSlot===i));n.append(b)}}
 area('yard-slots',0);area('room-slots',4);
 $('slot-label').textContent=(selectedSlot<4?'庭院':'小家')+'位置 '+(selectedSlot%4+1);
 const inv=clear('inventory'),shop=clear('shop');
 Object.entries(decor).forEach(([key,d])=>{
  const owned=world.inventory.includes(key),loc=Object.keys(world.decor).find(s=>world.decor[s]===key);
  if(owned){const a=el('div','shop-item');a.append(el('b','',d.icon),el('strong','',d.name),el('small','',loc!==undefined?'已摆放于'+(Number(loc)<4?'庭院':'小家'):'在仓库'));
   const b=button('摆放到所选位置',()=>work(()=>loadWorld('place',key,selectedSlot)));b.disabled=(selectedSlot<4?'yard':'room')!==d.area;a.append(b);inv.append(a)}
  const a=el('div','shop-item');a.append(el('b','',d.icon),el('strong','',d.name),el('small','',d.area==='yard'?'庭院装饰':'室内装饰'));
  const b=button(owned?'已拥有':d.price+' 币 · 购买',()=>work(()=>loadWorld('buy',key)));b.disabled=owned;a.append(b);shop.append(a)
 });
 if(!inv.children.length)empty(inv,'仓库空空，去装饰店看看吧。');
 $('remove-decor').disabled=!world.decor[String(selectedSlot)]
}
function renderSpecies(){
 const previous=$('green-seed').value,n=clear('species-list'),s=clear('green-seed');
 const baseNames=new Set(Object.values(plants).map(p=>p.name));
 const all=[...Object.entries(plants),...customSeeds.filter(v=>typeof v==='string'&&!baseNames.has(v)).map(v=>['custom:'+v,speciesInfo('custom:'+v)])];
 all.forEach(([key,p])=>{const a=el('div','species'),txt=el('div');txt.append(el('strong','',p.name),el('small','',p.meaning));a.append(el('i','',p.icon),txt);n.append(a);if(key!=='memory'){const o=el('option','',p.name);o.value=key;s.append(o)}});
 s.value=all.some(([k])=>k===previous&&k!=='memory')?previous:'jasmine';
}
function itemCard(title,meta,body=''){const a=el('article','entry');a.append(el('h3','',title));if(body)a.append(el('p','body',body));if(meta)a.append(el('p','meta',meta));return a}
function ownDelete(a,table,row,key,label='删除'){
 if(row.author!==uid)return;
 a.append(button(label,()=>{if(!confirm('确定删除这条记录？'))return;work(async()=>{
  await rest(table+'?id=eq.'+encodeURIComponent(row.id),json('DELETE'));
  let message='已删除';
  if(table==='dw4_memories'&&row.media_path){try{await DW.media('delete',row.media_path)}catch{message='记录已删除，但图片清理失败，请稍后在 Supabase Storage 清理。'}}
  await loadList(key);return message
 })},'quiet'))
}
function renderList(key){
 const rows=lists[key].rows,n=clear(key+'-list');
 if(key==='memory')revokeUrls();
 if(key==='archive')$('archive-count').textContent=rows.length+(lists[key].more?'+':'');
 if(!rows.length)empty(n,({archive:'还没有收藏的花。',mail:'信箱还没有来往信件。',date:'还没有添加重要日期。',wish:'还没有心愿，写下第一件想一起做的事吧。',memory:'还没有照片或花朵记录。'})[key]);
 rows.forEach(r=>{
   if(key==='archive'){const sp=speciesInfo(r.species);n.append(itemCard(sp.icon+' '+sp.name,(r.area==='garden'?'主花园':'温室')+' · '+r.plot+'号 · 收藏于 '+bj(r.archived_at),(r.planted_by||'共同')+' 种植 · '+r.archived_by+' 收藏'));return}
   if(key==='mail'){
    const a=itemCard((r.author===uid?'寄出 · ':'收到 · ')+(mailKinds[r.kind]||'信件')+'：'+r.title,name(r.author_role)+' · '+bj(r.created_at)+(isFuture(r.opens_at)?' · 等待 '+bj(r.opens_at)+' 开启':''),r.body);n.append(a);return
   }
   if(key==='date'){const a=itemCard(r.title,r.target_date+' · '+name(r.author_role),dateText(r.target_date));ownDelete(a,'dw4_dates',r,key);n.append(a);return}
   if(key==='wish'){
    const a=el('article','entry'),row=el('div','wish-row'+(r.done?' done':'')),cb=el('input'),desc=el('div');cb.type='checkbox';cb.checked=r.done;cb.setAttribute('aria-label','完成心愿 '+r.title);
    cb.addEventListener('change',()=>{const next=cb.checked;cb.checked=r.done;work(async()=>{await rest('dw4_wishes?id=eq.'+encodeURIComponent(r.id),json('PATCH',{done:next}));await loadList('wish');return next?'一起实现了一个心愿 ♡':'已恢复为未完成'})});
    desc.append(el('h3','',r.title));if(r.note)desc.append(el('p','body',r.note));desc.append(el('p','meta',name(r.author_role)+' · '+bj(r.created_at).slice(0,10)));row.append(cb,desc);a.append(row);ownDelete(a,'dw4_wishes',r,key);n.append(a);return
   }
   if(key==='memory'){
    const a=el('article','entry');
    if(r.media_path){
      const b=button('查看照片',()=>loadPhoto(b,r),'memory-load');a.append(b)
    }else a.append(el('div','memory-load',r.category==='flower'?'🌸 花朵记录':'♡ 文字回忆'));
    a.append(el('h3','',r.title));if(r.category==='flower')a.append(el('p','meta','花名：'+r.flower_name));if(r.note)a.append(el('p','body',r.note));a.append(el('p','meta',r.memory_date+' · '+name(r.author_role)));ownDelete(a,'dw4_memories',r,key);n.append(a)
   }
 });pageControls(key)
}
async function loadPhoto(b,r){
 if(busy||!uid||mediaPending)return;
 const epoch=authEpoch,v=version;mediaPending++;b.disabled=true;b.textContent='加载中…';
 try{
  const f=await DW.media('download',r.media_path);assertSession(epoch);if(v!==version||!b.isConnected)return;
  if(!['image/jpeg','image/png','image/webp'].includes(f.type.split(';')[0]))throw Error('不支持的图片类型。');
  const u=URL.createObjectURL(f);objectUrls.push(u);const i=el('img','memory-photo');i.src=u;i.alt=r.title;
  const open=button('',()=>{if(!DW.active())return;const dialog=el('dialog','photo-dialog'),image=el('img');image.src=u;image.alt=r.title;image.style.maxWidth='100%';image.style.maxHeight='75vh';dialog.append(image,button('关闭',()=>dialog.close(),'wide'));document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove());if(typeof dialog.showModal==='function')dialog.showModal();else{dialog.setAttribute('open','');dialog.style.position='fixed';dialog.style.inset='5%';dialog.style.zIndex='100';dialog.querySelector('button').onclick=()=>dialog.remove()}});open.style.cssText='display:block;width:100%;border:0;padding:0;background:none;min-height:0';open.setAttribute('aria-label','放大照片 '+r.title);open.append(i);b.replaceWith(open)
 }catch(e){if(b.isConnected){b.disabled=false;b.textContent='加载失败 · 重试';status(e.message,true)}}finally{mediaPending--}
}
function textValue(id){return $(id).value.trim()}
function dateValid(v){return /^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))}
function validRequired(txt,msg){if(!txt)throw Error(msg);return txt}
function uuid(){if(crypto.randomUUID)return crypto.randomUUID();const a=crypto.getRandomValues(new Uint8Array(16));a[6]=(a[6]&15)|64;a[8]=(a[8]&63)|128;const h=[...a].map(x=>x.toString(16).padStart(2,'0')).join('');return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20)}
function listen(id,fn){$(id).addEventListener('click',fn)}
function submit(id,fn){$(id).addEventListener('submit',e=>{e.preventDefault();work(fn)})}
$('login-form').addEventListener('submit',async e=>{
 e.preventDefault();const b=$('login-form').querySelector('button');if(b.disabled)return;b.disabled=true;loginStatus('正在登录…');
 try{const s=await DW.login(textValue('email'),$('password').value);$('password').value='';loginStatus();await enter(s)}catch(e){loginStatus(e.message,true)}finally{b.disabled=false}
});
listen('logout',()=>{if(!busy&&!mediaPending)exitLocal('已退出小世界。')});
listen('refresh',()=>work(async()=>{const m=await loadWorld();await loadTab();return m||'已同步 ♡'}));
$all('[data-tab]').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.tab)));
$all('[data-goto]').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.goto)));
window.addEventListener('hashchange',()=>{if(tabFromHash()!==current)navigate(tabFromHash(),false)});
window.addEventListener('storage',()=>{if(uid&&!DW.active())exitLocal('另一页面已退出或更换账号。',false)});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){weatherArt();if(uid&&!DW.active())exitLocal('登录已过期，请重新登录。',false)}});
function petAction(action){work(async()=>{const m=await loadWorld(action);const c=$('cat-touch');c.classList.remove('bounce');void c.offsetWidth;c.classList.add('bounce');return m})}
$all('#pet-actions button').forEach(b=>b.addEventListener('click',()=>petAction(b.dataset.action)));
listen('cat-touch',()=>petAction('pet'));
listen('expand',()=>{if(world&&world.greenhouseLevel<2&&confirm('用 '+(world.greenhouseLevel?180:100)+' 花园币扩建 12 块温室花圃？'))work(()=>loadWorld('expand'))});
listen('green-plant',()=>work(()=>loadWorld('green_plant',$('green-seed').value,selectedPlot)));
listen('green-water',()=>work(()=>loadWorld('green_water','',selectedPlot)));
listen('green-archive',()=>{if(confirm('永久收藏这株花并空出温室花圃？'))work(async()=>{const m=await loadWorld('green_archive','',selectedPlot);await loadList('archive');return m})});
listen('unlock-home',()=>{if(confirm('一起使用 150 花园币建造小家？'))work(()=>loadWorld('home'))});
listen('remove-decor',()=>work(()=>loadWorld('remove','',selectedSlot)));
$('mail-kind').addEventListener('change',()=>{$('mail-time-label').hidden=$('mail-kind').value==='letter';$('mail-time').required=$('mail-kind').value!=='letter'});
submit('mail-form',async()=>{
 const kind=$('mail-kind').value,title=validRequired(textValue('mail-title'),'请填写标题。'),body=validRequired(textValue('mail-body'),'写点想说的话吧。');
 const data={kind,title,body};if(kind!=='letter'){
   const t=new Date($('mail-time').value+':00+08:00');if(!Number.isFinite(+t)||+t<=Date.now())throw Error('请选择未来的北京时间。');data.opens_at=t.toISOString()
 }
 await rest('dw4_mail',json('POST',data));$('mail-form').reset();resetMail();pages.mail=0;await loadLocked();await loadList('mail');return '已经寄给 '+other()+' ♡';
});
listen('send-heart',()=>{if(confirm('给 '+other()+' 送一个“想你”吗？'))work(async()=>{await rest('dw4_mail',json('POST',{kind:'heart',title:'想你啦 ♡',body:'今天也想把一点点开心分享给你。'}));pages.mail=0;await loadList('mail');return '想你已送出 ♡'})});
submit('date-form',async()=>{const title=validRequired(textValue('date-title'),'请输入日期名称。'),target_date=$('date-value').value;if(!dateValid(target_date))throw Error('请选择有效日期。');await rest('dw4_dates',json('POST',{title,target_date}));$('date-form').reset();$('date-value').value=today();pages.date=0;await loadList('date');return '重要日期已保存 ♡'});
submit('wish-form',async()=>{await rest('dw4_wishes',json('POST',{title:validRequired(textValue('wish-title'),'写下一个心愿吧。'),note:textValue('wish-note')}));$('wish-form').reset();pages.wish=0;await loadList('wish');return '已经收藏这个心愿 ♡'});
$('memory-type').addEventListener('change',()=>{$('flower-label').hidden=$('memory-type').value!=='flower';$('flower-name').required=$('memory-type').value==='flower'});
$('album-filter').addEventListener('change',()=>{pages.memory=0;work(()=>loadList('memory'))});
submit('memory-form',async()=>{
 const category=$('memory-type').value,title=validRequired(textValue('memory-title'),'请填写标题。'),flower_name=category==='flower'?validRequired(textValue('flower-name'),'请填写花名。'):'',note=textValue('memory-note'),memory_date=$('memory-date').value;
 if(!dateValid(memory_date))throw Error('请选择有效日期。');
 const f=$('memory-file').files[0];let media_path=null;
 if(f){const suffix={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[f.type];if(!suffix||f.size>5242880||f.size===0)throw Error('请选择 5 MB 以内的 JPG、PNG 或 WebP 图片。');media_path=uid+'/'+uuid()+'.'+suffix;await DW.media('upload',media_path,f);assertSession()}
 try{await rest('dw4_memories',json('POST',{category,title,flower_name,note,memory_date,media_path}))}
 catch(e){if(media_path){let found;try{found=await rest('dw4_memories?select=id&media_path=eq.'+encodeURIComponent(media_path))}catch{}if(Array.isArray(found)&&found.length===0){try{await DW.media('delete',media_path)}catch{}}else if(Array.isArray(found)&&found.length){$('memory-form').reset();resetMemory();pages.memory=0;await loadList('memory');return '回忆已保存 ♡'}}throw e}
 $('memory-form').reset();resetMemory();$('album-filter').value='all';pages.memory=0;await loadList('memory');return '回忆已保存 ♡';
});
renderSpecies();setDefaults();weatherArt();
(async()=>{try{if(!DW.ready()){loginStatus('云端尚未配置，请保留原 config.js。',true);return}const s=await DW.restore();if(s)await enter(s)}catch(e){loginStatus(e.message,true)}})();
})();
