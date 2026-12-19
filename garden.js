'use strict';
const $=id=>document.getElementById(id);
const PIN='1206',flowers=['🌷','🌼','🌸','🌻','🪻','🌺','💐'];
const notes=['愿你不必总是匆忙地赶往下一个目的地，也能安心享受此刻。认真生活很好，偶尔停下来看看风景，也很好。','生活不只有待办清单，还有晚风、花朵和慢慢吃完的一顿饭。','你不必时时刻刻都闪闪发光，安心做自己已经很好。','愿今天有一点好天气、一顿好吃的饭，和一个不被催促的夜晚。','希望你认真工作的同时，也一直记得好好照顾自己。'];
const surprises=[['🌷','今天的花','愿你今天遇见的温柔，比昨天多一点。'],['☀️','晴天邮局','再忙也别忘了抬头看看天空。你值得拥有不赶时间的片刻。'],['🧸','休息提醒','喝点水，伸个懒腰，休息五分钟。'],['💌','Shawn 的小纸条','世界很大，事情很多，但你不用一个人把所有事情都扛起来。']];
function localGet(k){try{return localStorage.getItem(k)}catch{return null}}
function localSet(k,v){try{localStorage.setItem(k,v)}catch{}}
const fresh=()=>({beds:[0,0,0,0,0,0],owners:['','','','','',''],water:3,seeds:3,count:0,xp:0,lastDay:''});
function validate(x){if(!x||!Array.isArray(x.beds)||x.beds.length!==6||x.beds.some(v=>!Number.isInteger(v)||v<0||v>7))return fresh();return {...fresh(),...x,owners:Array.isArray(x.owners)&&x.owners.length===6?x.owners.map(a=>['Shawn','Wency'].includes(a)?a:''):fresh().owners,beds:x.beds,count:x.beds.filter(Boolean).length,water:Math.max(0,Math.min(10,Number(x.water)||0)),seeds:Math.max(0,Math.min(12,Number(x.seeds)||0)),xp:Math.max(0,Number(x.xp)||0)}}
let s=fresh(),busy=false,cloudLoaded=false,unlocked=false;
const connected=DW.ready();
if(!connected){try{s=validate(JSON.parse(localGet('dearWencyV2')))}catch{}}
const actor=()=> $('gardener').value==='Shawn'?'Shawn':'Wency';
$('gardener').value=localGet('dearWencyGardener')==='Shawn'?'Shawn':'Wency';
$('gardener').onchange=()=>localSet('dearWencyGardener',actor());
const chinaDate=()=>{const f=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const g=t=>f.find(x=>x.type===t).value;return g('year')+'-'+g('month')+'-'+g('day')};
function toast(t){$('toast').textContent=t;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),1800)}
function modal(e,t,m,extra=''){$('emoji').textContent=e;$('mtitle').textContent=t;$('mtext').textContent=m;$('extra').innerHTML=extra;$('modal').style.display='grid'}
function render(){
 $('water').textContent=s.water;$('seeds').textContent=s.seeds;$('count').textContent=s.count;$('level').textContent=1+Math.floor(s.xp/5);
 const bed=$('beds');bed.replaceChildren();s.beds.forEach((v,i)=>{const b=document.createElement('button');b.className='bed';const e=document.createElement('span');e.className='plant';e.textContent=v?flowers[v-1]:'🌱';const a=document.createElement('small');a.textContent=v?['刚刚发芽','长出新叶','含苞待放','开花啦','花香满园','盛放中','满满的花意'][v-1]:'点击播种';b.append(e,a);if(v&&s.owners[i]){const label=document.createElement('small');label.textContent=s.owners[i]+' 种下';b.append(label)}b.onclick=()=>v?modal(e.textContent,'花圃小记',s.owners[i]?s.owners[i]+' 种下了这朵小花。':'这是我们的小花。',v<7?'<button class="primary" id="waterOne" data-bed="'+i+'">给这朵花浇水</button>':''):action('plant',i);b.disabled=busy||(connected&&!cloudLoaded);bed.append(b)});
 $('xpbar').style.width=(s.xp%5)/5*100+'%';$('xptext').textContent='花园成长值 '+s.xp%5+'/5 · 慢慢收集快乐。';
 ['waterBtn','seedBtn','shopBtn'].forEach(id=>$(id).disabled=busy||(connected&&!cloudLoaded));$('refreshGarden').disabled=busy;
}
function localAction(kind,index){
 const now=chinaDate();if(s.lastDay!==now){s.lastDay=now;s.water=Math.min(10,s.water+1);s.seeds=Math.min(12,s.seeds+1)}
 let m='';if(kind==='plant'){const i=index??s.beds.indexOf(0);if(i<0||s.beds[i])m='花圃已种满';else if(!s.seeds)m='先领取花种吧';else{s.beds[i]=1;s.owners[i]=actor();s.seeds--;s.xp++;m='种下一朵花 🌱'}}
 if(kind==='water'){const i=index??s.beds.findIndex(v=>v>0&&v<7);if(i<0||!s.beds[i]||s.beds[i]===7)m='没有需要浇水的花';else if(!s.water)m='先领取露水吧';else{s.beds[i]++;s.water--;s.xp++;m='浇水完成 💧'}}
 if(kind==='seeds'){s.seeds=Math.min(12,s.seeds+2);m='领取花种 🌱'}if(kind==='dew'){s.water=Math.min(10,s.water+2);m='领取露水 💧'}
 s.count=s.beds.filter(Boolean).length;localSet('dearWencyV2',JSON.stringify(s));render();if(m)toast(m);
}
async function action(kind,index=null){
 if(busy)return;if(!connected){localAction(kind,index);$('cloudStatus').textContent='本机试玩 · 云端未配置，不会同步';return}
 busy=true;render();$('cloudStatus').textContent='正在同步…';
 try{const res=await DW.rest('rpc/garden_action',{method:'POST',body:JSON.stringify({action_name:kind,actor_name:actor(),bed_index:index})});if(!res?.state)throw Error('无有效花园数据');s=validate(res.state);cloudLoaded=true;$('cloudStatus').textContent='共享花园已同步';if(res.message)toast(res.message)}
 catch(e){$('cloudStatus').textContent='同步失败 · 请点击同步重试';if(kind!=='read')toast('未确认成功，请同步后再操作');cloudLoaded=false}
 finally{busy=false;render()}
}
async function loadRemoteMessages(){
 if(!connected)return;
 try{const fetchLatest=type=>DW.rest('messages?select=title,body,published_at&type=eq.'+type+'&status=eq.published&order=published_at.desc,id.desc&limit=1');const [daily,letter]=await Promise.all([fetchLatest('daily'),fetchLatest('letter')]);if(daily?.[0])$('daily').textContent=daily[0].body;if(letter?.[0]){const x=letter[0];$('letterText').textContent=(x.title?x.title+'\n\n':'')+x.body;$('letterMeta').textContent='— Shawn · '+new Date(x.published_at).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai'})}}
 catch(e){console.warn('留言未同步，保留预置内容',e)}
}
$('unlock').onclick=()=>{if($('pass').value!==PIN){$('error').textContent='密码好像不对，再试一次吧 ♡';return}$('lock').style.display='none';$('app').style.display='block';$('pass').value='';unlocked=true;render();action('read');loadRemoteMessages()};
$('pass').onkeydown=e=>{if(e.key==='Enter')$('unlock').click()};
$('refreshGarden').onclick=()=>{action('read');loadRemoteMessages()};
$('waterBtn').onclick=()=>action('water');$('seedBtn').onclick=()=>action('plant');
$('shopBtn').onclick=()=>modal('🪴','花种小商店','领取一些花种和露水。','<button class="primary" id="buySeed">花种 +2</button> <button class="primary" id="buyWater">露水 +2</button>');
$('surpriseBtn').onclick=()=>modal(...surprises[Math.floor(Math.random()*surprises.length)]);
$('letterBtn').onclick=()=>modal('📖','Shawn 的信',$('letterText').textContent+'\n\n'+$('letterMeta').textContent);
$('close').onclick=()=>$('modal').style.display='none';$('modal').onclick=e=>{if(e.target===$('modal'))$('modal').style.display='none'};
$('modal').addEventListener('click',e=>{const id=e.target.id;if(['buySeed','buyWater','waterOne'].includes(id)){$('modal').style.display='none';action(id==='buySeed'?'seeds':id==='buyWater'?'dew':'water',id==='waterOne'?+e.target.dataset.bed:null)}});
const d=new Date();$('date').textContent=d.toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai',month:'long',day:'numeric',weekday:'short'});$('daily').textContent=notes[Number(chinaDate().slice(-2))%notes.length];render();
