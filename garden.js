'use strict';
const $=id=>document.getElementById(id);
const PIN='1206',N=36, kinds={melaleuca:'白千层',senna:'黄槐决明',tabebuia:'紫花风铃木',mussaenda:'粉纸扇',jasmine:'茉莉花',memory:'纪念花'};
const emoji={melaleuca:'🤍',senna:'🌼',tabebuia:'💜',mussaenda:'🌸',jasmine:'🌿',memory:'🌷'};
const stages=['空花圃','刚刚发芽','长出新叶','含苞待放','初次开花','花香满园','盛放中','成熟盛放'];
const notes=['愿你不必总是匆忙地赶往下一个目的地，也能安心享受此刻。认真生活很好，偶尔停下来看看风景，也很好。','生活不只有待办清单，还有晚风、花朵和慢慢吃完的一顿饭。','你不必时时刻刻都闪闪发光，安心做自己已经很好。','愿今天有一点好天气、一顿好吃的饭，和一个不被催促的夜晚。','希望你认真工作的同时，也一直记得好好照顾自己。'];
const surprises=[['🐾','豆豆的小心愿','今日宜：晒太阳、好好吃饭、做个快乐的小朋友。'],['☀️','晴天邮局','再忙也别忘了抬头看看天空。你值得拥有不赶时间的片刻。'],['🧸','休息提醒','喝点水，伸个懒腰，休息五分钟。'],['💌','Shawn 的小纸条','今天也有人惦记着你。']];
const localGet=k=>{try{return localStorage.getItem(k)}catch{return null}};
const localSet=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const fresh=()=>({beds:Array(N).fill(0),owners:Array(N).fill(''),species:Array(N).fill(''),watered:Array(N).fill(''),water:3,seeds:3,count:0,xp:0,lastDay:'',dailyPlanted:0,plantDay:'',shopSeedDay:'',shopWaterDay:'',layoutVersion:31});
const chinaDate=()=>{const f=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const g=t=>f.find(x=>x.type===t).value;return g('year')+'-'+g('month')+'-'+g('day')};
function validate(x,legacy=false){
 if(!x||!Array.isArray(x.beds)||!(x.beds.length===N||(legacy&&x.beds.length===6))||x.beds.some(v=>!Number.isInteger(v)||v<0||v>7))throw Error('花园数据格式不匹配');
 const st={...fresh(),...x},count=x.beds.length,extend=(arr,f)=>Array.from({length:N},(_,i)=>f(Array.isArray(arr)&&i<count?arr[i]:undefined,i));
 st.beds=extend(x.beds,v=>v||0);
 st.owners=extend(x.owners,v=>['Shawn','Wency'].includes(v)?v:'');
 st.species=extend(x.species,(v,i)=>st.beds[i]?Object.prototype.hasOwnProperty.call(kinds,v)?v:'memory':'');
 st.watered=extend(x.watered,v=>typeof v==='string'?v:'');
 st.count=st.beds.filter(Boolean).length;
 st.water=Math.max(0,Math.min(60,Number(x.water)||0));st.seeds=Math.max(0,Math.min(12,Number(x.seeds)||0));st.xp=Math.max(0,Number(x.xp)||0);
 st.dailyPlanted=Math.max(0,Math.min(2,Number(x.dailyPlanted)||0));return st;
}
let s=fresh(),busy=false,cloudLoaded=false,sceneReady=false,unlocked=false,sceneStarted=false;
const connected=DW.ready(), localKey='dearWencyGarden31';
if(!connected){try{const old=JSON.parse(localGet(localKey)||localGet('dearWencyV2')||'null');if(old)s=validate(old,true)}catch{}}
const actor=()=>$('gardener').value==='Shawn'?'Shawn':'Wency';
$('gardener').value=localGet('dearWencyGardener')==='Shawn'?'Shawn':'Wency';
$('gardener').onchange=()=>localSet('dearWencyGardener',actor());
$('seedType').value=Object.prototype.hasOwnProperty.call(kinds,localGet('dearWencySeed31'))&&localGet('dearWencySeed31')!=='memory'?localGet('dearWencySeed31'):'jasmine';
$('seedType').onchange=()=>localSet('dearWencySeed31',$('seedType').value);
function toast(t){$('toast').textContent=t;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),2300)}
function modal(e,t,m,extra=''){$('emoji').textContent=e;$('mtitle').textContent=t;$('mtext').textContent=m;$('extra').innerHTML=extra;$('modal').style.display='grid'}
const canAct=()=>!busy&&(!connected||cloudLoaded);
const todayPlanted=()=>s.plantDay===chinaDate()?s.dailyPlanted:0;
const waterable=i=>s.beds[i]>0&&s.beds[i]<7&&s.watered[i]!==chinaDate();
const plotName=i=>s.beds[i]?(kinds[s.species[i]]||'纪念花')+' · '+stages[s.beds[i]]+(s.owners[i]?' · '+s.owners[i]:''):'空花圃';
function render(){
 $('water').textContent=s.water;$('seeds').textContent=s.seeds;$('count').textContent=s.count+'/'+N;$('level').textContent=1+Math.floor(s.xp/5);
 $('bloomCount').textContent='开花 '+s.beds.filter(v=>v>=4).length+' 株';
 $('gardenDaily').textContent='今日还可种植 '+Math.max(0,2-todayPlanted())+' 株 · 待浇水 '+s.beds.filter((_,i)=>waterable(i)).length+' 株';
 const pick=$('plotPicker'),last=pick.value;pick.replaceChildren();s.beds.forEach((v,i)=>{let op=document.createElement('option');op.value=String(i);op.textContent=(i+1)+'号 · '+plotName(i);pick.append(op)});if(last!==''&&Number(last)>=0&&Number(last)<N)pick.value=last;
 if(sceneReady)Garden3D.update(s,canAct());
 $('xpbar').style.width=(s.xp%5)/5*100+'%';$('xptext').textContent='花园成长值 '+s.xp%5+'/5 · 慢慢收集快乐。';
 ['waterBtn','seedBtn','shopBtn','openPlot'].forEach(id=>$(id).disabled=!canAct());$('refreshGarden').disabled=busy;
}
function selectPlot(i){
 if(!canAct())return;
 if(!Number.isInteger(i)||i<0||i>=N)return;
 $('plotPicker').value=String(i);
 const v=s.beds[i],k=s.species[i];
 if(v){
   const msg=(s.owners[i]?s.owners[i]+' 种下了这株花。\n':'')+stages[v]+'（'+v+'/7）'+(v>=7?'\n这株花已经完全成熟啦！':waterable(i)?'\n今天还可以浇水。':'\n今天已经照顾过它啦，明天再来。');
   modal(emoji[k]||'🌷',(i+1)+'号 · '+(kinds[k]||'纪念花'),msg,waterable(i)?'<button class="primary" id="waterOne" data-bed="'+i+'">给这株花浇水</button>':'');
 }else{
   const seed=$('seedType').value;
   const why=todayPlanted()>=2?'今天已经种了两株花，明天继续吧。':s.seeds<1?'花种不足，先去花种商店领取吧。':'这株花会从发芽、长叶、花蕾慢慢成长到盛开。';
   modal(emoji[seed]||'🌱',(i+1)+'号 · 种下'+kinds[seed],why,todayPlanted()<2&&s.seeds>0?'<button class="primary" id="plantOne" data-bed="'+i+'" data-kind="'+seed+'">确认播种 ♡</button>':'');
 }
}
function localAction(kind,index,flowerKind){
 const now=chinaDate();if(s.lastDay!==now){s.lastDay=now;s.water=Math.min(60,s.water+12);s.seeds=Math.min(12,s.seeds+2)}
 if(s.plantDay!==now){s.plantDay=now;s.dailyPlanted=0}
 let m='';
 if(kind==='plant'){
   let i=index??s.beds.indexOf(0);
   if(i<0||i>=N||s.beds[i])m='这块花圃已经有花啦。';
   else if(s.dailyPlanted>=2)m='今天的两株花已经种好，明天继续吧 ♡';
   else if(!s.seeds)m='花种不足';
   else if(!Object.prototype.hasOwnProperty.call(kinds,flowerKind)||flowerKind==='memory')m='请选择花种';
   else{s={...s,beds:[...s.beds],owners:[...s.owners],species:[...s.species],watered:[...s.watered]};s.beds[i]=1;s.owners[i]=actor();s.species[i]=flowerKind;s.watered[i]=now;s.seeds--;s.dailyPlanted++;s.xp++;m='种下一株新花 🌱'}
 }
 if(kind==='water'){
   const i=index??s.beds.findIndex((_,j)=>waterable(j));
   if(i<0||i>=N||!waterable(i))m='这株花今天不需要浇水';
   else if(!s.water)m='露水不足';
   else{s={...s,beds:[...s.beds],watered:[...s.watered]};s.beds[i]++;s.watered[i]=now;s.water--;s.xp++;m='浇水完成 💧'}
 }
 if(kind==='seeds'){if(s.shopSeedDay===now)m='今日花种已领取';else{s.shopSeedDay=now;s.seeds=Math.min(12,s.seeds+2);m='领取花种 🌱'}}
 if(kind==='dew'){if(s.shopWaterDay===now)m='今日露水已领取';else{s.shopWaterDay=now;s.water=Math.min(60,s.water+12);m='领取露水 💧'}}
 s.count=s.beds.filter(Boolean).length;localSet(localKey,JSON.stringify(s));render();if(m)toast(m);
}
async function action(kind,index=null,flowerKind=null){
 if(busy)return;
 if(!connected){localAction(kind,index,flowerKind);$('cloudStatus').textContent='本机试玩 · 云端未配置，不会同步';return}
 busy=true;render();$('cloudStatus').textContent='正在同步…';
 try{
   const res=await DW.rest('rpc/garden_action_v31',{method:'POST',body:JSON.stringify({action_name:kind,actor_name:actor(),bed_index:index,flower_kind:flowerKind})});
   if(!res?.state)throw Error('无有效花园数据');
   s=validate(res.state);cloudLoaded=true;$('cloudStatus').textContent='共享花园已同步';if(res.message)toast(res.message);
 }catch(e){console.warn('Garden sync error',e);$('cloudStatus').textContent='同步失败 · 请确认3.1数据库升级后重试';if(kind!=='read')toast('未确认成功，请同步后再操作');cloudLoaded=false}
 finally{busy=false;render()}
}
async function loadRemoteMessages(){
 if(!connected)return;
 try{const fetchLatest=type=>DW.rest('messages?select=title,body,published_at&type=eq.'+type+'&status=eq.published&order=published_at.desc,id.desc&limit=1');const [daily,letter]=await Promise.all([fetchLatest('daily'),fetchLatest('letter')]);if(daily?.[0])$('daily').textContent=daily[0].body;if(letter?.[0]){const x=letter[0];$('letterText').textContent=(x.title?x.title+'\n\n':'')+x.body;$('letterMeta').textContent='— Shawn · '+new Date(x.published_at).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai'})}}
 catch(e){console.warn('留言未同步，保留预置内容',e)}
}
function startScene(){
 if(sceneStarted)return;sceneStarted=true;
 try{sceneReady=typeof Garden3D!=='undefined'&&Garden3D.init($('gardenCanvas'),selectPlot)}catch(e){console.warn('Garden canvas unavailable',e);sceneReady=false}
 if(!sceneReady){$('gardenCanvas').hidden=true;$('sceneHint').textContent='此浏览器无法绘制立体画面，仍可使用下方花圃列表照顾花。';$('rotateGarden').disabled=true;$('zones').hidden=true}
}
$('unlock').onclick=()=>{if($('pass').value!==PIN){$('error').textContent='密码好像不对，再试一次吧 ♡';return}$('lock').style.display='none';$('app').style.display='block';$('pass').value='';unlocked=true;startScene();render();action('read');loadRemoteMessages()};
$('pass').onkeydown=e=>{if(e.key==='Enter')$('unlock').click()};
$('refreshGarden').onclick=()=>{action('read');loadRemoteMessages()};
$('waterBtn').onclick=()=>action('water');
$('seedBtn').onclick=()=>{let i=s.beds.indexOf(0);if(i<0)toast('花园已经种满啦！');else selectPlot(i)};
$('openPlot').onclick=()=>selectPlot(Number($('plotPicker').value));
$('rotateGarden').onclick=()=>{if(sceneReady)Garden3D.rotate()};
$('zones').addEventListener('click',e=>{if(!e.target.matches('button[data-zone]'))return;const z=Number(e.target.dataset.zone);if(sceneReady)Garden3D.setZone(z);Array.from($('zones').querySelectorAll('button')).forEach(b=>b.setAttribute('aria-pressed',String(b===e.target)))});
$('shopBtn').onclick=()=>modal('🪴','每日花种商店','每天可以领取一次花种礼包和一次露水礼包。每天最多种两株花，让花园慢慢长大。','<button class="primary" id="buySeed">花种 +2</button> <button class="primary" id="buyWater">露水 +12</button>');
$('surpriseBtn').onclick=()=>modal(...surprises[Math.floor(Math.random()*surprises.length)]);
$('letterBtn').onclick=()=>modal('📖','Shawn 的信',$('letterText').textContent+'\n\n'+$('letterMeta').textContent);
$('close').onclick=()=>$('modal').style.display='none';$('modal').onclick=e=>{if(e.target===$('modal'))$('modal').style.display='none'};
$('modal').addEventListener('click',e=>{const id=e.target.id;if(['buySeed','buyWater','waterOne','plantOne'].includes(id)){$('modal').style.display='none';action(id==='buySeed'?'seeds':id==='buyWater'?'dew':id==='plantOne'?'plant':'water',['waterOne','plantOne'].includes(id)?+e.target.dataset.bed:null,id==='plantOne'?e.target.dataset.kind:null)}});
const d=new Date();$('date').textContent=d.toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai',month:'long',day:'numeric',weekday:'short'});$('daily').textContent=notes[Number(chinaDate().slice(-2))%notes.length];render();
