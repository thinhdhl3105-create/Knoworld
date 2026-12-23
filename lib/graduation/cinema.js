// v127: Hội Trường Tốt Nghiệp — trải nghiệm 3D cho sinh viên (trang /tot-nghiep).
// Đi qua cổng trường → hành lang các phòng học → phòng chiếu "Graduation Ceremony" một ghế → phim hành trình đại học:
// năm nhất rụt rè, bài tập nhóm, quay phim, bị thầy cô la, những đêm khóc, bảo vệ hội đồng, lễ tốt nghiệp tung mũ.
// v128: cá nhân hoá theo danh sách đợt tốt nghiệp. v129: cảnh gọi tên lên sân khấu (STG0 → STG0+STG).
// v132: dựng lại hình ảnh kiểu đồ chơi ấm (sets.js) với nhân vật dùng chung (lib/char3d); câu chuyện, lời thoại, nhịp cảnh giữ nguyên.
// mountCinema(host, cfg) → { destroy }. cfg: { name, major, title, teacher, letter, classmates[], notes[{name,body}], char (cfg nhân vật), me, mates[], stats, school, addr, year, onNote(body)→notes, onDone(char) }
/* eslint-disable */
import * as THREE from 'three-r160';
import { envScene } from '../char3d/room';
import { DEF_CFG, LOOKS, normCfg } from '../char3d/data';
import { chat, chatFace, shy, shyFace } from '../char3d/acts';
import { makeActors, npcCfg, gown, capMesh, makeCrowd, setCampus, setCorridor, setCinema, setClass, setGroup, setShoot, setNight, setDefense, setHall, M as MSH, box, mat, ball, SEAT, REST } from './sets';

const MARKUP = `<div class="tnx"><canvas id="c" aria-label="Phim 3D tốt nghiệp"></canvas>

<div id="intro">
  <div class="card">
    <h1>Hội trường tốt nghiệp</h1>
    <p>Chào <b id="tnName"></b>. Đi vào trường và tìm tới phòng <b>Graduation Ceremony</b>. Ở đó có một chiếc ghế và một bộ phim dành riêng cho em.</p>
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
const touch = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
const offs = [];
const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); offs.push(() => t.removeEventListener(ev, fn, o)); };
host.innerHTML = MARKUP;
const W = host.firstElementChild;
W.querySelector('#tnName').textContent = cfg.name || 'Em';
{ const bd = W.querySelector('#bday'); const m = String((cfg.me || {}).dob || '').match(/^\d{4}-(\d{2})-(\d{2})/); if (bd && m) { const n = new Date(); const hit = [-1, 0, 1].some((o) => Math.abs(new Date(n.getFullYear() + o, +m[1] - 1, +m[2]) - n) <= 3.5 * 864e5); if (hit) { bd.textContent = 'Tuần này là sinh nhật em. Chúc mừng sinh nhật, và chúc mừng tốt nghiệp!'; bd.hidden = false; } } }

const $=s=>W.querySelector(s);

const S={name:cfg.name||'Em',cfg:normCfg({...(cfg.char||{...DEF_CFG,...LOOKS[0][1]}),season:null})};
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

/* ---------- three ---------- */
const cv=$('#c');
const R=new THREE.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});let DPR=Math.min(devicePixelRatio||1,1.5),lite=false;
R.setPixelRatio(DPR);R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.02;
const scene=new THREE.Scene();
const cam=new THREE.PerspectiveCamera(45,1,.1,300),fcam=new THREE.PerspectiveCamera(42,16/9,.1,300);fcam.layers.enable(1);/* lớp 1: bong bóng thoại, vẽ sau khi làm mờ để chữ luôn nét */
let DOF=null;
function size(){const w=innerWidth,h=innerHeight;R.setPixelRatio(DPR);R.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?62:45;cam.updateProjectionMatrix();if(DOF){DOF.dispose();DOF.depthTexture.dispose();DOF=null;}}
on(window,'resize',size);size();
const RT=new THREE.WebGLRenderTarget(1280,720,{type:THREE.HalfFloatType,samples:touch?2:4});
const mkEnv=k=>{const p=new THREE.PMREMGenerator(R),t=p.fromScene(envScene(k),.03).texture;p.dispose();return t;},ENVS={1:mkEnv(1),.3:mkEnv(.3)};
const hemi=new THREE.HemisphereLight('#fff','#888',.8);scene.add(hemi);
const sun=new THREE.DirectionalLight('#fff',1);sun.castShadow=true;sun.shadow.mapSize.setScalar(touch?1024:2048);sun.shadow.normalBias=.03;sun.shadow.radius=4;
Object.assign(sun.shadow.camera,{near:.5,far:70});scene.add(sun,sun.target);
const spot=new THREE.SpotLight('#ffe7c2',0,34,.27,.6,.6);scene.add(spot,spot.target);
const lamp=new THREE.PointLight('#ffb867',0,9,1.5);scene.add(lamp);const fillL=new THREE.DirectionalLight('#ffe9dc',0);scene.add(fillL,fillL.target);

/* làm mờ hậu cảnh theo chiều sâu */
const dofM=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{t:{value:null},d:{value:null},px:{value:new THREE.Vector2()},nf:{value:new THREE.Vector2(.1,300)},focus:{value:5},range:{value:.4},k:{value:30},mx:{value:12}},
 vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}',fragmentShader:`varying vec2 vUv;uniform sampler2D t,d;uniform vec2 px,nf;uniform float focus,range,k,mx;
float ld(vec2 u){float z=texture2D(d,u).x*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-z*(nf.y-nf.x));}float coc(float z){return clamp(max(0.,abs(z-focus)-range)/z*k,0.,mx);}
void main(){float cd=ld(vUv),cs=coc(cd);vec3 c=min(texture2D(t,vUv).rgb,vec3(6.));float tot=1.,r=1.15;
for(float a=0.;a<4000.;a+=2.39996323){if(r>=mx)break;vec2 u=vUv+vec2(cos(a),sin(a))*px*r;vec3 sc=min(texture2D(t,u).rgb,vec3(6.));float sd=ld(u),s=coc(sd);if(sd>cd)s=clamp(s,0.,cs*2.);float m=smoothstep(r-.5,r+.5,s);c+=mix(c/tot,sc,m);tot+=1.;r+=1.15/r;}
c/=tot;vec2 q=vUv-.5;c*=1.-.45*dot(q,q);gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
const dofS=new THREE.Scene(),ortho=new THREE.OrthographicCamera(-1,1,1,-1,0,1);dofS.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),dofM));
function renderFilm(focus,range,amt){if(lite||amt<=0){R.setRenderTarget(null);R.render(scene,fcam);return;}
 const w=Math.round(innerWidth*DPR),h=Math.round(innerHeight*DPR);if(!DOF){DOF=new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,samples:touch?2:4});DOF.depthTexture=new THREE.DepthTexture(w,h);DOF.depthTexture.type=THREE.UnsignedIntType;}
 fcam.layers.set(0);R.setRenderTarget(DOF);R.render(scene,fcam);R.setRenderTarget(null);const u=dofM.uniforms;u.t.value=DOF.texture;u.d.value=DOF.depthTexture;u.px.value.set(1/w,1/h);u.nf.value.set(fcam.near,fcam.far);u.focus.value=focus;u.range.value=range;u.k.value=h*.03*amt;u.mx.value=Math.max(.5,h*.0115*amt);R.render(dofS,ortho);const bg=scene.background;scene.background=null;R.autoClear=false;fcam.layers.set(1);R.shadowMap.autoUpdate=false;R.render(scene,fcam);R.shadowMap.autoUpdate=true;R.autoClear=true;scene.background=bg;fcam.layers.set(0);fcam.layers.enable(1);}

const B=c=>new THREE.MeshBasicMaterial({color:c});
function tex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;t._c=c;t._d=draw;return t;}
function redraw(t,draw){if(draw)t._d=draw;const c=t._c;t._d(c.getContext('2d'),c.width,c.height);t.needsUpdate=true;}
function grad(top,bot){return tex(16,256,(g,w,h)=>{const l=g.createLinearGradient(0,0,0,h);l.addColorStop(0,top);l.addColorStop(1,bot);g.fillStyle=l;g.fillRect(0,0,w,h);});}
const F='"Be Vietnam Pro",system-ui,sans-serif',FS='"Playfair Display",Georgia,serif';
function fitFont(g,txt,max,size,weight,fam){let s=size;g.font=`${weight} ${s}px ${fam||F}`;while(g.measureText(txt).width>max&&s>24){s-=4;g.font=`${weight} ${s}px ${fam||F}`;}}
const TEXTS=[];/* textures redrawn after fonts load */
function ttex(w,h,draw){const t=tex(w,h,draw);TEXTS.push(t);return t;}

function bubble(text,w){const t=ttex(640,200,(g,W,H)=>{g.clearRect(0,0,W,H);g.fillStyle='#fff9ec';g.strokeStyle='#4a2b20';g.lineWidth=8;
 const r=40;g.beginPath();g.moveTo(r+6,6);g.arcTo(W-6,6,W-6,H-50,r);g.arcTo(W-6,H-50,6,H-50,r);g.lineTo(W/2+30,H-50);g.lineTo(W/2,H-6);g.lineTo(W/2-20,H-50);g.arcTo(6,H-50,6,6,r);g.arcTo(6,6,W-6,6,r);g.closePath();g.fill();g.stroke();
 g.fillStyle='#4a2b20';g.textAlign='center';g.textBaseline='middle';fitFont(g,text,W-60,60,800);g.fillText(text,W/2,(H-50)/2+6);});
 const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:false}));s.scale.set(w||1.7,(w||1.7)*200/640,1);s.renderOrder=10;s.visible=false;s.layers.set(1);return s;}


/* ---------- bối cảnh ---------- */
const SETS={},A=makeActors(),TMP=new THREE.Vector3();
function mkSet(n,x){const g=new THREE.Group();SETS[n]=g;g.userData.x=x;return g;}
const EXT=mkSet('ext',0),CLS=mkSet('cls',100),HALL=mkSet('hall',200),CORR=mkSet('corr',300),CINE=mkSet('cine',400),GRP=mkSet('grp',500),SHOOT=mkSet('shoot',600),NIGHT=mkSet('night',700),DEF=mkSet('def',800);
const plate=(txt,o={})=>ttex(o.w||512,o.h||160,(g,w,h)=>{g.clearRect(0,0,w,h);g.fillStyle=o.bg||'#fff9ec';g.beginPath();g.roundRect?g.roundRect(4,4,w-8,h-8,o.r??30):g.rect(4,4,w-8,h-8);g.fill();g.fillStyle=o.fg||'#4a2b20';g.textAlign='center';g.textBaseline='middle';fitFont(g,txt,w-50,o.s||74,o.b||800,o.f);g.fillText(txt,w/2,h/2+4);});
const gcSign=ttex(1024,200,(g,w,h)=>{g.clearRect(0,0,w,h);g.fillStyle='#ffe0a0';g.shadowColor='#ffb84a';g.shadowBlur=26;g.font=`600 92px ${FS}`;g.textAlign='center';g.textBaseline='middle';g.fillText('Graduation Ceremony',w/2,h/2+6);});
const cinePlate=tex(512,128,()=>{}),screenTex=tex(1024,576,()=>{}),defScreen=tex(1024,576,()=>{}),ledTex=tex(1280,640,()=>{});
const extCol=[[12,9,.7],[-12,9,.7],[17,9,.7],[-17,10,.7],[6,14.5,.25],[-6,14.5,.25],[-7.4,8.2,.8],[7.4,8.2,.8],[-4.9,5.1,.4],[4.9,5.1,.4],[-3.9,5.2,.2],[3.9,5.2,.2]],corrCol=[];
setCampus(EXT,A,{name:SNAME,sign:ttex(1024,160,(g,w,h)=>{g.clearRect(0,0,w,h);g.fillStyle='#c43a40';g.textAlign='center';g.textBaseline='middle';fitFont(g,SNAME.toUpperCase(),w-40,88,800);g.fillText(SNAME.toUpperCase(),w/2,h/2+4);})}).forEach(c=>extCol.push([c.position.x,c.position.z,.42]));
setCorridor(CORR,A,{sign:gcSign,labels:Array.from({length:10},(_,i)=>plate(i===0&&MYCLS?MYCLS:'Phòng '+(301+i)))}).forEach(c=>corrCol.push([c.position.x,c.position.z,.36]));
setCinema(CINE,{screenTex:RT.texture,plate:cinePlate,sign:gcSign});
const {kids:clsKids,teacher}=setClass(CLS,A,{slide:screenTex});clsKids.forEach(c=>{const u=c.userData;u.pose=(t,ph)=>film1?chat(t,ph,u.dir):{...REST,...SEAT,nyaw:.05*Math.sin(t+ph),npitch:.1,cpitch:.05};u.face=(t,ph)=>film1?chatFace(t,ph,u.dir):{eyes:undefined,mouth:'flat',closed:(t+ph)%3.4<.12};});
let film1=true;const bTeacher=bubble('Chưa đạt, làm lại!',1.75);bTeacher.position.set(1.55,2.35,-3.6);CLS.add(bTeacher);
const grpKids=setGroup(GRP,A),bGrp1=bubble('Ý này chưa ổn!',1.5),bGrp2=bubble('Chốt phương án!',1.5);bGrp1.position.set(Math.sin(2.5)*1.42,2.15,Math.cos(2.5)*1.42);bGrp2.position.set(Math.sin(.9)*1.42,2.15,Math.cos(.9)*1.42);GRP.add(bGrp1,bGrp2);
const {actor:shootActor,clap:clapTop}=setShoot(SHOOT,A),bShoot=bubble('Cắt! Quay lại lần nữa!',1.7);bShoot.position.set(0,2.2,1);SHOOT.add(bShoot);
setNight(NIGHT);
const committee=setDefense(DEF,A,{slide:defScreen,roles:['Thư ký','Chủ tịch','Phản biện'].map(t=>plate(t,{h:134,s:70,r:18}))}),bDef=bubble('Chúc mừng em, em đạt!',1.7);bDef.position.set(0,2.1,-3.88);DEF.add(bDef);
const hsu=ttex(512,200,(g,w,h)=>{g.clearRect(0,0,w,h);g.textAlign='center';g.textBaseline='middle';g.shadowColor='#ffca7a';g.shadowBlur=28;g.fillStyle='#fff3da';fitFont(g,ABBR,w-20,150,800);g.fillText(ABBR,w/2,h/2+8);g.fillText(ABBR,w/2,h/2+8);});
const {chairs,teacher:stTeacher,mc:stMC}=setHall(HALL,A,{led:ledTex,logo:hsu}),crowd=makeCrowd(HALL,chairs,touch),beams=[];
for(let i=0;i<6;i++){const cg=new THREE.ConeGeometry(1.4,15,24,1,true);cg.translate(0,-7.5,0);const b=new THREE.Mesh(cg,new THREE.MeshBasicMaterial({color:i%2?'#ffb9a0':'#ffe6b8',transparent:true,opacity:.06,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));b.position.set(-10+i*4,15,-6);b.userData.o=i;HALL.add(b);beams.push(b);}
const STX=5.1,STY=1.05,STZ=-9.7,diploma=new THREE.Group();stTeacher.position.set(4.15,STY,STZ);stTeacher.rotation.y=Math.PI/2;stMC.position.set(2.3,STY,-9.0);stMC.rotation.y=.45;stMC.userData.arms.forEach(a=>a.rotation.x=-1.0);
box(diploma,.5,.36,.035,mat('#b0323f','leather'),0,0,0,0,.012);box(diploma,.42,.28,.045,mat('#fff3da','rubber'),0,0,0,0,.004);box(diploma,.16,.025,.05,mat('#e3b04f','gloss'),0,.06,0,0,.004);{const q=MSH(ball(.035,1,1,.5,14),mat('#c43a40','gloss'));q.position.set(.12,-.07,.024);diploma.add(q);}HALL.add(diploma);
const bStage=bubble('Chúc mừng em!',1.05);bStage.position.set(4.15,STY+2.0,STZ);HALL.add(bStage);
const CN=touch?260:450,conf=new THREE.InstancedMesh(new THREE.PlaneGeometry(.09,.15),new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),CN),cd=[],dm=new THREE.Object3D(),ccols=['#e2596b','#ffcf6a','#fff6e6','#7fb8e0','#f6b8c8'].map(c=>new THREE.Color(c));
let seed=31;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;for(let i=0;i<CN;i++){cd.push({x:(rnd()-.5)*22,y:9+rnd()*10,z:-3+rnd()*12,v:.7+rnd()*.9,r:rnd()*6,s:rnd()*3});conf.setColorAt(i,ccols[i%5]);}
conf.visible=false;conf.frustumCulled=false;HALL.add(conf);
for(const k in SETS){SETS[k].position.x=SETS[k].userData.x;SETS[k].visible=false;scene.add(SETS[k]);}

/* ---------- ánh sáng từng cảnh ---------- */
const LIGHT={ // h: trời/đất/độ sáng · s: nắng · e: ánh phản chiếu · q: khung bóng đổ
 ext:{bg:grad('#8fc3dc','#ffe6bd'),fog:['#ffe3bd',42,120],h:['#fff2dc','#c79a68',1.05],s:['#ffd095',2.7],sp:[-14,18,20],st:[0,0,6],e:1,q:20},
 corr:{bg:'#f6e3c5',h:['#fff1d8','#c08a58',1.0],s:['#ffd9a4',1.1],sp:[-3,9,7],st:[0,0,-2],e:1,q:17,ns:1},
 cine:{bg:'#12070b',h:['#c08a86','#4a1c26',.95],s:['#ffc79a',.9],sp:[2,6,7],st:[0,0,1],e:.3,q:9},
 cls:{bg:'#f0d9b8',h:['#fff1dc','#c48a58',.8],s:['#ffd092',2.8],sp:[-5,5.4,-1.4],st:[-.5,0,.6],e:1,q:7,f:[2,2.5,-5,.55]},
 grp:{bg:'#f4d9b4',h:['#fff1dc','#c08250',.85],s:['#ffd092',2.3],sp:[-6,5.6,3.4],st:[0,0,0],e:1,q:6,l:[0,2.05,0,3],f:[3,2.5,5,.4]},
 shoot:{bg:grad('#f0936a','#ffe0a4'),fog:['#ffc48a',18,64],h:['#ffdcb4','#9a7a44',.95],s:['#ff9f58',3.0],sp:[10,6.5,7],st:[0,0,-2],e:1,q:12,f:[-6,3,6,.5]},
 night:{bg:'#23284a',h:['#7d86c8','#4a3550',.75],s:['#9fb0ff',.75],sp:[-3,5,-3.4],st:[0,0,.3],e:.3,q:5,l:[.62,1.12,.72,3.6],f:[-1.5,2,5,.35]},
 def:{bg:'#f3ddbb',h:['#fff3e0','#c79264',.9],s:['#ffd8a2',2.0],sp:[-4.5,6.5,2.6],st:[0,0,-2],e:1,q:8,f:[3,2.5,5,.4]},
 hall:{bg:'#1c1020',fog:['#1c1020',30,74],h:['#e0b4b8','#6a3c44',1.25],s:['#ffcb96',2.5],sp:[3,13,9],st:[0,0,-2],e:.3,q:14}};
for(const k in LIGHT){const L=LIGHT[k];L.bgo=typeof L.bg==='string'?new THREE.Color(L.bg):L.bg;L.fogo=L.fog?new THREE.Fog(...L.fog):null;}
let lit='';
function light(n){if(n===lit)return;lit=n;const L=LIGHT[n],ox=SETS[n].position.x;for(const k in SETS)SETS[k].visible=k===n;
 scene.background=L.bgo;scene.fog=L.fogo;scene.environment=ENVS[L.e];hemi.color.set(L.h[0]);hemi.groundColor.set(L.h[1]);hemi.intensity=L.h[2];
 sun.color.set(L.s[0]);sun.intensity=L.s[1];sun.castShadow=!L.ns;sun.position.set(L.sp[0]+ox,L.sp[1],L.sp[2]);sun.target.position.set(L.st[0]+ox,L.st[1],L.st[2]);const c=sun.shadow.camera;c.left=c.bottom=-L.q;c.right=c.top=L.q;c.updateProjectionMatrix();
 const f=L.f;fillL.intensity=f?f[3]:0;if(f){fillL.position.set(f[0]+ox,f[1],f[2]);fillL.target.position.set(ox,.8,0);}
 spot.position.set(201.52,14,4);spot.target.position.set(201.52,0,1);const l=L.l;lamp.intensity=l?l[3]:0;if(l)lamp.position.set(l[0]+ox,l[1],l[2]);}

/* ---------- nhân vật chính ---------- */
let P={},tears=[],pcap=null,portrait=null;
function rebuildP(){for(const k in P)A.remove(P[k]);if(pcap)HALL.remove(pcap);
 const base={...S.cfg,held:'',lantern:false},day={...base,bag:false},mk=(g,o,w)=>A.add(g,{...(w||day),...o},{main:1,...(o&&o._s?{sit:1}:{})});
 P={};P.ext=mk(EXT,{},base);P.ext.position.set(0,0,13.5);P.ext.rotation.y=Math.PI;P.corr=mk(CORR,{},base);P.cine=mk(CINE);
 P.c1=mk(CLS,{_s:1});P.c1.position.set(-3.48,0,2.35);P.c1.rotation.y=Math.PI;P.c1.userData.pose=()=>shy(shyT());P.c1.userData.face=()=>shyFace(shyT());
 P.c4=mk(CLS);P.c4.position.set(.3,0,-3.35);P.c4.rotation.y=.55;P.c4.userData.pose=t=>({...REST,npitch:.4,nyaw:.12*Math.sin(t*.7),cpitch:.1,hy:-.03,ax:-.045,ay:.02,az:.21,bx:.045,by:.02,bz:.21,hx:.01*Math.sin(t*1.2)});P.c4.userData.face=t=>({ly:1,brow:-1,mouth:'shy',blush:.4,closed:t%2.8<.13});
 P.grp=mk(GRP);P.grp.position.set(Math.sin(.9)*1.42,0,Math.cos(.9)*1.42);P.grp.rotation.y=.9+Math.PI;
 P.shoot=mk(SHOOT);P.shoot.position.set(0,0,.98);P.shoot.rotation.y=Math.PI;P.shoot.userData.pose=t=>({...REST,ax:-.1,ay:.36,az:.4,bx:.12,by:.38,bz:.38,cpitch:.14,npitch:.02,nroll:.1+.03*Math.sin(t*1.4),hz:.02,hx:.02*Math.sin(t*.9),lx:-.13,rx:.13});P.shoot.userData.face=t=>({brow:.4,mouth:'smile',closed:t%3.6<.12});
 P.night=mk(NIGHT,{_s:1});P.night.position.set(0,0,-.15);P.night.userData.pose=t=>{const w=Math.max(0,Math.sin(t*.8-.6)),sob=Math.max(0,Math.sin(t*5))*.012;return{...REST,...SEAT,cpitch:.12+sob,npitch:.2+.04*Math.sin(t*1.2)-sob*2,nroll:.06*Math.sin(t*.6),ax:-.13-.03*w,ay:.2+.36*w,az:.31+.03*w,bx:.12,by:.2,bz:.31};};P.night.userData.face=t=>({closed:Math.sin(t*.8-.6)>.1||t%2.7<.14,ly:.6,brow:-1.1,mouth:'shy',blush:.7});
 tears=[-1,1].map(s=>{const t=MSH(ball(.02,1,1.35,.8,12),new THREE.MeshPhysicalMaterial({color:'#bfe6ff',roughness:.05,clearcoat:1,transparent:true,opacity:.9,emissive:'#5aa8d8',emissiveIntensity:.35}),0);t.userData.s=s;P.night.userData.rig.head.add(t);return t;});
 P.def=mk(DEF,{top:'shirt',topColor:'#f4efe6',scarfColor:'#3b5b8c',scarf:false,hat:'none',season:null,bottom:['skirt','pleated','longskirt'].includes(day.bottom)||day.top==='dress'?'pleated':'pants',bottomColor:'#3b3f58',shoeStyle:'mary',shoes:'#2f2b3a'});P.def.position.set(0,0,.25);P.def.rotation.y=Math.PI;
 P.hall=mk(HALL,{sit:1,hat:'grad',nocap:true,_s:1},gown(day));P.hall.position.set(1.52,0,1);P.hall.rotation.y=Math.PI;pcap=capMesh();HALL.add(pcap);
 P.stage=mk(HALL,{hat:'grad'},gown(day));P.stage.visible=false;drawPortrait();}
/* chân dung trên màn LED */
function drawPortrait(){const s=new THREE.Scene();s.environment=ENVS[1];s.background=new THREE.Color('#7a2436');s.add(new THREE.HemisphereLight('#fff2df','#c88a6a',1));const l=new THREE.DirectionalLight('#ffe2b8',2.2);l.position.set(-2,3,4);s.add(l);A.settle(P.stage);const r=P.stage.userData.rig;P.stage.remove(r.root);s.add(r.root);r.setFace({eyes:S.cfg.eyes==='wink'?'wink':undefined,mouth:'grin'});const c=new THREE.PerspectiveCamera(22,1,.1,20);c.position.set(.4,1.35,4.3);c.lookAt(0,1.27,0);
 const t=new THREE.WebGLRenderTarget(512,512,{type:THREE.HalfFloatType,samples:4});R.setRenderTarget(t);R.render(s,c);R.setRenderTarget(null);s.remove(r.root);P.stage.add(r.root);if(!portrait){portrait=new THREE.Mesh(new THREE.CircleGeometry(2.95,64),new THREE.MeshBasicMaterial());portrait.position.set(4.35,6.25,-12.36);const g=new THREE.Mesh(new THREE.RingGeometry(2.93,3.1,64),B('#ffcf7a'));g.position.set(4.35,6.25,-12.34);HALL.add(portrait,g);}portrait.material.map=t.texture;portrait.material.needsUpdate=true;}
/* personal textures */
const shortName=()=>S.name.trim().split(/\s+/).slice(-2).join(' ')||'Em';
const SL={k:'welcome'};
function drawSlide(g,w,h){g.fillStyle='#fff9ec';g.fillRect(0,0,w,h);g.textAlign='center';
 if(SL.k==='welcome'){g.fillStyle='#e2683c';g.fillRect(0,0,w,18);g.fillStyle='#4a2b20';fitFont(g,MAJOR+' · '+SNAME,w-80,40,400);g.fillText(MAJOR+' · '+SNAME,w/2,200);g.font=`800 78px ${F}`;g.fillText('Chào mừng tân sinh viên',w/2,310);g.font=`400 32px ${F}`;g.fillStyle='#8a6350';g.fillText([EY&&'Khóa '+EY,MYCLS&&'Lớp '+MYCLS].filter(Boolean).join(' · ')||'Buổi học đầu tiên',w/2,390);}
 else{g.fillStyle='#4a2b20';g.textAlign='left';g.font=`800 52px ${F}`;g.fillText('Kế hoạch truyền thông · bản 1',60,100);g.font=`400 34px ${F}`;
  ['Mục tiêu: tăng nhận biết…','Thông điệp: (chưa rõ)','Kênh: Facebook, TikTok…','Ngân sách: ?'].forEach((t,i)=>g.fillText('• '+t,70,190+i*70));
  g.strokeStyle='#e0202e';g.lineWidth=12;g.lineCap='round';g.beginPath();g.moveTo(640,180);g.lineTo(900,440);g.moveTo(900,180);g.lineTo(640,440);g.stroke();
  g.fillStyle='#e0202e';g.font=`800 48px ${F}`;g.textAlign='center';g.fillText('Làm lại!',770,520);}}
function drawPersonal(){
 TEXTS.forEach(t=>redraw(t));
 redraw(cinePlate,(g,w,h)=>{g.clearRect(0,0,w,h);g.fillStyle='#e7c27a';g.fillRect(0,0,w,h);g.fillStyle='#2a0a10';fitFont(g,shortName(),w-40,64,800);g.textAlign='center';g.textBaseline='middle';g.fillText(shortName(),w/2,h/2+4);});
 redraw(screenTex,drawSlide);
 redraw(defScreen,(g,w,h)=>{const l=g.createLinearGradient(0,0,w,h);l.addColorStop(0,'#2f5a50');l.addColorStop(1,'#4f8f7c');g.fillStyle=l;g.fillRect(0,0,w,h);g.fillStyle='#e7c27a';g.fillRect(60,80,120,8);
  g.fillStyle='#fff';g.font=`600 34px ${F}`;g.fillText('KHÓA LUẬN TỐT NGHIỆP',60,150);g.font=`800 64px ${F}`;g.fillText('Chiến dịch truyền thông',60,260);g.fillText('cho thương hiệu Việt',60,340);
  g.font=`400 34px ${F}`;g.fillStyle='#e3f0e4';g.fillText('Sinh viên: '+S.name,60,450);fitFont(g,MAJOR+' · '+SNAME,900,34,400);g.fillText(MAJOR+' · '+SNAME,60,500);});
 redraw(ledTex,(g,w,h)=>{const rg=g.createRadialGradient(w*.35,h*.5,40,w*.4,h*.5,w*.8);rg.addColorStop(0,'#a53a48');rg.addColorStop(.6,'#6b2234');rg.addColorStop(1,'#3a1424');g.fillStyle=rg;g.fillRect(0,0,w,h);
  g.strokeStyle='rgba(231,194,122,.35)';g.lineWidth=3;for(let i=0;i<5;i++){g.beginPath();g.arc(-80,h+60,300+i*70,-1.2,-.2);g.stroke();}
  g.textAlign='left';g.fillStyle='rgba(255,255,255,.9)';g.font=`800 30px ${F}`;g.fillText(ISHSU?'HOA SEN UNIVERSITY':SNAME.toUpperCase(),60,70);
  g.fillStyle='#e7c27a';g.font=`600 30px ${F}`;g.fillText('LỄ TỐT NGHIỆP',60,150);
  g.font=`600 80px ${FS}`;g.fillText('Tân Cử Nhân',60,250);g.font=`600 34px ${F}`;g.fillStyle='#f2dcb0';fitFont(g,MAJOR.toUpperCase(),640,34,600);g.fillText(MAJOR.toUpperCase(),60,310);
  g.fillStyle='#fff';fitFont(g,S.name.toUpperCase(),700,78,800);g.fillText(S.name.toUpperCase(),60,420);
  g.fillStyle='rgba(255,255,255,.6)';g.font=`400 26px ${F}`;g.fillText('Cảm ơn em vì những năm tháng ở '+(ISHSU?'Hoa Sen':ABBR),60,480);
  {const b=[ME.rank&&'Tốt nghiệp loại '+ME.rank,ME.credits&&ME.credits+' tín chỉ',GD&&fmtD(GD)].filter(Boolean).join('  ·  ');if(b){g.fillStyle='#e7c27a';fitFont(g,b,700,30,600);g.fillText(b,60,540);}}
});}

/* ---------- film ---------- */
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const ease=x=>x<.5?2*x*x:1-(-2*x+2)**2/2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const shyT=()=>T<6.3?T*.62:5.5+(T-6.3)*1.05;/* nhịp cúi đầu, nhìn trộm của cảnh năm nhất */
const HOFF=22.8;/* hall time = T - HOFF */
const STG0=47.8,STG=15;/* v129: cảnh sân khấu chèn vào giữa lễ tốt nghiệp */
const inStage=T=>T>=STG0&&T<STG0+STG,hallT=T=>T<STG0?T-HOFF:Math.max(STG0,T-STG)-HOFF;
const SSHOTS=[/* theo giây u = T - STG0 */
 {a:0,b:4.4,p0:V(6.4,3.5,-2.2),p1:V(5.4,3,-3.9),l0:V(4.9,2.5,-9.6),l1:V(4.7,2.4,-9.6)},
 {a:4.4,b:9,p0:V(4.6,2.75,-5.4),p1:V(4.5,2.6,-6.3),l0:V(4.55,2.4,-9.7),l1:V(4.5,2.5,-9.7)},
 {a:9,b:11.6,p0:V(6.3,3.9,-12.1),p1:V(5.8,4.1,-12.1),l0:V(3.9,1.7,-4),l1:V(3.8,1.6,-4)},
 {a:11.6,b:1e9,p0:V(5.1,2.5,-6.9),p1:V(5.1,2.7,-5.6),l0:V(5.15,2.55,-9.7),l1:V(5.15,2.6,-9.7),len:3.4}];
const FSHOTS=[
 {a:0,b:6.3,set:'cls',p0:V(2.1,2.75,-2.5),p1:V(.75,2.3,-1.15),l0:V(-1.7,.55,1.9),l1:V(-2.75,.72,2.3),f:31},
 {a:6.3,b:10,set:'cls',p0:V(-2.3,1.22,-.5),p1:V(-2.62,1.14,-.05),l0:V(-3.3,.99,2.35),l1:V(-3.36,1,2.35),f:28},
 {a:10,b:17,set:'grp',p0:V(3.4,2.7,4.1),p1:V(-2.5,1.8,3.2),l0:V(0,.85,0),l1:V(0,1,0),f:38,r:1.5},
 {a:17,b:24,set:'shoot',p0:V(4.6,1.9,3.6),p1:V(2.7,1.45,2.9),l0:V(0,1.05,-1),l1:V(0,1.15,-1.2),r:2.2},
 {a:24,b:30,set:'cls',p0:V(2.4,1.7,.1),p1:V(1.35,1.35,-.9),l0:V(.95,1.25,-3.6),l1:V(.75,1.2,-3.5),f:36},
 {a:30,b:36,set:'night',p0:V(2.0,1.75,3.0),p1:V(1.25,1.45,2.3),l0:V(0,.98,-.1),l1:V(0,1.0,-.1),f:36},
 {a:36,b:43,set:'def',p0:V(3.3,2,4.1),p1:V(1.75,1.55,3.2),l0:V(0,1.15,-2.2),l1:V(0,1.2,-1.8),r:3},
 {a:43+HOFF-HOFF,b:1e9,set:'hall'}];
const HSHOTS=[
 {a:20.2,b:25,p0:V(0,10,26),p1:V(0,6.5,15),l0:V(0,5,-8),l1:V(0,5.4,-9)},
 {a:25,b:29.4,p0:V(1.5,2.2,5),p1:V(1.5,2.6,2.2),l0:V(1,5.8,-12),l1:V(0,6.2,-12)},
 {a:29.4,b:35,p0:V(3,1.2,-3.5),p1:V(2,3.2,-5.5),l0:V(1,2.4,4),l1:V(1,2.7,4)},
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
let FD=5,FR=.45;function filmCam(T,c){const s=FSHOTS.find(s=>T>=s.a&&T<s.b)||FSHOTS[FSHOTS.length-1];const ox=SETS[s.set].position.x;
 if(s.set==='hall'&&inStage(T)){const u=T-STG0,h=SSHOTS.find(h=>u>=h.a&&u<h.b),k=ease(clamp((u-h.a)/(h.len||h.b-h.a),0,1));c.position.lerpVectors(h.p0,h.p1,k).x+=ox;tmp.lerpVectors(h.l0,h.l1,k).x+=ox;
  if(cam.aspect<1&&h===SSHOTS[0]){const x=Math.min(7.6,P.stage.position.x)-.5;c.position.x=ox+x+.4;tmp.x=ox+x;}/* điện thoại dọc: đi theo em */
  c.lookAt(tmp);FD=u>=9&&u<11.6?11:c.position.distanceTo(tmp);return 'hall';}
 if(s.set==='hall'){const t=hallT(T),h=HSHOTS.find(h=>t>=h.a&&t<h.b)||HSHOTS[0];
  if(h.orbit){const a=(t-35)*.045;c.position.set(ox+Math.sin(a)*13,7.5,8+Math.cos(a)*9);c.lookAt(ox,3.5,-4);FD=20;return 'hall';}
  const k=ease(clamp((t-h.a)/(h.b-h.a),0,1));c.position.lerpVectors(h.p0,h.p1,k).x+=ox;tmp.lerpVectors(h.l0,h.l1,k).x+=ox;c.lookAt(tmp);FD=h.a===29.4?6.5:c.position.distanceTo(tmp);return 'hall';}
 const k=ease(clamp((T-s.a)/(s.b-s.a),0,1));c.position.lerpVectors(s.p0,s.p1,k).x+=ox;tmp.lerpVectors(s.l0,s.l1,k).x+=ox;c.lookAt(tmp);FD=c.position.distanceTo(tmp);FR=s.r||.45;if(s.f)c.fov=c.aspect<1?s.f*1.6:s.f;return s.set;}
function inWin(T,a,b){return T>=a&&T<b;}
/* v129: gọi tên → bước ra → thầy trao bằng → cả hội trường vỗ tay → giơ bằng. Trả về true khi hội trường đang vỗ tay */
let clapped=false;
function stageAnim(T,clk){const on=inStage(T),u=T-STG0,c=P.stage,ta=stTeacher.userData.arms;
 c.visible=diploma.visible=on;P.hall.visible=pcap.visible=!on;bStage.visible=on&&u>7.2&&u<9;
 if(u<0)clapped=false;
 if(!on){spot.target.position.set(201.52,0,1);ta.forEach(a=>a.rotation.x=a.rotation.z=0);stTeacher.userData.face=null;return false;}
 const w=clamp((u-.8)/4.6,0,1),walk=w>0&&w<1,give=ease(clamp((u-6.6)/.8,0,1)),turn=ease(clamp((u-9.6)/1,0,1)),up=ease(clamp((u-12)/.7,0,1)),arms=c.userData.arms;
 c.position.set(9.6+(STX-9.6)*w,STY,STZ);c.rotation.y=-Math.PI/2*(1-turn);c.userData.walk=walk?u*8:null;c.userData.head.rotation.x=.3*Math.sin(clamp((u-7.8)/1.2,0,1)*Math.PI)||0;
 if(walk)arms.forEach((a,i)=>a.rotation.x=Math.sin(u*8+i*Math.PI)*.5);
 else{arms[0].rotation.x=-1.3*give-up*1.4;arms[1].rotation.x=-1.3*give-up*1.4;}
 arms[0].rotation.z=-.12+(up?Math.sin(clk*7)*.25*up:0);arms[1].rotation.z=up?.02:.0;c.userData.face=u>7.6?t=>({eyes:'smile',mouth:u>11.6?'laugh':'grin'}):t=>({mouth:'smile',brow:.5,closed:t%3<.12});
 const lx=.2*up,ly=.88+.5*up,lz=.46-.2*up,r=c.rotation.y;
 if(u<7.4){diploma.position.set(stTeacher.position.x+.46,STY+.92,STZ);diploma.rotation.set(0,Math.PI/2,0);}
 else{diploma.position.set(c.position.x+lx*Math.cos(r)+lz*Math.sin(r),c.position.y+ly,c.position.z-lx*Math.sin(r)+lz*Math.cos(r));diploma.rotation.set(0,r,-.12*up);}
 const tc=u>8.2;ta.forEach((a,i)=>{a.rotation.x=tc?-1.45:-1.3;a.rotation.z=(i?1:-1)*(tc?-(.22+Math.sin(clk*16)*.16):.05);});stTeacher.userData.face=t=>({eyes:tc?'smile':undefined,mouth:'grin'});
 spot.target.position.set(200+c.position.x,1.2,STZ);spot.intensity=26;
 const clap=u>7.4&&u<14.6;if(clap&&!clapped){clapped=true;applause(7);}
 return clap;}
function filmAnim(T,clk){
 /* năm nhất */
 const ch1=T<10;film1=ch1;teacher.visible=!ch1;P.c1.visible=ch1;P.c4.visible=!ch1;clsKids.forEach(c=>{if(c.userData.front)c.visible=ch1;});
 const k=ch1?'welcome':'red';if(SL.k!==k){SL.k=k;redraw(screenTex,drawSlide);}
 /* bị la */
 const ta=teacher.userData.arms;teacher.rotation.y=-1.35;ta[1].rotation.x=-1.4+Math.sin(clk*6)*.16;ta[1].rotation.z=-.05;ta[0].rotation.x=-.35;ta[0].rotation.z=-.5;teacher.userData.head.rotation.x=.12+Math.sin(clk*6)*.06;teacher.userData.face=t=>({eyes:'cool',brow:-.2,mouth:Math.sin(t*11)>0?'o':'flat'});
 bTeacher.visible=inWin(T,24.6,29.6);
 /* nhóm */
 const argue=T<14,cheer=T>=14.4;
 grpKids.concat([P.grp]).forEach((c,i)=>{const arms=c.userData.arms;
  if(cheer){const u=clamp((T-14.4)*3,0,1);arms.forEach((a,j)=>{a.rotation.x=-.3-u*2.5;a.rotation.z=(j?1:-1)*.25;});c.position.y=Math.abs(Math.sin(clk*7+i))*.12*u;c.userData.face=()=>({eyes:'smile',mouth:'laugh'});}
  else{arms.forEach((a,j)=>{a.rotation.x=argue?-.6-Math.abs(Math.sin(clk*3.6+i*1.7+j*1.3))*.8:-.2;a.rotation.z=(j?1:-1)*.2;});c.position.y=0;c.userData.head.rotation.y=argue?.35*Math.sin(clk*1.1+i*2):0;c.userData.face=t=>({brow:argue?-.4:.4,mouth:argue?(Math.sin(t*9+i*2)>0?'o':'flat'):'smile',closed:(t+i)%3.3<.12});}});
 bGrp1.visible=inWin(T,10.6,13.6);bGrp2.visible=inWin(T,14.2,16.9);
 /* quay phim */
 const cl=(T-18.2);clapTop.rotation.z=cl>0&&cl<.25?.5-cl*2:(cl<=0?.5:0);
 shootActor.userData.arms[1].rotation.x=-1.1+Math.sin(clk*2.4)*.5;shootActor.userData.arms[1].rotation.z=.5;shootActor.userData.arms[0].rotation.x=-.4;shootActor.rotation.y=Math.sin(clk*.9)*.3;shootActor.userData.face=t=>({mouth:Math.sin(t*8)>0?'grin':'o',brow:.4});
 bShoot.visible=inWin(T,20,23.4);
 /* những đêm */
 tears.forEach((t,i)=>{const p=((clk*.55+i*.5)%1);t.position.set(t.userData.s*(.135+.02*p),-.09-p*.17,.31-p*.045);t.scale.setScalar(p<.12?p/.12:1);t.material.opacity=p>.85?(1-p)*6:.9;});
 /* hội đồng */
 const pass=T>=40.2;bDef.visible=inWin(T,40.4,43);
 committee.forEach((c,i)=>{const a=c.userData.arms;c.userData.head.rotation.x=pass?0:.08+Math.sin(clk*1.5+i)*.12;c.userData.face=t=>pass?{eyes:'smile',mouth:'grin'}:{mouth:i===1&&Math.sin(t*9)>0?'o':'flat',closed:(t+i)%3.2<.12};
  if(pass){const q=Math.sin(clk*16+i)*.16;a[0].rotation.x=a[1].rotation.x=-1.5;a[0].rotation.z=.18+q;a[1].rotation.z=-.18-q;}else a.forEach(x=>{x.rotation.x=0;x.rotation.z=0;});});
 {const a=P.def.userData.arms;a[1].rotation.x=pass?-2.7:-1.0+Math.sin(clk*2)*.35;a[1].rotation.z=pass?.25:.35;a[0].rotation.x=pass?-2.7:-.45;a[0].rotation.z=pass?-.25:-.2;P.def.position.y=pass?Math.abs(Math.sin(clk*6))*.1:0;P.def.userData.face=()=>pass?{eyes:'smile',mouth:'laugh'}:{};}
 /* lễ tốt nghiệp */
 const t=hallT(T),clap=stageAnim(T,clk);const bv=!inStage(T);for(const b of beams)b.visible=bv,b.rotation.z=Math.sin(clk*.5+b.userData.o)*.35;
 if(!inStage(T))spot.intensity=t>24?Math.min(34,(t-24)*18):0;
 if(lit==='hall'||T>42)crowd(t,clap,clk);
 {const c=P.hall,d=t-30,arms=c.userData.arms;if(d>0){const y=1.275+6.5*d-4.9*d*d;pcap.position.set(1.52,Math.max(y,.06),1);if(y>.06)pcap.rotation.set(d*5,0,d*3);arms.forEach((a,i)=>{a.rotation.x=-2.8;a.rotation.z=(i?1:-1)*.3;});c.position.y=d<1.2?Math.abs(Math.sin(d*8))*.12:Math.abs(Math.sin(clk*5))*.05;c.userData.pose=c.userData.up||(c.userData.up=()=>({...REST,...SEAT,hy:0,lz:.04,rz:.04,ax:-.3,ay:.72,az:.06,bx:.3,by:.72,bz:.06,npitch:-.16}));c.userData.face=()=>({eyes:'smile',mouth:'laugh'});}
  else{c.userData.pose=null;c.position.y=0;c.userData.head.rotation.x=0;c.userData.face=null;const h=c.userData.rig.head;h.updateWorldMatrix(true,false);h.getWorldPosition(TMP);pcap.position.set(TMP.x-200,TMP.y,TMP.z);pcap.quaternion.setFromRotationMatrix(new THREE.Matrix4().extractRotation(h.matrixWorld));}}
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

rebuildP();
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
{const bm=new THREE.MeshBasicMaterial({color:'#ffd98a',transparent:true,opacity:.22,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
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
 beacon.position.set(L.target[0]+SETS[l].position.x,0,L.target[1]);c.userData.walk=null;const w=wpos(l,c.position);cam.position.copy(w).add(L.off);camLook.copy(w).add(L.look);cam.lookAt(camLook);}
function collide(p,L){p.x=clamp(p.x,L.bx[0],L.bx[1]);const zmin=(playLoc==='ext'&&Math.abs(p.x)<1.8)?2.4:L.bz[0];p.z=clamp(p.z,zmin,L.bz[1]);
 for(const[cx,cz,r]of L.col){const dx=p.x-cx,dz=p.z-cz,d=Math.hypot(dx,dz),m=r+.25;if(d<m&&d>1e-4){p.x=cx+dx/d*m;p.z=cz+dz/d*m;}}}
const lerpA=(a,b,k)=>{const d=((b-a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;return a+d*k;};
function stepPlay(dt,clk){const L=LOC[playLoc],c=L.ch(),p=c.position;
 let ix=(K.r?1:0)-(K.l?1:0)+joy.x,iz=(K.d?1:0)-(K.u?1:0)+joy.y;const m=Math.hypot(ix,iz),mv=m>.15&&!triggered;if(m>1){ix/=m;iz/=m;}
 if(mv){p.x+=ix*L.speed*dt;p.z+=iz*L.speed*dt;c.rotation.y=lerpA(c.rotation.y,Math.atan2(ix,iz),1-Math.exp(-12*dt));}
 collide(p,L);walkT+=mv?dt*9:0;c.userData.walk=mv?walkT:null;
 c.userData.arms.forEach((a,i)=>a.rotation.x=mv?Math.sin(walkT+i*Math.PI)*.6:0);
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
   const c=P.cine;c.position.set(0,.09,1.95);c.rotation.y=Math.PI;c.userData.walk=null;c.userData.sit=true;c.userData.arms.forEach(a=>a.rotation.x=0);}
  else if(s.end)finish();};
 if(s.fade)fadeTo(go);else go();}
function finish(){mode='end';try{cfg.onDone&&cfg.onDone({...S.cfg});}catch(e){}$('#end').classList.add('on');$('#credits').classList.remove('on');W.className='tnx';sub.classList.remove('on');chap.classList.remove('on');
 if(master)try{master.gain.setTargetAtTime(muted?0:.05,AC.currentTime,1);}catch(e){}}
function start(){P.cine.userData.sit=false;drawPersonal();buildCredits();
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

let slow=0;
function frame(now){if(dead)return;raf=requestAnimationFrame(frame);const raw=(now-(lastNow||now))/1000;lastNow=now;if(document.hidden)return;step(now,Math.min(.05,raw));
 if(raw>.036&&raw<.4)slow++;else slow=Math.max(0,slow-1);if(slow>70){slow=0;if(!lite)lite=true;else if(DPR>1){DPR=Math.max(1,DPR*.75);size();}}}/* máy chậm: bỏ mờ nền trước, rồi giảm độ nét */
function step(now,dt){const clk=now/1000,up=n=>{A.update(SETS[n],clk,dt);};
 if(mode==='intro'){light('ext');up('ext');const a=now*.00008;cam.position.set(Math.sin(a)*6,3.4,22+Math.cos(a)*2);cam.lookAt(0,4,2);R.render(scene,cam);return;}
 if(mode==='introcut'){light('ext');up('ext');const k=ease(clamp((performance.now()-segStart)/4200,0,1));cam.position.lerpVectors(V(-6,7,32),V(0,3.6,21),k);cam.lookAt(tmp.lerpVectors(V(0,7,0),V(0,1.5,8),k));
  const s=(performance.now()-segStart)<3900;sub.textContent=HOME&&!SAIGON?`Từ ${homeShort} tới ${ADDR||SNAME}`:HOME&&SAIGON?`Sài Gòn · ${ADDR||SNAME} · một buổi chiều cuối năm`:`${ADDR||SNAME} · một buổi chiều cuối năm`;sub.classList.toggle('on',s);
  if(k>=1){mode='wait';sub.classList.remove('on');next();}R.render(scene,cam);return;}
 if(mode==='play'){stepPlay(dt,clk);up(playLoc);R.render(scene,cam);return;}
 if(mode==='film'){T=Math.max(0,(performance.now()-segStart)/1000);
  fcam.aspect=16/9;fcam.fov=42;
  const direct=T>=PUSH1&&T<PULL0;
  if(direct){fcam.aspect=cam.aspect;fcam.fov=cam.aspect<1?60:42;}
  fcam.updateProjectionMatrix();filmAnim(Math.min(T,PULL1+40),clk);const set=filmCam(Math.min(T,200),fcam);fcam.updateProjectionMatrix();up(set);if(!direct)up('cine');
  if(direct){light(set);const h=set==='hall';renderFilm(FD,h?(inStage(T)?1.2:6):FR,Math.min(1,(T-PUSH1)/1.2,(PULL0-T)/1)*(h?.55:1));}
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
  _t: { jump(x) { mode = 'film'; beacon.visible = false; W.className = 'tnx film'; $('#intro').hidden = true; segStart = performance.now() - x * 1000; }, go(l) { mode = 'play'; playLoc = l; spawn(l); W.className = 'tnx playing'; $('#intro').hidden = true; }, settle() { for (let i = 0; i < 40; i++) for (const k in SETS) if (SETS[k].visible) A.update(SETS[k], performance.now() / 1000, .03); }, stop() { cancelAnimationFrame(raf); raf = 0; dead = true; }, frame() { step(performance.now(), .016); }, info: () => R.info },
  destroy() {
    dead = true; cancelAnimationFrame(raf); offs.forEach((f) => f()); stopMusic();
    try { A.all.slice().forEach((a) => A.remove(a)); scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); R.dispose(); RT.dispose(); DOF && DOF.dispose(); R.forceContextLoss && R.forceContextLoss(); } catch (e) { /* ignore */ }
    host.innerHTML = '';
  },
};
}
