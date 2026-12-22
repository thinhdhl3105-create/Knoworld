// v127: Hội Trường Tốt Nghiệp — trải nghiệm 3D cho sinh viên (trang /tot-nghiep).
// Đi qua cổng Hoa Sen → hành lang các phòng học → phòng chiếu "Graduation Ceremony" một ghế → phim hành trình đại học:
// năm nhất rụt rè, bài tập nhóm, quay phim, bị thầy cô la, những đêm khóc, bảo vệ hội đồng, lễ tốt nghiệp tung mũ.
// v128: cá nhân hoá theo danh sách đợt tốt nghiệp — cfg.me {hometown, entry, cls, credits, rank, gpa, gradDate, dob, gender}, cfg.mates[], cfg.stats {n, prov}, cfg.school, cfg.addr, cfg.year.
// v129: cảnh gọi tên lên sân khấu nhận bằng (STG0 → STG0+STG), chèn giữa cảnh toàn hội trường và cảnh màn LED.
// mountCinema(host, cfg) → { destroy }. cfg: { name, major, title, teacher, letter, classmates[], notes[{name,body}], look, onNote(body)→notes, onDone(look) }
/* eslint-disable */
import * as THREE from 'three';

const MARKUP = `<div class="tnx"><canvas id="c" aria-label="Phim 3D tốt nghiệp"></canvas>

<div id="intro">
  <div class="card">
    <h1>Hội trường tốt nghiệp</h1>
    <p>Chào <b id="tnName"></b>. Tạo nhân vật của em, đi vào trường và tìm tới phòng <b>Graduation Ceremony</b>. Ở đó có một chiếc ghế và một bộ phim dành riêng cho em.</p>
    <label>Màu tóc</label>
    <div class="sw" id="hairC"></div>
    <label>Kiểu tóc</label>
    <div class="seg" id="hairS"><button aria-pressed="true" data-v="0">Tóc ngắn</button><button aria-pressed="false" data-v="1">Tóc dài</button></div>
    <label>Màu áo đi học</label>
    <div class="sw" id="shirtC"></div>
    <p class="bday" id="bday" hidden></p>
    <button class="go" id="go">Vào trường</button>
    <div class="note">Đi bằng phím mũi tên / WASD, hoặc cần điều khiển trên điện thoại<br>Nên bật âm thanh, điện thoại thì xoay ngang</div>
  </div>
</div>

<div class="layer"><div class="bar" id="topbar"></div><div class="bar" id="botbar"></div><div id="sub"></div><div id="prog"></div></div>
<div id="hint"></div><div id="joy" aria-label="Cần điều khiển"><div id="knob"></div></div>
<div id="ctrl"><button id="mute">Tắt nhạc</button><button id="skip">Bỏ qua</button></div>

<div id="chap"></div>
<div id="fade"></div>
<div id="credits" class="layer"><div id="roll"></div></div>

<div id="end">
  <div class="board">
    <h2>Bảng trắng của lớp</h2>
    <p>Để lại một dòng cho cả khóa. Ai vào rạp sau cũng sẽ đọc được.</p>
    <div class="notes" id="notes"></div>
    <form id="nf"><input type="text" id="ni" maxlength="80" placeholder="Viết lời nhắn của em…"><button>Dán lên bảng</button></form>
    <div class="row"><button id="again">Xem lại phim</button></div>
    <div class="tiny" id="nmsg" role="status"></div>
  </div>
</div></div>`;

export function mountCinema(host, cfg = {}) {
let dead = false, raf = 0;
const offs = [];
const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); offs.push(() => t.removeEventListener(ev, fn, o)); };
host.innerHTML = MARKUP;
const W = host.firstElementChild;
W.querySelector('#tnName').textContent = cfg.name || 'Em';
{ const bd = W.querySelector('#bday'); const m = String((cfg.me || {}).dob || '').match(/^\d{4}-(\d{2})-(\d{2})/); if (bd && m) { const n = new Date(); const hit = [-1, 0, 1].some((o) => Math.abs(new Date(n.getFullYear() + o, +m[1] - 1, +m[2]) - n) <= 3.5 * 864e5); if (hit) { bd.textContent = 'Tuần này là sinh nhật em. Chúc mừng sinh nhật, và chúc mừng tốt nghiệp!'; bd.hidden = false; } } }

const $=s=>W.querySelector(s);
const S={name:cfg.name||'Em',hair:'#1b1410',long:0,shirt:'#f4f4f2',skin:'#f1c9a5',...(cfg.look||{})};
const MAJOR=cfg.major||'Ngành Truyền thông';
/* v128: chi tiết cá nhân */
const ME=cfg.me||{};
const SCHOOL=String(cfg.school||'Đại học Hoa Sen (HSU)'),ISHSU=/hoa sen/i.test(SCHOOL);
const SNAME=SCHOOL.replace(/\s*\([^)]*\)\s*/g,' ').trim()||'Đại học Hoa Sen';
const ABBR=(SCHOOL.match(/\(([^)]+)\)/)||[])[1]||(ISHSU?'HSU':SNAME.replace(/^(Trường\s+)?Đại học\s+/i,'').split(/\s+/).map(w=>w[0]||'').join('').toUpperCase().slice(0,4));
const ADDR=cfg.addr==null?(ISHSU?'08 Nguyễn Văn Tráng':''):String(cfg.addr);
const pd=x=>{const m=String(x||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?new Date(+m[1],+m[2]-1,+m[3]):null;};
const fmtD=d=>`${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`;
const GD=pd(ME.gradDate),EY=+ME.entry||null,GY=GD?GD.getFullYear():(+cfg.year||null);
const HOME=String(ME.hometown||'').trim(),SAIGON=/h[oồ] ch[ií] minh|s[aà]i g[oò]n/i.test(HOME),homeShort=SAIGON?'Sài Gòn':HOME.replace(/^(TP\.?|Thành phố|Tỉnh)\s*/i,'').trim();
const DAYS=EY&&GD?Math.round((GD-new Date(EY,8,1))/864e5):0;
const MYCLS=String(ME.cls||'').trim();
if(!cfg.look&&/^n[ữu]$/i.test(String(ME.gender||'').trim()))S.long=1;
const HAIRS=['#1b1410','#4a2c1d','#8a5a3b','#6b2333'],SHIRTS=['#f4f4f2','#f2c94c','#7fb2e5','#e88d8d'];
function swatches(el,list,key){el.innerHTML=list.map(c=>`<button aria-label="Màu ${c}" aria-pressed="${c===S[key]}" style="background:${c}" data-c="${c}"></button>`).join('');
 el.onclick=e=>{const b=e.target.closest('button');if(!b)return;S[key]=b.dataset.c;[...el.children].forEach(x=>x.setAttribute('aria-pressed',x===b));rebuildP();};}
swatches($('#hairC'),HAIRS,'hair');swatches($('#shirtC'),SHIRTS,'shirt');
[...$('#hairS').children].forEach(x=>x.setAttribute('aria-pressed',String(+x.dataset.v===+S.long)));
$('#hairS').onclick=e=>{const b=e.target.closest('button');if(!b)return;S.long=+b.dataset.v;[...$('#hairS').children].forEach(x=>x.setAttribute('aria-pressed',x===b));rebuildP();};

/* ---------- three ---------- */
const cv=$('#c');
const R=new THREE.WebGLRenderer({canvas:cv,antialias:true});
R.setPixelRatio(Math.min(devicePixelRatio,1.5));R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
R.outputEncoding=THREE.sRGBEncoding;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.05;
const scene=new THREE.Scene();
const cam=new THREE.PerspectiveCamera(45,1,.1,300),fcam=new THREE.PerspectiveCamera(42,16/9,.1,300);
function size(){const w=innerWidth,h=innerHeight;R.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?62:45;cam.updateProjectionMatrix();}
on(window,'resize',size);size();
const RT=new THREE.WebGLRenderTarget(1280,720,{encoding:THREE.sRGBEncoding});RT.texture.encoding=THREE.sRGBEncoding;

const hemi=new THREE.HemisphereLight('#fff','#888',.8);scene.add(hemi);
const sun=new THREE.DirectionalLight('#fff',1);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-20,right:20,top:20,bottom:-20,near:1,far:80});sun.shadow.bias=-.0015;scene.add(sun,sun.target);
const spot=new THREE.SpotLight('#ffe7c2',0,30,.25,.6);scene.add(spot,spot.target);
const lamp=new THREE.PointLight('#ffb867',0,7,2);scene.add(lamp);

const mc={};
function M(c,o){const k=c+(o?JSON.stringify(o):'');return mc[k]||(mc[k]=new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.78},o||{})));}
const B=(c)=>new THREE.MeshBasicMaterial({color:c,toneMapped:false});
function box(w,h,d,mat,x,y,z,p){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);p.add(m);return m;}
function cyl(rt,rb,h,mat,x,y,z,p,seg){const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg||16),mat);m.position.set(x,y,z);p.add(m);return m;}
function tex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=4;t._c=c;t._d=draw;return t;}
function redraw(t,draw){if(draw)t._d=draw;const c=t._c;t._d(c.getContext('2d'),c.width,c.height);t.needsUpdate=true;}
function plane(w,h,map,x,y,z,p,basic){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),basic?new THREE.MeshBasicMaterial({map,toneMapped:false,transparent:true}):new THREE.MeshStandardMaterial({map,roughness:.6}));m.position.set(x,y,z);p.add(m);return m;}
function grad(top,bot){return tex(16,256,(g,w,h)=>{const l=g.createLinearGradient(0,0,0,h);l.addColorStop(0,top);l.addColorStop(1,bot);g.fillStyle=l;g.fillRect(0,0,w,h);});}
const F='"Be Vietnam Pro",system-ui,sans-serif',FS='"Playfair Display",Georgia,serif';
function fitFont(g,txt,max,size,weight,fam){let s=size;g.font=`${weight} ${s}px ${fam||F}`;while(g.measureText(txt).width>max&&s>24){s-=4;g.font=`${weight} ${s}px ${fam||F}`;}}
const TEXTS=[];/* textures redrawn after fonts load */
function ttex(w,h,draw){const t=tex(w,h,draw);TEXTS.push(t);return t;}

/* ---------- characters ---------- */
const G={body:new THREE.CylinderGeometry(.26,.36,.95,18),head:new THREE.SphereGeometry(.3,22,16),
 hair:new THREE.SphereGeometry(.325,22,12,0,Math.PI*2,0,Math.PI*.56),longH:new THREE.CylinderGeometry(.26,.31,.6,16),
 eye:new THREE.SphereGeometry(.038,8,6),arm:new THREE.CylinderGeometry(.075,.085,.58,10),hand:new THREE.SphereGeometry(.085,10,8),
 capTop:new THREE.BoxGeometry(.7,.045,.7),capBase:new THREE.CylinderGeometry(.25,.27,.16,16),tassel:new THREE.BoxGeometry(.03,.26,.03),
 stole:new THREE.BoxGeometry(.09,.62,.03),cheek:new THREE.SphereGeometry(.05,8,6),tie:new THREE.BoxGeometry(.07,.4,.03)};
const eyeM=M('#1a1414',{roughness:.3}),cheekM=M('#f39a8f');
function makeChar(o){
 const g=new THREE.Group(),top=o.gown?M('#1b2557'):M(o.shirt);
 const b=new THREE.Mesh(G.body,top);b.position.y=.72;g.add(b);
 const hd=new THREE.Group();hd.position.y=1.43;g.add(hd);g.userData.head=hd;
 const h=new THREE.Mesh(G.head,M(o.skin));hd.add(h);
 const hr=new THREE.Mesh(G.hair,M(o.hair));hr.position.set(0,.05,-.035);hr.rotation.x=-.28;hd.add(hr);
 if(o.long){const l=new THREE.Mesh(G.longH,M(o.hair));l.position.set(0,-.21,-.15);hd.add(l);}
 for(const s of[-1,1]){const e=new THREE.Mesh(G.eye,eyeM);e.position.set(s*.1,.01,.275);hd.add(e);
  const ck=new THREE.Mesh(G.cheek,cheekM);ck.position.set(s*.17,-.07,.24);ck.scale.z=.4;hd.add(ck);}
 const arms=[];for(const s of[-1,1]){const p=new THREE.Group();p.position.set(s*.34,1.1,0);
  const a=new THREE.Mesh(G.arm,top);a.position.y=-.28;p.add(a);const hn=new THREE.Mesh(G.hand,M(o.skin));hn.position.y=-.6;p.add(hn);p.rotation.z=s*.12;g.add(p);arms.push(p);}
 if(o.tie){const t=new THREE.Mesh(G.tie,M('#1f2d5c'));t.position.set(0,.98,.29);t.rotation.x=-.15;g.add(t);}
 if(o.gown){for(const s of[-1,1]){const st=new THREE.Mesh(G.stole,M('#c9a24a',{roughness:.5}));st.position.set(s*.11,.86,.3);st.rotation.x=-.12;g.add(st);}}
 if(o.cap){const c=new THREE.Group();c.position.y=1.71;const cm=M('#15151c');
  c.add(new THREE.Mesh(G.capBase,cm));const tp=new THREE.Mesh(G.capTop,cm);tp.position.y=.09;tp.rotation.y=Math.PI/4;c.add(tp);
  const ts=new THREE.Mesh(G.tassel,M('#d9b45a'));ts.position.set(.3,-.04,.1);c.add(ts);g.add(c);g.userData.cap=c;}
 g.userData.arms=arms;return g;}
function shadows(root,on){root.traverse(m=>{if(m.isMesh){m.castShadow=on;m.receiveShadow=on;}});}
function seat(c,y){c.position.y=y==null?-.3:y;c.userData.arms.forEach(a=>a.rotation.x=-.9);return c;}
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,pick=a=>a[Math.floor(rnd()*a.length)];
const SKINS=['#f1c9a5','#e8b48c','#d9a07a','#f5d6b8'],HAIR_ALL=['#1b1410','#1b1410','#2a1c14','#4a2c1d','#5a3524'],CASUAL=['#f4f4f2','#f4f4f2','#2c3550','#dfe4ea','#26262b','#9cb7d6','#c96f5a'];
const npc=(o)=>makeChar(Object.assign({shirt:pick(CASUAL),skin:pick(SKINS),hair:pick(HAIR_ALL),long:rnd()<.45},o||{}));
function bubble(text,w){const t=ttex(640,200,(g,W,H)=>{g.clearRect(0,0,W,H);g.fillStyle='#fff';g.strokeStyle='#1d1d24';g.lineWidth=8;
 const r=40;g.beginPath();g.moveTo(r+6,6);g.arcTo(W-6,6,W-6,H-50,r);g.arcTo(W-6,H-50,6,H-50,r);g.lineTo(W/2+30,H-50);g.lineTo(W/2,H-6);g.lineTo(W/2-20,H-50);g.arcTo(6,H-50,6,6,r);g.arcTo(6,6,W-6,6,r);g.closePath();g.fill();g.stroke();
 g.fillStyle='#1d1d24';g.textAlign='center';g.textBaseline='middle';fitFont(g,text,W-60,60,800);g.fillText(text,W/2,(H-50)/2+6);});
 const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,toneMapped:false,depthTest:false}));s.scale.set(w||1.7,(w||1.7)*200/640,1);s.renderOrder=10;s.visible=false;return s;}

/* ---------- sets ---------- */
const SETS={};
function mkSet(n,x){const g=new THREE.Group();g.position.x=x;scene.add(g);SETS[n]=g;return g;}
const EXT=mkSet('ext',0),CLS=mkSet('cls',100),HALL=mkSet('hall',200),CORR=mkSet('corr',300),CINE=mkSet('cine',400),GRP=mkSet('grp',500),SHOOT=mkSet('shoot',600),NIGHT=mkSet('night',700),DEF=mkSet('def',800);
const extCol=[[12,9,.6],[-12,9,.6],[17,9,.6],[-17,9,.6],[6,14.5,.25],[-6,14.5,.25]],corrCol=[];

/* EXT: cổng trường */
{const gnd=new THREE.Mesh(new THREE.PlaneGeometry(120,120),M('#cfc8bd'));gnd.rotation.x=-Math.PI/2;EXT.add(gnd);
 box(120,.02,9,M('#3c3d43'),0,.01,19,EXT);for(let x=-50;x<50;x+=4)box(1.8,.03,.18,M('#f2efe6'),x,.02,19,EXT);
 box(120,.12,5,M('#e4ddd2'),0,.06,12.5,EXT);
 const white=M('#f4f2ee'),glass=M('#36566b',{roughness:.15,metalness:.35}),red=M('#c8102e',{roughness:.5});
 box(18,4.2,8,glass,0,2.1,-1,EXT);for(let x=-8;x<=8;x+=2)box(.18,4.2,.18,white,x,2.1,3.05,EXT);
 box(16,15,7,white,0,11.7,-1.5,EXT);for(let y=5.4;y<19;y+=2.3)box(14.4,1.15,.1,glass,0,y,2.05,EXT);
 for(let x=-7;x<=7;x+=2.4)box(.22,15,.16,white,x,11.7,2.12,EXT);
 box(9,.35,3.2,red,0,4.35,3.9,EXT);
 plane(8,1.25,ttex(1024,160,(g,w,h)=>{g.fillStyle='#fff';g.fillRect(0,0,w,h);g.fillStyle='#c8102e';g.font=`800 82px ${F}`;g.textAlign='center';g.textBaseline='middle';fitFont(g,SNAME.toUpperCase(),w-40,82,800);g.fillText(SNAME.toUpperCase(),w/2,h/2+4);}),0,5.35,2.18,EXT);
 box(3.4,3,.1,M('#9fc3d6',{roughness:.1,metalness:.2,transparent:true,opacity:.7}),0,1.5,3.1,EXT);
 for(const x of[-12,12,-17,17]){box(.35,2.2,.35,M('#7a5a3e'),x,1.1,9,EXT);
  const s=new THREE.Mesh(new THREE.SphereGeometry(1.7,18,14),M('#5f9a4a'));s.position.set(x,3.4,9);EXT.add(s);
  const s2=new THREE.Mesh(new THREE.SphereGeometry(1.2,16,12),M('#78b35c'));s2.position.set(x+.6,4.4,9.4);EXT.add(s2);}
 for(const x of[-6,6]){box(.12,4,.12,M('#3a3a40'),x,2,14.5,EXT);box(.9,.18,.3,M('#3a3a40'),x+.35,4,14.5,EXT);}
 for(const x of[-25,25]){box(10,10,8,M(x<0?'#e9d9c4':'#d7dde3'),x,5,-1,EXT);for(let y=2;y<10;y+=2.4)box(8.5,1,.1,glass,x,y,3.05,EXT);}
 seed=3;for(let i=0;i<7;i++){const c=npc({shirt:pick(['#f4f4f2','#f4f4f2','#2c3550','#e7e2d8'])});
  c.position.set((i<4?-1:1)*(2.4+(i%4)*1.9+rnd()),0,5+rnd()*5);c.rotation.y=rnd()*6;EXT.add(c);extCol.push([c.position.x,c.position.z,.42]);}
 shadows(EXT,true);gnd.castShadow=false;}

/* CORR: hành lang các lớp học */
let gcSign;
{const L=30;{const cm=new THREE.Mesh(new THREE.BoxGeometry(4,3.2,L),M('#f2f2ef',{side:THREE.BackSide}));cm.position.set(0,1.6,-1);CORR.add(cm);}
 const ft=tex(128,128,(g,w,h)=>{g.fillStyle='#d6d5d1';g.fillRect(0,0,w,h);g.strokeStyle='#c2c1bc';g.lineWidth=3;g.strokeRect(0,0,w,h);});ft.wrapS=ft.wrapT=THREE.RepeatWrapping;ft.repeat.set(4,L);
 const fl=new THREE.Mesh(new THREE.PlaneGeometry(4,L),new THREE.MeshStandardMaterial({map:ft,roughness:.5}));fl.rotation.x=-Math.PI/2;fl.position.set(0,.005,-1);CORR.add(fl);
 for(let z=12;z>-15;z-=3)box(1.2,.03,.5,B('#ffffff'),0,3.17,z,CORR);
 const win=tex(256,160,(g,w,h)=>{g.fillStyle='#dcecf4';g.fillRect(0,0,w,h);seed=4;for(let r=0;r<2;r++)for(let k=0;k<6;k++){const x=20+k*42+r*12,y=95+r*36;
  g.fillStyle=pick(['#f4f4f2','#2c3550','#cfd8e3']);g.beginPath();g.ellipse(x,y+22,15,16,0,Math.PI,0);g.fill();g.fillStyle=pick(SKINS);g.beginPath();g.arc(x,y,11,0,7);g.fill();g.fillStyle=pick(HAIR_ALL);g.beginPath();g.arc(x,y-3,12,Math.PI,0);g.fill();}
  g.fillStyle='#fff';g.fillRect(150,18,90,50);});
 let n=301;
 for(const side of[-1,1])for(let z=9;z>-12;z-=5){
  const door=box(.08,2.2,1.1,M('#9a6a45'),side*1.97,1.1,z,CORR);
  const wm=new THREE.Mesh(new THREE.PlaneGeometry(2.2,1.1),new THREE.MeshBasicMaterial({map:win,toneMapped:false}));wm.position.set(side*1.98,1.75,z-2);wm.rotation.y=-side*Math.PI/2;CORR.add(wm);
  box(.05,.06,2.3,M('#7a7f86'),side*1.96,1.2,z-2,CORR);box(.05,.06,2.3,M('#7a7f86'),side*1.96,2.32,z-2,CORR);
  const num=(n===301&&MYCLS)?MYCLS:'Phòng '+n;n++;const pt=ttex(256,80,(g,w,h)=>{g.fillStyle='#1d2a4a';g.fillRect(0,0,w,h);g.fillStyle='#fff';g.font=`600 40px ${F}`;g.textAlign='center';g.textBaseline='middle';g.fillText(num,w/2,h/2+2);});
  const pm=plane(.6,.19,pt,side*1.95,2.45,z,CORR);pm.rotation.y=-side*Math.PI/2;}
 /* thảm đỏ + cửa phòng chiếu */
 box(1.6,.02,9,M('#9e1425'),0,.02,-10.5,CORR);
 box(2.4,2.6,.12,M('#5a0f1a',{roughness:.4}),0,1.3,-15.9,CORR);box(.04,2.6,.14,M('#2a060c'),0,1.3,-15.85,CORR);
 for(const s of[-.25,.25])box(.06,.5,.06,M('#d9b45a',{metalness:.6,roughness:.3}),s,1.25,-15.8,CORR);
 gcSign=ttex(1024,200,(g,w,h)=>{g.fillStyle='#0e1430';g.fillRect(0,0,w,h);g.strokeStyle='#e7c27a';g.lineWidth=6;g.strokeRect(14,14,w-28,h-28);
  g.fillStyle='#f3d796';g.shadowColor='#e7c27a';g.shadowBlur=24;g.font=`600 84px ${FS}`;g.textAlign='center';g.textBaseline='middle';g.fillText('Graduation Ceremony',w/2,h/2+6);});
 plane(3.2,.62,gcSign,0,2.85,-15.8,CORR,true);
 seed=12;for(let i=0;i<6;i++){const c=npc();const side=i%2?1:-1;c.position.set(side*(1.35+rnd()*.2),0,10-i*4.2);c.rotation.y=-side*Math.PI/2+(rnd()-.5);CORR.add(c);corrCol.push([c.position.x,c.position.z,.4]);}
 shadows(CORR,true);}

/* CINE: phòng chiếu một ghế */
let cineScreen,cinePlate;
{const room=new THREE.Mesh(new THREE.BoxGeometry(12,6.5,18),M('#1a0c12',{side:THREE.BackSide}));room.position.set(0,3.25,0);CINE.add(room);
 const cur=tex(512,64,(g,w,h)=>{for(let x=0;x<w;x+=32){const l=g.createLinearGradient(x,0,x+32,0);l.addColorStop(0,'#3d0710');l.addColorStop(.5,'#8a1424');l.addColorStop(1,'#3d0710');g.fillStyle=l;g.fillRect(x,0,32,h);}});
 cur.wrapS=THREE.RepeatWrapping;cur.repeat.set(4,1);
 for(const s of[-1,1]){const c=new THREE.Mesh(new THREE.PlaneGeometry(18,6.4),new THREE.MeshStandardMaterial({map:cur,roughness:.9}));c.position.set(s*5.95,3.2,0);c.rotation.y=-s*Math.PI/2;CINE.add(c);}
 const fl=new THREE.Mesh(new THREE.PlaneGeometry(12,18),M('#3a0a14',{roughness:1}));fl.rotation.x=-Math.PI/2;fl.position.y=.01;CINE.add(fl);
 box(9.6,5.6,.2,B('#050407'),0,3.1,-8.75,CINE);
 cineScreen=new THREE.Mesh(new THREE.PlaneGeometry(9,5.0625),new THREE.MeshBasicMaterial({map:RT.texture,toneMapped:false}));cineScreen.position.set(0,3.1,-8.6);CINE.add(cineScreen);
 for(const s of[-1,1]){const c=new THREE.Mesh(new THREE.PlaneGeometry(2.2,6.2),new THREE.MeshStandardMaterial({map:cur,roughness:.9}));c.position.set(s*5.4,3.1,-8.5);CINE.add(c);}
 for(let z=-6;z<9;z+=1.5)for(const s of[-1,1])box(.12,.04,.12,B('#ffcf85'),s*2.2,.04,z,CINE);
 /* ghế duy nhất */
 const vel=M('#a3192b',{roughness:.65}),blk=M('#1a1a1f');
 box(1.1,.25,.9,vel,0,.5,1.95,CINE);box(1.1,1.1,.22,vel,0,1.05,2.4,CINE);
 for(const s of[-1,1]){box(.14,.55,.9,blk,s*.62,.6,1.95,CINE);}box(.9,.38,.6,blk,0,.19,1.95,CINE);
 cinePlate=ttex(512,128,()=>{});
 plane(.7,.17,cinePlate,0,1.25,2.52,CINE,true);
 plane(5,.95,gcSign,0,6.05,-8.7,CINE,true);
 shadows(CINE,false);}

/* CLS: phòng học (năm nhất + bị la) */
let screenTex,teacher;const clsKids=[];
{const room=new THREE.Mesh(new THREE.BoxGeometry(14,3.6,16),M('#f3f3f1',{side:THREE.BackSide}));room.position.set(0,1.8,1);CLS.add(room);
 const ft=tex(128,128,(g,w,h)=>{g.fillStyle='#d9d9d6';g.fillRect(0,0,w,h);g.strokeStyle='#c4c4c0';g.lineWidth=3;g.strokeRect(0,0,w,h);});ft.wrapS=ft.wrapT=THREE.RepeatWrapping;ft.repeat.set(14,16);
 const fl=new THREE.Mesh(new THREE.PlaneGeometry(14,16),new THREE.MeshStandardMaterial({map:ft,roughness:.6}));fl.rotation.x=-Math.PI/2;fl.position.set(0,.005,1);CLS.add(fl);
 const ct=tex(128,128,(g,w,h)=>{g.fillStyle='#fafaf8';g.fillRect(0,0,w,h);g.strokeStyle='#cfcfca';g.lineWidth=4;g.strokeRect(0,0,w,h);});ct.wrapS=ct.wrapT=THREE.RepeatWrapping;ct.repeat.set(11,13);
 const ce=new THREE.Mesh(new THREE.PlaneGeometry(14,16),new THREE.MeshBasicMaterial({map:ct}));ce.rotation.x=Math.PI/2;ce.position.set(0,3.59,1);CLS.add(ce);
 for(let x=-4.5;x<=4.5;x+=3)for(let z=-5;z<=7;z+=3)box(1.1,.03,.6,B('#fff'),x,3.57,z,CLS);
 box(.5,.25,.45,M('#ececea'),.9,3.3,-2.5,CLS);
 const win=new THREE.Mesh(new THREE.PlaneGeometry(9,2.4),B('#dcebf4'));win.rotation.y=Math.PI/2;win.position.set(-6.98,1.85,-1);CLS.add(win);
 for(let z=-5.5;z<=3.5;z+=1.8)box(.08,2.5,.1,M('#5b5f66'),-6.93,1.85,z,CLS);
 const gb=new THREE.Mesh(new THREE.PlaneGeometry(11,1.5),M('#e3f1ef',{roughness:.15,metalness:.1}));gb.position.set(0,1.75,-6.96);CLS.add(gb);
 box(3.6,.12,.14,M('#d8d8d4'),1,3.2,-6.85,CLS);
 screenTex=ttex(1024,576,()=>{});
 const sc=new THREE.Mesh(new THREE.PlaneGeometry(3.4,1.95),new THREE.MeshBasicMaterial({map:screenTex,toneMapped:false}));sc.position.set(1,2.15,-6.88);CLS.add(sc);
 box(1,.75,.6,M('#f0efe9'),2.7,.38,-5.6,CLS);
 const deskM=M('#ece4d2'),metal=M('#e9e9e9',{roughness:.4,metalness:.3}),seatM=M('#d8c9a8');
 seed=11;const rows=[-3.6,-1.8,0,1.8,3.6,5.4],cols=[-4.2,0,4.2];
 for(const z of rows)for(const cx of cols){box(1.7,.05,.55,deskM,cx,.74,z,CLS);box(.04,.72,.5,metal,cx-.8,.37,z,CLS);box(.04,.72,.5,metal,cx+.8,.37,z,CLS);
  for(const s of[-.42,.42]){const x=cx+s,zz=z+.62;box(.48,.06,.46,seatM,x,.46,zz,CLS);box(.48,.42,.05,seatM,x,.76,zz+.24,CLS);
   if(z===5.4&&cx===-4.2)continue;if(rnd()<.1)continue;
   const c=seat(npc());c.position.set(x,-.3,zz-.05);c.userData.base=Math.PI+(rnd()-.5)*.4;c.rotation.y=c.userData.base;c.userData.ph=rnd()*6;CLS.add(c);clsKids.push(c);}}
 teacher=makeChar({shirt:'#eef2f7',skin:'#e8b48c',hair:'#1b1410',tie:1});teacher.position.set(2.4,0,-5.3);CLS.add(teacher);
 shadows(CLS,true);room.castShadow=fl.castShadow=false;}
const bTeacher=bubble('Chưa đạt, làm lại!',1.9);bTeacher.position.set(2.4,2.45,-5.3);CLS.add(bTeacher);

/* GRP: làm bài nhóm */
const grpKids=[];let bGrp1,bGrp2;
{const room=new THREE.Mesh(new THREE.BoxGeometry(10,3.4,10),M('#f1ebe2',{side:THREE.BackSide}));room.position.y=1.7;GRP.add(room);
 const fl=new THREE.Mesh(new THREE.PlaneGeometry(10,10),M('#b98a5e'));fl.rotation.x=-Math.PI/2;fl.position.y=.01;GRP.add(fl);
 cyl(1.05,1.05,.07,M('#f4efe6'),0,.76,0,GRP,32);cyl(.08,.12,.74,M('#6b6b70'),0,.37,0,GRP);
 box(.6,.03,.42,M('#c9cbd1',{metalness:.4,roughness:.3}),0,.81,.2,GRP);const ls=box(.6,.38,.03,M('#2a2c33'),0,1.0,-.02,GRP);ls.rotation.x=-.2;
 const scr=box(.54,.32,.01,B('#9fd2ff'),0,1.0,0,GRP);scr.rotation.x=-.2;
 const notes=['#fff3a8','#ffd6e0','#d4f1d1','#d6e6ff','#ffe1b3'];seed=8;
 for(let i=0;i<22;i++){const p=box(.32,.32,.01,M(pick(notes)),-2.4+(i%7)*.8+rnd()*.1,1.3+Math.floor(i/7)*.45+rnd()*.05,-4.98,GRP);p.rotation.z=(rnd()-.5)*.25;}
 box(5.6,.06,.06,M('#444'),0,2.75,-4.97,GRP);
 cyl(.25,.2,.25,M('#d9d2c4'),.55,.9,-.4,GRP);cyl(.06,.06,.18,M('#f6f1e8'),-.6,.88,.3,GRP);
 seed=40;const ang=[.9,2.5,-2.4,-.9];
 for(let i=0;i<3;i++){const a=ang[i+1],c=npc();c.position.set(Math.sin(a)*1.55,0,Math.cos(a)*1.55);c.rotation.y=a+Math.PI;GRP.add(c);grpKids.push(c);}
 shadows(GRP,true);room.castShadow=fl.castShadow=false;
 bGrp1=bubble('Ý này chưa ổn!',1.7);bGrp1.position.set(Math.sin(2.5)*1.55,2.35,Math.cos(2.5)*1.55);GRP.add(bGrp1);
 bGrp2=bubble('Chốt phương án!',1.7);bGrp2.position.set(Math.sin(.9)*1.55,2.35,Math.cos(.9)*1.55);GRP.add(bGrp2);}

/* SHOOT: buổi quay phim */
let clapTop,bShoot,shootActor;
{const gnd=new THREE.Mesh(new THREE.PlaneGeometry(60,60),M('#7fa65a'));gnd.rotation.x=-Math.PI/2;SHOOT.add(gnd);
 box(3,.02,40,M('#cdb995'),0,.01,-5,SHOOT);
 seed=14;for(let i=0;i<14;i++){const x=(rnd()<.5?-1:1)*(4+rnd()*12),z=-4-rnd()*20;box(.3,1.8,.3,M('#7a5a3e'),x,.9,z,SHOOT);
  const s=new THREE.Mesh(new THREE.SphereGeometry(1.2+rnd()*.6,16,12),M(pick(['#4f8a3e','#5f9a4a','#6aa653'])));s.position.set(x,2.8,z);SHOOT.add(s);}
 for(let x=-8;x<=8;x+=4){box(.1,3.2,.1,M('#3a3a40'),x+.5,1.6,-9,SHOOT);const b=new THREE.Mesh(new THREE.SphereGeometry(.18,10,8),B('#ffe2a6'));b.position.set(x+.5,3.2,-9);SHOOT.add(b);}
 /* máy quay + chân */
 for(let i=0;i<3;i++){const a=i*2.1,l=cyl(.02,.02,1.3,M('#222'),Math.sin(a)*.22,.62,.4+Math.cos(a)*.22,SHOOT,6);l.rotation.set(Math.cos(a)*.3,0,-Math.sin(a)*.3);}
 box(.28,.26,.46,M('#1f1f24'),0,1.35,.35,SHOOT);const lens=cyl(.09,.11,.22,M('#111'),0,1.36,.05,SHOOT);lens.rotation.x=Math.PI/2;box(.2,.14,.04,B('#7fd0ff'),.17,1.42,.55,SHOOT);
 /* đèn softbox */
 cyl(.025,.025,2,M('#2a2a2e'),-1.9,1,-1.2,SHOOT,6);const sb=box(.9,.7,.3,B('#fff4de'),-1.9,2.1,-1.2,SHOOT);sb.rotation.y=.7;
 shootActor=npc({shirt:'#c96f5a'});shootActor.position.set(0,0,-3);SHOOT.add(shootActor);
 const clapper=npc({shirt:'#26262b'});clapper.position.set(.9,0,-2.3);clapper.rotation.y=-.5;clapper.userData.arms[0].rotation.x=-1.3;SHOOT.add(clapper);
 const cb=new THREE.Group();cb.position.set(.62,1.22,-1.95);SHOOT.add(cb);box(.34,.24,.03,M('#1d1d22'),0,0,0,cb);
 clapTop=new THREE.Group();clapTop.position.set(-.17,.13,0);cb.add(clapTop);box(.34,.06,.03,M('#f2f2f2'),.17,.03,0,clapTop);
 const boom=npc({shirt:'#2c3550'});boom.position.set(-1.1,0,-.6);boom.rotation.y=.6;boom.userData.arms.forEach(a=>a.rotation.x=-2.6);SHOOT.add(boom);
 const pole=cyl(.02,.02,2.2,M('#555'),-.9,2.6,-1.4,SHOOT,6);pole.rotation.x=1.1;cyl(.08,.08,.35,M('#3b3b3b'),-.9,3.1,-2.4,SHOOT,8).rotation.x=Math.PI/2;
 shadows(SHOOT,true);gnd.castShadow=false;
 bShoot=bubble('Cắt! Quay lại lần nữa!',2);bShoot.position.set(0,2.5,1);SHOOT.add(bShoot);}

/* NIGHT: những đêm dài */
let tears=[];
{const room=new THREE.Mesh(new THREE.BoxGeometry(7,3.2,7),M('#2b3555',{side:THREE.BackSide}));room.position.set(0,1.6,0);NIGHT.add(room);
 const fl=new THREE.Mesh(new THREE.PlaneGeometry(7,7),M('#4a3a35'));fl.rotation.x=-Math.PI/2;fl.position.y=.01;NIGHT.add(fl);
 plane(1.8,1.3,tex(256,192,(g,w,h)=>{const l=g.createLinearGradient(0,0,0,h);l.addColorStop(0,'#0b1330');l.addColorStop(1,'#243a6b');g.fillStyle=l;g.fillRect(0,0,w,h);
  g.fillStyle='#fff6d8';g.beginPath();g.arc(180,55,26,0,7);g.fill();g.fillStyle='#0f1a3e';g.beginPath();g.arc(192,48,24,0,7);g.fill();
  g.fillStyle='#fff';for(let i=0;i<30;i++)g.fillRect((i*53)%w,(i*37)%(h-60),2,2);g.fillStyle='#16203f';g.fillRect(0,h-50,w,50);
  g.fillStyle='#e8c26a';for(let i=0;i<14;i++)g.fillRect(10+i*18,h-40+(i%3)*10,6,6);g.strokeStyle='#cfd3dc';g.lineWidth=8;g.strokeRect(0,0,w,h);g.beginPath();g.moveTo(w/2,0);g.lineTo(w/2,h);g.stroke();}),-1.4,1.9,-3.48,NIGHT,true);
 plane(.6,.6,ttex(128,128,(g,w,h)=>{g.fillStyle='#f5f1e6';g.beginPath();g.arc(64,64,60,0,7);g.fill();g.strokeStyle='#333';g.lineWidth=4;g.stroke();
  g.lineCap='round';g.lineWidth=7;g.beginPath();g.moveTo(64,64);g.lineTo(64,28);g.stroke();g.lineWidth=5;g.beginPath();g.moveTo(64,64);g.lineTo(84,64);g.stroke();
  g.fillStyle='#c8102e';g.font=`800 22px ${F}`;g.textAlign='center';g.fillText('2:00',64,104);}),1.4,2.3,-3.48,NIGHT,true);
 box(1.6,.06,.8,M('#8a6a4c'),0,.76,.45,NIGHT);for(const s of[-.75,.75])box(.06,.74,.75,M('#6b5039'),s,.37,.45,NIGHT);
 box(.5,.03,.36,M('#c9cbd1',{metalness:.4,roughness:.3}),0,.8,.42,NIGHT);const ls=box(.5,.33,.02,M('#2a2c33'),0,.97,.62,NIGHT);ls.rotation.x=.2;
 const scr=box(.46,.29,.01,B('#a8d4ff'),0,.97,.605,NIGHT);scr.rotation.x=.2;
 cyl(.02,.02,.5,M('#333'),.6,1.05,.6,NIGHT,6);const sh=cyl(.08,.18,.18,B('#ffcf8a'),.6,1.3,.55,NIGHT);
 for(let i=0;i<4;i++)box(.3,.04,.22,M(pick(['#e0c9a6','#f6f1e8','#c96f5a'])),-.55,.8+i*.045,.35,NIGHT).rotation.y=i*.2;
 box(1.6,.5,2.4,M('#6f7fb0'),2.5,.25,-2,NIGHT);box(1.6,.14,2.4,M('#e9e3f0'),2.5,.56,-2,NIGHT);
 shadows(NIGHT,true);room.castShadow=fl.castShadow=false;}

/* DEF: bảo vệ trước hội đồng */
let defScreen,committee=[],bDef;
{const room=new THREE.Mesh(new THREE.BoxGeometry(12,3.6,12),M('#eef0f2',{side:THREE.BackSide}));room.position.set(0,1.8,-1);DEF.add(room);
 const fl=new THREE.Mesh(new THREE.PlaneGeometry(12,12),M('#c9ccd2'));fl.rotation.x=-Math.PI/2;fl.position.set(0,.01,-1);DEF.add(fl);
 box(5.2,.08,1,M('#e9e5dc'),0,.78,-3.2,DEF);box(5.2,.7,.06,M('#1f3f9e'),0,.42,-2.72,DEF);
 seed=50;const roles=['Thư ký','Chủ tịch','Phản biện'];
 for(let i=0;i<3;i++){const x=-1.7+i*1.7;box(.55,.5,.5,M('#3a3a42'),x,.25,-3.9,DEF);box(.55,.9,.1,M('#3a3a42'),x,.75,-4.18,DEF);
  const c=seat(makeChar({shirt:pick(['#f4f4f2','#e9edf3']),skin:pick(SKINS),hair:pick(['#1b1410','#3a3a3a','#9a9a9a']),tie:i!==0,long:i===0}),-.28);c.position.set(x,-.28,-3.85);DEF.add(c);committee.push(c);
  const role=roles[i];const nt=ttex(256,80,(g,w,h)=>{g.fillStyle='#fff';g.fillRect(0,0,w,h);g.fillStyle='#1d2a4a';g.font=`600 38px ${F}`;g.textAlign='center';g.textBaseline='middle';g.fillText(role,w/2,h/2+2);});
  const nm=plane(.5,.16,nt,x,.92,-2.8,DEF);nm.rotation.x=-.3;}
 cyl(.08,.1,.3,M('#d8e0e8',{roughness:.2}),2.2,.97,-3.1,DEF);for(let i=0;i<6;i++){const f=new THREE.Mesh(new THREE.SphereGeometry(.09,8,6),M(['#f6c6d6','#fff','#e98aa8'][i%3]));f.position.set(2.2+Math.sin(i)*.1,1.2+(i%2)*.06,-3.1+Math.cos(i)*.1);DEF.add(f);}
 defScreen=ttex(1024,576,()=>{});
 plane(3.6,2.03,defScreen,0,2.25,-6.95,DEF,true);
 box(.7,1.05,.45,M('#6b4a32'),.0,.53,.25,DEF);
 shadows(DEF,true);room.castShadow=fl.castShadow=false;
 bDef=bubble('Chúc mừng em, em đạt!',2);bDef.position.set(0,2.35,-3.85);DEF.add(bDef);}

/* HALL: lễ tốt nghiệp */
let ledTex,grads=[],beams=[];
{const fl=new THREE.Mesh(new THREE.PlaneGeometry(40,40),M('#1a1720',{roughness:.9}));fl.rotation.x=-Math.PI/2;fl.position.z=2;HALL.add(fl);
 box(40,16,.5,M('#0b0a12'),0,8,-12.6,HALL);
 box(22,1.2,5,M('#4a2a26'),0,.6,-9.8,HALL);box(22,.1,.2,M('#c8102e',{emissive:'#7a0612'}),0,1.15,-7.3,HALL);
 box(26,.9,.3,M('#b0121f',{emissive:'#40040a'}),0,.45,-7.1,HALL);
 ledTex=ttex(1280,640,()=>{});
 const led=new THREE.Mesh(new THREE.PlaneGeometry(16,8),new THREE.MeshBasicMaterial({map:ledTex,toneMapped:false}));led.position.set(0,6.4,-12.3);HALL.add(led);
 const pts=[];seed=5;for(let i=0;i<900;i++){const side=rnd()<.5?-1:1;pts.push(side*(8.4+rnd()*10),.5+rnd()*15,-12.3+rnd()*.1);}
 const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
 HALL.add(new THREE.Points(pg,new THREE.PointsMaterial({color:'#fff6e8',size:.07,toneMapped:false})));
 const hsu=tex(512,200,(g,w,h)=>{g.font=`800 150px ${F}`;g.textAlign='center';g.textBaseline='middle';g.shadowColor='#fff';g.shadowBlur=30;g.fillStyle='#fff';fitFont(g,ABBR,w-20,150,800);g.fillText(ABBR,w/2,h/2+8);g.fillText(ABBR,w/2,h/2+8);});
 const hm=new THREE.Mesh(new THREE.PlaneGeometry(3.4,1.33),new THREE.MeshBasicMaterial({map:hsu,transparent:true,toneMapped:false,depthWrite:false}));hm.position.set(0,1.95,-7.6);HALL.add(hm);
 const fc=['#f6c6d6','#ffffff','#e98aa8','#f3e3ea','#c94f7c'];seed=9;
 for(let i=0;i<90;i++){const s=new THREE.Mesh(new THREE.SphereGeometry(.16+rnd()*.14,10,8),M(pick(fc)));const side=rnd()<.5?-1:1;
  const x=rnd()<.6?(rnd()-.5)*4.4:side*(9+rnd()*2);s.position.set(x,1.25+rnd()*.5,-7.8+rnd()*.6);HALL.add(s);}
 for(let i=0;i<6;i++){const cg=new THREE.ConeGeometry(1.4,15,24,1,true);cg.translate(0,-7.5,0);
  const b=new THREE.Mesh(cg,new THREE.MeshBasicMaterial({color:i%2?'#a9c2ff':'#fff0d6',transparent:true,opacity:.07,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));
  b.position.set(-10+i*4,15,-6);b.userData.o=i;HALL.add(b);beams.push(b);}
 const chairM=M('#f4f4f6'),bowM=M('#1f3f9e',{roughness:.5});seed=21;
 for(let r=0;r<6;r++)for(let k=0;k<14;k++){const x=k<7?-8+k*1.08:1.52+(k-7)*1.08,z=1+r*1.25;
  box(.6,.5,.55,chairM,x,.25,z+.12,HALL);box(.6,.85,.1,chairM,x,.7,z+.4,HALL);box(.34,.2,.06,bowM,x,.95,z+.47,HALL);
  if(r===0&&k===7)continue;
  const c=makeChar({gown:1,cap:1,skin:pick(SKINS),hair:pick(HAIR_ALL),long:rnd()<.45});
  c.position.set(x,-.25,z);c.rotation.y=Math.PI;c.userData.v=5+rnd()*3;c.userData.sp=(rnd()-.5)*12;c.userData.d=rnd()*.5;
  c.userData.arms.forEach(a=>a.rotation.x=-.4);HALL.add(c);grads.push(c);}}
/* v129: sân khấu — MC, thầy trao bằng, tấm bằng */
const STX=5.1,STY=.98,STZ=-9.7,diploma=new THREE.Group();
const stTeacher=makeChar({shirt:'#26262b',skin:'#e8b48c',hair:'#1b1410',tie:1}),stMC=makeChar({shirt:'#f4f4f2',skin:'#f5d6b8',hair:'#2a1c14',long:1});
{stTeacher.position.set(3.9,STY,STZ);stTeacher.rotation.y=Math.PI/2;HALL.add(stTeacher);
 stMC.position.set(2.3,STY,-9.2);stMC.rotation.y=.45;HALL.add(stMC);
 box(.75,1.05,.5,M('#6b4a32'),2.45,1.72,-8.65,HALL).rotation.y=.45;cyl(.015,.015,.4,M('#15151c'),2.42,2.4,-8.7,HALL,8);
 box(.62,.44,.05,M('#b0121f',{roughness:.45}),0,0,0,diploma);box(.44,.28,.06,M('#e7c27a',{roughness:.4}),0,0,0,diploma);box(.4,.24,.065,M('#b0121f',{roughness:.45}),0,0,0,diploma);HALL.add(diploma);}
const bStage=bubble('Chúc mừng em!',1.2);bStage.position.set(4.1,STY+2.05,STZ);HALL.add(bStage);
const CN=450,conf=new THREE.InstancedMesh(new THREE.PlaneGeometry(.09,.15),new THREE.MeshBasicMaterial({side:THREE.DoubleSide,toneMapped:false}),CN);
const cd=[],dm=new THREE.Object3D(),ccols=['#d0202e','#e7c27a','#ffffff','#3b6fe0','#f6c6d6'].map(c=>new THREE.Color(c));
seed=31;for(let i=0;i<CN;i++){cd.push({x:(rnd()-.5)*22,y:9+rnd()*10,z:-3+rnd()*12,v:.7+rnd()*.9,r:rnd()*6,s:rnd()*3});conf.setColorAt(i,ccols[i%5]);}
conf.visible=false;HALL.add(conf);

/* ---------- lighting per set ---------- */
const LIGHT={
 ext:{bg:grad('#6fa6cf','#ffd9ad'),fog:['#f4d2ae',40,110],h:['#dfefff','#a08a72',.75],s:['#ffe1b8',1.5],sp:[-14,20,22],st:[0,0,4]},
 corr:{bg:'#f2f2ef',h:['#ffffff','#c9c6bf',.95],s:['#fff6e8',.55],sp:[-6,9,4],st:[0,0,-2]},
 cine:{bg:'#0a0508',h:['#6a5060','#140a0e',.35],s:['#bcd0ff',.35],sp:[0,6,-8],st:[0,0,2]},
 cls:{bg:'#f2f2f0',h:['#ffffff','#c9c6bf',.95],s:['#fff6e8',.75],sp:[-12,8,2],st:[1,0,0]},
 grp:{bg:'#f1ebe2',h:['#fff6ea','#b49a80',.9],s:['#ffe6c4',.8],sp:[-4,8,5],st:[0,0,0]},
 shoot:{bg:grad('#f29a6b','#ffe0a8'),fog:['#f6c79a',18,60],h:['#ffd2a8','#5a6a3a',.7],s:['#ffab6b',1.6],sp:[12,6,6],st:[0,0,-1]},
 night:{bg:'#0b1028',h:['#3a4a80','#120c18',.35],s:['#8fa8ff',.35],sp:[-3,6,-6],st:[0,0,0]},
 def:{bg:'#eef0f2',h:['#ffffff','#c2c6cc',1],s:['#fff8ee',.6],sp:[4,9,6],st:[0,0,-2]},
 hall:{bg:'#07060c',fog:['#07060c',26,60],h:['#8a7fb8','#1a1018',.55],s:['#ffdcb5',.9],sp:[0,14,-4],st:[0,0,6]}};
for(const k in LIGHT){const L=LIGHT[k];L.bgo=typeof L.bg==='string'?new THREE.Color(L.bg):L.bg;L.fogo=L.fog?new THREE.Fog(...L.fog):null;}
let lit='';
function light(n){if(n===lit)return;lit=n;const L=LIGHT[n],ox=SETS[n].position.x;for(const k in SETS)SETS[k].visible=k===n;
 scene.background=L.bgo;scene.fog=L.fogo;hemi.color.set(L.h[0]);hemi.groundColor.set(L.h[1]);hemi.intensity=L.h[2];
 sun.color.set(L.s[0]);sun.intensity=L.s[1];sun.position.set(L.sp[0]+ox,L.sp[1],L.sp[2]);sun.target.position.set(L.st[0]+ox,L.st[1],L.st[2]);
 spot.position.set(201.52,14,4);spot.target.position.set(201.52,0,1);lamp.position.set(700.6,1.25,.5);
 spot.visible=n==='hall';lamp.intensity=n==='night'?2.2:0;}

/* ---------- protagonist ---------- */
let P={};
function rebuildP(){for(const k in P)P[k].parent&&P[k].parent.remove(P[k]);
 const base={shirt:S.shirt,skin:S.skin,hair:S.hair,long:S.long};
 const mk=(grp,o,sh)=>{const c=makeChar(Object.assign({},base,o||{}));grp.add(c);shadows(c,sh!==false);return c;};
 P.ext=mk(EXT);P.ext.position.set(0,0,13.5);P.ext.rotation.y=Math.PI;
 P.corr=mk(CORR);P.cine=mk(CINE,null,false);
 P.c1=seat(mk(CLS));P.c1.position.set(-4.62,-.3,6.0);P.c1.rotation.y=Math.PI;
 P.c4=mk(CLS);P.c4.position.set(-.3,0,-5.4);P.c4.rotation.y=.35;
 P.grp=mk(GRP);P.grp.position.set(Math.sin(.9)*1.55,0,Math.cos(.9)*1.55);P.grp.rotation.y=.9+Math.PI;
 P.shoot=mk(SHOOT);P.shoot.position.set(0,0,.95);P.shoot.rotation.y=Math.PI;P.shoot.userData.arms.forEach(a=>a.rotation.x=-1.25);
 P.night=seat(mk(NIGHT),-.28);P.night.position.set(0,-.28,-.15);P.night.rotation.y=0;
 tears=[];for(const s of[-1,1]){const t=new THREE.Mesh(new THREE.SphereGeometry(.035,8,6),B('#8fd0ff'));t.position.set(s*.1,1.38,.29);P.night.add(t);tears.push(t);}
 P.def=mk(DEF,{shirt:'#f4f4f2',tie:1});P.def.position.set(0,0,.7);P.def.rotation.y=Math.PI;
 P.hall=makeChar({gown:1,cap:1,skin:S.skin,hair:S.hair,long:S.long});HALL.add(P.hall);P.hall.position.set(1.52,-.25,1);P.hall.rotation.y=Math.PI;
 P.stage=makeChar({gown:1,cap:1,skin:S.skin,hair:S.hair,long:S.long});HALL.add(P.stage);P.stage.visible=false;
 P.hall.userData.v=6.5;P.hall.userData.sp=5;P.hall.userData.d=0;P.hall.userData.arms.forEach(a=>a.rotation.x=-.4);}
rebuildP();

/* personal textures */
const shortName=()=>S.name.trim().split(/\s+/).slice(-2).join(' ')||'Em';
const SL={k:'welcome'};
function drawSlide(g,w,h){g.fillStyle='#fbfbf8';g.fillRect(0,0,w,h);g.textAlign='center';
 if(SL.k==='welcome'){g.fillStyle='#c8102e';g.fillRect(0,0,w,18);g.fillStyle='#1d1d24';fitFont(g,MAJOR+' · '+SNAME,w-80,40,400);g.fillText(MAJOR+' · '+SNAME,w/2,200);g.font=`800 78px ${F}`;g.fillText('Chào mừng tân sinh viên',w/2,310);g.font=`400 32px ${F}`;g.fillStyle='#666';g.fillText([EY&&'Khóa '+EY,MYCLS&&'Lớp '+MYCLS].filter(Boolean).join(' · ')||'Buổi học đầu tiên',w/2,390);}
 else{g.fillStyle='#1d1d24';g.textAlign='left';g.font=`800 52px ${F}`;g.fillText('Kế hoạch truyền thông · bản 1',60,100);g.font=`400 34px ${F}`;
  ['Mục tiêu: tăng nhận biết…','Thông điệp: (chưa rõ)','Kênh: Facebook, TikTok…','Ngân sách: ?'].forEach((t,i)=>g.fillText('• '+t,70,190+i*70));
  g.strokeStyle='#e0202e';g.lineWidth=12;g.lineCap='round';g.beginPath();g.moveTo(640,180);g.lineTo(900,440);g.moveTo(900,180);g.lineTo(640,440);g.stroke();
  g.fillStyle='#e0202e';g.font=`800 48px ${F}`;g.textAlign='center';g.fillText('Làm lại!',770,520);}}
function drawPersonal(){
 TEXTS.forEach(t=>redraw(t));
 redraw(cinePlate,(g,w,h)=>{g.clearRect(0,0,w,h);g.fillStyle='#e7c27a';g.fillRect(0,0,w,h);g.fillStyle='#2a0a10';fitFont(g,shortName(),w-40,64,800);g.textAlign='center';g.textBaseline='middle';g.fillText(shortName(),w/2,h/2+4);});
 redraw(screenTex,drawSlide);
 redraw(defScreen,(g,w,h)=>{const l=g.createLinearGradient(0,0,w,h);l.addColorStop(0,'#0e1a3a');l.addColorStop(1,'#1f3f9e');g.fillStyle=l;g.fillRect(0,0,w,h);g.fillStyle='#e7c27a';g.fillRect(60,80,120,8);
  g.fillStyle='#fff';g.font=`600 34px ${F}`;g.fillText('KHÓA LUẬN TỐT NGHIỆP',60,150);g.font=`800 64px ${F}`;g.fillText('Chiến dịch truyền thông',60,260);g.fillText('cho thương hiệu Việt',60,340);
  g.font=`400 34px ${F}`;g.fillStyle='#cfd8ee';g.fillText('Sinh viên: '+S.name,60,450);fitFont(g,MAJOR+' · '+SNAME,900,34,400);g.fillText(MAJOR+' · '+SNAME,60,500);});
 redraw(ledTex,(g,w,h)=>{const rg=g.createRadialGradient(w*.35,h*.5,40,w*.4,h*.5,w*.8);rg.addColorStop(0,'#5a0f1a');rg.addColorStop(.6,'#24060c');rg.addColorStop(1,'#0b0206');g.fillStyle=rg;g.fillRect(0,0,w,h);
  g.strokeStyle='rgba(231,194,122,.35)';g.lineWidth=3;for(let i=0;i<5;i++){g.beginPath();g.arc(-80,h+60,300+i*70,-1.2,-.2);g.stroke();}
  g.textAlign='left';g.fillStyle='rgba(255,255,255,.9)';g.font=`800 30px ${F}`;g.fillText(ISHSU?'HOA SEN UNIVERSITY':SNAME.toUpperCase(),60,70);
  g.fillStyle='#e7c27a';g.font=`600 30px ${F}`;g.fillText('LỄ TỐT NGHIỆP',60,150);
  g.font=`600 80px ${FS}`;g.fillText('Tân Cử Nhân',60,250);g.font=`600 34px ${F}`;g.fillStyle='#f2dcb0';fitFont(g,MAJOR.toUpperCase(),640,34,600);g.fillText(MAJOR.toUpperCase(),60,310);
  g.fillStyle='#fff';fitFont(g,S.name.toUpperCase(),700,78,800);g.fillText(S.name.toUpperCase(),60,420);
  g.fillStyle='rgba(255,255,255,.6)';g.font=`400 26px ${F}`;g.fillText('Cảm ơn em vì những năm tháng ở '+(ISHSU?'Hoa Sen':ABBR),60,480);
  {const b=[ME.rank&&'Tốt nghiệp loại '+ME.rank,ME.credits&&ME.credits+' tín chỉ',GD&&fmtD(GD)].filter(Boolean).join('  ·  ');if(b){g.fillStyle='#e7c27a';fitFont(g,b,700,30,600);g.fillText(b,60,540);}}
  const cx=w*.78,cy=h*.56;g.fillStyle='rgba(231,194,122,.18)';g.beginPath();g.arc(cx,cy,230,0,7);g.fill();
  g.fillStyle='#1b2557';g.beginPath();g.ellipse(cx,cy+250,200,170,0,Math.PI,0);g.fill();
  g.fillStyle='#c9a24a';g.fillRect(cx-60,cy+80,22,140);g.fillRect(cx+38,cy+80,22,140);
  g.fillStyle=S.skin;g.beginPath();g.arc(cx,cy-10,110,0,7);g.fill();
  g.fillStyle=S.hair;g.beginPath();g.arc(cx,cy-30,116,Math.PI*1.02,Math.PI*1.98);g.fill();if(S.long){g.fillRect(cx-118,cy-40,40,150);g.fillRect(cx+78,cy-40,40,150);}
  g.fillStyle='#15151c';g.beginPath();g.moveTo(cx-160,cy-120);g.lineTo(cx,cy-190);g.lineTo(cx+160,cy-120);g.lineTo(cx,cy-60);g.closePath();g.fill();g.fillRect(cx-80,cy-120,160,40);
  g.fillStyle='#1a1414';g.beginPath();g.arc(cx-38,cy,10,0,7);g.arc(cx+38,cy,10,0,7);g.fill();});}

/* ---------- film ---------- */
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const ease=x=>x<.5?2*x*x:1-(-2*x+2)**2/2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const HOFF=22.8;/* hall time = T - HOFF */
const STG0=47.8,STG=15;/* v129: cảnh sân khấu chèn vào giữa lễ tốt nghiệp */
const inStage=T=>T>=STG0&&T<STG0+STG,hallT=T=>T<STG0?T-HOFF:Math.max(STG0,T-STG)-HOFF;
const SSHOTS=[/* theo giây u = T - STG0 */
 {a:0,b:4.4,p0:V(6.4,3.5,-2.2),p1:V(5.4,3,-3.9),l0:V(4.9,2.5,-9.6),l1:V(4.7,2.4,-9.6)},
 {a:4.4,b:9,p0:V(4.6,2.75,-5.4),p1:V(4.5,2.6,-6.3),l0:V(4.55,2.4,-9.7),l1:V(4.5,2.5,-9.7)},
 {a:9,b:11.6,p0:V(6.3,3.9,-12.1),p1:V(5.8,4.1,-12.1),l0:V(3.9,1.7,-4),l1:V(3.8,1.6,-4)},
 {a:11.6,b:1e9,p0:V(5.1,2.5,-6.9),p1:V(5.1,2.7,-5.6),l0:V(5.15,2.55,-9.7),l1:V(5.15,2.6,-9.7),len:3.4}];
const FSHOTS=[
 {a:0,b:10,set:'cls',p0:V(-1,2.7,1.4),p1:V(-2.5,2,3.1),l0:V(-4.4,1,6),l1:V(-4.62,1.1,6)},
 {a:10,b:17,set:'grp',p0:V(3.6,3,4.2),p1:V(-1.6,2.1,3.4),l0:V(0,.9,0),l1:V(0,1.1,0)},
 {a:17,b:24,set:'shoot',p0:V(4.6,1.8,3.6),p1:V(2.2,1.5,2.5),l0:V(0,1.2,-1),l1:V(0,1.3,-1.4)},
 {a:24,b:30,set:'cls',p0:V(2.7,1.85,-1.1),p1:V(1.9,1.6,-2.6),l0:V(.7,1.4,-5.4),l1:V(.3,1.3,-5.4)},
 {a:30,b:36,set:'night',p0:V(1.9,1.95,2.7),p1:V(1.15,1.75,1.95),l0:V(0,1.1,-.2),l1:V(0,1.15,-.2)},
 {a:36,b:43,set:'def',p0:V(3.4,2,4.2),p1:V(1.5,1.6,2.9),l0:V(0,1.3,-2.2),l1:V(0,1.35,-1.4)},
 {a:43+HOFF-HOFF,b:1e9,set:'hall'}];
const HSHOTS=[
 {a:20.2,b:25,p0:V(0,10,26),p1:V(0,6.5,15),l0:V(0,5,-8),l1:V(0,5.4,-9)},
 {a:25,b:29.4,p0:V(1.5,2.2,5),p1:V(1.5,2.6,2.2),l0:V(1,5.8,-12),l1:V(0,6.2,-12)},
 {a:29.4,b:35,p0:V(3,1.2,-3.5),p1:V(2,4.5,-5.5),l0:V(1,2.4,4),l1:V(1,5,4)},
 {a:35,b:1e9,orbit:1}];
const yl=(o,lab)=>EY?`${GY?Math.min(EY+o,GY):EY+o} · ${lab}`:lab;
const CHAPS=[[0,10,yl(0,'Năm nhất'),'Ngày đầu bước vào lớp'],[10,17,yl(1,'Năm hai'),'Những bài tập nhóm'],[17,24,yl(2,'Năm ba'),'Những buổi quay phim'],[24,30,yl(2,'Năm ba'),'Những lần bị thầy cô la'],[30,36,yl(3,'Năm tư'),'Những đêm dài'],[36,43,GY&&EY?`${GY} · Năm cuối`:'Năm cuối','Bảo vệ trước hội đồng'],[43,57+STG,GD?fmtD(GD):'Hôm nay','Lễ tốt nghiệp']];
const SUBS=[[1,5,()=>'Một bộ phim về '+S.name],[5.8,9.8,()=>(EY?'Năm '+EY+'. ':'Năm nhất. ')+(HOME&&!SAIGON?'Mới từ '+homeShort+' vào, ngồi góc cuối lớp, chưa quen ai.':'Ngồi góc cuối lớp, chưa quen ai, chưa dám nói nhiều.')],
 [10.4,16.8,'Rồi những bài tập nhóm: cãi nhau, giận nhau, rồi vẫn làm tới cùng.'],[17.4,23.8,'Những buổi quay phim tới tối mịt, quay đi quay lại một cảnh.'],
 [24.4,29.8,'Có những lần bị thầy cô la… và la rất thật.'],[30.4,35.8,()=>ME.credits?'Có những đêm 2 giờ sáng, ngồi khóc một mình bên laptop. '+ME.credits+' tín chỉ, không cái nào dễ.':'Có những đêm 2 giờ sáng, ngồi khóc một mình bên laptop.'],
 [36.4,42.8,'Rồi tới ngày đứng trước hội đồng.'],[43.4,47.8,'Và hôm nay…'],[48.2,52.6,()=>'Xin mời tân cử nhân '+S.name+' bước lên sân khấu.'],[53.2,56.6,'Vài bước chân thôi, mà em đã đi rất lâu để tới.'],[57,59.3,'Cả hội trường vỗ tay cho em.'],[59.7,62.6,'Giây phút này là của em.'],
 [48.2+STG,52.4+STG,()=>'Tân cử nhân '+S.name],[53+STG,57+STG,()=>ME.rank?'Tốt nghiệp loại '+ME.rank+'. Chúc mừng em!':'Chúc mừng tốt nghiệp!']];
const PUSH0=3.5,PUSH1=5.5,PULL0=57+STG,PULL1=61+STG,CREDIT_START=61+STG,CREDIT_LEN=26+Math.min(22,Math.round(((cfg.classmates||[]).length)/6))+(Object.keys(ME).length?5:0),END_AT=CREDIT_START+CREDIT_LEN;
const tmp=new THREE.Vector3(),tmp2=new THREE.Vector3();
function filmCam(T,c){const s=FSHOTS.find(s=>T>=s.a&&T<s.b)||FSHOTS[FSHOTS.length-1];const ox=SETS[s.set].position.x;
 if(s.set==='hall'&&inStage(T)){const u=T-STG0,h=SSHOTS.find(h=>u>=h.a&&u<h.b),k=ease(clamp((u-h.a)/(h.len||h.b-h.a),0,1));c.position.lerpVectors(h.p0,h.p1,k).x+=ox;tmp.lerpVectors(h.l0,h.l1,k).x+=ox;
  if(cam.aspect<1&&h===SSHOTS[0]){const x=Math.min(7.6,P.stage.position.x)-.5;c.position.x=ox+x+.4;tmp.x=ox+x;}/* điện thoại dọc: đi theo em */
  c.lookAt(tmp);return 'hall';}
 if(s.set==='hall'){const t=hallT(T),h=HSHOTS.find(h=>t>=h.a&&t<h.b)||HSHOTS[0];
  if(h.orbit){const a=(t-35)*.045;c.position.set(ox+Math.sin(a)*13,7.5,8+Math.cos(a)*9);c.lookAt(ox,3.5,-4);return 'hall';}
  const k=ease(clamp((t-h.a)/(h.b-h.a),0,1));c.position.lerpVectors(h.p0,h.p1,k).x+=ox;tmp.lerpVectors(h.l0,h.l1,k).x+=ox;c.lookAt(tmp);return 'hall';}
 const k=ease(clamp((T-s.a)/(s.b-s.a),0,1));c.position.lerpVectors(s.p0,s.p1,k).x+=ox;tmp.lerpVectors(s.l0,s.l1,k).x+=ox;c.lookAt(tmp);return s.set;}
function inWin(T,a,b){return T>=a&&T<b;}
/* v129: gọi tên → bước ra → thầy trao bằng → cả hội trường vỗ tay → giơ bằng. Trả về true khi hội trường đang vỗ tay */
let clapped=false;
function stageAnim(T,clk){const on=inStage(T),u=T-STG0,c=P.stage,ta=stTeacher.userData.arms;
 c.visible=diploma.visible=on;P.hall.visible=!on;bStage.visible=on&&u>7.2&&u<9;
 if(u<0)clapped=false;
 if(!on){spot.target.position.set(201.52,0,1);ta.forEach(a=>a.rotation.x=0);return false;}
 const w=clamp((u-.8)/4.6,0,1),walk=w>0&&w<1,give=ease(clamp((u-6.6)/.8,0,1)),turn=ease(clamp((u-9.6)/1,0,1)),up=ease(clamp((u-12)/.7,0,1)),arms=c.userData.arms;
 c.position.set(9.6+(STX-9.6)*w,STY+(walk?Math.abs(Math.sin(u*8))*.06:0),STZ);c.rotation.y=-Math.PI/2*(1-turn);c.userData.head.rotation.x=.3*Math.sin(clamp((u-7.8)/1.2,0,1)*Math.PI);
 if(walk)arms.forEach((a,i)=>a.rotation.x=Math.sin(u*8+i*Math.PI)*.5);
 else{arms[0].rotation.x=-1.35*give-up*1.35;arms[1].rotation.x=-1.35*give-up*1.35;}
 arms[0].rotation.z=-.12+(up?Math.sin(clk*7)*.25*up:0);arms[1].rotation.z=.12;
 /* tấm bằng: trong tay thầy → tay em */
 const lx=.42*up,ly=1.12+.72*up,lz=.62-.24*up,r=c.rotation.y;
 if(u<7.4){diploma.position.set(stTeacher.position.x+.6,STY+1.12,STZ);diploma.rotation.set(0,0,0);}
 else{diploma.position.set(c.position.x+lx*Math.cos(r)+lz*Math.sin(r),c.position.y+ly,c.position.z-lx*Math.sin(r)+lz*Math.cos(r));diploma.rotation.set(0,0,-.12*up);}
 const tc=u>8.2;ta.forEach((a,i)=>{a.rotation.x=tc?-1.45:-1.3;a.rotation.z=(i?1:-1)*(tc?-(.42+Math.sin(clk*16)*.2):.12);});
 stTeacher.rotation.y=Math.PI/2;stMC.userData.arms.forEach(a=>a.rotation.x=-.9);
 spot.target.position.set(200+c.position.x,1.2,STZ);spot.intensity=1.6;
 const clap=u>7.4&&u<14.6;if(clap&&!clapped){clapped=true;applause(7);}
 return clap;}
function filmAnim(T,clk){
 /* năm nhất */
 const ch1=T<10;teacher.visible=!ch1;P.c1.visible=ch1;P.c4.visible=!ch1;
 P.c1.userData.head.rotation.x=.35;P.c1.rotation.x=0;
 clsKids.forEach((c,i)=>{c.rotation.y=c.userData.base+(ch1?Math.sin(clk*1.6+c.userData.ph)*.45:0);c.userData.head.rotation.x=ch1?0:Math.sin(clk*.8+i)*.05;});
 const k=ch1?'welcome':'red';if(SL.k!==k){SL.k=k;redraw(screenTex,drawSlide);}
 /* bị la */
 const ta=teacher.userData.arms;teacher.rotation.y=-1.6;ta[1].rotation.x=-1.45+Math.sin(clk*6)*.12;ta[1].rotation.z=.1;ta[0].rotation.x=0;
 P.c4.userData.head.rotation.x=.45;P.c4.userData.arms.forEach(a=>{a.rotation.x=.25;});
 bTeacher.visible=inWin(T,24.6,29.6);
 /* nhóm */
 const argue=T<14,cheer=T>=14.4;
 grpKids.concat([P.grp]).forEach((c,i)=>{const arms=c.userData.arms;
  if(cheer){const u=clamp((T-14.4)*3,0,1);arms.forEach(a=>a.rotation.x=-.3-u*2.5);c.position.y=Math.abs(Math.sin(clk*7+i))*.12*u;}
  else{arms.forEach((a,j)=>a.rotation.x=argue?-.6-Math.abs(Math.sin(clk*5+i*1.7+j))*.9:-.2);c.position.y=argue?Math.abs(Math.sin(clk*4+i))*.05:0;}});
 bGrp1.visible=inWin(T,10.6,13.6);bGrp2.visible=inWin(T,14.2,16.9);
 /* quay phim */
 const cl=(T-18.2);clapTop.rotation.z=cl>0&&cl<.25?-.5+cl*2:(cl<=0?-.5:0);
 shootActor.userData.arms[1].rotation.x=-1+Math.sin(clk*3)*.5;shootActor.rotation.y=Math.sin(clk*.9)*.3;
 bShoot.visible=inWin(T,20,23.4);
 /* những đêm */
 tears.forEach((t,i)=>{const p=((clk*.9+i*.5)%1);t.position.y=1.38-p*.45;t.material.opacity=1;t.scale.setScalar(1-p*.4);});
 P.night.userData.head.rotation.x=.25+Math.sin(clk*1.2)*.04;P.night.userData.arms.forEach((a,i)=>a.rotation.x=-1.1+Math.sin(clk*3+i)*.05);
 /* hội đồng */
 const pass=T>=40.2;bDef.visible=inWin(T,40.4,43);
 committee.forEach((c,i)=>{c.userData.head.rotation.x=pass?0:Math.sin(clk*1.5+i)*.12;const a=c.userData.arms;
  if(pass){a[0].rotation.x=a[1].rotation.x=-1.3;a[0].rotation.z=-(.45+Math.sin(clk*18+i)*.3);a[1].rotation.z=.45+Math.sin(clk*18+i)*.3;}else{a.forEach(x=>{x.rotation.x=-.9;x.rotation.z=0;});}});
 P.def.userData.arms[1].rotation.x=pass?-2.6:-.9+Math.sin(clk*2)*.3;P.def.userData.arms[0].rotation.x=pass?-2.6:-.3;P.def.position.y=pass?Math.abs(Math.sin(clk*6))*.1:0;
 /* lễ tốt nghiệp */
 const t=hallT(T),clap=stageAnim(T,clk);const bv=!inStage(T)||(T-STG0>=9&&T-STG0<11.6);for(const b of beams)b.visible=bv,b.rotation.z=Math.sin(clk*.5+b.userData.o)*.35;
 if(!inStage(T))spot.intensity=t>24?Math.min(2.4,(t-24)*1.2):0;
 for(const c of [...grads,P.hall]){const d=t-30-c.userData.d,cap=c.userData.cap,arms=c.userData.arms;
  if(d>0){const y=1.71+c.userData.v*d-4.9*d*d;cap.position.y=Math.max(y,.95);if(y>.95){cap.rotation.x=d*c.userData.sp;cap.rotation.z=d*c.userData.sp*.6;}
   const up=clamp(d*4,0,1);arms.forEach(a=>a.rotation.x=-.4-up*2.5);c.position.y=-.25+(d<1.2?Math.abs(Math.sin(d*8))*.12:0)+up*.25;}
  else{cap.position.y=1.71;cap.rotation.set(0,0,0);arms.forEach(a=>a.rotation.x=-.4);c.position.y=-.25;}
  const w=clap?.42+Math.sin(clk*17+c.userData.v*9)*.22:-.12;if(clap)arms.forEach(a=>a.rotation.x=-1.45);arms[0].rotation.z=clap?w:-.12;arms[1].rotation.z=clap?-w:.12;}
 conf.visible=t>30;
 if(conf.visible){const d=t-30;for(let i=0;i<CN;i++){const p=cd[i];const y=p.y-((d*p.v)%(p.y+1));
  dm.position.set(p.x+Math.sin(d*1.5+p.s)*.6,y,p.z);dm.rotation.set(d*2+p.r,d*3+p.s,p.r);dm.updateMatrix();conf.setMatrixAt(i,dm.matrix);}conf.instanceMatrix.needsUpdate=true;}}

/* ---------- credits ---------- */
const HO=['Nguyễn','Trần','Lê','Phạm','Hoàng','Huỳnh','Phan','Võ','Đặng','Bùi','Đỗ','Hồ','Ngô','Dương','Lý'],DEM=['Thị','Văn','Minh','Ngọc','Gia','Hoàng','Thanh','Bảo','Khánh','Quốc','Phương','Thùy','Đức'],
 TEN=['An','Bình','Châu','Duy','Giang','Hà','Hân','Huy','Khoa','Linh','Long','My','Nam','Ngân','Nhi','Phúc','Quân','Tâm','Thảo','Trang','Tú','Uyên','Vy','Yến','Khang','Đạt','Hiếu','Lam','Thư','Phát','Kiệt','Trâm'];
const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function buildCredits(){
 const me=(S.name||'Em').trim();const names=(cfg.classmates&&cfg.classmates.length?cfg.classmates:[me]).slice();
 if(!names.some(n=>n.trim()===me))names.push(me);
 const last=s=>s.trim().split(/\s+/).slice(-1)[0];names.sort((a,b)=>last(a).localeCompare(last(b),'vi')||a.localeCompare(b,'vi'));
 const short=esc(S.name.trim().split(/\s+/).slice(-1)[0]||'em');const T=esc(cfg.teacher||'Thầy');
 const letter=esc(cfg.letter||'Cảm ơn em vì đã là một phần của lớp học này. Thầy tự hào về em.').replace(/\{ten\}/gi,short).replace(/\n/g,'<br>');
 const tiles=[DAYS>0&&[DAYS.toLocaleString('vi-VN'),'ngày kể từ mùa nhập học '+EY],ME.credits&&[ME.credits,'tín chỉ đã đi qua'],HOME&&[homeShort,SAIGON?'nơi em sinh ra':'quê nhà, nơi em rời đi để tới đây'],
  MYCLS&&[MYCLS,'lớp đầu tiên của em'],ME.rank&&['Loại '+ME.rank,'xếp loại tốt nghiệp'+(ME.gpa?' · TBTL '+ME.gpa:'')],GD&&[fmtD(GD),'ngày em chính thức là cử nhân']].filter(Boolean);
 const mates=(cfg.mates||[]).filter(n=>n&&n.trim()!==me),st=cfg.stats;
 const who=cfg.cohort?(cfg.year?'tân cử nhân đợt '+cfg.year:'tân cử nhân'):'bạn trong lớp';
 $('#roll').innerHTML=`<h2>Một bộ phim về ${esc(me)}</h2><div style="color:#b9aecb">${esc(cfg.title||MAJOR)} · ${esc(SNAME)}</div>
 <h3>Nhân vật chính</h3><div class="big">${esc(me)}</div>
 ${tiles.length?`<h3>Hành trình của ${short}</h3><div class="jr">${tiles.map(t=>`<div><b>${esc(String(t[0]))}</b><span>${esc(t[1])}</span></div>`).join('')}</div>`:''}
 ${mates.length?`<h3>Cùng lớp ${esc(MYCLS)} với em</h3><div class="names">${mates.map(n=>`<span>${esc(n)}</span>`).join('')}</div>`:''}
 ${names.length>1?`<h3>Cùng ${names.length-1} ${who}</h3>${st&&st.prov>1?`<div class="stat">${st.n} tân cử nhân đến từ ${st.prov} tỉnh thành, cùng chung một lễ tốt nghiệp</div>`:''}<div class="names">${names.map(n=>`<span class="${n.trim()===me?'me':''}">${esc(n)}</span>`).join('')}</div>`:''}
 <h3>Đạo diễn & người viết thư</h3><div class="big">${T}</div>
 <h3>Bối cảnh</h3><div>${esc([SNAME,ADDR].filter(Boolean).join(' · '))}</div>
 <div class="letter">Gửi ${short}: ${letter}<b>${T}</b></div>`;}

/* ---------- music ---------- */
let AC,master,muted=false;
function startMusic(){try{stopMusic();AC=new(window.AudioContext||window.webkitAudioContext)();master=AC.createGain();master.gain.value=0;master.connect(AC.destination);
 master.gain.linearRampToValueAtTime(muted?0:.12,AC.currentTime+2.5);const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2400;lp.connect(master);
 const f=m=>440*2**((m-69)/12),CH=[[60,64,67,72],[55,59,62,67],[57,60,64,69],[53,57,60,65]],t0=AC.currentTime+.15,bar=4;
 for(let b=0;b<50;b++){const ch=CH[b%4],st=t0+b*bar;
  for(const n of ch){const o=AC.createOscillator(),g=AC.createGain();o.type='triangle';o.frequency.value=f(n-12);g.gain.setValueAtTime(0,st);g.gain.linearRampToValueAtTime(.055,st+.8);g.gain.linearRampToValueAtTime(0,st+bar+.3);o.connect(g);g.connect(lp);o.start(st);o.stop(st+bar+.4);}
  if(b%2===0||b>8)for(let i=0;i<8;i++){const o=AC.createOscillator(),g=AC.createGain(),s=st+i*.5;o.type='sine';o.frequency.value=f(ch[[0,1,2,3,2,1,2,3][i]]+12);g.gain.setValueAtTime(0,s);g.gain.linearRampToValueAtTime(.04,s+.02);g.gain.exponentialRampToValueAtTime(.001,s+.9);o.connect(g);g.connect(lp);o.start(s);o.stop(s+1);}}}catch(e){}}
function applause(sec){try{if(!AC)return;const sr=AC.sampleRate,n=Math.floor(sr*sec),buf=AC.createBuffer(1,n,sr),d=buf.getChannelData(0);
 for(let k=0;k<sec*90;k++){const s=Math.floor(Math.random()*n),L=Math.floor(sr*.03),v=.25+Math.random()*.5;for(let i=0;i<L&&s+i<n;i++)d[s+i]+=(Math.random()*2-1)*v*Math.exp(-i/(sr*.006));}
 const b=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain(),t=AC.currentTime;b.buffer=buf;f.type='bandpass';f.frequency.value=1500;f.Q.value=.6;
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(1.6,t+.8);g.gain.setValueAtTime(1.6,t+sec-2.2);g.gain.linearRampToValueAtTime(0,t+sec);b.connect(f);f.connect(g);g.connect(master);b.start();}catch(e){}}
function stopMusic(){try{AC&&AC.close();}catch(e){}AC=null;}
$('#mute').onclick=()=>{muted=!muted;$('#mute').textContent=muted?'Bật nhạc':'Tắt nhạc';try{master&&master.gain.setTargetAtTime(muted?0:.12,AC.currentTime,.2);}catch(e){}};

/* ---------- walking ---------- */
const beacon=new THREE.Group();
{const bm=new THREE.MeshBasicMaterial({color:'#ffd98a',transparent:true,opacity:.22,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
 const cy=new THREE.Mesh(new THREE.CylinderGeometry(.5,.5,3.2,28,1,true),bm);cy.position.y=1.6;beacon.add(cy);
 const ring=new THREE.Mesh(new THREE.TorusGeometry(.55,.05,8,40),B('#ffd98a'));ring.rotation.x=Math.PI/2;ring.position.y=.04;beacon.add(ring);beacon.userData.ring=ring;}
scene.add(beacon);beacon.visible=false;
const LOC={
 ext:{ch:()=>P.ext,spawn:[0,13.5],speed:3.4,bx:[-19,19],bz:[3.3,21],col:extCol,target:[0,3.4],off:V(0,3.6,7.5),look:V(0,1.2,-2.5),
  hint:'Đi vào cổng '+(ISHSU?'trường Hoa Sen':esc(SNAME))+'<small>Phím mũi tên / WASD, hoặc kéo cần điều khiển</small>',hit:p=>p.z<3.2&&Math.abs(p.x)<1.8},
 corr:{ch:()=>P.corr,spawn:[0,12.5],speed:3.2,bx:[-1.7,1.7],bz:[-15.3,13.6],col:corrCol,target:[0,-14.9],off:V(0,2.6,4.6),look:V(0,1.3,-3),
  hint:'Đi hết hành lang tới phòng Graduation Ceremony<small>'+(MYCLS?'Cửa lớp '+esc(MYCLS)+' của em ở ngay đầu hành lang':'Đi ngang qua các phòng học quen thuộc')+'</small>',hit:p=>p.z<-14.7},
 cine:{ch:()=>P.cine,spawn:[0,7.8],speed:2.6,bx:[-5.3,5.3],bz:[-7.5,8.6],col:[],target:[0,2.95],off:V(0,2.8,4.4),look:V(0,1.2,-3),
  hint:'Một chiếc ghế dành riêng cho em<small>Đi tới ghế và ngồi xuống để bắt đầu phim</small>',hit:p=>Math.hypot(p.x,p.z-2.95)<.55}};
let playLoc=null,walkT=0,triggered=false;const K={},joy={x:0,y:0},camLook=new THREE.Vector3();
const wpos=(l,p)=>p.clone().add(SETS[l].position);
function spawn(l){const L=LOC[l],c=L.ch();light(l);c.position.set(L.spawn[0],0,L.spawn[1]);c.rotation.y=Math.PI;c.userData.arms.forEach(a=>a.rotation.x=0);
 beacon.position.set(L.target[0]+SETS[l].position.x,0,L.target[1]);const w=wpos(l,c.position);cam.position.copy(w).add(L.off);camLook.copy(w).add(L.look);cam.lookAt(camLook);}
function collide(p,L){p.x=clamp(p.x,L.bx[0],L.bx[1]);const zmin=(playLoc==='ext'&&Math.abs(p.x)<1.8)?2.4:L.bz[0];p.z=clamp(p.z,zmin,L.bz[1]);
 for(const[cx,cz,r]of L.col){const dx=p.x-cx,dz=p.z-cz,d=Math.hypot(dx,dz),m=r+.25;if(d<m&&d>1e-4){p.x=cx+dx/d*m;p.z=cz+dz/d*m;}}}
const lerpA=(a,b,k)=>{const d=((b-a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;return a+d*k;};
function stepPlay(dt,clk){const L=LOC[playLoc],c=L.ch(),p=c.position;
 let ix=(K.r?1:0)-(K.l?1:0)+joy.x,iz=(K.d?1:0)-(K.u?1:0)+joy.y;const m=Math.hypot(ix,iz),mv=m>.15&&!triggered;if(m>1){ix/=m;iz/=m;}
 if(mv){p.x+=ix*L.speed*dt;p.z+=iz*L.speed*dt;c.rotation.y=lerpA(c.rotation.y,Math.atan2(ix,iz),1-Math.exp(-12*dt));}
 collide(p,L);walkT+=mv?dt*9:0;p.y=mv?Math.abs(Math.sin(walkT))*.07:0;
 c.userData.arms.forEach((a,i)=>a.rotation.x=mv?Math.sin(walkT+i*Math.PI)*.6:a.rotation.x*.85);
 const w=wpos(playLoc,p),k=1-Math.exp(-5*dt);cam.position.lerp(tmp2.copy(w).add(L.off),k);camLook.lerp(tmp.copy(w).add(L.look),k);cam.lookAt(camLook);
 beacon.visible=true;const s=1+Math.sin(clk*3)*.12;beacon.userData.ring.scale.set(s,s,s);beacon.children[0].material.opacity=.16+Math.sin(clk*3)*.06;
 if(!triggered&&L.hit(p)){triggered=true;next();}}
const keymap={ArrowUp:'u',KeyW:'u',ArrowDown:'d',KeyS:'d',ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r'};
on(window,'keydown',e=>{const k=keymap[e.code];if(k&&mode==='play'){K[k]=1;e.preventDefault();}});
on(window,'keyup',e=>{const k=keymap[e.code];if(k)K[k]=0;});
on(window,'blur',()=>{for(const k in K)K[k]=0;});
{const jz=$('#joy'),kn=$('#knob');let id=null;
 const mv=e=>{const r=jz.getBoundingClientRect(),R2=r.width/2;let x=e.clientX-r.left-R2,y=e.clientY-r.top-R2;const d=Math.hypot(x,y);if(d>R2){x*=R2/d;y*=R2/d;}joy.x=x/R2;joy.y=y/R2;kn.style.transform=`translate(${x}px,${y}px)`;};
 jz.addEventListener('pointerdown',e=>{id=e.pointerId;jz.setPointerCapture(id);mv(e);});
 jz.addEventListener('pointermove',e=>{if(e.pointerId===id)mv(e);});
 const up=()=>{id=null;joy.x=joy.y=0;kn.style.transform='';};jz.addEventListener('pointerup',up);jz.addEventListener('pointercancel',up);}

/* ---------- sequence ---------- */
const SEQ=[{intro:1},{play:'ext'},{play:'corr',fade:1},{play:'cine',fade:1},{film:1},{end:1}];
let mode='intro',si=-1,segStart=0,T=0,lastNow=0;
const sub=$('#sub'),chap=$('#chap');let subNow=null,chapNow=null;
function fadeTo(fn){const f=$('#fade');f.style.opacity=1;setTimeout(()=>{fn();setTimeout(()=>f.style.opacity=0,80);},650);}
function next(){const s=SEQ[si+1];if(!s)return;
 const go=()=>{si++;triggered=false;segStart=performance.now();
  if(s.intro){mode='introcut';W.className='tnx film';light('ext');}
  else if(s.play){mode='play';playLoc=s.play;spawn(s.play);W.className='tnx playing';sub.classList.remove('on');subNow=null;const h=$('#hint');h.innerHTML=LOC[s.play].hint;h.classList.add('on');}
  else if(s.film){mode='film';beacon.visible=false;$('#hint').classList.remove('on');W.className='tnx film';
   const c=P.cine;c.position.set(0,-.25,1.95);c.rotation.y=Math.PI;c.userData.arms.forEach(a=>a.rotation.x=-.5);}
  else if(s.end)finish();};
 if(s.fade)fadeTo(go);else go();}
function finish(){mode='end';try{cfg.onDone&&cfg.onDone({hair:S.hair,long:S.long,shirt:S.shirt,skin:S.skin});}catch(e){}$('#end').classList.add('on');$('#credits').classList.remove('on');W.className='tnx';sub.classList.remove('on');chap.classList.remove('on');
 if(master)try{master.gain.setTargetAtTime(muted?0:.05,AC.currentTime,1);}catch(e){}}
function start(){rebuildP();drawPersonal();buildCredits();
 $('#intro').hidden=true;$('#end').classList.remove('on');$('#credits').classList.remove('on');si=-1;startMusic();next();}
$('#go').onclick=start;
$('#skip').onclick=()=>{
 if(mode==='introcut')segStart-=5000;
 else if(mode==='play'&&!triggered){const L=LOC[playLoc],p=L.ch().position;p.set(L.target[0],0,L.target[1]-.3*(playLoc==='cine'?-1:1));if(playLoc==='ext')p.z=3;}
 else if(mode==='film'){const j=T<PULL0?PULL0:T<CREDIT_START?CREDIT_START:END_AT;segStart-=(j-T)*1000;}};
$('#again').onclick=start;
let NOTES=(cfg.notes||[]).map(n=>[n.body,n.name]);
const NC=['#fff3a8','#ffd6e0','#d4f1d1','#d6e6ff'];
function renderNotes(){const box=$('#notes');box.innerHTML='';if(!NOTES.length){const p=document.createElement('p');p.className='empty';p.textContent='Chưa có lời nhắn nào. Em là người đầu tiên nhé!';box.appendChild(p);}
 NOTES.slice(0,60).forEach((n,i)=>{const d=document.createElement('div');d.style.background=NC[i%4];d.style.setProperty('--r',((i*37%7)-3)*.6+'deg');d.textContent=n[0];const s=document.createElement('small');s.textContent=n[1];d.appendChild(s);box.appendChild(d);});}
renderNotes();
if(cfg.cohort){const h=$('#end h2');if(h)h.textContent='Bảng trắng của đợt';}
$('#nf').addEventListener('submit',async e=>{e.preventDefault();const inp=$('#ni'),btn=$('#nf button'),v=inp.value.trim();if(!v)return;btn.disabled=true;$('#nmsg').textContent='';
 try{if(cfg.onNote){const r=await cfg.onNote(v);if(Array.isArray(r))NOTES=r.map(n=>[n.body,n.name]);else NOTES.unshift([v,S.name]);}else NOTES.unshift([v,S.name]);inp.value='';renderNotes();}
 catch(er){$('#nmsg').textContent=er.message||'Chưa gửi được, thử lại nhé.';}finally{btn.disabled=false;}});

/* cinema camera */
const SEAT_CAM=V(400,1.95,4.6),SEAT_LOOK=V(400,3.05,-8.6);
function screenFillPos(){const f=THREE.MathUtils.degToRad(cam.fov)/2,dH=2.53/Math.tan(f),dW=4.5/(Math.tan(f)*cam.aspect);return V(400,3.1,-8.6+Math.min(dH,dW)*.97);}
function cineCam(k){const fp=screenFillPos();cam.position.lerpVectors(SEAT_CAM,fp,k);tmp.lerpVectors(SEAT_LOOK,V(400,3.1,-8.6),k);cam.lookAt(tmp);}
function setText(el,now,list,T){const s=list.find(s=>T>=s[0]&&T<s[1]);return s;}

function frame(now){if(dead)return;raf=requestAnimationFrame(frame);const dt=Math.min(.05,(now-(lastNow||now))/1000);lastNow=now;const clk=now/1000;
 if(mode==='intro'){light('ext');const a=now*.00008;cam.position.set(Math.sin(a)*6,3.4,22+Math.cos(a)*2);cam.lookAt(0,4,2);R.render(scene,cam);return;}
 if(mode==='introcut'){light('ext');const k=ease(clamp((performance.now()-segStart)/4200,0,1));cam.position.lerpVectors(V(-6,7,32),V(0,3.6,21),k);cam.lookAt(tmp.lerpVectors(V(0,7,0),V(0,1.5,8),k));
  const s=(performance.now()-segStart)<3900;sub.textContent=HOME&&!SAIGON?`Từ ${homeShort} tới ${ADDR||SNAME}`:HOME&&SAIGON?`Sài Gòn · ${ADDR||SNAME} · một buổi chiều cuối năm`:`${ADDR||SNAME} · một buổi chiều cuối năm`;sub.classList.toggle('on',s);
  if(k>=1){mode='wait';sub.classList.remove('on');next();}R.render(scene,cam);return;}
 if(mode==='play'){stepPlay(dt,clk);R.render(scene,cam);return;}
 if(mode==='film'){T=Math.max(0,(performance.now()-segStart)/1000);
  fcam.aspect=16/9;fcam.fov=42;
  const direct=T>=PUSH1&&T<PULL0;
  if(direct){fcam.aspect=cam.aspect;fcam.fov=cam.aspect<1?60:42;}
  fcam.updateProjectionMatrix();filmAnim(Math.min(T,PULL1+40),clk);const set=filmCam(Math.min(T,200),fcam);
  if(direct){light(set);R.setRenderTarget(null);R.render(scene,fcam);}
  else{light(set);R.setRenderTarget(RT);R.render(scene,fcam);R.setRenderTarget(null);light('cine');
   if(T<PUSH0)cineCam(0);else if(T<PUSH1)cineCam(ease((T-PUSH0)/(PUSH1-PUSH0)));else if(T<PULL1)cineCam(1-ease((T-PULL0)/(PULL1-PULL0)));
   else{const a=(T-PULL1)*.03;cam.position.set(400+Math.sin(a)*.6,1.95+Math.sin(a*.7)*.1,4.6);cam.lookAt(SEAT_LOOK);}
   R.render(scene,cam);}
  const s=SUBS.find(s=>T>=s[0]&&T<s[1]);if(s!==subNow){subNow=s;if(s){sub.textContent=typeof s[2]==='function'?s[2]():s[2];sub.classList.add('on');}else sub.classList.remove('on');}
  const c=T>=PUSH1-.5&&T<PULL0?CHAPS.find(c=>T>=c[0]+(c[0]===0?6:.3)&&T<c[0]+3.6+(c[0]===0?6:0)):null;
  if(c!==chapNow){chapNow=c;if(c){chap.innerHTML=`<b>${esc(c[2])}</b>${esc(c[3])}`;chap.classList.add('on');}else chap.classList.remove('on');}
  $('#prog').style.width=clamp(T/END_AT,0,1)*100+'%';
  const cr=$('#credits');if(T>=CREDIT_START&&T<END_AT){cr.classList.add('on');const roll=$('#roll'),k=(T-CREDIT_START)/CREDIT_LEN,H=roll.offsetHeight;
   roll.style.transform=`translate(-50%,${innerHeight-(k*(H+innerHeight*.55))}px)`;
   const me=roll.querySelector('.me');if(me){const r=me.getBoundingClientRect();me.classList.toggle('lit',Math.abs(r.top-innerHeight/2)<innerHeight*.22);}}
  if(T>=END_AT){mode='wait';next();}
  return;}
 R.render(scene,cam);}
(document.fonts?Promise.all([document.fonts.load(`800 40px ${F}`),document.fonts.load(`600 40px ${FS}`)]).catch(()=>{}):Promise.resolve()).then(()=>{if(dead)return;drawPersonal();raf=requestAnimationFrame(frame);});

return {
  destroy() {
    dead = true; cancelAnimationFrame(raf); offs.forEach((f) => f()); stopMusic();
    try { R.dispose(); RT.dispose(); } catch (e) { /* ignore */ }
    host.innerHTML = '';
  },
};
}
