// Кооператив на двоих. Хост считает врагов и волны, гость присылает своё положение, урон и эффекты.
let conn=null,peer=null,friend=null,fm=null,fb=null,fw=[],fwSig='',ids=1,ready={me:false,him:false},first=true,sentAt=0,prev='menu',lastT=0;
const tx=m=>{if(conn&&conn.open)conn.send(m)};
const O={wave,spawn,boss,hit,nav,store,pause,resume,main,end,beam,swing,win,healKill};let remHit=false;
const note=h=>{state='wait';show(h)};
const FXQ=[],FO={T:[],D:[],B:[],K:[],A:[]},FAKE={position:{y:0}};

wave=()=>{if(NET.role){P.dead=false;hero.visible=true;if(friend)friend.dead=false}O.wave()};
store=(k,v)=>NET.role&&k=='save'&&v!==undefined?null:O.store(k,v);
main=()=>{O.main();$('ov').innerHTML+=`<p>${btn('coop','Игра вдвоём по сети',0,'m')}</p>`};

function lobby(msg=''){note(`<h2>Игра вдвоём</h2><p>${msg}</p><div class="g">${btn('host','Создать игру',0,'m')}</div><p>или введите код друга</p><p><input id="code" maxlength="6" style="font:20px monospace;width:8em;text-transform:uppercase"> ${btn('join','Подключиться')}</p>${btn('leave','Назад')}`)}
function dropFriend(){if(fm){scene.remove(fm);fm=null;fb=null}for(const m of fw)kill(m);fw=[];fwSig='';for(const k in FO){for(const o of FO[k])kill(o.m);FO[k]=[]}}
function leave(msg){const c=conn,p=peer;conn=peer=null;NET.role=NET.loc=null;friend=null;first=true;ready={me:false,him:false};dropFriend();hero.visible=true;c&&c.close();p&&p.destroy();live=false;clear();msg?lobby(msg):main()}
function fail(e){leave('Не получилось соединиться: '+(e&&e.type||'ошибка сети')+'. Проверьте код и интернет, отключите VPN.')}
function link(c){conn=c;c.on('data',recv);c.on('close',()=>{if(conn===c)leave('Связь с другом потеряна.')});c.on('error',fail)}
function host(){const code=Array.from({length:6},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[R()*32|0]).join('');
 NET.role='host';note('<p>Создаю комнату…</p>'+btn('leave','Отмена'));peer=new Peer('oskolki-'+code);peer.on('error',fail);
 peer.on('open',()=>note(`<h2>Код комнаты</h2><h1 style="letter-spacing:6px">${code}</h1><p>Отправьте код другу и ждите подключения.</p>${btn('leave','Отмена')}`));
 peer.on('connection',c=>{if(conn){c.close();return}link(c);c.on('open',()=>note(`<h2>Друг подключился</h2><p>Выберите сложность</p><div class="g">${DN.map((n,i)=>btn('d'+(i+1),'Сложность '+(i+1),0,'m')).join('')}</div>`))})}
function join(code){if(code.length!=6)return lobby('Код состоит из 6 символов.');NET.role='guest';note('<p>Подключаюсь…</p>'+btn('leave','Отмена'));
 peer=new Peer();peer.on('error',fail);peer.on('open',()=>{const c=peer.connect('oskolki-'+code,{reliable:true});link(c);c.on('open',()=>note('<p>Подключено. Хост выбирает сложность…</p>'+btn('leave','Выйти')))})}
const pickWeapon=()=>note(`<h2>Стартовое оружие</h2><div class="g">${['an','wr','f','p','s','q'].map(k=>btn('k'+k,IC[k]+' '+WP[k][0],0,'m')).join('')}</div>`);

function tryStart(){if(NET.role!='host'||!ready.me||!ready.him)return;ready={me:false,him:false};if(first){reset();first=false}NET.loc=null;wave();tx({t:'wave',loc,dif})}
const waitHTML=()=>first||!P||!P.wave?'<p>Ждём друга…</p>'+btn('leave','Выйти из игры'):`<div class="pm"><h2>Ждём друга…</h2><p class="mut">Он ещё в магазине. Волна ${P.wave+1} начнётся сама.</p>
 <h3>Ваше оружие</h3><div class="wg">${P.w.map(wcard).join('')}</div><h3>Предметы</h3><div class="ig">${gearHTML()||'<p class="mut">Пока ничего.</p>'}</div><h3>Характеристики</h3>${statsHTML()}</div>`;
function iAmReady(){ready.me=true;note(waitHTML());$('ov').scrollTop=0;tx({t:'ready'});tryStart()}

nav=a=>{
 if(a=='coop'){lobby();return true}
 if(a=='host'){host();return true}
 if(a=='join'){join($('code').value.trim().toUpperCase());return true}
 if(a=='leave'){leave();return true}
 if(!NET.role)return O.nav(a);
 if(a=='main'){leave();return true}
 if(a=='new'||a=='cont')return true;
 if(a=='res'){O.resume();tx({t:'resume'});return true}
 if(a=='go'){iAmReady();return true}
 if(a=='endless'){tx({t:'endless'});return O.nav(a)}
 if(/^d\d$/.test(a)){dif=+a[1];first=true;ready={me:false,him:false};tx({t:'setup',dif});pickWeapon();return true}
 if(a[0]=='k'){startW=a.slice(1);iAmReady();return true}
 return O.nav(a)};

pause=()=>{if(NET.role&&state!='play')return;O.pause();if(NET.role)tx({t:'pause'})};

spawn=type=>{O.spawn(type);const e=en[en.length-1];e.id=ids++;if(NET.role=='host'){e.hp*=1.5;e.max*=1.5}};
boss=()=>{if(NET.role=='guest')return;O.boss()};

// Удары, события и цели врагов
hit=(e,d,w)=>{
 if(NET.role=='guest'&&e.net){if(e.hp<=0||e.hidden)return;if(w)WeaponProgression.gain(w,e,Math.min(d,e.hp),d>=e.hp);e.pop=.12;tx({t:'hit',id:e.id,d});(e.pq=e.pq||[]).push([performance.now(),d]);e.hp-=d;if(e.hp<=0){e.hp=.01;e.hidden=true}return}
 const alive=e.hp>0,m0=P.mat;O.hit(e,d,w);
 if(NET.role=='host'&&alive&&e.hp<=0){const last=e.type==3&&!en.some(o=>o!=e&&o.type==3&&o.hp>0);tx({t:'kill',g:P.mat-m0,shard:last,me:remHit});
  if(last&&chest&&R()<.5){scene.remove(chest);chest=null;tx({t:'chest'})}}};
netev=(k,d)=>{if(NET.role=='host')tx({t:'ev',k,d})};
{const F0=foes;foes=()=>{const l=F0();if(NET.role=='host'&&friend&&!friend.dead)l.push({x:friend.x,z:friend.z,r:friend.r});return l}}
tgtOf=p=>NET.role=='host'?NET.target(p,hero.position):hero.position;
NET.target=(p,h)=>{if(NET.role!='host'||!friend||friend.dead)return h;if(P.dead)return friend;return Math.hypot(friend.x-p.x,friend.z-p.z)<Math.hypot(h.x-p.x,h.z-p.z)?friend:h};
NET.hurt=d=>tx({t:'hurt',d});
NET.down=()=>{if(!NET.role||!friend||friend.dead)return false;if(!P.dead){P.dead=true;P.dash=0;WeaponCombat.clear();for(const w of P.w)w.m.visible=false;hero.visible=false}P.hp=0;return true};
healKill=()=>{if(!remHit)O.healKill()};
end=t=>{if(NET.role){t='Оба десантника пали';tx({t:'over',text:t});O.end(t);room(t)}else O.end(t)};
win=()=>{O.win();if(NET.role)room('Победа! 20 волн пройдено',true)};
function room(title,won){const f=friend&&friend.lv?`, уровень ${friend.lv}`:'',host=NET.role=='host';
 show(`<h1>${title}</h1><h2>Лобби</h2><p>Волна ${P.wave}</p><p>🧑‍🚀 Вы, уровень ${P.lv}<br>🧑‍🚀 Друг${f} · на связи</p>`+(host?
  `<p>Новый забег: выберите сложность</p><div class="g">${DN.map((n,i)=>btn('d'+(i+1),'Сложность '+(i+1),0,i+1==dif?'m':'')).join('')}</div>${won?'<p>'+btn('endless','Продолжить: бесконечные волны',0,'m')+'</p>':''}`
  :'<p>Хост выбирает, что дальше. Новый забег начнётся без повторного ввода кода.</p>')+`<p>${btn('leave','Выйти в главное меню')}</p>`)}

// Выстрелы и взмахи видны напарнику
beam=(a,b,c)=>{O.beam(a,b,c);if(NET.role&&FXQ.length<16)FXQ.push([+b.x.toFixed(1),+b.y.toFixed(1),+b.z.toFixed(1),c])};
swing=(h,r,c)=>{O.swing(h,r,c);if(NET.role&&FXQ.length<16)FXQ.push(['s',+r.toFixed(1),c])};
const oshot=shot;shot=(p,x,z,dm)=>{oshot(p,x,z,dm);if(NET.role=='host')tx({t:'shot',x:p.x,z:p.z,dx:x,dz:z,dm})};

// Эффекты оружия гостя (оглушение, метка, замедление) уходят хосту
function netProps(e){const st={stun:0,mk:0,slw:0},last={};
 for(const k in st)Object.defineProperty(e,k,{configurable:true,get:()=>st[k],set:v=>{st[k]=v;if(NET.role!='guest'||!e.id||e.hp<=0)return;const now=performance.now();if((last[k]||0)>now-120)return;
  if(k=='stun'&&v>0&&v<30){last[k]=now;tx({t:'eff',id:e.id,k,v})}else if(k!='stun'&&v>now){last[k]=now;tx({t:'eff',id:e.id,k,v:v-now})}}})}

function gain(g,shard){P.mat+=g;P.xp+=g;while(P.xp>=xpNeed()){P.xp-=xpNeed();P.lv++;P.up++}if(shard)P.shards++}
function recv(m){
 if(m.t=='setup'){dif=m.dif;first=true;ready={me:false,him:false};pickWeapon()}
 else if(m.t=='ready'){ready.him=true;tryStart()}
 else if(m.t=='wave'){dif=m.dif;NET.loc=m.loc;if(first){reset();first=false}ready={me:false,him:false};wave();P.spawn=1e9}
 else if(m.t=='pos'){friend=m.p;friendFx(m)}
 else if(m.t=='snap'){friend=m.p;friendFx(m);if(state=='play'||state=='pause')apply(m)}
 else if(m.t=='hit'){const e=en.find(x=>x.id==m.id);if(e&&e.hp>0){remHit=true;try{hit(e,m.d)}finally{remHit=false}}}
 else if(m.t=='eff'){const e=en.find(x=>x.id==m.id);if(e&&e.hp>0){const now=performance.now();if(m.k=='stun')e.stun=Math.max(e.stun||0,m.v);else e[m.k]=Math.max(e[m.k]||0,now+m.v)}}
 else if(m.t=='kill'){gain(m.g,m.shard);if(m.me)healKill()}
 else if(m.t=='chest'){chest=mesh(new T.BoxGeometry(1.2,.8,.8),0xffb02e,hero.position.x,.5,hero.position.z,scene,.5)}
 else if(m.t=='hurt'){if(P.dash<=0&&!P.dead)P.hp-=m.d}
 else if(m.t=='shot')shot({x:m.x,z:m.z},m.dx,m.dz,m.dm)
 else if(m.t=='ev')netEvent(m.k,m.d)
 else if(m.t=='pause')O.pause()
 else if(m.t=='resume'){if(state=='pause')O.resume()}
 else if(m.t=='end'){chest&&openChest();P.mat+=6+P.wave;if(P.wave==1)P.mat=Math.max(P.mat,20);clear();P.fresh=1;P.rr=P.lrr=Math.round((2+P.wave*.5)*1.12**ex());P.wave==20&&!P.endless?win():next()}
 else if(m.t=='endless'){if(state=='win')O.nav('endless')}
 else if(m.t=='over'){if(state=='play'||state=='pause'){O.end(m.text);clear();room(m.text)}}}
function netEvent(k,d){if(state!='play')return;
 if(k=='tele'){tele(d.x,d.z,d.r,d.t);setTimeout(()=>{farSfx('boom',d.x,d.z);const h=hero.position;if(state=='play'&&!P.dead&&P.dash<=0&&h.y<1.8&&Math.hypot(h.x-d.x,h.z-d.z)<d.r+.4)P.hp-=d.dm},d.t*1000)}
 else if(k=='pud')spit(d.fx,d.fz,d.x,d.z)
 else if(k=='lob')lob(d.fx,d.fz,d.x,d.z,d.dm)
 else if(k=='rhino'){chargeMark(d.x,d.z,d.cx,d.cz,1.95);const e=en.find(x=>x.id==d.id);if(e)e.chg={from:performance.now()+800,to:performance.now()+2100,dm:d.dm,cx:d.cx,cz:d.cz,hit:0}}}

function apply(m){P.left=Math.max(.5,m.left);P.spawn=1e9;const seen=new Set();
 const col=m.ev>=0?EV[m.ev][1]:null;if(m.ev<0)P.ev=null;else if(!P.ev)P.ev=col?{t:-1,dur:1e9,cd:.35}:{t:-1,dur:1e9,cd:99};
 for(const[id,type,x,y,z,ry,hp,max,b,sz,hid,mn]of m.e){seen.add(id);let e=en.find(o=>o.id==id);
  if(!e){O.spawn(type);e=en[en.length-1];e.id=id;e.net=1;netProps(e);e.m.position.set(x,y,z);
   if(type==3&&b==1)slime(e);if(type==3&&b==2)wormLook(e);if(type==3&&b==3)rhinoLook(e);
   if(mn){const a=mesh(new T.TorusGeometry(.9,.07,8,28),0xff3030,0,-.75,0,e.m,1.2);a.rotation.x=Math.PI/2;a.castShadow=false;P.msg='⚠️ Мини-босс!';P.mt=3}}
  let hp1=hp,hid1=!!hid;if(e.pq){const now=performance.now();e.pq=e.pq.filter(p=>now-p[0]<250);for(const p of e.pq)hp1-=p[1];if(hp1<=0){hp1=.01;hid1=true}}
  Object.assign(e,{hp:hp1,max,nx:x,ny:y,nz:z,nr:ry,sz:sz||undefined,hidden:hid1,mini:mn,boss:b>=0?b:undefined})}
 en=en.filter(e=>seen.has(e.id)||(kill(e.m),false))}

// Напарник: модель с анимацией, оружие, турели, дроны, якоря и эффекты
function friendFx(m){if(!fm||!friend||state!='play')return;
 for(const f of m.fx||[]){if(f[0]=='s'){const y0=yaw;yaw=friend.r;O.swing(fm.position,f[1],f[2]);yaw=y0}
  else{const src=fw.length?fw[(R()*fw.length)|0].position:new T.Vector3(fm.position.x,fm.position.y+1.6,fm.position.z);O.beam(src,new T.Vector3(f[0],f[1],f[2]),f[3])}}
 const ob=m.ob||[],want={T:[],D:[],B:[],K:[],A:[]};for(const o of ob)want[o[0]]&&want[o[0]].push(o);
 const make={T:o=>{const g=turretMesh2(o[4]);if(o[6])g.scale.setScalar(1.25);return g},D:()=>drone2(),B:()=>qBlade2(),K:()=>qBlade2(),A:()=>{const g=new T.Group();smooth(()=>anchorParts(g,1.9))();g.traverse(x=>x.castShadow=false);scene.add(g);return g}};
 for(const k in FO){const pool=FO[k],list=want[k];
  while(pool.length>list.length)kill(pool.pop().m);
  list.forEach((o,i)=>{if(pool[i]&&k=='T'&&pool[i].t!==o[4]){kill(pool[i].m);pool[i]=null}if(!pool[i])pool[i]={m:make[k](o),t:o[4]};const g=pool[i].m;g.position.set(o[1],o[2],o[3]);
   if(k=='T'){if(g.userData.head)g.userData.head.rotation.y=o[5]}else if(o[4]!=null)g.rotation.y=o[4]})}}
function myObjects(){const r=v=>+v.toFixed(2),out=[];
 for(const q of TS.list)out.push(['T',r(q.m.position.x),r(q.m.position.y),r(q.m.position.z),q.t,r(q.m.userData.head.rotation.y),q.mech?1:0]);
 for(const d of SW.drones)out.push(['D',r(d.m.position.x),r(d.m.position.y),r(d.m.position.z),r(d.m.rotation.y)]);
 for(const b of QS.blades)out.push(['B',r(b.m.position.x),r(b.m.position.y),r(b.m.position.z),r(b.m.rotation.y)]);
 for(const k of QS.knives)out.push(['K',r(k.m.position.x),r(k.m.position.y),r(k.m.position.z)]);
 for(const a of AS.list)out.push(['A',r(a.m.position.x),r(a.m.position.y),r(a.m.position.z),r(a.m.rotation.y)]);
 return out}
function me(){const h=hero.position,on=state=='play';return{x:h.x,y:h.y,z:h.z,r:hero.rotation.y,dead:!!P.dead,lv:P.lv,hp:Math.max(0,Math.ceil(P.hp)),mh:S.hp,wd:myDmg().map(w=>Math.round(w.wd||0)),tw:myDmg().map(w=>Math.round(w.td||0)),td:S.tur>0?1:0,w:+(P.walk||0).toFixed(2),mv:on?Math.min(1,P.mv||0):0,pn:P.punch>0?(P.side?1:2):0,ws:P.w.map(w=>w.k+w.t+(w.evo??'')).join(',')}}
function friendWeapons(){if(!friend||friend.ws===fwSig)return;fwSig=friend.ws;for(const m of fw)kill(m);fw=(friend.ws?friend.ws.split(','):[]).map(s=>{const k=s.replace(/\d.*$/,''),t=+s.slice(k.length,k.length+1)||0;return weaponModel(k,t)})}

let frT=0;
function friendHud(t){const on=!!(NET.role&&conn&&friend&&friend.mh&&state=='play');$('fr').hidden=!on;$('dmR').hidden=!(on&&state=='play'&&CFG.dmg);if(!on||t-frT<150)return;frT=t;
 const k=friend.dead?0:Math.min(1,friend.hp/friend.mh);$('fHp').style.width=k*100+'%';$('fBox').className='hp'+(k>0&&k<.3?' low':'');$('fT').textContent=friend.dead?'💀 Погиб':`❤️ ${friend.hp} / ${friend.mh}`;$('fLv').textContent='Уровень '+(friend.lv||1);
 const l=(friend.ws?friend.ws.split(','):[]).map(s=>{const k=s.replace(/\d.*$/,'');return{k,t:+s[k.length]||0}});if(friend.td)l.push({k:'tur',t:0});l.forEach((w,i)=>{w.wd=(friend.wd||[])[i];w.td=(friend.tw||[])[i]});$('dmR').innerHTML=dmgHTML('Урон друга',l)}
function tick(t){requestAnimationFrame(tick);friendHud(t);const dt=Math.min(.05,(t-lastT)/1000||0);lastT=t;if(!NET.role||!conn)return;
 if(NET.role=='host'&&prev=='play'&&['level','shop','win'].includes(state))tx({t:'end'});
 prev=state;
 if(P.dead){hero.visible=false;P.hp=0;if(friend&&!friend.dead&&state=='play'){const h=hero.position;h.x+=(friend.x-h.x)*.15;h.z+=(friend.z-h.z)*.15;h.y=0;P.msg='💀 Вы погибли. Камера следует за другом, вернётесь в следующей волне';P.mt=.5}if(state=='play'&&friend&&friend.dead)end('Оба десантника пали')}
 if(friend){if(!fm){fm=T.SkeletonUtils?T.SkeletonUtils.clone(hero):hero.clone();fm.traverse(o=>{if(o.material){o.material=o.material.clone();o.material.color.multiplyScalar(.6);o.material.color.g+=.35}});scene.add(fm);fm.position.set(friend.x,friend.y,friend.z);
   fb={};for(const n in (typeof REST=='object'?REST:{}))fb[n]=fm.getObjectByName(n)}
  fm.visible=!friend.dead&&state!='menu';const p=fm.position;p.x+=(friend.x-p.x)*.3;p.y+=(friend.y-p.y)*.3;p.z+=(friend.z-p.z)*.3;fm.rotation.y=friend.r;
  if(fb&&typeof rigAnim=='function')rigAnim(fb,FAKE,friend.w||0,friend.mv||0,friend.pn||0);
  friendWeapons();fw.forEach((m,i)=>{const a=i/fw.length*6.283+friend.r;m.visible=fm.visible;m.position.set(p.x+Math.cos(a)*1.3,p.y+1.6,p.z+Math.sin(a)*1.3);m.rotation.y=friend.r+Math.PI})}
 if(state!='play')for(const k in FO){for(const o of FO[k])kill(o.m);FO[k]=[]}
 if(NET.role=='guest'&&state=='play')for(const e of en){if(!e.net)continue;const cg=e.chg,nw=performance.now();if(cg&&!cg.hit&&nw>cg.from&&nw<cg.to&&!P.dead&&P.dash<=0){const h=hero.position;if(Math.hypot(h.x-e.m.position.x,h.z-e.m.position.z)<2.8&&h.y<2.2){cg.hit=1;P.hp-=cg.dm;shake=Math.max(shake,.6);h.x+=cg.cx*3;h.z+=cg.cz*3}}const p=e.m.position;p.x+=(e.nx-p.x)*.3;p.y+=(e.ny-p.y)*.3;p.z+=(e.nz-p.z)*.3;e.m.rotation.y=e.nr;e.pop=Math.max(0,e.pop-dt);e.m.scale.setScalar((e.sz||(e.type==8?1.9:1))+e.pop*(e.type==3?.5:2))}
 if(t-sentAt<66)return;sentAt=t;
 const base={p:me(),fx:FXQ.splice(0),ob:state=='play'?myObjects():[]};
 if(NET.role=='host'&&(state=='play'||state=='pause'))tx({t:'snap',...base,left:P.left,ev:P.ev&&P.ev.t<0&&P.ev.dur>0?loc:-1,
  e:en.filter(e=>e.hp>0).map(e=>[e.id,e.type,+e.m.position.x.toFixed(2),+e.m.position.y.toFixed(2),+e.m.position.z.toFixed(2),+e.m.rotation.y.toFixed(2),Math.ceil(e.hp),Math.ceil(e.max),e.boss??-1,e.sz?+e.sz.toFixed(2):0,e.hidden?1:0,e.mini?1:0])});
 else tx({t:'pos',...base})}
requestAnimationFrame(tick);
main();
