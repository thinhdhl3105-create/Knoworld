// v130: Viện Nghiên Cứu — văn phòng 3D một tầng, bỏ mái, nhìn chéo. Hình khối tự dựng, không dùng mô hình ngoài.
// Dùng three r160 (bí danh "three-r160") để ánh sáng/màu đúng bản đã duyệt; phần còn lại của web vẫn dùng three 0.128.
import * as THREE from 'three-r160';

/* eslint-disable */
export function createOffice(root,opts={}){
const T=THREE,W=28,D=24,PI=Math.PI;
const cv=root.getElementById('cv'),labels=root.getElementById('labels');
let ren;try{ren=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'})}catch(e){return null}
const phone=innerWidth<760,calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
ren.setPixelRatio(Math.min(devicePixelRatio||1,phone?1.75:2));ren.shadowMap.enabled=true;ren.shadowMap.type=T.PCFSoftShadowMap;ren.toneMapping=T.ACESFilmicToneMapping;ren.toneMappingExposure=1.08;
const sc=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,-60,140);
const hemi=new T.HemisphereLight(0xffffff,0xb79f86,1.5),sun=new T.DirectionalLight(0xfff0d8,2.5),fill=new T.DirectionalLight(0xbdd4ff,.5);
sun.position.set(38,34,30);sun.target.position.set(W/2,0,D/2);sun.castShadow=true;sun.shadow.mapSize.set(phone?2048:4096,phone?2048:4096);Object.assign(sun.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:1,far:90});sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;sun.shadow.radius=4;
fill.position.set(-10,20,30);sc.add(hemi,sun,sun.target,fill);
/* ---- gom hình khối tĩnh ---- */
const bag={solid:[],glow:[],glass:[]};let tgt=bag.solid;const stack=[new T.Matrix4()];const top=()=>stack[stack.length-1];
function at(x,y,z,ry,f){stack.push(top().clone().multiply(new T.Matrix4().makeRotationY(ry||0).setPosition(x,y,z)));f();stack.pop()}
const col=new T.Color();
function put(g,c,m){g=g.index?g.toNonIndexed():g;if(m)g.applyMatrix4(m);g.applyMatrix4(top());col.set(c);const n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++){a[i*3]=col.r;a[i*3+1]=col.g;a[i*3+2]=col.b}g.setAttribute('color',new T.BufferAttribute(a,3));g.deleteAttribute('uv');tgt.push(g)}
function merge(l){let n=0;l.forEach(g=>n+=g.attributes.position.count);const o=new T.BufferGeometry();for(const k of['position','normal','color']){const a=new Float32Array(n*3);let p=0;l.forEach(g=>{a.set(g.attributes[k].array,p);p+=g.attributes[k].array.length});o.setAttribute(k,new T.BufferAttribute(a,3))}l.forEach(g=>g.dispose());return o}
function rgeo(w,h,d,r){r=Math.min(r,w/2.01,h/2.01,d/2.01);if(r<.012)return new T.BoxGeometry(w,h,d);const a=w/2-r,b=h/2-r,s=new T.Shape(),q=Math.min(r,a,b);s.moveTo(-a+q,-b);s.lineTo(a-q,-b);s.absarc(a-q,-b+q,q,-PI/2,0);s.lineTo(a,b-q);s.absarc(a-q,b-q,q,0,PI/2);s.lineTo(-a+q,b);s.absarc(-a+q,b-q,q,PI/2,PI);s.lineTo(-a,-b+q);s.absarc(-a+q,-b+q,q,PI,PI*1.5);const g=new T.ExtrudeGeometry(s,{depth:d-2*r,bevelThickness:r,bevelSize:r,bevelSegments:2,curveSegments:2});g.translate(0,0,-(d/2-r));return g}
/* x,z là tâm, y là đáy */
function B(x,y,z,w,h,d,c,r=0,ry=0,rx=0){put(rgeo(w,h,d,r),c,new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,0,'YXZ')).setPosition(x,y+h/2,z))}
function C(x,y,z,r1,r2,h,c,s=16){const g=new T.CylinderGeometry(r1,r2,h,s);put(g,c,new T.Matrix4().makeTranslation(x,y+h/2,z))}
function O(x,y,z,r,c,sx=1,sy=1,sz=1,s=12){const g=new T.SphereGeometry(r,s,Math.max(8,s*.7|0));put(g,c,new T.Matrix4().makeScale(sx,sy,sz).setPosition(x,y,z))}
const glow=f=>{const t=tgt;tgt=bag.glow;f();tgt=t},glass=f=>{const t=tgt;tgt=bag.glass;f();tgt=t};
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,pick=a=>a[rnd()*a.length|0];
const P={wood:0xb07a45,wood2:0x8a5a30,dark:0x3a3f46,metal:0xaeb6ba,white:0xf6f2ea,paper:0xfffdf6,plant:0x4f8a4c,plant2:0x6da85a,red:0xc8321f,pet:0x0d5a63,amb:0xe0a030,trim:0xfaf6ee};
const BK=[0x0d5a63,0xc8321f,0xe0a030,0x5f7f45,0x33516b,0x96556f,0xe8dcc0,0x7a4a2a];
/* ---- chữ, bảng, tranh ---- */
function board(w,h,pw,draw){const c=document.createElement('canvas');c.width=pw;c.height=Math.round(pw*h/w);const x=c.getContext('2d'),t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;draw(x,c.width,c.height);const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,toneMapped:false}));m.redraw=f=>{f(x,c.width,c.height);t.needsUpdate=true};sc.add(m);return m}
const F=(s,w=700)=>`${w} ${s}px "Be Vietnam Pro",Arial,sans-serif`;
/* ---- đồ đạc ---- */
function paperStack(x,y,z,n=4,s=1){for(let i=0;i<n;i++)B(x+(rnd()-.5)*.04,y+i*.035*s,z+(rnd()-.5)*.04,.3*s,.033*s,.4*s,i%3?P.paper:0xe9e3d3,0,(rnd()-.5)*.35)}
function mug(x,y,z,c){C(x,y,z,.055,.05,.12,c,12)}
function plant(x,z,s=1){C(x,0,z,.24*s,.18*s,.38*s,0xd9cfc0,14);C(x,.36*s,z,.21*s,.21*s,.03,0x5a4030,14);for(let i=0;i<11;i++){const a=i*2.4,r=(.1+.16*(i%3)/2)*s;O(x+Math.cos(a)*r,(.62+i%4*.16)*s,z+Math.sin(a)*r,.15*s,i%2?P.plant:P.plant2,.7,1.35,.7,8)}}
function chair(c=0x4b5560,arm=1){C(0,.04,0,.05,.05,.4,P.dark,8);for(let i=0;i<5;i++){const a=i*PI*.4;B(Math.sin(a)*.17,.03,Math.cos(a)*.17,.06,.05,.36,P.dark,0,a)}B(0,.42,0,.58,.1,.56,c,.045);B(0,.56,-.28,.52,.62,.09,c,.045,0,-.1);if(arm)for(const s of[-1,1]){B(s*.3,.52,0,.04,.2,.04,P.dark);B(s*.3,.7,0,.07,.05,.36,P.dark,.02)}}
function monitor(x,y,z,ry,k){at(x,y,z,ry,()=>{B(0,0,0,.26,.03,.18,P.dark);B(0,.02,-.02,.06,.14,.05,P.dark);B(0,.13,0,.68,.46,.06,0x2c3238,.025);glow(()=>{B(0,.165,.033,.61,.38,.008,k==='code'?0x14343b:0xeaf6f7);if(k==='chart'){[.12,.2,.15,.28].forEach((h,i)=>B(-.2+i*.13,.19,.04,.08,h,.006,[0x0d5a63,0x0d5a63,0xc8321f,0x0d5a63][i]))}else for(let i=0;i<5;i++)B(-.08+(i%2)*.03,.48-i*.06,.04,.36-(i%3)*.08,.02,.006,k==='code'?0x7fe0c0:i===2?0xffd23f:0x8aa1a6)})})}
function shelf(x,z,ry,w,rows,full=.95){at(x,0,z,ry,()=>{const h=.5*rows+.1;B(0,0,-.19,w,h,.04,0x7a5230);B(-w/2,0,0,.06,h,.42,P.wood2);B(w/2,0,0,.06,h,.42,P.wood2);for(let r=0;r<=rows;r++)B(0,r*.5,0,w,.06,.42,P.wood2);for(let r=0;r<rows;r++){let p=-w/2+.08;while(p<w/2-.12){const bw=.055+rnd()*.05;if(rnd()<full){const bh=.28+rnd()*.13;B(p+bw/2,r*.5+.06,.02,bw,bh,.26,pick(BK),0)}else if(rnd()<.3){O(p+.1,r*.5+.18,.02,.09,P.plant,1,1.1,1,8);p+=.16}p+=bw+.006}}})}
function cabinet(x,z,ry,c,open=-1){at(x,0,z,ry,()=>{B(0,0,0,.62,1.62,.62,c,.03);for(let i=0;i<4;i++){const o=i===open?.38:0;if(o){B(0,.08+i*.385,.3+o/2,.54,.3,o,c);for(let k=0;k<6;k++)B(0,.12+i*.385,.36+k*.055,.44,.32,.02,k%2?0xe9c77a:P.paper)}B(0,.06+i*.385,.32+o,.55,.35,.03,new T.Color(c).offsetHSL(0,0,.06),.012);B(0,.24+i*.385,.35+o,.2,.04,.04,P.metal);B(0,.31+i*.385,.345+o,.18,.07,.012,P.paper)}})}
function windowB(x,z,ry,w){at(x,1.05,z,ry,()=>{B(0,-.06,.1,w+.2,1.16,.05,P.white,.02);glow(()=>B(0,0,.13,w,1.04,.01,0xcfe6ee));for(let i=0;i<13;i++)B(0,.03+i*.078,.155,w,.035,.05,0xf3efe4,0,0,.5);B(0,-.1,.18,w+.3,.06,.2,P.white,.02)})}
function frame(x,y,z,ry,w,h,a,b){at(x,y,z,ry,()=>{B(0,0,.03,w,h,.05,0x4a3524,.012);B(0,.05,.058,w-.1,h-.1,.012,P.white);B(0,.1,.066,w-.2,h-.2,.01,a);B(-w*.1,.1,.073,w*.35,(h-.2)*.45,.008,b)})}
function glassWall(x1,z1,x2,z2,door,h=1.95){const L=Math.hypot(x2-x1,z2-z1),ry=-Math.atan2(z2-z1,x2-x1);at(x1,0,z1,ry,()=>{const seg=(a,b)=>{const l=b-a,m=(a+b)/2;B(m,0,0,l,.55,.1,0xe9e5dc);B(m,h-.09,0,l,.09,.12,P.dark);glass(()=>B(m,.55,0,l,h-.64,.03,0xbfe0e6));const n=Math.max(1,Math.round(l/1.5));for(let i=0;i<=n;i++)B(a+l*i/n,0,0,.08,h,.12,P.dark)};if(door){seg(0,door[0]);seg(door[1],L);B((door[0]+door[1])/2,h-.09,0,door[1]-door[0],.09,.12,P.dark);at(door[0]+.03,0,0,-1.15,()=>{B(.55,.02,0,1.08,h-.13,.07,P.wood,.015);O(.98,.95,.07,.05,P.amb)})}else seg(0,L)})}
/* ---- nền, tường ---- */
B(W/2,-.75,D/2,W+.7,.72,D+.7,0x5a4a3f,.06);B(W/2,-.04,D/2,W+.3,.05,D+.3,0xcfc7ba);
const rug=(x,z,w,d,c)=>B(x+w/2,0,z+d/2,w,.03,d,c);
rug(0,0,8.5,6.8,0x8d9a86);rug(8.5,0,10.5,6.8,0xc9a87c);rug(19,0,9,6.8,0xb9c9cd);rug(0,6.8,6.9,8.2,0xcdbd9e);rug(0,15,9,9,0xb9a9cb);rug(6.9,6.8,21.1,8.8,0xa9b1b0);rug(9,15,2,9,0xc3bfb6);rug(11,15.6,17,8.4,0xbcae9d);
for(let i=0;i<20;i++)B(8.7+i*.52,.025,3.4,.02,.012,6.7,0xb08e62);
const wallX=(z1,z2,c,h=2.6)=>{B(-.1,0,(z1+z2)/2,.2,h,z2-z1,c);B(-.1,h,(z1+z2)/2,.26,.07,z2-z1,P.trim);B(.03,0,(z1+z2)/2,.06,.16,z2-z1,P.trim)};
const wallZ=(x1,x2,c,h=2.6)=>{B((x1+x2)/2,0,-.1,x2-x1,h,.2,c);B((x1+x2)/2,h,-.1,x2-x1,.07,.26,P.trim);B((x1+x2)/2,0,.03,x2-x1,.16,.06,P.trim)};
wallX(-.2,6.8,0x76907c);wallX(6.8,15,0xd9a552);wallX(15,24.1,0x7a5ba6);wallZ(-.2,8.5,0x76907c);wallZ(8.5,19,0xe6d3ae);wallZ(19,28.1,0x86aebd);
const inX=(x,z1,z2,c,h=2)=>{B(x,0,(z1+z2)/2,.16,h,z2-z1,c);B(x,h,(z1+z2)/2,.2,.06,z2-z1,P.trim)},inZ=(z,x1,x2,c,h=2)=>{B((x1+x2)/2,0,z,x2-x1,h,.16,c);B((x1+x2)/2,h,z,x2-x1,.06,.2,P.trim)};
inX(8.5,0,6.8,0xe6d3ae);inX(19,0,6.8,0x86aebd);inZ(6.8,0,6,0xd9a552);inZ(15,0,6.6,0x7a5ba6);
glassWall(6,6.8,8.5,6.8,[.5,1.7]);glassWall(8.5,6.8,19,6.8,[3.9,5.1]);glassWall(19,6.8,28,6.8,[1,2.2]);
inZ(15.6,12.6,28,0xeef0ec,2.05);glassWall(11,15.6,11,24,[1.2,2.5],2.05);B(11.8,0,15.6,1.6,2.05,.16,0xeef0ec);B(11.8,2.05,15.6,1.6,.06,.2,P.trim);
for(const[x,z,w,d]of[[28.05,12,.14,24.1],[14,24.05,28.1,.14]])B(x,0,z,w,.32,d,P.trim,.02);
windowB(.0,3.4,PI/2,2.2);windowB(4.4,0,0,2.2);windowB(23.4,0,0,2);windowB(0,21.6,PI/2,2.2);
/* ---- Phòng Chủ tịch ---- */
at(3.7,0,3.1,0,()=>{B(.25,.03,.45,4.9,.02,4.3,0xb5543f);B(.25,.05,.45,4.5,.02,3.9,0xd9b98a);B(0,.72,.4,2.9,.09,1.25,P.wood2,.03);B(-1.15,0,.4,.5,.72,1.05,P.wood);B(1.15,0,.4,.5,.72,1.05,P.wood);B(0,.12,.92,2.3,.6,.05,P.wood);monitor(-.75,.81,.3,PI+.35,'');paperStack(.3,.81,.55,3);B(1.02,.81,.45,.44,.05,.56,P.red,.01);paperStack(1.02,.86,.45,7);mug(-.1,.81,.72,P.red);C(-1.25,.81,.7,.13,.15,.04,P.dark);C(-1.25,.85,.7,.02,.02,.42,P.dark,6);C(-1.25,1.2,.7,.09,.2,.18,0x2f7a5a);glow(()=>O(-1.25,1.2,.7,.08,0xffe6a0));at(0,0,-.75,0,()=>chair(0x5a3626));for(const x of[-.85,.85])at(x,0,1.95,PI,()=>chair(0x6e4a34,0))});
at(.35,0,5.5,PI/2,()=>{B(0,0,0,1.9,.85,.5,P.wood,.02);C(-.5,.85,0,.13,.15,.06,P.dark);C(-.5,.9,0,.03,.05,.2,P.amb);O(-.5,1.2,0,.13,P.amb,1,1.15,1);C(0,.85,0,.1,.12,.06,P.dark);C(0,.9,0,.02,.03,.12,P.amb);O(0,1.08,0,.09,P.amb);O(.55,1.12,0,.22,0x4f8fb0);C(.55,.85,0,.12,.14,.06,P.wood2)});
frame(1.6,1.25,0,0,.8,.95,0xf4ead2,0xd9b04a);frame(6.6,1.25,0,0,1,.8,0x6fa0b5,0x4f7f58);frame(0,1.35,1.2,PI/2,.7,.8,0xf4ead2,P.red);plant(7.6,1);plant(.8,.9,.8);
/* ---- Thư viện ---- */
shelf(10.1,.3,0,2.6,4);shelf(12.85,.3,0,2.6,4);shelf(15.6,.3,0,2.6,4);shelf(17.85,.3,0,1.6,4,.8);shelf(8.85,2.3,PI/2,2.4,3);shelf(8.85,4.9,PI/2,2.2,3,.85);
at(14.4,0,3.9,0,()=>{B(0,.72,0,3.1,.08,1.35,P.wood,.04);for(const x of[-1.35,1.35])for(const z of[-.5,.5])B(x,0,z,.1,.72,.1,P.wood2);for(const x of[-.7,.7]){C(x,.8,0,.1,.12,.03,P.amb);C(x,.8,0,.02,.02,.32,P.amb,6);B(x,1.1,0,.5,.12,.2,0x2f7a5a,.05);glow(()=>B(x,1.085,0,.42,.02,.14,0xfff0b8))}for(let i=0;i<5;i++)B(-1.15,.8+i*.07,.2,.42,.065,.3,BK[i],0,rnd()*.4);B(.35,.8,.38,.5,.03,.34,P.paper,0,.1);B(-.3,.8,-.35,.5,.03,.34,P.paper,0,-.15);at(-.35,0,1.05,PI,()=>chair(P.wood,0));at(.5,0,-1.05,0,()=>chair(P.wood,0))});
at(16.5,0,1.05,0,()=>{for(const x of[-.25,.25])B(x,0,-.12,.06,2.3,.07,P.wood,0,0,-.2);for(let i=0;i<6;i++)B(0,.25+i*.34,.1-i*.072,.5,.045,.1,P.wood)});plant(18.3,6);
/* ---- Phòng Kết nối ---- */
at(20,0,.55,0,()=>{for(const[i,c]of[[0,0x1f4f7a],[1,0xa52a20]])at(i*1.15,0,0,0,()=>{B(0,0,0,1.05,2,.75,c,.04);glow(()=>B(-.12,.55,.385,.7,1.25,.02,0xeaf7ff));for(let r=0;r<4;r++)for(let k=0;k<4;k++)B(-.37+k*.17,.6+r*.3,.41,.1,.19,.04,BK[(r*3+k)%6],.015);B(.38,.9,.39,.16,.5,.03,P.dark);B(-.12,.2,.385,.7,.2,.03,P.dark)})});
at(26.3,0,.5,0,()=>{B(0,0,0,2.9,.88,.7,0xf1efe8,.02);B(0,.88,.02,3,.07,.76,0x6b7a80,.015);for(let i=0;i<4;i++){B(-1.08+i*.72,.1,.36,.66,.68,.02,0xe0ddd2,.01);B(-.85+i*.72,.6,.385,.05,.12,.03,P.metal)}B(-.9,.95,0,.55,.36,.42,0x2c3238,.03);glow(()=>B(-.97,1.0,.215,.33,.24,.01,0xffe2a0));C(.1,.95,0,.13,.15,.34,P.metal);mug(.5,.95,.1,P.pet);mug(.68,.95,-.02,P.amb);mug(.85,.95,.12,P.red);B(0,1.75,-.14,2.9,.55,.36,0xf1efe8,.02)});
at(23.6,0,3.9,0,()=>{C(0,.72,0,.95,.95,.08,P.white,28);C(0,0,0,.07,.07,.72,P.metal);C(0,0,0,.45,.5,.05,P.metal,20);mug(-.3,.8,.35,P.red);mug(.45,.8,-.1,P.pet);B(.05,.8,.1,.3,.02,.42,P.paper,0,.4);B(-.4,.8,-.25,.3,.02,.42,P.paper,0,-.5);at(-1.25,0,.1,PI/2,()=>chair(P.amb,0));at(1.25,0,.1,-PI/2,()=>chair(P.pet,0));at(0,0,-1.25,0,()=>chair(0xb9554a,0))});
at(22.6,0,.5,0,()=>{B(0,0,0,.42,1,.42,0xf6f6f4,.03);glass(()=>{C(0,1,0,.19,.19,.5,0x7cc4e8)});B(0,.72,.22,.12,.08,.06,P.red)});plant(27.4,6);
/* ---- Ký ức phản biện ---- */
for(let i=0;i<8;i++)cabinet(.42,7.7+i*.86,PI/2,i%3===1?0x7f979c:0x8fa9ad,i===3?2:-1);for(let i=0;i<4;i++)cabinet(1.45+i*.7,7.25,0,0x9db2b4,i===1?1:-1);
at(4.1,0,11.4,0,()=>{B(0,.72,0,1.5,.07,2.1,P.wood,.03);for(const x of[-.6,.6])for(const z of[-.9,.9])B(x,0,z,.08,.72,.08,P.dark);paperStack(-.3,.79,-.55,6);paperStack(.25,.79,-.2,3);B(.1,.79,.5,.5,.34,.4,0xc79a62,.02,.2);B(.1,1.13,.5,.52,.05,.42,0xb48650,.01,.2);B(-.45,.79,.55,.2,.05,.12,P.red,.01)});
for(let i=0;i<3;i++)B(5.6,i*.4,14.25,.62,.38,.5,0xc79a62,.02,i*.08);B(4.9,0,14.3,.62,.38,.5,0xc79a62,.02,-.1);frame(0,1.75,14.4,PI/2,.8,.6,0xf4ead2,P.pet);
/* ---- Nhập kho ---- */
at(4.6,0,19.4,0,()=>{const n=15;for(let i=0;i<n;i++){const a=-.35+i/(n-1)*(PI/2+.7),r=2.15,x=Math.sin(a)*r,z=Math.cos(a)*r;B(x,0,z,.5,1,.34,i%2?0xb9783f:0xa96a34,.01,a);B(x*.985,1,z*.985,.56,.07,.62,0xf0e8da,.015,a);B(x*1.07,.12,z*1.07,.5,.05,.03,P.amb,0,a)}});
at(5.35,0,20.15,PI/4,()=>{monitor(-.72,1.07,1.12,PI-.1,'');paperStack(.1,1.07,1.2,5);B(.62,1.07,1.2,.42,.05,.52,P.pet,.01);paperStack(.62,1.12,1.2,8);mug(-.2,1.07,1.25,P.amb);at(0,0,-.05,0,()=>chair(0x6b4f93))});
at(.4,0,17.1,PI/2,()=>{B(0,0,0,2.3,.8,.55,P.wood,.02);paperStack(-.6,.8,0,6,1.1);for(let i=0;i<7;i++)B(.05+i*.11,.8,0,.09,.3+rnd()*.1,.28,pick(BK));});plant(.7,18.9,.95);frame(0,1.25,17,PI/2,1,.75,0xe9d7f2,0xb48bd0);frame(2,1.05,15.06,0,.9,.65,0xf4ead2,0x7a5ba6);frame(3.4,1.05,15.06,0,.7,.65,0xf4ead2,P.amb);
for(const[x,y,z,s]of[[1.3,0,22.9,.8],[2.2,0,23.1,.62],[1.35,.62,22.9,.55],[.6,0,23.2,.5]])at(x,y,z,rnd()*.4,()=>{B(0,0,0,s,s*.76,s*.8,0xc79a62,.02);B(0,s*.76-.005,0,s*.18,.012,s*.8,0xe9d2a0);B(0,s*.3,s*.4,s*.18,s*.46,.012,0xe9d2a0)});
B(7.9,.02,22.6,1.6,.03,.95,0x6b4f93);
/* ---- lối vào ---- */
at(10.45,0,20.2,-PI/2,()=>{B(0,0,0,.95,.85,.72,0xe3e3dd,.03);B(0,.85,0,.98,.28,.74,0xcfd2cd,.03);B(-.1,1.13,-.05,.6,.08,.5,0x6b7a80,.02);B(.1,.55,.42,.5,.03,.3,P.paper);glow(()=>B(.34,1.06,.37,.18,.08,.02,0x6ff0b0))});plant(9.6,23.3,1.05);
/* ---- bàn làm việc mở ---- */
function desk(k,pc){B(0,.72,0,2.1,.07,.95,0xd9b27c,.025);B(-1,0,0,.06,.72,.9,0x8c9698);B(1,0,0,.06,.72,.9,0x8c9698);B(0,0,.52,2.2,1.22,.09,pc,.02);B(0,1.22,.52,2.24,.05,.12,P.metal);B(1.09,0,.02,.08,1.22,1.05,pc,.02);monitor(-.2,.79,.2,PI,k);B(-.2,.79,-.18,.5,.03,.17,0xe8e6df,.01);B(.2,.79,-.18,.09,.03,.13,P.dark,.01);paperStack(.66,.79,.1,3+rnd()*5|0);mug(-.75,.79,-.1,pick(BK));B(-.72,.79,.27,.26,.2,.3,P.metal,.01);B(-.72,.83,.27,.2,.2,.26,P.paper);for(let i=0;i<4;i++)B(-.75+i*.22+.02,.95+(i%2)*.1,.47,.13,.13,.012,[0xffe26a,0xff9db0,0x9be3c0,0xffe26a][i])}
const SEATS=[];
function cluster(cx,cz,k,pc){for(const[dx,s]of[[-1.12,1],[1.12,1],[-1.12,-1],[1.12,-1]])at(cx+dx,0,cz-s*.55,s>0?0:PI,()=>{desk(k,pc);at(0,0,-.85,0,()=>chair());const v=new T.Vector3(0,0,-.8).applyMatrix4(top());SEATS.push([k,v.x,v.z,s>0?0:PI])})}
cluster(10.9,11.1,'',0x86a9ad);cluster(15.6,11.1,'',0x86a9ad);cluster(23.2,11.1,'chart',0xc6a27e);
at(19.3,0,9.6,PI/2-.35,()=>{for(const x of[-.85,.85]){B(x,0,0,.06,1.85,.06,P.metal);B(x,0,0,.06,.05,.6,P.dark)}B(0,.7,0,1.9,1.2,.05,P.white,.02)});
at(26.9,0,9,-PI/2,()=>cabinet(0,0,0,0xc6a27e));at(26.9,0,9.75,-PI/2,()=>cabinet(0,0,0,0xc6a27e));plant(27.2,13.9);plant(7.5,14.2,.9);plant(18.6,13.9,.8);
/* ---- phòng họp ---- */
B(19.6,.03,20.2,12.4,.02,5.6,0x8fa8a6);B(19.6,.045,20.2,11.8,.012,5,0xa9bdb9);at(13,0,18.2,PI/2,()=>{B(0,0,0,2.6,.75,.6,P.wood,.02);C(-.8,.75,0,.13,.16,.36,P.metal);for(let i=0;i<4;i++)mug(-.4+i*.17,.75,.05,BK[i]);C(.7,.75,0,.28,.24,.05,P.white,20);for(let i=0;i<5;i++)O(.7+Math.cos(i*1.3)*.13,.85,Math.sin(i*1.3)*.13,.07,i%2?P.red:P.amb,1,1,1,8)});for(let i=0;i<4;i++)at(15.4+i*2.6,0,23.4,PI,()=>chair(0x6b7a80,0));
at(19.6,0,20.2,0,()=>{B(0,.7,0,9.4,.12,2.7,0xd2a368,.06);for(const x of[-3.4,0,3.4])B(x,0,0,1.1,.7,1.1,0x9a6d3c,.03);for(let i=0;i<4;i++)for(const s of[-1,1]){const x=-3.45+i*2.3;at(x,.82,s*.78,s>0?0:PI,()=>{if(i%2===(s>0?0:1)){B(0,0,-.05,.5,.025,.36,0x9aa4a8,.01);B(0,.02,-.25,.5,.34,.025,0x9aa4a8,.01,0,-.25);glow(()=>B(0,.05,-.226,.44,.27,.008,0xdff4ff,0,0,-.25))}else{B(0,0,0,.32,.02,.44,P.paper,0,.1);B(.24,.01,.02,.02,.02,.24,P.red,0,.3)}});mug(x+.5,.82,s*.95,BK[(i*2+(s>0))%6]);at(x,0,s*2,s>0?PI:0,()=>chair(0x55636b))}at(5.35,0,0,-PI/2,()=>chair(0x55636b));C(0,.82,0,.14,.1,.2,0xd9cfc0);for(let i=0;i<7;i++)O(Math.cos(i*.9)*.12,1.12+i%3*.07,Math.sin(i*.9)*.12,.09,i%2?P.plant:P.red,1,1,1,8)});plant(27.2,16.4);plant(12,23.2,.9);
glow(()=>{for(const[x,z]of[[14.6,.9],[4,.9]])0});
/* ---- ghép ---- */
const std=o=>new T.MeshStandardMaterial({vertexColors:true,roughness:.78,metalness:0,...o});
const solid=new T.Mesh(merge(bag.solid),std());solid.castShadow=solid.receiveShadow=true;sc.add(solid);
sc.add(new T.Mesh(merge(bag.glow),new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})));
const gl=new T.Mesh(merge(bag.glass),std({transparent:true,opacity:.3,roughness:.15,depthWrite:false}));sc.add(gl);
/* ---- bảng, tranh vẽ ---- */
const GN=['Tính mới','Mạch logic','Bằng chứng','Phản biện'];let gateSt=[0,0,0,0],caseName=opts.caseName||'';
const drawGates=(x,w,h)=>{x.fillStyle='#fdfefd';x.fillRect(0,0,w,h);x.fillStyle='#12262d';x.font=F(h*.15,800);x.fillText('Bảo vệ thử'+(caseName?': '+caseName:''),w*.04,h*.2);GN.forEach((g,i)=>{const X=w*(.04+i*.238),Y=h*.32,c=gateSt[i];x.fillStyle=c?({warn:'#f6d58c',bad:'#f3b3a8',ok:'#b9e0c5'})[c]:'#e3eaeb';x.fillRect(X,Y,w*.215,h*.52);x.fillStyle='#12262d';x.font=F(h*.2,800);x.fillText(i+1,X+w*.015,Y+h*.21);x.font=F(h*.092,700);x.fillText(g,X+w*.015,Y+h*.42)})};
const wb=board(5.6,1.45,1024,drawGates);wb.position.set(19.6,1.2,15.7);
const cork=board(2.6,1.3,768,(x,w,h)=>{x.fillStyle='#c99a62';x.fillRect(0,0,w,h);const nm=opts.cork||[],n=[[.12,.25],[.42,.16],[.78,.24],[.2,.7],[.55,.62],[.85,.72]].map((q,i)=>[q[0],q[1],nm[i]||'?']);x.strokeStyle='#c8321f';x.lineWidth=5;[[0,1],[1,4],[3,4],[2,5],[0,3]].forEach(([a,b])=>{x.beginPath();x.moveTo(n[a][0]*w,n[a][1]*h);x.lineTo(n[b][0]*w,n[b][1]*h);x.stroke()});n.forEach(([a,b,t],i)=>{x.fillStyle=i%2?'#fff':'#ffe88a';x.fillRect(a*w-68,b*h-32,136,64);x.fillStyle='#12262d';x.font=F(32);x.textAlign='center';x.fillText(t,a*w,b*h+12)})});cork.position.set(19.12,1.2,3.6);cork.rotation.y=PI/2;
const mb=board(1.75,1.05,512,(x,w,h)=>{x.fillStyle='#fff';x.fillRect(0,0,w,h);x.strokeStyle='#12262d';x.lineWidth=6;x.beginPath();x.moveTo(60,40);x.lineTo(60,h-50);x.lineTo(w-40,h-50);x.stroke();x.lineWidth=9;x.strokeStyle='#0d5a63';x.beginPath();x.moveTo(75,h-80);x.lineTo(w-60,60);x.stroke();x.strokeStyle='#c8321f';x.beginPath();x.moveTo(75,h-95);x.lineTo(w-60,h-130);x.stroke();x.fillStyle='#12262d';x.font=F(34);x.fillText('AME',85,75)});mb.position.set(19.3+Math.sin(PI/2-.35)*.04,1.3,9.6+Math.cos(PI/2-.35)*.04);mb.rotation.y=PI/2-.35;
const sign=board(3,.42,1024,(x,w,h)=>{x.fillStyle='#7a5ba6';x.fillRect(0,0,w,h);x.fillStyle='#fff';x.font=F(h*.6,800);x.fillText('Viện Nghiên Cứu',w*.04,h*.72)});sign.position.set(.02,2.32,18.4);sign.rotation.y=PI/2;
/* ---- nhân viên ---- */
const people=[];const pm=std({roughness:.7});
const SK=[0xf0c7a2,0xe2ae84,0xc98d62,0x8f5d3f],HR=[0x2a201c,0x4a2f20,0x8a5a30,0x1c1c22,0xb9b4ac,0xa3461f];
function make(l){const m=new T.Mesh(merge(l),pm);m.castShadow=true;m.receiveShadow=true;return m}
function collect(f){const s=tgt,l=[];tgt=l;stack.push(new T.Matrix4());f();stack.pop();tgt=s;return l}
function person(o){const{skin=0,hair=0,shirt=0x5f86b5,pants=0x39424d,sit=0,tie=0,style=0,glasses=0}=o,s=SK[skin],h=HR[hair],y=sit?.5:.58,g=new T.Group();
const body=make(collect(()=>{for(const k of[-1,1]){if(sit){B(k*.12,.42,.18,.19,.18,.5,pants,.07);B(k*.12,.08,.4,.17,.4,.18,pants,.06);B(k*.12,0,.46,.18,.12,.3,0x2a2422,.04)}else{B(k*.12,.08,0,.19,.54,.22,pants,.07);B(k*.12,0,.05,.19,.12,.32,0x2a2422,.04)}}B(0,y-.02,0,.5,.62,.34,shirt,.13);if(tie)B(0,y+.12,.172,.09,.4,.02,tie,.008);if(o.vest)B(0,y,0,.52,.46,.36,o.vest,.12);C(0,y+.55,0,.09,.1,.12,s,10)}));
const head=make(collect(()=>{O(0,.25,0,.27,s,1,1.05,.96,18);O(0,.23,.265,.04,new T.Color(s).offsetHSL(0,.02,-.05),1,1,1,8);for(const k of[-1,1]){O(k*.09,.29,.245,.026,0x1d1714,1,1.2,.6,8);O(k*.27,.24,0,.05,s,1,1,1,8);if(glasses)put(new T.TorusGeometry(.066,.012,6,14),0x222222,new T.Matrix4().makeTranslation(k*.09,.29,.262))}
const cap=new T.SphereGeometry(.295,18,12,0,PI*2,0,PI*.52);if(style!==3)put(cap,h,new T.Matrix4().makeRotationX(-.42).setPosition(0,.275,-.012));if(style===1){B(0,-.04,-.17,.5,.42,.2,h,.09);for(const k of[-1,1])B(k*.235,.0,-.02,.1,.34,.24,h,.045)}if(style===2)O(0,.6,-.08,.13,h,1,1,1,10);if(style===4)B(0,.46,.08,.4,.14,.3,h,.06,.1);if(style===3)for(const k of[-1,1])B(k*.24,.2,-.06,.09,.2,.28,h,.04)}));head.position.y=y+.6;
const arm=k=>{const m=make(collect(()=>{B(0,-.4,0,.15,.44,.16,shirt,.07);O(0,-.43,.01,.08,s,1,1,1,10)}));m.position.set(k*.31,y+.5,0);return m};const L=arm(-1),R=arm(1);g.add(body,head,L,R);sc.add(g);const p={g,body,head,L,R,mode:o.mode||'idle',t:rnd()*9,sit,by:0};if(sit)L.rotation.x=R.rotation.x=-1.05;people.push(p);return p}
function place(p,x,z,ry){p.g.position.set(x,0,z);p.g.rotation.y=ry;return p}
const SH=[0x6f97c4,0xf2efe6,0xd98a3a,0x7fae86,0xb9554a,0xe6c65a,0x8f79b5,0x4f8f96];
/* chủ tịch */place(person({sit:1,shirt:0xf6f2ea,vest:0x23424b,tie:P.red,hair:3,style:4,glasses:1,mode:'write'}),3.7,2.42,0);
/* bàn mở */SEATS.forEach((s,i)=>{if(i===5)return;place(person({sit:1,shirt:SH[(i*3+1)%8],hair:i%5,skin:[0,1,0,2,1,0,3,1][i%8],style:[0,1,4,2,0,1,3,4][i%8],glasses:i%3===0,tie:i%4===0?0x33516b:0,mode:'type'}),s[1],s[2],s[3])});
/* họp */const COUN=[];for(let i=0;i<4;i++)for(const s of[-1,1]){const k=i*2+(s>0);COUN.push(place(person({sit:1,shirt:SH[(k*5+2)%8],hair:(k*2)%6,skin:[0,1,2,0,1,3,0,1][k],style:[1,0,4,2,0,1,3,4][k],glasses:k%3===1,tie:k%2?0:0x23424b,mode:k%3?'listen':'write'}),16.15+i*2.3,20.2+s*1.95,s>0?PI:0))}
place(person({sit:1,shirt:0x2f3b45,tie:P.red,hair:4,style:0,glasses:1,mode:'listen'}),24.85,20.2,-PI/2);const speaker=place(person({shirt:0xe9e4d8,pants:0x6b5a44,hair:1,style:1,mode:'talk'}),15.9,16.75,.45);
/* thư viện */place(person({shirt:0x7fae86,hair:2,style:2,glasses:1,mode:'shelve'}),12.1,1.1,PI);place(person({sit:1,shirt:0xd98a3a,hair:0,style:4,mode:'write'}),14.05,4.9,PI);place(person({sit:1,shirt:0x6f97c4,hair:5,style:1,mode:'write',skin:1}),14.9,2.9,0);
/* kết nối */place(person({sit:1,shirt:0xb9554a,hair:3,style:0,mode:'talk'}),22.4,4,PI/2);place(person({sit:1,shirt:0xe6c65a,hair:1,style:1,skin:1,mode:'talk'}),24.8,4,-PI/2);place(person({shirt:0x4f8f96,hair:0,style:4,skin:2,mode:'idle'}),26.6,1.5,-.4);
/* ký ức */place(person({shirt:0x8f79b5,hair:4,style:3,glasses:1,mode:'shelve'}),1.75,10.35,-PI/2);place(person({shirt:0xf2efe6,tie:0x0d5a63,hair:0,style:0,mode:'write'}),5.3,11.4,-PI/2);
/* nhập kho */place(person({sit:1,shirt:0xe08fa8,hair:5,style:1,mode:'type'}),5.38,20.18,PI/4);
/* người đi lại */
const walkers=[];function walker(o,path,sp){const p=person({...o,mode:'walk'});place(p,path[0][0],path[0][1],0);if(o.carry){const m=make(collect(()=>{B(0,0,0,.36,.08,.46,P.paper);B(0,.08,0,.36,.03,.46,o.carry===2?P.red:P.amb)}));m.position.set(0,.88,.34);p.g.add(m);p.L.rotation.x=p.R.rotation.x=-1.15;p.carry=1}Object.assign(p,{path,i:0,sp,wait:rnd()*2});walkers.push(p);return p}
walker({shirt:0x6f97c4,tie:0x33516b,hair:1,carry:1},[[7.5,8],[7.5,13.6],[18.4,14.4],[18.4,8],[13,7.5]],1.15);walker({shirt:0xe6c65a,hair:3,style:1,skin:2},[[26,14.6],[19,14.6],[18.3,7.6],[20.6,7.5],[20.7,5.4],[20.6,7.5],[26,7.7],[21,7.7],[18.3,8]],1);walker({shirt:0xb9554a,hair:0,style:4,skin:1,carry:2},[[10,22.5],[10,15],[7.5,14.4],[7.4,7.6],[7.2,7.2],[7.2,5.6],[7.2,7.2],[7.4,8],[7.6,14.4],[10,15.2]],1.2);
const courier=person({shirt:0x7a5ba6,hair:2,style:4,mode:'walk'});{const m=make(collect(()=>{B(0,0,0,.4,.52,.06,P.paper);B(0,.36,.035,.28,.08,.01,P.red)}));m.position.set(0,.8,.36);courier.g.add(m);courier.L.rotation.x=courier.R.rotation.x=-1.2;courier.carry=1;courier.sp=3.4}courier.g.visible=false;
const CP=[[7.7,21.2],[10,20],[10,15],[7.6,14.3],[7.5,7.7],[12.9,7.5],[13,5.9],[12.6,2.2]];
/* bóng thoại */
function bubble(t){const c=document.createElement('canvas');c.width=320;c.height=150;const x=c.getContext('2d');x.fillStyle='#fff';x.beginPath();x.roundRect(6,6,308,104,30);x.fill();x.beginPath();x.moveTo(130,105);x.lineTo(160,144);x.lineTo(186,105);x.fill();x.fillStyle='#12262d';x.font=F(50,800);x.textAlign='center';x.fillText(t,160,76);const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;const s=new T.Sprite(new T.SpriteMaterial({map:tx,depthTest:false,toneMapped:false}));s.scale.set(1.75,.82,1);s.center.set(.5,0);s.renderOrder=5;sc.add(s);return s}
const bt=opts.bubbles||['Khớp nhau?','Trái ngược!'],bub=[bubble(bt[0]),bubble(bt[1])];bub[0].position.set(22.4,1.75,4);bub[1].position.set(24.8,1.75,4);bub.forEach(b=>b.visible=false);
const beacon=new T.Mesh(new T.SphereGeometry(.13,14,10),new T.MeshBasicMaterial({color:0xff4a30,toneMapped:false}));beacon.position.set(12.4,2.2,15.6);sc.add(beacon);
/* ---- phòng để bấm ---- */
const R={chair:{n:'Phòng Chủ tịch',b:[0,0,8.5,6.8],l:[4.2,3.3,.4],v:2.55},lib:{n:'Thư viện',b:[8.5,0,19,6.8],l:[13.7,3.4,.2],v:2.3},links:{n:'Phòng Kết nối',b:[19,0,28,6.8],l:[23.6,3.4,.2],v:2.45},memory:{n:'Ký ức phản biện',b:[0,6.8,6.9,15],l:[1.2,3.1,10.6],v:2.4},verify:{n:'Kiểm chứng',b:[6.9,7.6,18,14.8],l:[13.2,3.1,10.9],v:2.35},method:{n:'Phương pháp',b:[18,7.6,28,14.8],l:[23.4,3.1,10.9],v:2.45},intake:{n:'Nhập kho',b:[0,15,9,24],l:[3.3,2.6,15],v:2.35},defend:{n:'Bảo vệ thử',b:[11,15.6,28,24],l:[19.6,.2,23.7],v:1.85}};
const hits=[];for(const k in R){const[a,b,c,d]=R[k].b,m=new T.Mesh(new T.BoxGeometry(c-a,.04,d-b),new T.MeshBasicMaterial({color:0xffe25a,transparent:true,opacity:0,depthWrite:false}));m.position.set((a+c)/2,.06,(b+d)/2);m.userData.k=k;sc.add(m);hits.push(m);R[k].m=m;const e=document.createElement('button');e.className='lb';e.dataset.go=k;e.innerHTML=`<b>${R[k].n}</b><span></span>`;labels.append(e);R[k].e=e}
/* ---- camera ---- */
const home=()=>({x:W/2+.2,z:D/2+.2,zoom:1,az:PI/4}),cur=home(),to=home();let pad={x:0,y:0},padC={x:0,y:0},focus=null,vw=1,vh=1;
const EL=.76;function size(){vw=cv.parentElement.clientWidth;vh=cv.parentElement.clientHeight;ren.setSize(vw,vh,false)}
function apply(){const span=Math.max(41/(vw/vh),31)/cur.zoom,h=span/2,w=h*vw/vh;cam.left=-w;cam.right=w;cam.top=h;cam.bottom=-h;const r=40;cam.position.set(cur.x+Math.sin(cur.az)*Math.cos(EL)*r,Math.sin(EL)*r,cur.z+Math.cos(cur.az)*Math.cos(EL)*r);cam.lookAt(cur.x,.4,cur.z);cam.setViewOffset(vw,vh,padC.x,padC.y,vw,vh);cam.updateMatrixWorld()}
function fly(k){focus=k&&R[k]?k:null;const h=home();if(focus){const[a,b,c,d]=R[k].b;Object.assign(to,{x:(a+c)/2,z:(b+d)/2,zoom:R[k].v*(vw<760?.82:1)*Math.min(1,.62+ (vw-pad.x*2)/vw*.45),az:h.az})}else Object.assign(to,h);if(calm)Object.assign(cur,to)}
const ptr=new Map();let moved=0,pinch=0;const ray=new T.Raycaster(),nd=new T.Vector2();
function pickAt(e){const r=cv.getBoundingClientRect();nd.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(nd,cam);const h=ray.intersectObjects(hits)[0];return h?h.object.userData.k:null}
let hov=null;const hover=k=>{hov=k;cv.style.cursor=k?'pointer':'grab'};
cv.addEventListener('pointerdown',e=>{ptr.set(e.pointerId,[e.clientX,e.clientY]);moved=0;cv.setPointerCapture(e.pointerId)});
cv.addEventListener('pointermove',e=>{const p=ptr.get(e.pointerId);if(!p){hover(pickAt(e));return}const dx=e.clientX-p[0],dy=e.clientY-p[1];ptr.set(e.pointerId,[e.clientX,e.clientY]);if(ptr.size===2){const[a,b]=[...ptr.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)to.zoom=Math.min(6,Math.max(.75,to.zoom*d/pinch));pinch=d;moved=99;return}moved+=Math.abs(dx)+Math.abs(dy);if(moved<6)return;const u=(cam.top-cam.bottom)/vh,rx=Math.cos(to.az),rz=-Math.sin(to.az);if(e.buttons===2||e.shiftKey){to.az=Math.min(PI/4+.55,Math.max(PI/4-.55,to.az-dx*.005))}else{const v=dy*u/Math.sin(EL);to.x-=dx*u*rx+v*Math.sin(to.az);to.z-=dx*u*rz+v*Math.cos(to.az);to.x=Math.min(W,Math.max(0,to.x));to.z=Math.min(D,Math.max(0,to.z));cur.x=to.x;cur.z=to.z}});
const up=e=>{if(ptr.has(e.pointerId)&&moved<6&&e.type==='pointerup'){const k=pickAt(e);if(k)api.onPick(k)}ptr.delete(e.pointerId);pinch=0};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('pointerleave',()=>hover(null));cv.addEventListener('wheel',e=>{e.preventDefault();to.zoom=Math.min(6,Math.max(.75,to.zoom*Math.exp(-e.deltaY*.0012)))},{passive:false});
labels.addEventListener('pointerover',e=>{const b=e.target.closest('.lb');if(b)hov=b.dataset.go});labels.addEventListener('pointerout',()=>hov=null);
/* ---- ngày, đêm ---- */
let night=false;function light(n){night=n;const s=root.host;s.dataset.night=n?'1':'';hemi.intensity=n?.75:1.5;hemi.color.set(n?0x9db4e8:0xffffff);sun.intensity=n?.75:2.5;sun.color.set(n?0x9fb6ff:0xfff0d8);fill.intensity=n?.25:.5;sc.background=new T.Color(n?0x1a2436:0xe3d6c6);lamps.forEach(l=>l.visible=n)}
const lamps=[[3.6,2.6,3.2,0xffc67a],[13.8,2.6,3.4,0xffc67a],[23.6,2.6,3.4,0xffe0b0],[3,2.6,11,0xffd08a],[12.5,3,11,0xfff0d0],[23.2,3,11,0xfff0d0],[4.6,2.6,19.6,0xffc0e0],[17,3,20.2,0xffe4b8],[23,3,20.2,0xffe4b8]].map(([x,y,z,c])=>{const l=new T.PointLight(c,22,9,1.7);l.position.set(x,y,z);sc.add(l);return l});
/* ---- chuyển động ---- */
function step(p,path,dt,loop){const n=path[p.i];const dx=n[0]-p.g.position.x,dz=n[1]-p.g.position.z,d=Math.hypot(dx,dz);if(d<.08){p.i++;if(p.i>=path.length){if(!loop)return true;p.i=0}p.wait=loop&&rnd()<.3?1.4:0;return false}const a=Math.atan2(dx,dz);let e=a-p.g.rotation.y;e=Math.atan2(Math.sin(e),Math.cos(e));p.g.rotation.y+=e*Math.min(1,dt*9);const m=Math.min(d,p.sp*dt);p.g.position.x+=dx/d*m;p.g.position.z+=dz/d*m;return false}
let run=false,onDone=null;
function anim(t,dt){for(const p of people){const q=t+p.t;switch(p.mode){case'type':p.L.rotation.x=-1.12+Math.sin(q*9)*.07;p.R.rotation.x=-1.12+Math.cos(q*8)*.07;p.head.rotation.y=Math.sin(q*.4)*.16;p.head.rotation.x=.12;break;case'write':p.R.rotation.x=-1.05+Math.sin(q*5)*.06;p.R.rotation.z=Math.sin(q*3)*.08;p.head.rotation.x=.22+Math.sin(q*.6)*.06;break;case'listen':p.head.rotation.y=Math.sin(q*.5)*.4;p.head.rotation.x=Math.max(0,Math.sin(q*1.3))*.12;break;case'talk':p.R.rotation.x=-.9+Math.sin(q*2.6)*.4;p.L.rotation.x=(p.sit?-1:-.3)+Math.sin(q*1.7)*.18;p.head.rotation.y=Math.sin(q*1.1)*.2;break;case'shelve':p.R.rotation.x=-2.2+Math.sin(q*1.2)*.45;p.L.rotation.x=-.9+Math.sin(q*1.2+1)*.3;p.head.rotation.x=-.1;break;case'idle':p.head.rotation.y=Math.sin(q*.6)*.35;p.R.rotation.x=-.75;break}}
for(const p of walkers){if(p.wait>0){p.wait-=dt;p.g.position.y=0;continue}step(p,p.path,dt,true);gait(p,t)}
if(run){gait(courier,t*2);if(step(courier,CP,dt,false)){run=false;courier.g.visible=false;onDone&&onDone()}}
const b=(t%9)|0;bub[0].visible=focus==='links'&&b<4;bub[1].visible=focus==='links'&&b>=4&&b<8;beacon.scale.setScalar(1+Math.sin(t*5)*.22)}
function gait(p,t){const s=Math.sin(t*9*p.sp*.7);p.g.position.y=Math.abs(s)*.05;p.body.rotation.z=s*.05;if(!p.carry){p.L.rotation.x=s*.6;p.R.rotation.x=-s*.6}}
const v3=new T.Vector3();function place2d(){const vis=vw-(pad.x?pad.x*2:0),visH=vh-(pad.y?pad.y*2:0);for(const k in R){const r=R[k];v3.set(...r.l).project(cam);const x=(v3.x*.5+.5)*vw,y=(-v3.y*.5+.5)*vh;r.e.style.transform=`translate(${x|0}px,${y|0}px) translate(-50%,-50%)`;r.e.classList.toggle('off',!!focus||x<30||x>vis-20||y<10||y>visH-20)}}
let last=0,T0=0,paused=false,dead=false,raf=0,ro=null;
function frameLoop(now){if(dead)return;raf=requestAnimationFrame(frameLoop);if(paused||document.hidden)return;if(now-last<(phone?31:15))return;const dt=Math.min(.05,(now-last)/1000);last=now;T0+=dt;const e=1-Math.exp(-dt*4.5);for(const k of['x','z','zoom','az'])cur[k]+=(to[k]-cur[k])*e;padC.x+=(pad.x-padC.x)*e;padC.y+=(pad.y-padC.y)*e;if(!calm||run)anim(calm?1:T0,dt);for(const h of hits){const g=hov===h.userData.k&&!focus?.3:0;h.material.opacity+=(g-h.material.opacity)*.25}apply();place2d();ren.render(sc,cam)}
const api={onPick(){},fly,light,isNight:()=>night,pad(x,y){pad={x,y}},zoom(f){to.zoom=Math.min(6,Math.max(.75,to.zoom*f))},turn(a){to.az=Math.min(PI/4+.55,Math.max(PI/4-.55,to.az+a))},label(k,t,hot){const s=R[k].e;s.lastChild.textContent=t;s.classList.toggle('hot',!!hot)},gates(n,a){caseName=n;gateSt=a;wb.redraw(drawGates)},deliver(cb){onDone=cb;courier.i=1;courier.g.position.set(CP[0][0],0,CP[0][1]);courier.g.visible=true;run=true},pause(p){paused=p},size,destroy(){dead=true;cancelAnimationFrame(raf);ro&&ro.disconnect();sc.traverse(o=>{o.geometry&&o.geometry.dispose();const m=o.material;if(m){m.map&&m.map.dispose();m.dispose()}});ren.dispose();ren.forceContextLoss()},start(){size();ro=new ResizeObserver(()=>{if(dead)return;size();if(focus)fly(focus)});ro.observe(cv.parentElement);const h=new Date().getHours();light(h<6||h>=18);people.forEach(p=>p.g.updateMatrixWorld());document.fonts?.ready.then(()=>{if(!dead)wb.redraw(drawGates)});anim(1,.01);requestAnimationFrame(frameLoop)}};
return api;
}
