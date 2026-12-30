// Кооператив на двоих. Хост считает врагов и волны, гость присылает своё положение и урон.
let conn=null,peer=null,friend=null,fm=null,ids=1,ready={me:false,him:false},first=true,sentAt=0,prev='menu';
const tx=m=>{if(conn&&conn.open)conn.send(m)};
const O={wave,spawn,boss,hit,nav,store,pause,resume,main,end};
const note=h=>{state='wait';show(h)};

wave=()=>{if(NET.role){P.dead=false;hero.visible=true;if(friend)friend.dead=false}O.wave()};
store=(k,v)=>NET.role&&k=='save'&&v!==undefined?null:O.store(k,v);
main=()=>{O.main();$('ov').innerHTML+=`<p>${btn('coop','Игра вдвоём по сети',0,'m')}</p>`};

function lobby(msg=''){note(`<h2>Игра вдвоём</h2><p>${msg}</p><div class="g">${btn('host','Создать игру',0,'m')}</div><p>или введите код друга</p><p><input id="code" maxlength="6" style="font:20px monospace;width:8em;text-transform:uppercase"> ${btn('join','Подключиться')}</p>${btn('leave','Назад')}`)}
function leave(msg){const c=conn,p=peer;conn=peer=null;NET.role=NET.loc=null;friend=null;first=true;ready={me:false,him:false};if(fm){scene.remove(fm);fm=null}hero.visible=true;c&&c.close();p&&p.destroy();live=false;clear();msg?lobby(msg):main()}
function fail(e){leave('Не получилось соединиться: '+(e&&e.type||'ошибка сети')+'. Проверьте код и интернет, отключите VPN.')}
function link(c){conn=c;c.on('data',recv);c.on('close',()=>{if(conn===c)leave('Связь с другом потеряна.')});c.on('error',fail)}
function host(){const code=Array.from({length:6},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[R()*32|0]).join('');
 NET.role='host';note('<p>Создаю комнату…</p>'+btn('leave','Отмена'));peer=new Peer('oskolki-'+code);peer.on('error',fail);
 peer.on('open',()=>note(`<h2>Код комнаты</h2><h1 style="letter-spacing:6px">${code}</h1><p>Отправьте код другу и ждите подключения.</p>${btn('leave','Отмена')}`));
 peer.on('connection',c=>{if(conn){c.close();return}link(c);c.on('open',()=>note(`<h2>Друг подключился</h2><p>Выберите сложность</p><div class="g">${DN.map((n,i)=>btn('d'+(i+1),'Сложность '+(i+1),0,'m')).join('')}</div>`))})}
function join(code){if(code.length!=6)return lobby('Код состоит из 6 символов.');NET.role='guest';note('<p>Подключаюсь…</p>'+btn('leave','Отмена'));
 peer=new Peer();peer.on('error',fail);peer.on('open',()=>{const c=peer.connect('oskolki-'+code,{reliable:true});link(c);c.on('open',()=>note('<p>Подключено. Хост выбирает сложность…</p>'+btn('leave','Выйти')))})}
const pickWeapon=()=>note(`<h2>Стартовое оружие</h2><div class="g">${['an','f','p','s','q'].map(k=>btn('k'+k,IC[k]+' '+WP[k][0],0,'m')).join('')}</div>`);

function tryStart(){if(NET.role!='host'||!ready.me||!ready.him)return;ready={me:false,him:false};if(first){reset();first=false}NET.loc=null;wave();tx({t:'wave',loc,dif})}
function iAmReady(){ready.me=true;note('<p>Ждём друга…</p>'+btn('leave','Выйти из игры'));tx({t:'ready'});tryStart()}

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
 if(a[0]=='d'){dif=+a[1];tx({t:'setup',dif});pickWeapon();return true}
 if(a[0]=='k'){startW=a.slice(1);iAmReady();return true}
 return O.nav(a)};

pause=()=>{if(NET.role&&state!='play')return;O.pause();if(NET.role)tx({t:'pause'})};

spawn=type=>{O.spawn(type);const e=en[en.length-1];e.id=ids++;if(NET.role=='host'){e.hp*=1.5;e.max*=1.5}};
// В первой версии коопа только босс Голем
boss=()=>{if(NET.role=='guest')return;if(NET.role)P.bq=[0];O.boss()};

hit=(e,d,w)=>{
 if(NET.role=='guest'){if(e.hp<=0)return;if(w)WeaponProgression.gain(w,e,Math.min(d,e.hp),false);e.pop=.12;tx({t:'hit',id:e.id,d});return}
 const alive=e.hp>0,m0=P.mat;O.hit(e,d,w);
 if(NET.role=='host'&&alive&&e.hp<=0){const last=e.type==3&&!en.some(o=>o!=e&&o.type==3&&o.hp>0);tx({t:'kill',g:P.mat-m0,shard:last});
  // сундук босса достаётся случайному из двоих
  if(last&&chest&&R()<.5){scene.remove(chest);chest=null;tx({t:'chest'})}}};

NET.target=(p,h)=>{if(NET.role!='host'||!friend||friend.dead)return h;if(P.dead)return friend;return Math.hypot(friend.x-p.x,friend.z-p.z)<Math.hypot(h.x-p.x,h.z-p.z)?friend:h};
NET.hurt=d=>tx({t:'hurt',d});
NET.down=()=>{if(!NET.role||!friend||friend.dead)return false;P.dead=true;P.hp=0;return true};
end=t=>{if(NET.role){tx({t:'over',text:t});O.end(t)}else O.end(t)};

function gain(g,shard){P.mat+=g;P.xp+=g;while(P.xp>=6+P.lv*4){P.xp-=6+P.lv*4;P.lv++;P.up++}if(shard)P.shards++}
function recv(m){
 if(m.t=='setup'){dif=m.dif;pickWeapon()}
 else if(m.t=='ready'){ready.him=true;tryStart()}
 else if(m.t=='wave'){dif=m.dif;NET.loc=m.loc;if(first){reset();first=false}ready={me:false,him:false};wave();P.spawn=1e9}
 else if(m.t=='pos'){friend=m.p}
 else if(m.t=='snap'){friend=m.p;if(state=='play'||state=='pause')apply(m)}
 else if(m.t=='hit'){const e=en.find(x=>x.id==m.id);if(e&&e.hp>0){hit(e,m.d)}}
 else if(m.t=='kill')gain(m.g,m.shard)
 else if(m.t=='chest'){chest=mesh(new T.BoxGeometry(1.2,.8,.8),0xffb02e,hero.position.x,.5,hero.position.z,scene,.5)}
 else if(m.t=='hurt'){if(P.dash<=0&&!P.dead)P.hp-=m.d}
 else if(m.t=='shot')shot({x:m.x,z:m.z},m.dx,m.dz,m.dm)
 else if(m.t=='pause')O.pause()
 else if(m.t=='resume'){if(state=='pause')O.resume()}
 else if(m.t=='end'){chest&&openChest();P.mat+=6+P.wave;if(P.wave==1)P.mat=Math.max(P.mat,20);clear();P.fresh=1;P.rr=P.lrr=Math.round((2+P.wave*.25)*1.12**ex());P.wave==20&&!P.endless?win():next()}
 else if(m.t=='over')O.end(m.text)}
const oshot=shot;shot=(p,x,z,dm)=>{oshot(p,x,z,dm);if(NET.role=='host')tx({t:'shot',x:p.x,z:p.z,dx:x,dz:z,dm})};

function apply(m){P.left=Math.max(.5,m.left);P.spawn=1e9;P.ev=null;const seen=new Set();
 for(const[id,type,x,y,z,ry,hp,max]of m.e){seen.add(id);let e=en.find(o=>o.id==id);
  if(!e){O.spawn(type);e=en[en.length-1];e.id=id;e.stun=1e12;e.m.position.set(x,y,z)}
  Object.assign(e,{hp,max,nx:x,ny:y,nz:z,nr:ry})}
 en=en.filter(e=>seen.has(e.id)||(kill(e.m),false))}

function me(){const h=hero.position;return{x:h.x,y:h.y,z:h.z,r:hero.rotation.y,dead:!!P.dead}}
function tick(t){requestAnimationFrame(tick);if(!NET.role||!conn)return;
 if(state=='play'&&NET.role=='host')P.ev=null;
 if(NET.role=='host'&&prev=='play'&&['level','shop','win'].includes(state))tx({t:'end'});
 prev=state;
 if(P.dead){hero.visible=false;P.hp=0;for(const w of P.w)w.c=1;if(state=='play'&&friend&&friend.dead)end('Оба десантника пали')}
 if(friend){if(!fm){fm=T.SkeletonUtils?T.SkeletonUtils.clone(hero):hero.clone();fm.traverse(o=>{if(o.material){o.material=o.material.clone();o.material.color.multiplyScalar(.6);o.material.color.g+=.35}});scene.add(fm);fm.position.set(friend.x,friend.y,friend.z)}
  fm.visible=!friend.dead;const p=fm.position;p.x+=(friend.x-p.x)*.3;p.y+=(friend.y-p.y)*.3;p.z+=(friend.z-p.z)*.3;fm.rotation.y=friend.r}
 if(NET.role=='guest'&&state=='play')for(const e of en){e.stun=1e12;const p=e.m.position;p.x+=(e.nx-p.x)*.3;p.y+=(e.ny-p.y)*.3;p.z+=(e.nz-p.z)*.3;e.m.rotation.y=e.nr;e.pop=Math.max(0,e.pop-.016);e.m.scale.setScalar((e.type==8?1.9:1)+e.pop*2)}
 if(t-sentAt<66)return;sentAt=t;
 if(NET.role=='host'&&(state=='play'||state=='pause'))tx({t:'snap',p:me(),left:P.left,e:en.filter(e=>e.hp>0).map(e=>[e.id,e.type,+e.m.position.x.toFixed(2),+e.m.position.y.toFixed(2),+e.m.position.z.toFixed(2),+e.m.rotation.y.toFixed(2),Math.ceil(e.hp),Math.ceil(e.max)])});
 else tx({t:'pos',p:me()})}
requestAnimationFrame(tick);
main();
