// v99: Phòng Hội Đồng — chấm thuyết trình theo phiếu (rubric), hồ sơ điểm lớp (QT/GK/CK), phiếu in, Excel.
// Viết JS thuần như controller.js: mountCouncil(host, opts) dựng giao diện trong host, trả về { refresh, destroy }.
// Lưu: bảng ws_rubrics (mẫu phiếu) + ws_gradebooks (mỗi lớp một hồ sơ JSON) — chỉ admin (RLS cc_is_admin()).
import * as store from '@/lib/workstation/hoidong';
import * as wsStore from '@/lib/workstation/store';
import { classStt, freezeStt } from '@/lib/workstation/stt'; // v133
import { buildHoso } from '@/lib/workstation/hoso'; // v144: hồ sơ đầy đủ (.zip)
import { folderOf, safeName } from '@/lib/workstation/trabai';
import { makeCalc } from '@/lib/workstation/diemlop'; // v141: cách tính điểm dùng chung với Kho Điểm

export function mountCouncil(host, opts = {}) {
const calc=makeCalc(()=>S);
const {r1,r2,normTpl,isPts,isHead,CR,sumMax,langMaxTop,outOf,mk,tplOf,gkey,val,contribOf,bwSrc,result,GRADES,letterOf,adjOf,setAdj,asmScore,record}=calc;
host.innerHTML = '<div class="hd-banner" id="hd_banner" hidden></div><nav class="hd-tabs" id="hd_steps" aria-label="Các bước Phòng Hội Đồng"></nav><div id="hd_main"><p class="hint" style="padding:24px 0">Đang mở Phòng Hội Đồng…</p></div>';

/* ---------- lưu: Supabase (ws_rubrics, ws_gradebooks) hoặc trình duyệt nếu chưa có bảng ---------- */
let LIVE=false,MISSING=false,saveT=null,dead=false;const last=new Map();
const setSave=(t,err)=>opts.setSave&&opts.setSave(t,err);
function save(){clearTimeout(saveT);setSave('Đang lưu…');saveT=setTimeout(flush,700)}
async function flush(){saveT=null;const jobs=[];
  S.templates.forEach(t=>{const j=JSON.stringify(t);if(last.get('t:'+t.id)!==j)jobs.push(['t',t,j])});
  S.classes.forEach(c=>{const j=JSON.stringify(c);if(last.get('c:'+c.id)!==j)jobs.push(['c',c,j])});
  if(!LIVE){try{localStorage.setItem(LS,JSON.stringify(S))}catch(e){/* ignore */}jobs.forEach(([k,o,j])=>last.set(k+':'+o.id,j));setSave(MISSING?'Lưu tạm trên máy này':'Đã lưu');return}
  let bad=null;
  for(const [k,o,j] of jobs){try{if(k==='t')await store.saveRubric(o);else await store.saveGradebook(o);last.set(k+':'+o.id,j)}
    catch(e){bad=e;if(store.isLocked(e)&&!dead)try{await reloadAll()}catch(_){/* giữ nguyên màn hình */}}}
  if(bad){setSave(store.isLocked(bad)?'Đang khoá điểm':'Lỗi lưu',true);toast(bad.message);return false}
  if(!dead)setSave('Đã lưu');return true}
async function removeDoc(k,id){last.delete(k+':'+id);if(!LIVE){save();return}try{if(k==='t')await store.deleteRubric(id);else await store.deleteGradebook(id);setSave('Đã lưu')}catch(e){toast(e.message)}}
const armed=new WeakMap();
function confirmDel(btn,label){if(armed.get(btn))return true;armed.set(btn,1);const old=btn.textContent;btn.textContent=label;setTimeout(()=>{armed.delete(btn);if(btn.isConnected)btn.textContent=old},3500);return false}
const toTop=()=>{if(opts.scroller)opts.scroller.scrollTop=0};
function blankClass(){const d=todayISO();return {id:uid(),name:'Lớp mới',course:'',date:d,lecturer:'ThS. Đỗ Huỳnh Lâm Thịnh',students:[],asm:[newAsm('Quá trình','QT',10,'manual'),newAsm('Giữa kỳ – Thuyết trình','GK',40,'rubric',S.templates[0]&&S.templates[0].id),newAsm('Cuối kỳ','CK',50,'manual')]}}
/* v104: kiểu "cộng điểm thô" — nội dung tối đa gMax + thuyết trình tối đa iMax (hoặc theo ngôn ngữ TA/TV) */
/* v105: phần / mục con trong phiếu — mục tiêu đề nằm chung danh sách criteria với kind:'head', lv 1 (Phần) hoặc 2 (Mục con) */
function headMap(t){const m=new Map();let h1=null,h2=null;t.criteria.forEach(x=>{if(isHead(x)){if(x.lv===2)h2=x;else{h1=x;h2=null}}else m.set(x.id,{h1,h2})});return m}
function secCrits(t,h,ids,hm){hm=hm||headMap(t);return CR(t).filter(cr=>{const x=hm.get(cr.id)||{};return (x.h1===h||x.h2===h)&&(!ids||ids.has(cr.id))})}
function withHeads(t,list,crit,head){const hm=headMap(t),ids=new Set(list.map(x=>x.id));let c1=null,c2=null,out='';
  list.forEach(cr=>{const h=hm.get(cr.id)||{};if(h.h1!==c1){c1=h.h1;c2=null;if(c1)out+=head(c1,secCrits(t,c1,ids,hm))}if(h.h2!==c2){c2=h.h2;if(c2)out+=head(c2,secCrits(t,c2,ids,hm))}out+=crit(cr)});return out}
function normClass(c){c.students=c.students||[];c.asm=(c.asm||[]).map(A=>Object.assign({gs:{},is:{},gc:{},sc:{},topic:{},ct:{},scores:{},lang:{}},A));
  // v107: ngày thuyết trình riêng cho từng cột chấm bằng phiếu (GK, CK…). Dữ liệu cũ (ngày chung của lớp) được chép sang từng cột.
  c.asm.forEach(A=>{if(A.type!=='rubric')return;if(!Array.isArray(A.dates)){A.dates=Array.isArray(c.dates)&&c.dates.length?c.dates.slice():(c.date?[c.date]:[]);A.sdate={};c.students.forEach(st=>{if(st.date)A.sdate[st.id]=st.date});
    const gd={};c.students.forEach(st=>{const g=st.group&&st.group.trim();if(g&&A.sdate[st.id]&&!gd[g])gd[g]=A.sdate[st.id]});c.students.forEach(st=>{const g=st.group&&st.group.trim();if(g&&gd[g])A.sdate[st.id]=gd[g]})}A.sdate=A.sdate||{}});
  c.students.forEach(st=>{delete st.date});delete c.dates;syncDates(c);return c}
/* v100→v107: nhiều ngày thuyết trình, riêng cho từng cột điểm thuyết trình: A.dates (buổi đầu = mặc định), A.sdate[sid]; cả nhóm chung ngày.
   Các hàm ngày nhận D = mk(lớp, cột) gồm {dates, date, sdate, students}. */
const WD=['CN','T2','T3','T4','T5','T6','T7'];
const pad2=n=>String(n).padStart(2,'0');
function todayISO(){const d=new Date();return `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`}
const dmy=iso=>iso?iso.split('-').reverse().join('/'):'';
function dShort(iso){if(!iso)return '';const [y,m,d]=iso.split('-');return `${WD[new Date(+y,+m-1,+d).getDay()]} ${d}/${m}`}
const stDate=(D,s)=>(s&&D.sdate&&D.sdate[s.id])||D.date||'';
function gDate(D,g){const m=g.members.find(s=>D.sdate&&D.sdate[s.id]);return m?D.sdate[m.id]:(D.date||'')}
function syncAsm(A,students){if(A.type!=='rubric')return;A.sdate=A.sdate||{};const ids=new Set(students.map(s=>s.id));Object.keys(A.sdate).forEach(k=>{if(!ids.has(k)||!A.sdate[k])delete A.sdate[k]});
  const set=new Set((A.dates||[]).filter(Boolean));Object.values(A.sdate).forEach(d=>set.add(d));A.dates=[...set].sort();if(!A.dates.length)A.dates=[todayISO()]}
function syncDates(c){c.asm.forEach(A=>syncAsm(A,c.students))}
function setGroupDate(c,A,s,d){const g=s.group&&s.group.trim();c.students.forEach(x=>{if(x===s||(g&&x.group&&x.group.trim()===g))A.sdate[x.id]=d})}
function parseDate(v,yr){const s=String(v==null?'':v).trim();if(!s)return '';let m=s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if(m)return `${m[1]}-${pad2(m[2])}-${pad2(m[3])}`;
  m=s.match(/(\d{1,2})\s*[/.\-]\s*(\d{1,2})(?:\s*[/.\-]\s*(\d{2,4}))?/);if(!m)return '';
  const d=+m[1],mo=+m[2];let y=m[3]?+m[3]:(yr||new Date().getFullYear());if(y<100)y+=2000;if(d<1||d>31||mo<1||mo>12)return '';
  return `${y}-${pad2(mo)}-${pad2(d)}`}
function curDay(c){if(!c||!c.dates||c.dates.length<2)return 'all';if(UI.day==='auto'){const t=todayISO();UI.day=c.dates.includes(t)?t:'all'}if(UI.day!=='all'&&!c.dates.includes(UI.day))UI.day='all';return UI.day}
function dayGroups(c){const day=curDay(c);const gs=groups(c);if(day!=='all')return gs.filter(g=>gDate(c,g)===day);if(c.dates&&c.dates.length>1){const o=new Map(c.dates.map((d,i)=>[d,i]));return gs.map((g,i)=>({g,i,d:o.get(gDate(c,g))??99})).sort((a,b)=>a.d-b.d||a.i-b.i).map(x=>x.g)}return gs}
const dayStudents=c=>dayGroups(c).flatMap(g=>g.members);
function dayChips(c){if(!c.dates||c.dates.length<2)return '';const day=curDay(c),gs=groups(c),unit=gs.some(g=>!g.solo)?'nhóm':'bài';
  return `<div class="cls-chips asmc"><span class="hint">Ngày thuyết trình:</span><button class="cchip${day==='all'?' on':''}" data-day="all">Tất cả<small>${gs.length} ${unit}</small></button>${c.dates.map(d=>`<button class="cchip${day===d?' on':''}" data-day="${d}">${dShort(d)}${d===todayISO()?' · hôm nay':''}<small>${gs.filter(g=>gDate(c,g)===d).length} ${unit}</small></button>`).join('')}</div>`}
async function init(){
  let data=null;
  if(store.hdReady()){try{data=await store.loadAll();LIVE=true}catch(e){MISSING=!!e.missing;if(!e.missing)toast(e.message)}}
  if(dead)return;
  if(!LIVE){try{data=JSON.parse(localStorage.getItem(LS))}catch(e){data=null}}
  data=data||{templates:[],classes:[]};S={templates:(data.templates||[]).map(normTpl),classes:(data.classes||[]).map(normClass)};
  S.templates.forEach(t=>last.set('t:'+t.id,JSON.stringify(t)));S.classes.forEach(c=>last.set('c:'+c.id,JSON.stringify(c)));
  let dirty=false;
  if(!S.templates.length){S.templates=sample().templates.map(normTpl);dirty=true}
  if(!S.classes.length){S.classes=[blankClass()];dirty=true;UI.tab='class'}
  UI.cid=S.classes[0].id;UI.tid=S.templates[0].id;if(!fClasses().length){UI.fs='';UI.ft='';saveFilter()}fitFilter();
  $('#hd_banner').hidden=!MISSING&&LIVE;
  $('#hd_banner').innerHTML=MISSING?'<b>Chưa chạy <code>migration_v99_hoi_dong.sql</code> trên Supabase.</b> Dữ liệu đang lưu tạm trên trình duyệt này; chạy SQL xong tải lại trang để lưu lên Supabase.':'<b>Chưa kết nối Supabase.</b> Dữ liệu đang lưu tạm trên trình duyệt này.';
  if(LIVE)await loadLocks();if(dead)return;
  if(opts.cid)goto(opts.cid);
  render();if(dirty)save();
}
function goto(cid){const c=S.classes.find(x=>x.id===cid);if(!c)return;UI.cid=cid;UI.tab='rec';if(!inFilter(c)){UI.fs='';UI.ft='';saveFilter()}}

const LS='ws-hoidong-local-v1';
const $=s=>host.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,8)+Date.now().toString(36).slice(-4);
const num=v=>{if(v===''||v==null)return null;const x=parseFloat(String(v).replace(',','.'));return isNaN(x)?null:x};
const fmt=(x,d=2)=>x==null||isNaN(x)?'–':String(+(+x).toFixed(d)).replace('.',',');
/* v145: mức đạt của một điểm trong rubric. Ngưỡng của mỗi mức = số nhỏ hơn giữa giá trị nút chấm nhanh và tỉ lệ thật, nên bấm nút nào thì ra đúng mức đó */
const lvFrom=max=>LEVELS.map(([,p])=>Math.min(lvVal(max,p),max*p));
const lvIdx=(max,v)=>{let k=0;lvFrom(max).forEach((x,i)=>{if(i&&v>=x-1e-9)k=i});return k};
const LEVELS=[['Chưa đạt',.4],['Trung bình',.6],['Khá',.75],['Tốt',.9],['Xuất sắc',1]];
const lvVal=(max,p)=>Math.round(max*p*4)/4;
const levelsOf=max=>{const m=new Map();LEVELS.forEach(([n,p])=>m.set(lvVal(max,p),n));return [...m].map(([v,n])=>[n,v])};

/* ---------- dữ liệu mẫu ---------- */
function newAsm(name,short,weight,type,tpl){return {id:uid(),name,short,weight,type,tpl:tpl||(S0tpl()),gs:{},is:{},gc:{},sc:{},topic:{},ct:{},scores:{},lang:{},dates:type==='rubric'?[todayISO()]:[],sdate:{}}}
function S0tpl(){try{return S.templates[0].id}catch(e){return 't1'}}
function sample(){
  const ho=['Nguyễn','Trần','Lê','Phạm','Hoàng','Võ','Đặng','Bùi','Đỗ','Huỳnh','Ngô','Dương'];
  const lot=['Minh','Ngọc','Thanh','Gia','Bảo','Khánh','Phương','Hoài','Anh','Quỳnh','Tuấn','Thùy'];
  const ten=['An','Vy','Khoa','Linh','Huy','Trang','Nam','Thư','Phúc','Hân','Duy','My','Long','Nhi','Tâm','Uyên','Đạt','Châu','Quân','Yến','Sơn','Lam','Kiệt','Ngân'];
  const nm=i=>ho[(i*7)%ho.length]+' '+lot[(i*5+3)%lot.length]+' '+ten[i%ten.length];
  const tG={id:'t1',name:'Thuyết trình nhóm (70/30)',title:'PHIẾU CHẤM ĐIỂM THUYẾT TRÌNH NHÓM',scale:10,wG:70,useContrib:true,criteria:[
    {id:'c1',name:'Nội dung & lập luận',desc:'Đúng trọng tâm, có số liệu, dẫn chứng thuyết phục',max:4,scope:'group'},
    {id:'c2',name:'Phân tích & giải pháp',desc:'Áp dụng đúng lý thuyết, đề xuất khả thi',max:3,scope:'group'},
    {id:'c3',name:'Slide & cấu trúc',desc:'Bố cục rõ, thẩm mỹ, mạch lạc',max:3,scope:'group'},
    {id:'c4',name:'Phong thái trình bày',desc:'Giọng nói, giao tiếp mắt, tự tin',max:4,scope:'indiv'},
    {id:'c5',name:'Nắm nội dung phần mình',desc:'Không đọc slide, giải thích được',max:3,scope:'indiv'},
    {id:'c6',name:'Trả lời câu hỏi',desc:'Hiểu vấn đề, phản hồi đúng ý',max:3,scope:'indiv'}],
    quick:['Nội dung chắc, có số liệu tốt','Slide nhiều chữ, cần tiết chế','Vượt thời gian quy định','Trình bày tự tin, cuốn hút','Cần giao tiếp mắt với khán giả nhiều hơn','Trả lời câu hỏi đúng trọng tâm','Còn đọc slide']};
  const tI={id:'t2',wG:0,useContrib:false,name:'Thuyết trình cá nhân',title:'PHIẾU CHẤM ĐIỂM THUYẾT TRÌNH CÁ NHÂN',scale:10,criteria:[
    {id:'d1',name:'Nội dung',desc:'Chính xác, sâu, có ví dụ thực tế',max:4,scope:'indiv'},
    {id:'d2',name:'Phong thái',desc:'Giọng nói, ngôn ngữ cơ thể',max:2,scope:'indiv'},
    {id:'d3',name:'Slide',desc:'Trực quan, dễ theo dõi',max:2,scope:'indiv'},
    {id:'d4',name:'Trả lời câu hỏi',desc:'',max:2,scope:'indiv'}],
    quick:['Ví dụ thực tế hay','Cần luyện giọng to, rõ hơn','Slide đẹp, trực quan','Nói hơi nhanh','Phần kết chưa thuyết phục']};
  const topics=['Chiến dịch Tết của Biti\'s Hunter','TikTok Shop và hành vi Gen Z','Thương mại xã hội tại Việt Nam','Livestream bán hàng – cơ hội & rủi ro','Chiến lược omnichannel của Thế Giới Di Động','Quảng cáo xanh và greenwashing'];
  const s1=[];for(let i=0;i<24;i++)s1.push({id:uid(),mssv:'2219'+String(1203+i*7).padStart(4,'0'),name:nm(i),group:'Nhóm '+(Math.floor(i/4)+1)});
  let seed=7;const rnd=()=>(seed=(seed*9301+49297)%233280)/233280;
  const q4=(max,p)=>Math.max(0,Math.min(max,Math.round(max*p*4)/4));
  const half=x=>Math.max(0,Math.min(10,Math.round(x*2)/2));
  const prof=s1.map((_,i)=>[3,13,21].includes(i)?.42:[9,17,2].includes(i)?.53:.62+rnd()*.38);
  const QT=newAsm('Quá trình','QT',10,'manual'),GK=newAsm('Giữa kỳ – Thuyết trình nhóm','GK',40,'rubric','t1'),CK=newAsm('Cuối kỳ','CK',50,'manual');
  const c1={id:'k1',name:'MKT-K18-01',course:'Truyền thông Marketing tích hợp',date:'2026-12-15',lecturer:'ThS. Đỗ Huỳnh Lâm Thịnh',students:s1,asm:[QT,GK,CK]};
  const gcm=['Nội dung chắc, có số liệu tốt. Phần kết gọn, rõ thông điệp.','Slide nhiều chữ, cần tiết chế. Nội dung đúng trọng tâm.','Phân tích sâu, giải pháp khả thi.','Ý tưởng hay nhưng thiếu số liệu chứng minh.','Cấu trúc rõ, trình bày đều tay.','Cần đầu tư phần giải pháp hơn.'];
  for(let gi=0;gi<6;gi++){const g='Nhóm '+(gi+1),k='g:'+g,mem=s1.map((x,i)=>i).filter(i=>s1[i].group===g);
    const gp=mem.reduce((a,i)=>a+prof[i],0)/mem.length+.05;GK.topic[k]=topics[gi];GK.gs[k]={};
    tG.criteria.filter(c=>c.scope==='group').forEach(c=>{if(gi<5||c.id==='c1')GK.gs[k][c.id]=q4(c.max,gp+(rnd()-.5)*.15)});
    if(gi<5){GK.gc[k]=gcm[gi];mem.forEach(i=>{GK.is[s1[i].id]={};tG.criteria.filter(c=>c.scope==='indiv').forEach(c=>GK.is[s1[i].id][c.id]=q4(c.max,prof[i]+(rnd()-.5)*.2));if(prof[i]<.5)GK.ct[s1[i].id]=prof[i]<.45?50:70;else if(rnd()<.2)GK.ct[s1[i].id]=90})}}
  GK.sc[s1[0].id]='Trình bày tự tin, cuốn hút.';GK.sc[s1[3].id]='Còn đọc slide, chưa nắm phần mình.';
  s1.forEach((x,i)=>{QT.scores[x.id]=half(prof[i]*10+1+(rnd()-.5)*1.5);if(i<22)CK.scores[x.id]=half(prof[i]*10+(rnd()-.5)*2)});
  const s2=[];for(let i=0;i<10;i++)s2.push({id:uid(),mssv:'2320'+String(4410+i*3).padStart(4,'0'),name:nm(i+30),group:''});
  const c2={id:'k2',name:'ECOM-K17-02',course:'Thương mại điện tử',date:'2026-12-18',lecturer:'ThS. Đỗ Huỳnh Lâm Thịnh',students:s2,asm:[newAsm('Quá trình','QT',10,'manual'),newAsm('Giữa kỳ – Thuyết trình cá nhân','GK',40,'rubric','t2'),newAsm('Cuối kỳ','CK',50,'manual')]};
  s2.forEach((x,i)=>c2.asm[0].scores[x.id]=half(7+rnd()*3));
  return {templates:[tG,tI],classes:[c1,c2]};
}
let S={templates:[],classes:[]};
let UI={tab:'rec',day:'auto',aid:null,rv:'all',rsid:null,cid:null,gk:null,tid:null,sel:null,parsed:null,pv:'s',rbk:true};

const HX={open:false,busy:false,note:'',opt:{rec:true,rub:true,grp:true,exam:true,att:true}}; // v144
const toast=m=>opts.toast?opts.toast(m):null;

/* ---------- tính điểm ---------- */
const cls=()=>S.classes.find(c=>c.id===UI.cid)||S.classes[0];
const rubricAsms=c=>c.asm.filter(a=>a.type==='rubric');
function curA(){const rs=rubricAsms(cls());let A=rs.find(a=>a.id===UI.aid);if(!A){A=rs[0];UI.aid=A&&A.id}return A}
function ctx(){const A=curA();return A?mk(cls(),A):null}
const maxSum=t=>sumMax(CR(t));
const natural=(a,b)=>a.localeCompare(b,'vi',{numeric:true,sensitivity:'base'});
function groups(c){
  const m=new Map();
  c.students.forEach(s=>{const k=gkey(s);if(!m.has(k))m.set(k,{key:k,label:k.startsWith('g:')?s.group.trim():s.name,solo:!k.startsWith('g:'),members:[]});m.get(k).members.push(s)});
  return [...m.values()].sort((a,b)=>a.solo!==b.solo?(a.solo?1:-1):natural(a.label,b.label));
}
function bwOpts(c){const C=S.classes.find(x=>x.id===c.id);return C?C.asm.filter(a=>a.type==='rubric'&&a.id!==c.aid&&tplOf(a).criteria.some(x=>x.scope==='indiv')):[]}
function bdText(r){const bt=r.bw?` (lấy từ ${r.bw.short}${r.bw.ok?'':' – chưa chấm'})`:'';if(r.pts)return [r.hasG?`Nội dung ${fmt(r.pG)}/${fmt(r.gT)}${r.useCt&&r.ct!==100?' × '+r.ct+'%':''}`:'',r.hasI?`Thuyết trình${r.lang?' '+r.lang:''}${bt} ${fmt(r.pI)}/${fmt(r.iT)}`:''].filter(Boolean).join('  +  ');
  if(r.bw&&r.mixed)return `Nhóm ${fmt(r.pG)}${r.useCt&&r.ct!==100?' × '+r.ct+'%':''} × ${r.wg}%  +  Cá nhân${bt} ${fmt(r.pI)} × ${100-r.wg}%`;
  if(r.bw)return `Thuyết trình${bt} ${fmt(r.pI)}/${fmt(r.iT)}`;
  if(r.mixed)return `Nhóm ${fmt(r.pG)}${r.useCt&&r.ct!==100?' × '+r.ct+'%':''} × ${r.wg}%  +  Cá nhân ${fmt(r.pI)} × ${100-r.wg}%`;
  if(r.hasG)return `Nhóm ${fmt(r.pG)}${r.useCt?' × '+r.ct+'% đóng góp':''}`;return `${fmt(r.is)}/${fmt(r.im)} điểm`}
function gState(c,g){const rs=g.members.map(s=>result(c,s));if(rs.every(r=>r.done))return 'full';if(rs.some(r=>r.filled))return 'half';return ''}

/* ---------- khung ---------- */
const TABS=[['tpl','Mẫu phiếu'],['class','Lớp & cột điểm'],['grade','Chấm thuyết trình'],['out','Phiếu chấm'],['rec','Hồ sơ lớp'],['safe','Khoá & sao lưu']];
function renderSteps(){$('#hd_steps').innerHTML=TABS.map(([id,n],i)=>`<button type="button" class="hd-tab${UI.tab===id?' on':''}" data-tab="${id}"><i>${i+1}</i>${n}</button>`).join('')}
$('#hd_steps').addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(b){UI.tab=b.dataset.tab;if(UI.tab==='safe')BK.gid=null;render();toTop()}});
function render(){renderSteps();({tpl:rTpl,class:rClass,grade:rGrade,out:rOut,rec:rRec,safe:rSafe})[UI.tab]()}
/* v108: lọc lớp theo Trường + Học kỳ (c.school, c.term) — bộ lọc nhớ trên trình duyệt */
const FK='ws-hoidong-filter-v1';
try{const f=JSON.parse(localStorage.getItem(FK)||'{}');UI.fs=f.fs||'';UI.ft=f.ft||''}catch(e){UI.fs='';UI.ft=''}
const NOSCH='(Chưa gán trường)',NOTERM='(Chưa gán học kỳ)';
const schOf=c=>(c.school||'').trim(),termOf=c=>(c.term||'').trim();
const uniq=a=>[...new Set(a)].sort(natural);
function termKey(t){const m=String(t).match(/(\d{4})\D*(\d{4})?/),y=m?+m[1]:0;const k=/hè|he|summer|3/i.test((t.match(/HK\s*\S+/i)||[t])[0])?3:/2/.test((t.match(/HK\s*\S+/i)||[''])[0])?2:1;return y*10+k}
const sortTerms=a=>[...a].sort((x,y)=>termKey(y)-termKey(x)||natural(x,y));
function inFilter(c){return (!UI.fs||(UI.fs===NOSCH?!schOf(c):schOf(c)===UI.fs))&&(!UI.ft||(UI.ft===NOTERM?!termOf(c):termOf(c)===UI.ft))}
const fClasses=()=>S.classes.filter(inFilter);
function saveFilter(){try{localStorage.setItem(FK,JSON.stringify({fs:UI.fs,ft:UI.ft}))}catch(e){/* ignore */}}
function fitFilter(){const L=fClasses();if(L.length&&!L.some(c=>c.id===UI.cid))UI.cid=L[0].id}
function termSuggest(){const y=new Date().getFullYear(),out=[];for(let a=y-1;a<=y+1;a++)['HK1','HK2','HK hè'].forEach(h=>out.push(`${h} ${a}–${a+1}`));return uniq([...out,...S.classes.map(termOf).filter(Boolean)])}
function schSuggest(){return uniq(['Đại học Hoa Sen (HSU)','Đại học Văn Lang (VLU)',...S.classes.map(schOf).filter(Boolean)])}
function filterBar(){const sch=uniq(S.classes.map(schOf).filter(Boolean)),hasNoS=S.classes.some(c=>!schOf(c));
  const pool=S.classes.filter(c=>!UI.fs||(UI.fs===NOSCH?!schOf(c):schOf(c)===UI.fs));const terms=sortTerms(uniq(pool.map(termOf).filter(Boolean))),hasNoT=pool.some(c=>!termOf(c));
  const n=fClasses().length;
  return `<div class="cls-filter"><span class="hint">Lọc lớp:</span><select class="in sm" id="hd_fS" aria-label="Lọc theo trường"><option value="">Tất cả trường</option>${sch.map(x=>`<option${x===UI.fs?' selected':''}>${esc(x)}</option>`).join('')}${hasNoS?`<option value="${NOSCH}"${UI.fs===NOSCH?' selected':''}>${NOSCH}</option>`:''}</select><select class="in sm" id="hd_fT" aria-label="Lọc theo học kỳ"><option value="">Tất cả học kỳ</option>${terms.map(x=>`<option${x===UI.ft?' selected':''}>${esc(x)}</option>`).join('')}${hasNoT?`<option value="${NOTERM}"${UI.ft===NOTERM?' selected':''}>${NOTERM}</option>`:''}</select><span class="hint">${n}/${S.classes.length} lớp</span></div>`}
function chip(c){return `<button class="cchip${c.id===UI.cid?' on':''}" data-cid="${c.id}">${esc(c.name)}<small>${c.students.length} SV${lockedOf(c).length?' · 🔒':''}</small></button>`}
function classChips(extra){const L=fClasses();let body;
  if(!L.length)body='<span class="hint">Không có lớp nào trong bộ lọc này.</span>';
  else if(UI.fs&&UI.ft)body=L.map(chip).join('');
  else{const m=new Map();L.forEach(c=>{const k=(UI.fs?'':(schOf(c)||NOSCH))+(UI.fs||UI.ft?'':' · ')+(UI.ft?'':(termOf(c)||NOTERM));if(!m.has(k))m.set(k,{k,t:termOf(c),s:schOf(c),l:[]});m.get(k).l.push(c)});
    const gs=[...m.values()].sort((a,b)=>(!a.s)-(!b.s)||natural(a.s,b.s)||(!a.t)-(!b.t)||termKey(b.t)-termKey(a.t));
    body=gs.length===1?gs[0].l.map(chip).join(''):gs.map(g=>`<span class="cgrp"><b>${esc(g.k)}</b>${g.l.map(chip).join('')}</span>`).join('')}
  return `<div class="cls-wrap">${filterBar()}<div class="cls-chips">${body}${extra||''}</div></div>`}
host.addEventListener('change',e=>{if(e.target.id==='hd_fS'){UI.fs=e.target.value;UI.ft='';}else if(e.target.id==='hd_fT'){UI.ft=e.target.value}else return;saveFilter();fitFilter();UI.gk=null;UI.sel=null;UI.parsed=null;UI.day='auto';render()});
host.addEventListener('click',e=>{const b=e.target.closest('[data-cid]');if(b){UI.cid=b.dataset.cid;UI.gk=null;UI.sel=null;UI.parsed=null;UI.day='auto';render()}});
host.addEventListener('click',e=>{const b=e.target.closest('[data-day]');if(b){UI.day=b.dataset.day;UI.gk=null;UI.sel=null;render()}});

/* ---------- 1. MẪU PHIẾU ---------- */
function rTpl(){
  if(!S.templates.find(t=>t.id===UI.tid))UI.tid=S.templates[0]&&S.templates[0].id;
  const t=S.templates.find(x=>x.id===UI.tid);
  const used=id=>S.classes.filter(c=>c.asm.some(A=>A.type==='rubric'&&A.tpl===id)).length;
  $('#hd_main').innerHTML=`<div class="panel">
  <div class="ph"><div><h2>Mẫu phiếu chấm</h2><p>Soạn một lần, dùng chung cho mọi lớp. Mỗi tiêu chí chọn <b>Nhóm</b> (chấm một lần, cả nhóm cùng điểm) hoặc <b>Cá nhân</b> (chấm riêng từng bạn). Đặt tỷ lệ Nhóm/Cá nhân (ví dụ 70/30) và bật nhân % đóng góp ở khung <b>Cách tính điểm tổng kết</b>.</p></div>
  <div class="acts"><button class="btn" id="hd_tNew">+ Mẫu mới</button></div></div>
  <div class="tpl-grid">
    <div class="box"><h3>Mẫu đã có <small>${S.templates.length} mẫu</small></h3><div class="tlist">${S.templates.map(x=>`<button class="tcard${x.id===UI.tid?' on':''}" data-tid="${x.id}"><b>${esc(x.name)}</b><span>${CR(x).length} tiêu chí${x.criteria.some(isHead)?' · '+x.criteria.filter(isHead).length+' phần':''} · ${wLabel(x)} · ${used(x.id)} lớp đang dùng</span></button>`).join('')}</div></div>
    ${t?`<div class="box" id="hd_tEd">
      <h3>Chỉnh mẫu <span class="acts"><button class="btn sm pri" id="hd_tRb" title="Bảng tiêu chí và mức điểm, không có điểm của ai, để gửi hoặc chiếu cho lớp">In / PDF rubric</button><button class="btn sm" id="hd_tDup" title="Tạo bản sao để chỉnh cho môn khác">⧉ Nhân đôi mẫu</button><button class="btn sm danger" id="hd_tDel"${used(t.id)?' disabled title="Đang có lớp dùng mẫu này"':''}>Xoá</button></span></h3>
      <div class="form" style="margin-bottom:14px">
        <label class="lab">Tên mẫu<input class="in" data-tf="name" value="${esc(t.name)}"></label>
        <label class="lab">Tiêu đề in trên phiếu<input class="in" data-tf="title" value="${esc(t.title)}"></label>
        ${isPts(t)?`<label class="lab">Tổng tối đa<input class="in mono" value="${fmt(outOf(t))}" disabled title="Tự tính = nội dung + thuyết trình"></label>`:`<label class="lab">Quy đổi về thang<input class="in mono" data-tf="scale" inputmode="decimal" value="${fmt(t.scale)}"></label>`}
      </div>
      <div id="hd_crits">${(()=>{const hm=headMap(t);return t.criteria.map((c,i)=>isHead(c)?`<div class="crit-row head lv${c.lv===2?2:1}" data-ci="${i}">
        <div class="mv"><span class="drag" title="Giữ và kéo để sắp xếp" aria-label="Kéo">⠿</span><button data-mv="-1" aria-label="Lên">▲</button><button data-mv="1" aria-label="Xuống">▼</button></div>
        <div class="seg"><button class="${c.lv===2?'':'on'}" data-hlv="1">Phần</button><button class="${c.lv===2?'on':''}" data-hlv="2">Mục con</button></div>
        <input class="in c-nm" data-cf="name" value="${esc(c.name)}" placeholder="${c.lv===2?'Tên mục con, vd Thiết kế':'Tên phần, vd Nội dung'}">
        <span class="hint mono hsum">tối đa <b>${fmt(sumMax(secCrits(t,c,null,hm)))}</b></span>
        <button class="btn sm" data-hadd title="Thêm tiêu chí vào cuối ${c.lv===2?'mục con':'phần'} này">+ tiêu chí</button>
        <button class="x" data-cdel aria-label="Xoá ${c.lv===2?'mục con':'phần'} (giữ các tiêu chí)">✕</button></div>`:`<div class="crit-row${(hm.get(c.id)||{}).h2?' in2':(hm.get(c.id)||{}).h1?' in1':''}" data-ci="${i}">
        <div class="mv"><span class="drag" title="Giữ và kéo để sắp xếp" aria-label="Kéo">⠿</span><button data-mv="-1" aria-label="Lên">▲</button><button data-mv="1" aria-label="Xuống">▼</button></div>
        <input class="in c-nm" data-cf="name" value="${esc(c.name)}" placeholder="Tên tiêu chí">
        <input class="in c-ds" data-cf="desc" value="${esc(c.desc)}" placeholder="Mô tả ngắn (in trên phiếu)">
        <input class="in mono c-mx" data-cf="max" inputmode="decimal" value="${fmt(c.max)}" title="Điểm tối đa">
        <div class="seg"><button class="${c.scope==='group'?'on':''}" data-scope="group">Nhóm</button><button class="${c.scope==='indiv'?'on':''}" data-scope="indiv">Cá nhân</button></div>
        <button class="x" data-cdel aria-label="Xoá tiêu chí" title="Xoá tiêu chí">✕</button></div>`).join('')})()}</div>
      <div class="sumbar"><span class="acts"><button class="btn sm dnew" id="hd_cAdd" data-dnew="c" title="Bấm để thêm ở cuối, hoặc giữ và kéo vào đúng vị trí">+ Thêm tiêu chí</button><button class="btn sm dnew" data-hnew="1" data-dnew="1" title="Bấm để thêm ở cuối, hoặc giữ và kéo vào đúng vị trí">+ Thêm phần</button><button class="btn sm dnew" data-hnew="2" data-dnew="2" title="Bấm để thêm ở cuối, hoặc giữ và kéo vào đúng vị trí">+ Thêm mục con</button></span><span id="hd_tSum"></span></div>
      <p class="hint" style="margin:6px 0 0">Phần (vd <b>Nội dung</b>) gom nhiều tiêu chí; trong phần có thể chia <b>mục con</b> (vd <b>Thiết kế</b> gồm bố cục, màu sắc, hình ảnh…). Điểm tối đa của phần = tổng các tiêu chí bên trong. Giữ <b>⠿</b> rồi kéo để sắp xếp (kéo tiêu đề phần sẽ mang theo cả phần), hoặc kéo nút <b>+ Thêm…</b> thả vào đúng chỗ. ✕ để xoá.</p>
      <div class="wbox" id="hd_wBox"></div>
      <label class="lab" style="margin-top:16px">Nhận xét nhanh (mỗi dòng một câu, bấm để chèn khi chấm)<textarea class="in" data-tf="quick" rows="5">${esc(t.quick.join('\n'))}</textarea></label>
    </div>`:''}
  </div></div>`;
  tSum();lockTpl();
}
function wLabel(x){const g=x.criteria.some(c=>c.scope==='group'),i=x.criteria.some(c=>c.scope==='indiv');const W=+x.wG||0;
  if(isPts(x))return [g?`Nội dung ${fmt(x.gMax)}đ`:'',i?(x.langOn?`Thuyết trình ${x.langs.map(l=>l.k+' '+fmt(l.max)).join('/')}đ`:`Thuyết trình ${fmt(x.iMax)}đ`):''].filter(Boolean).join(' + ');return g&&i?`Nhóm ${W}% · Cá nhân ${100-W}%`:g?'Chỉ điểm nhóm':'Chỉ điểm cá nhân'}
function tSum(){const t=S.templates.find(x=>x.id===UI.tid);const el=$('#hd_tSum');if(!t||!el)return;
  const G=t.criteria.filter(c=>c.scope==='group'),I=t.criteria.filter(c=>c.scope==='indiv');
  const gm=r2(G.reduce((a,c)=>a+(+c.max||0),0)),im=r2(I.reduce((a,c)=>a+(+c.max||0),0)),sc=fmt(t.scale);
  const P=isPts(t);
  el.innerHTML=(G.length?`Nhóm tối đa <b class="mono" style="font-size:14px;color:var(--info)">${fmt(gm)}</b>`:'')+(G.length&&I.length?' · ':'')+(I.length?`Cá nhân tối đa <b class="mono" style="font-size:14px;color:var(--pink)">${fmt(im)}</b>`:'')+(P?` <span class="hint">(nhóm quy về ${fmt(t.gMax)}đ, thuyết trình quy về ${t.langOn?t.langs.map(l=>fmt(l.max)+'đ ('+l.k+')').join(' / '):fmt(t.iMax)+'đ'})</span>`:` <span class="hint">(mỗi phần tự quy về thang ${sc})</span>`);
  const wb=$('#hd_wBox');if(!wb)return;const W=Math.min(100,Math.max(0,+t.wG||0));setTimeout(()=>{if(UI.tab==='tpl')lockTpl()},0);
  const modeSeg=`<div class="seg lamp" style="margin:2px 0 12px"><button type="button" data-mode="weighted" class="${P?'':'on'}">Quy về thang ${sc} rồi tính %</button><button type="button" data-mode="points" class="${P?'on':''}">Cộng điểm thô</button></div>`;
  if(P){wb.innerHTML=`<h4>Cách tính điểm tổng kết</h4>${modeSeg}
   <div class="wrow">${G.length?`<label>Nội dung (điểm nhóm) tối đa <input class="in mono" data-tf="gMax" inputmode="decimal" value="${fmt(t.gMax)}"> đ</label>`:''}${G.length&&I.length?'<span>+</span>':''}${I.length&&!t.langOn?`<label>Thuyết trình (cá nhân) tối đa <input class="in mono" data-tf="iMax" inputmode="decimal" value="${fmt(t.iMax)}"> đ</label>`:''}${I.length&&t.langOn?`<label>Thuyết trình tối đa theo ngôn ngữ ↓</label>`:''}</div>
   ${I.length?`<label class="toggle"><input type="checkbox" data-tf="langOn"${t.langOn?' checked':''}> Điểm thuyết trình tối đa khác nhau theo ngôn ngữ (TA / TV)</label>
   ${t.langOn?`<div class="wrow">${t.langs.map((l,i)=>`<label>${esc(l.name)} (${esc(l.k)}) tối đa <input class="in mono" data-lang="${i}" inputmode="decimal" value="${fmt(l.max)}"> đ</label>`).join('<span>·</span>')}<label>Mặc định <select class="in" data-tf="langDef" style="width:auto">${t.langs.map(l=>`<option value="${l.k}"${l.k===t.langDef?' selected':''}>${l.k}</option>`).join('')}</select></label></div>`:''}`:''}
   ${G.length?`<label class="toggle"><input type="checkbox" data-tf="useContrib"${t.useContrib?' checked':''}> Nhân % đóng góp của từng thành viên vào điểm nội dung</label>`:''}
   <div class="formula">Điểm = ${G.length?`Nội dung <b style="color:var(--info)">/${fmt(t.gMax)}</b>${t.useContrib?' × <b style="color:var(--lamp)">% đóng góp</b>':''}`:''}${G.length&&I.length?' + ':''}${I.length?`Thuyết trình <b style="color:var(--pink)">/${t.langOn?t.langs.map(l=>fmt(l.max)+' '+l.k).join(' hoặc '):fmt(t.iMax)}</b>`:''} <span class="hint">(tổng tối đa ${fmt(outOf(t))}, không quy đổi %)</span></div>
   <div class="hint">Mỗi phần lấy tổng điểm các tiêu chí rồi quy về mức tối đa của phần đó. Nên đặt điểm tối đa của tiêu chí cộng lại đúng bằng mức này (vd nhóm 7, cá nhân 3) để điểm chấm sao ghi vậy.${t.langOn?' Bạn TV làm tốt như bạn TA vẫn chỉ được tối đa '+fmt((t.langs.find(l=>l.k==='TV')||{}).max)+'đ phần thuyết trình.':''}</div>`;return}
  wb.innerHTML=`<h4>Cách tính điểm tổng kết</h4>${modeSeg}
   ${G.length&&I.length?`<div class="wrow"><label>Nội dung (điểm nhóm) <input class="in mono" data-tf="wG" inputmode="numeric" value="${W}"> %</label><span>+</span><label>Thuyết trình (cá nhân) <b class="mono">${100-W}</b> %</label></div>`:''}
   ${G.length?`<label class="toggle"><input type="checkbox" data-tf="useContrib"${t.useContrib?' checked':''}> Nhân % đóng góp của từng thành viên vào điểm nhóm</label>`:''}
   <div class="formula">Điểm = ${G.length&&I.length?`<b style="color:var(--info)">${W}%</b> × Điểm nhóm${t.useContrib?' × <b style="color:var(--lamp)">% đóng góp</b>':''} + <b style="color:var(--pink)">${100-W}%</b> × Điểm cá nhân`:G.length?`Điểm nhóm${t.useContrib?' × <b style="color:var(--lamp)">% đóng góp</b>':''}`:'Tổng điểm các tiêu chí'} <span class="hint">(thang ${sc})</span></div>
   ${G.length&&I.length?`<div class="hint">Ví dụ: nhóm 8, bạn đóng góp 90%, thuyết trình 7 → ${fmt(r2(W/100*8*(t.useContrib?.9:1)+(100-W)/100*7))}</div>`:''}`}
$('#hd_main').addEventListener('input',e=>{
  if(UI.tab!=='tpl')return;const t=S.templates.find(x=>x.id===UI.tid);if(!t)return;
  const f=e.target.dataset.tf,cf=e.target.dataset.cf;
  if(e.target.closest('#hd_wBox')&&(['gMax','iMax','langOn','langDef'].includes(f)||e.target.dataset.lang!=null)){
    if(f==='gMax'||f==='iMax')t[f]=Math.max(0,num(e.target.value)||0);else if(f==='langOn')t.langOn=e.target.checked;else if(f==='langDef')t.langDef=e.target.value;else t.langs[+e.target.dataset.lang].max=Math.max(0,num(e.target.value)||0);
    save();const sel=f?`[data-tf="${f}"]`:`[data-lang="${e.target.dataset.lang}"]`,pos=e.target.selectionStart;tSum();const ni=$('#hd_wBox').querySelector(sel);if(ni&&ni.type!=='checkbox'&&ni.tagName!=='SELECT'){ni.focus();try{ni.setSelectionRange(pos,pos)}catch(_){}}return}
  if(f){if(f==='quick')t.quick=e.target.value.split('\n').map(s=>s.trim()).filter(Boolean);else if(f==='scale')t.scale=num(e.target.value)||10;else if(f==='wG'){t.wG=Math.max(0,Math.min(100,Math.round(num(e.target.value)||0)));save();const wr=$('#hd_wBox');const pos=e.target.selectionStart;tSum();const ni=wr.querySelector('[data-tf=wG]');if(ni){ni.focus();try{ni.setSelectionRange(pos,pos)}catch(_){}}return}else if(f==='useContrib')t.useContrib=e.target.checked;else t[f]=e.target.value;
    if(f==='name'){const card=host.querySelector(`.tcard[data-tid="${t.id}"] b`);if(card)card.textContent=t.name}}
  if(cf){const i=+e.target.closest('[data-ci]').dataset.ci;t.criteria[i][cf]=cf==='max'?(num(e.target.value)||0):e.target.value}
  if(cf==='max'){const hm=headMap(t);host.querySelectorAll('.crit-row.head[data-ci]').forEach(r=>{const h=t.criteria[+r.dataset.ci];const b=r.querySelector('.hsum b');if(b&&h)b.textContent=fmt(sumMax(secCrits(t,h,null,hm)))})}
  save();tSum();
});
/* v106: kéo thả sắp xếp tiêu chí / phần / mục con, và kéo nút "+ Thêm…" vào đúng vị trí (pointer events — chạy cả cảm ứng) */
let DR=null,skipClick=false;
function blockEnd(a,i){if(!isHead(a[i]))return i+1;const h=a[i];let j=i+1;while(j<a.length&&!(isHead(a[j])&&(h.lv===2||a[j].lv!==2)))j++;return j}
function drClear(){host.querySelectorAll('.drop-before,.drop-after,.dragsrc').forEach(x=>x.classList.remove('drop-before','drop-after','dragsrc'))}
$('#hd_main').addEventListener('pointerdown',e=>{
  if(UI.tab!=='tpl'||e.button>0)return;const hd=e.target.closest('.drag'),nw=e.target.closest('[data-dnew]');if(!hd&&!nw)return;
  const t=S.templates.find(x=>x.id===UI.tid);if(!t)return;if(nw&&nw.dataset.dnew==='c'&&tplLock(t.id))return;
  if(hd){const i=+hd.closest('[data-ci]').dataset.ci;DR={t,from:i,to:blockEnd(t.criteria,i),x:e.clientX,y:e.clientY,on:false,label:(hd.closest('.crit-row').querySelector('.c-nm').value||'Tiêu chí')};e.preventDefault()}
  else DR={t,nw:nw.dataset.dnew,x:e.clientX,y:e.clientY,on:false,label:nw.textContent.replace('+ Thêm ','+ ')};
  window.addEventListener('pointermove',drMove,{passive:false});window.addEventListener('pointerup',drUp);window.addEventListener('pointercancel',drUp);
});
function drMove(e){const d=DR;if(!d)return;
  if(!d.on){if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<6)return;d.on=true;host.classList.add('hd-dragging');
    if(d.nw==null)for(let k=d.from;k<d.to;k++){const r=host.querySelector(`.crit-row[data-ci="${k}"]`);if(r)r.classList.add('dragsrc')}
    d.ghost=document.createElement('div');d.ghost.className='hd-ghost';d.ghost.textContent=(d.nw==null&&d.to-d.from>1?'⠿ '+d.label+' (+'+(d.to-d.from-1)+')':'⠿ '+d.label);document.body.appendChild(d.ghost)}
  e.preventDefault();d.ghost.style.left=(e.clientX+14)+'px';d.ghost.style.top=(e.clientY+10)+'px';
  const rows=[...host.querySelectorAll('#hd_crits .crit-row')];let idx=d.t.criteria.length;
  for(const r of rows){const b=r.getBoundingClientRect();if(e.clientY<b.top+b.height/2){idx=+r.dataset.ci;break}}
  if(d.nw==null&&idx>=d.from&&idx<=d.to)idx=null;d.idx=idx;
  host.querySelectorAll('.drop-before,.drop-after').forEach(x=>x.classList.remove('drop-before','drop-after'));
  if(idx!=null){const r=host.querySelector(`#hd_crits .crit-row[data-ci="${idx}"]`);if(r)r.classList.add('drop-before');else if(rows.length)rows[rows.length-1].classList.add('drop-after')}
  const sc=opts.scroller;if(sc){if(e.clientY<90)sc.scrollTop-=14;else if(e.clientY>window.innerHeight-90)sc.scrollTop+=14}
}
function drUp(){window.removeEventListener('pointermove',drMove);window.removeEventListener('pointerup',drUp);window.removeEventListener('pointercancel',drUp);
  const d=DR;DR=null;host.classList.remove('hd-dragging');if(!d)return;if(d.ghost)d.ghost.remove();drClear();
  if(!d.on)return;skipClick=true;setTimeout(()=>{skipClick=false},60);if(d.idx==null)return;const a=d.t.criteria;
  if(d.nw!=null){const prev=a.slice(0,d.idx).filter(x=>!isHead(x)).pop();const it=d.nw==='c'?{id:uid(),name:'',desc:'',max:1,scope:prev?prev.scope:'group'}:{id:uid(),kind:'head',lv:+d.nw,name:''};a.splice(d.idx,0,it);save();rTpl();const r=host.querySelector(`.crit-row[data-ci="${d.idx}"] .c-nm`);if(r)r.focus();return}
  const blk=a.splice(d.from,d.to-d.from);const at=d.idx>d.from?d.idx-blk.length:d.idx;a.splice(at,0,...blk);save();rTpl();
  const r=host.querySelector(`.crit-row[data-ci="${at}"]`);if(r){r.classList.add('dropped');setTimeout(()=>r.classList.remove('dropped'),700)}}
$('#hd_main').addEventListener('click',e=>{
  if(UI.tab!=='tpl')return;if(skipClick){e.preventDefault();return}
  const tc=e.target.closest('[data-tid]');if(tc){UI.tid=tc.dataset.tid;rTpl();return}
  const t=S.templates.find(x=>x.id===UI.tid);
  if(e.target.id==='hd_tNew'){const n=normTpl({id:uid(),name:'Mẫu mới',title:'PHIẾU CHẤM ĐIỂM THUYẾT TRÌNH',scale:10,wG:70,useContrib:true,criteria:[{id:uid(),name:'Nội dung',desc:'',max:5,scope:'group'},{id:uid(),name:'Phong thái',desc:'',max:5,scope:'indiv'}],quick:[]});S.templates.push(n);UI.tid=n.id;save();rTpl();return}
  if(!t)return;
  if(e.target.id==='hd_tRb'){printHTML(rubricSheet(t));return}
  if(e.target.id==='hd_tDup'){const n=JSON.parse(JSON.stringify(t));n.id=uid();n.name=t.name+' (bản sao)';const idm={};n.criteria.forEach(c=>{const o=c.id;c.id=uid();idm[o]=c.id});S.templates.push(n);UI.tid=n.id;save();rTpl();const ni=host.querySelector('[data-tf=name]');if(ni){ni.focus();ni.select()}toast('Đã nhân đôi — đổi tên mẫu cho môn mới');return}
  if(e.target.id==='hd_tDel'){S.templates=S.templates.filter(x=>x!==t);removeDoc('t',t.id);UI.tid=S.templates[0]&&S.templates[0].id;save();rTpl();return}
  const md=e.target.closest('[data-mode]');if(md){t.mode=md.dataset.mode;save();rTpl();return}
  if(e.target.id==='hd_cAdd'){const last=CR(t).pop();t.criteria.push({id:uid(),name:'',desc:'',max:1,scope:last?last.scope:'indiv'});save();rTpl();const ins=host.querySelectorAll('.c-nm');ins[ins.length-1].focus();return}
  const hn=e.target.closest('[data-hnew]');if(hn){t.criteria.push({id:uid(),kind:'head',lv:+hn.dataset.hnew,name:''});save();rTpl();const ins=host.querySelectorAll('.c-nm');ins[ins.length-1].focus();return}
  const row=e.target.closest('[data-ci]');if(!row)return;const i=+row.dataset.ci;
  const hl=e.target.closest('[data-hlv]');if(hl){t.criteria[i].lv=+hl.dataset.hlv;save();rTpl();return}
  if(e.target.closest('[data-hadd]')){const a=t.criteria,h=a[i];let j=i+1;while(j<a.length&&!(isHead(a[j])&&(h.lv===2||a[j].lv!==2)))j++;const prev=a.slice(i+1,j).filter(x=>!isHead(x)).pop();a.splice(j,0,{id:uid(),name:'',desc:'',max:1,scope:prev?prev.scope:'group'});save();rTpl();const r=host.querySelector(`.crit-row[data-ci="${j}"] .c-nm`);if(r)r.focus();return}
  const sc=e.target.closest('[data-scope]');if(sc){t.criteria[i].scope=sc.dataset.scope;save();rTpl();return}
  const mv=e.target.closest('[data-mv]');if(mv){const j=i+(+mv.dataset.mv);if(j<0||j>=t.criteria.length)return;const a=t.criteria;[a[i],a[j]]=[a[j],a[i]];save();rTpl();return}
  if(e.target.closest('[data-cdel]')){const cx=t.criteria[i];if(!isHead(cx)&&critUsed(t.id,cx.id)&&!confirmDel(e.target.closest('[data-cdel]'),'Có điểm, xoá?'))return;t.criteria.splice(i,1);save();rTpl()}
});

/* ---------- 2. LỚP & DANH SÁCH ---------- */
function rClass(){
  const c=cls();syncDates(c);const nos=classStt(c.students);const gs=groups(c);const nG=gs.filter(g=>!g.solo).length;const RA=rubricAsms(c),MD=RA.filter(A=>A.dates.length>1);const glist=gs.filter(g=>!g.solo).map(g=>g.label);
  $('#hd_main').innerHTML=`<div class="panel">
  <div class="ph"><div><h2>Lớp & cột điểm</h2><p>Mỗi lớp là một hồ sơ: khai báo các cột điểm (QT, GK, CK…) với trọng số, cột nào thuyết trình thì chấm bằng phiếu, cột còn lại nhập/dán điểm ở Hồ sơ lớp. Danh sách nhập từ file Excel mẫu (MSSV, Họ tên, Nhóm) hoặc dán thẳng; ngày thuyết trình đặt riêng cho từng cột (GK, CK…), đề tài gõ khi chấm.</p></div></div>
  ${classChips('<button class="cchip" id="hd_kNew">+ Lớp mới</button>')}
  <div class="box"><h3>Thông tin lớp <span class="acts"><button class="btn sm" id="hd_kDup" title="Tạo lớp mới cùng môn: giữ cột điểm, trọng số, mẫu phiếu; bỏ danh sách và ngày thuyết trình">⧉ Nhân đôi lớp</button><button class="btn sm danger" id="hd_kDel"${S.classes.length<2?' disabled':''}>Xoá lớp</button></span></h3>
    <div class="form">
      <label class="lab">Tên lớp<input class="in" data-kf="name" value="${esc(c.name)}"></label>
      <label class="lab">Trường<input class="in" data-kf="school" value="${esc(c.school||'')}" list="hd_schList" placeholder="vd Đại học Hoa Sen (HSU)"></label>
      <label class="lab">Học kỳ<input class="in" data-kf="term" value="${esc(c.term||'')}" list="hd_termList" placeholder="vd HK1 2026–2027"></label>
      <datalist id="hd_schList">${schSuggest().map(x=>`<option value="${esc(x)}">`).join('')}</datalist><datalist id="hd_termList">${termSuggest().map(x=>`<option value="${esc(x)}">`).join('')}</datalist>
      <label class="lab">Môn học<input class="in" data-kf="course" value="${esc(c.course)}"></label>
      <label class="lab">Giảng viên chấm<input class="in" data-kf="lecturer" value="${esc(c.lecturer)}"></label>
    </div>
    <div class="daysbox"><div class="lab" style="margin-bottom:6px">Ngày thuyết trình <small style="font-weight:500">theo từng cột điểm thuyết trình · ngày đầu là mặc định</small></div>
    ${RA.length?RA.map(A=>{const D=mk(c,A);return `<div class="dayrow"><span class="ab">${esc(A.short||'?')}</span><span class="dname">${esc(A.name)}</span><div class="hd-days">${A.dates.map((d,i)=>{const n=gs.filter(g=>gDate(D,g)===d).length;return `<span class="dchip${i?'':' first'}" title="${dmy(d)}">${dShort(d)}<small>${n} ${nG?'nhóm':'bài'}</small>${A.dates.length>1?`<button type="button" data-ddel="${A.id}|${d}" aria-label="Bỏ ngày ${dmy(d)}">✕</button>`:''}</span>`}).join('')}<label class="dadd" title="Thêm ngày thuyết trình cho ${esc(A.short)}">+ Thêm ngày<input type="date" data-dadd="${A.id}"></label></div></div>`}).join(''):'<p class="hint" style="margin:0">Chưa có cột điểm nào chấm bằng phiếu thuyết trình.</p>'}</div></div>
  <div class="box"><h3>Cột điểm & trọng số <small id="hd_wSum"></small></h3>
    <div>${c.asm.map((A,i)=>`<div class="asm-row" data-ai="${i}">
      <input class="in mono" data-af="short" value="${esc(A.short)}" placeholder="QT" title="Tên viết tắt">
      <input class="in" data-af="name" value="${esc(A.name)}" placeholder="Tên cột điểm">
      <span class="score-in"><input data-af="weight" inputmode="numeric" value="${A.weight}"><span>%</span></span>
      <div class="seg lamp"><button class="${A.type==='rubric'?'on':''}" data-at="rubric">Phiếu thuyết trình</button><button class="${A.type==='manual'?'on':''}" data-at="manual">Nhập điểm</button></div>
      ${A.type==='rubric'?`<select class="in" data-af="tpl">${S.templates.map(t=>`<option value="${t.id}"${t.id===A.tpl?' selected':''}>${esc(t.name)}</option>`).join('')}</select>`:'<span class="hint">Nhập ở Hồ sơ lớp → ✎ Nhập điểm (gõ tay, Excel, Phòng Chấm Thi)</span>'}
      <button class="x" data-adel aria-label="Xoá cột điểm">✕</button></div>${tplAskHTML(c,A)}${hiddenHTML(c,A)}`).join('')}</div>
    <div class="sumbar"><button class="btn sm" id="hd_aAdd">+ Thêm cột điểm</button><span class="hint">Tổng kết = Σ điểm cột × trọng số, làm tròn 1 chữ số · Xếp loại A ≥ 8,5 · B ≥ 7 · C ≥ 6 · D ≥ 5 · F &lt; 5</span></div>
  </div>
  <div class="two">
    <div class="box"><h3>Danh sách <small>${c.students.length} sinh viên · ${nG?nG+' nhóm':'chấm cá nhân'}</small></h3>
      <div class="addst"><input class="in mono" id="hd_nMssv" placeholder="MSSV" autocomplete="off"><input class="in" id="hd_nName" placeholder="Họ tên sinh viên" autocomplete="off"><input class="in" id="hd_nGroup" placeholder="Nhóm" list="hd_gList" value="${esc(UI.lastG||'')}" autocomplete="off"><datalist id="hd_gList">${gs.filter(g=>!g.solo).map(g=>`<option value="${esc(g.label)}">`).join('')}</datalist><button class="btn pri sm" id="hd_nAdd">+ Thêm</button></div>
      <div class="hint" style="margin:-4px 0 10px">Gõ từng bạn rồi Enter — ô Nhóm được giữ lại để nhập tiếp cả nhóm. Để trống Nhóm = chấm cá nhân.</div>
      ${c.students.length?`<div class="tw" style="max-height:520px;overflow:auto"><table><thead><tr><th title="Số dùng để tô trên phiếu trắc nghiệm">STT</th><th>MSSV</th><th>Họ tên</th><th>Nhóm</th>${MD.map(A=>`<th>Ngày ${esc(A.short)}</th>`).join('')}<th></th></tr></thead><tbody>${c.students.map((s,i)=>`<tr data-sid="${s.id}" style="cursor:default"><td><input class="cell-in mono" data-sf="stt" value="${nos[i]}" inputmode="numeric" maxlength="3" aria-label="STT" style="width:46px;min-width:46px"></td><td><input class="cell-in mono" data-sf="mssv" value="${esc(s.mssv)}"></td><td><input class="cell-in" data-sf="name" value="${esc(s.name)}" style="min-width:170px"></td><td><div class="grpcell"><input class="cell-in" data-sf="group" value="${esc(s.group)}" placeholder="—" style="min-width:80px">${moveSel(s,glist)}</div></td>${MD.map(A=>{const D=mk(c,A);return `<td><select class="cell-in" data-sdate="${A.id}" style="min-width:96px">${A.dates.map(d=>`<option value="${d}"${stDate(D,s)===d?' selected':''}>${dShort(d)}</option>`).join('')}</select></td>`}).join('')}<td><button class="x" data-sdel aria-label="Xoá">✕</button></td></tr>`).join('')}</tbody></table></div>`:'<p class="hint">Chưa có sinh viên. Dán danh sách ở khung bên cạnh.</p>'}
    </div>
    <div class="box"><h3>Nhập danh sách <small>file Excel mẫu hoặc dán từ Excel</small></h3>
      <div class="tplstep"><b>1</b><div><button class="btn pri sm" id="hd_pTpl">⬇ Tải file Excel mẫu</button><div class="hint" style="margin-top:4px">${c.students.length?'File có sẵn '+c.students.length+' bạn của lớp này — sửa/bổ sung rồi nhập lại (chọn “Thay cả danh sách”).':'Chỉ cần MSSV và Họ tên (cột Nhóm không bắt buộc). Ngày thuyết trình và đề tài chọn trên web sau.'}</div></div></div>
      <div class="tplstep"><b>2</b><div><label class="btn sm">Chọn file đã điền<input type="file" id="hd_pFile" accept=".xlsx,.xls,.csv" hidden></label> <span class="hint">hoặc dán vào ô dưới rồi bấm Phân tích</span></div></div>
      <textarea class="in mono" id="hd_paste" rows="6" placeholder="MSSV&#9;Họ tên&#9;Nhóm&#10;22191203&#9;Nguyễn Minh An&#9;1&#10;22191210&#9;Trần Ngọc Vy&#9;2&#10;...">${UI.parsed?esc(UI.parsed.raw):''}</textarea>
      <div class="acts" style="margin-top:10px"><button class="btn" id="hd_pParse">Phân tích</button></div>
      <div id="hd_pPrev" style="margin-top:12px"></div>
    </div>
  </div></div>`;
  if(UI.parsed)pPreview();
  wSum();lockClassTab();
}
function wSum(){const el=$('#hd_wSum');if(!el)return;const W=cls().asm.reduce((a,A)=>a+(+A.weight||0),0);el.innerHTML=W===100?`<span class="pill ok">Tổng 100%</span>`:`<span class="pill warn">Tổng ${W}% — nên bằng 100%</span>`}
function parseRoster(raw){
  const lines=raw.split(/\r?\n/).filter(l=>l.trim());if(!lines.length)return null;
  const split=l=>(l.includes('\t')?l.split('\t'):l.split(/[;,]/)).map(x=>x.trim());
  let rows=lines.map(split);let col={stt:-1,mssv:-1,name:-1,group:-1,date:-1,topic:-1};
  const h=rows[0].map(x=>x.toLowerCase());
  const fi=re=>h.findIndex(x=>re.test(x));
  if(h.some(x=>/mssv|mã|họ|tên|nhóm|nhom|name|group/.test(x))){col={stt:fi(/^(stt|tt|số tt|số thứ tự|no\.?|#)$/),mssv:fi(/mssv|mã|ma sv|id/),name:fi(/họ.*tên|ho.*ten|^tên|name|họ tên/),group:fi(/nhóm|nhom|group/),date:fi(/ngày|ngay|date|buổi/),topic:fi(/đề tài|de tai|chủ đề|topic/)};if(col.name<0)col.name=fi(/tên|ten/);rows=rows.slice(1)}
  else{const r=rows[0];r.forEach((x,i)=>{if(col.mssv<0&&/^[A-Za-z]{0,3}\d{6,}$/.test(x))col.mssv=i;else if(col.group<0&&/^(nhóm|nhom|n|g)?\s*\d{1,2}[a-z]?$/i.test(x))col.group=i;else if(col.name<0&&/\p{L}/u.test(x))col.name=i})}
  const yr=+String(cls().date||'').slice(0,4)||new Date().getFullYear();
  const out=rows.map(r=>{let g=col.group>=0?(r[col.group]||''):'';if(/^\d{1,2}[a-z]?$/i.test(g))g='Nhóm '+g;return {stt:col.stt>=0&&/^\d{1,3}$/.test(r[col.stt]||'')?+r[col.stt]||null:null,mssv:col.mssv>=0?(r[col.mssv]||''):'',name:col.name>=0?(r[col.name]||''):r.join(' '),group:g,date:col.date>=0?parseDate(r[col.date],yr):'',topic:col.topic>=0?(r[col.topic]||''):''}}).filter(s=>s.name);
  // v133: giữ STT trong file (dùng để dò phiếu trắc nghiệm); số trùng nhau thì bỏ, đánh theo dòng
  const ns=out.map(s=>s.stt).filter(Boolean);if(new Set(ns).size!==ns.length)out.forEach(s=>{s.stt=null});
  return {raw,rows:out,hasStt:out.some(s=>s.stt),hasGroup:out.some(s=>s.group),dates:[...new Set(out.map(s=>s.date).filter(Boolean))].sort(),nTopic:out.filter(s=>s.topic).length};
}
function pPreview(){
  const p=UI.parsed,el=$('#hd_pPrev');if(!el)return;
  if(!p||!p.rows.length){el.innerHTML='<p class="hint">Không đọc được dòng nào. Mỗi dòng một sinh viên, các cột cách nhau bằng Tab (dán từ Excel) hoặc dấu phẩy.</p>';return}
  const ng=new Set(p.rows.map(s=>s.group).filter(Boolean)).size;
  el.innerHTML=`<div class="hint" style="margin-bottom:8px">Đọc được <b style="color:var(--fg)">${p.rows.length} sinh viên</b>${p.hasGroup?`, <b style="color:var(--fg)">${ng} nhóm</b>`:', chưa có cột nhóm'}${p.hasStt?', giữ STT theo file':''}${p.dates.length?`, <b style="color:var(--fg)">${p.dates.length} ngày thuyết trình</b> (${p.dates.map(dShort).join(', ')})`:''}${p.nTopic?', có đề tài':''}. Ví dụ: ${p.rows.slice(0,3).map(s=>esc(s.name)+(s.group?' ('+esc(s.group)+')':'')).join(', ')}…</div>
  ${p.hasGroup?'':`<div style="display:grid;gap:2px;margin-bottom:8px">
    <label class="radio"><input type="radio" name="gm" value="none" checked> Chấm cá nhân (không chia nhóm)</label>
    <label class="radio"><input type="radio" name="gm" value="seq"> Chia theo thứ tự thành <input class="in mono" id="hd_gN" value="${Math.max(2,Math.round(p.rows.length/4))}" inputmode="numeric"> nhóm</label>
    <label class="radio"><input type="radio" name="gm" value="rnd"> Chia ngẫu nhiên thành cùng số nhóm</label></div>`}
  <div class="acts"><button class="btn pri" data-imp="add">Thêm vào lớp ${esc(cls().name)}</button>${cls().students.length?'<button class="btn danger" data-imp="replace">Thay cả danh sách</button>':''}</div>`;
}
/* v107: chuyển nhóm / tách ra làm một mình / tách thành nhóm mới. Khi tách sang nhóm mới hoặc làm một mình, điểm & nhận xét & đề tài phần nhóm của nhóm cũ được chép theo (sửa lại nếu cần). */
function moveSel(s,glist){const cur=s.group&&s.group.trim();return `<select class="cell-in mvsel" data-move="${s.id}" title="Chuyển nhóm / tách nhóm"><option value="">⇄</option>${glist.filter(g=>g!==cur).map(g=>`<option value="g:${esc(g)}">→ ${esc(g)}</option>`).join('')}${cur?'<option value="solo">Tách ra làm 1 mình</option>':''}<option value="new">Tách thành nhóm mới</option></select>`}
function nextGroupName(c){let n=0;c.students.forEach(s=>{const m=String(s.group||'').match(/(\d+)\s*$/);if(m)n=Math.max(n,+m[1])});return 'Nhóm '+(n+1)}
function moveStudents(c,list,target){if(!list.length)return;if(lockedOf(c).some(A=>A.type==='rubric')){toast('Lớp có cột thuyết trình đang khoá điểm nên chưa đổi nhóm được');render();return}const oldKeys=list.map(s=>gkey(s));let label='';
  if(target==='solo')list.forEach(s=>s.group='');else{label=target==='new'?nextGroupName(c):target.replace(/^g:/,'');list.forEach(s=>s.group=label)}
  const fresh=target==='solo'||target==='new';
  rubricAsms(c).forEach(A=>{list.forEach((s,i)=>{const ok=oldKeys[i],nk=gkey(s);if(ok===nk)return;
    if(fresh){if(A.gs[ok]&&!A.gs[nk])A.gs[nk]=Object.assign({},A.gs[ok]);if(A.gc[ok]&&!A.gc[nk])A.gc[nk]=A.gc[ok];if(A.topic[ok]&&!A.topic[nk])A.topic[nk]=A.topic[ok]}
    else{const mate=c.students.find(x=>x!==s&&!list.includes(x)&&x.group&&x.group.trim()===label);if(mate&&A.sdate&&A.sdate[mate.id])A.sdate[s.id]=A.sdate[mate.id]}})});
  save();render();toast(list.map(s=>s.name.split(' ').pop()).join(', ')+(target==='solo'?' → làm 1 mình':' → '+label)+(fresh?' (giữ điểm phần nhóm cũ, sửa nếu cần)':''))}
function addOne(){const c=cls(),mssv=$('#hd_nMssv').value.trim(),name=$('#hd_nName').value.trim().replace(/\s+/g,' ');let g=$('#hd_nGroup').value.trim();
  if(!name){toast('Nhập họ tên sinh viên');$('#hd_nName').focus();return}
  if(mssv&&c.students.some(s=>s.mssv===mssv)){toast('MSSV '+mssv+' đã có trong lớp');$('#hd_nMssv').select();return}
  if(/^\d{1,2}[a-z]?$/i.test(g))g='Nhóm '+g;
  const mate=g&&c.students.find(s=>s.group&&s.group.trim()===g);const ns={id:uid(),mssv,name,group:g};
  if(mate)rubricAsms(c).forEach(A=>{if(A.sdate&&A.sdate[mate.id])A.sdate[ns.id]=A.sdate[mate.id]});c.students.push(ns);UI.lastG=g;save();rClass();
  const f=$('#hd_nMssv');if(f)f.focus();const box=f&&f.closest('.box').querySelector('.tw');if(box)box.scrollTop=box.scrollHeight;
  toast('Đã thêm '+name+(g?' · '+g:''))}
$('#hd_main').addEventListener('keydown',e=>{if(UI.tab==='class'&&e.key==='Enter'&&['hd_nMssv','hd_nName','hd_nGroup'].includes(e.target.id)){e.preventDefault();if(e.target.id==='hd_nMssv'&&!$('#hd_nName').value.trim()){$('#hd_nName').focus();return}addOne()}});
async function rosterTemplate(c){
  const X=await loadXLSX();const has=c.students.length;
  const head=['STT','MSSV','Họ tên','Nhóm'];
  const nos=classStt(c.students),rows=has?c.students.map((s,i)=>[nos[i],s.mssv||'',s.name,s.group||'']):[];
  const N=Math.max(rows.length+40,80);
  const ws=X.utils.aoa_to_sheet([head,...rows]);
  for(let r=1;r<=N;r++)[1,3].forEach(cc=>{const a=X.utils.encode_cell({r,c:cc});if(!ws[a])ws[a]={t:'s',v:''};ws[a].z='@';if(ws[a].t!=='s'){ws[a]={t:'s',v:String(ws[a].v),z:'@'}}});
  ws['!ref']=X.utils.encode_range({s:{r:0,c:0},e:{r:N,c:3}});
  ws['!cols']=[{wch:5},{wch:13},{wch:30},{wch:10}];ws['!autofilter']={ref:'A1:D1'};
  const guide=[['HƯỚNG DẪN ĐIỀN DANH SÁCH — '+(c.name||'')+(c.course?' · '+c.course:'')],[],
    ['Cột','Bắt buộc','Cách điền'],
    ['MSSV','Nên có','Mã số sinh viên (cột đã để dạng chữ, giữ nguyên số 0 ở đầu).'],
    ['Họ tên','Có','Họ và tên đầy đủ. Dòng không có họ tên sẽ bị bỏ qua.'],
    ['Nhóm','Không','Ghi 1, 2, 3… hoặc “Nhóm 1”. Để trống cả cột = chấm cá nhân (web cho chia nhóm tự động khi nhập).'],
    [],['Ngày thuyết trình và đề tài chọn/nhập trực tiếp trên web sau khi nhập danh sách (cột “Ngày TT” ở Lớp & cột điểm, ô Đề tài khi chấm).'],[],
    ['Nhập vào web: WorkStation → Phòng Hội Đồng → Lớp & cột điểm → “Chọn file đã điền” → Phân tích → Thêm vào lớp / Thay cả danh sách.']];
  const wg=X.utils.aoa_to_sheet(guide);wg['!cols']=[{wch:20},{wch:10},{wch:90}];
  const wb=X.utils.book_new();X.utils.book_append_sheet(wb,ws,'Danh sách');X.utils.book_append_sheet(wb,wg,'Hướng dẫn');
  X.writeFile(wb,`Danh sach ${String(c.name||'lop').replace(/[\\/:*?"<>|]/g,'-')}.xlsx`);toast(has?'Đã tải danh sách lớp dạng file mẫu':'Đã tải file Excel mẫu');
}
async function loadXLSX(){const m=await import('xlsx');return m.utils?m:(m.default||m)}
$('#hd_main').addEventListener('change',async e=>{
  if(UI.tab==='class'&&(e.target.dataset.kf==='school'||e.target.dataset.kf==='term')){const c=cls();c[e.target.dataset.kf]=e.target.value.trim();if(UI.fs&&!(UI.fs===NOSCH?!schOf(c):schOf(c)===UI.fs))UI.fs=schOf(c)||NOSCH;if(UI.ft&&!(UI.ft===NOTERM?!termOf(c):termOf(c)===UI.ft))UI.ft=termOf(c)||NOTERM;saveFilter();save();clearTimeout(UI.kfT);UI.kfT=setTimeout(()=>{if(UI.tab==='class')rClass()},0);return}
  if(UI.tab==='class'&&e.target.id==='hd_pFile'){const f=e.target.files[0];if(!f)return;try{const X=await loadXLSX();const wb=X.read(await f.arrayBuffer());const nm=wb.SheetNames.find(n=>/danh s|list/i.test(n))||wb.SheetNames[0];const aoa=X.utils.sheet_to_json(wb.Sheets[nm],{header:1,raw:true,defval:''});
    const hi=aoa.findIndex(r=>r.some(v=>/mssv|họ.*tên|ho.*ten/i.test(String(v))));const body=hi>0?aoa.slice(hi):aoa;const di=(body[0]||[]).findIndex(v=>/ngày|ngay|date|buổi/i.test(String(v)));
    const raw=body.map((r,ri)=>r.map((v,ci)=>{if(ri&&ci===di&&typeof v==='number'&&v>20000){const q=new Date(Date.UTC(1899,11,30)+Math.round(v)*864e5);return `${pad2(q.getUTCDate())}/${pad2(q.getUTCMonth()+1)}/${q.getUTCFullYear()}`}return String(v).replace(/[\t\r\n]+/g,' ').trim()}).join('\t')).filter(l=>l.replace(/\t/g,'').trim()).join('\n');
    UI.parsed=parseRoster(raw);$('#hd_paste').value=raw;pPreview();e.target.value=''}catch(err){toast(err.message)}}
  if(UI.tab==='class'&&e.target.dataset.dadd){const d=e.target.value;if(!d)return;const c=cls(),A=c.asm.find(x=>x.id===e.target.dataset.dadd);if(!A)return;if(A.dates.includes(d)){toast('Ngày '+dmy(d)+' đã có');return}A.dates.push(d);syncDates(c);save();rClass();toast(`${A.short}: thêm ngày ${dShort(d)} — gán nhóm ở cột “Ngày ${A.short}” của danh sách`)}
  if(UI.tab==='class'&&e.target.dataset.sdate){const c=cls(),A=c.asm.find(x=>x.id===e.target.dataset.sdate),s=c.students.find(x=>x.id===e.target.closest('[data-sid]').dataset.sid);setGroupDate(c,A,s,e.target.value);save();rClass();return}
  if(e.target.dataset.move){const c=cls(),s=c.students.find(x=>x.id===e.target.dataset.move);const v=e.target.value;e.target.value='';if(v)moveStudents(c,[s],v)}
  if(UI.tab==='class'&&e.target.dataset.af==='tpl'){const c=cls(),A=c.asm[+e.target.closest('[data-ai]').dataset.ai],to=e.target.value,was=A.tpl;
    const n0=markedIn(c,A);A.tpl=to;const n1=markedIn(c,A);
    if(n0>n1){A.tpl=was;UI.tplAsk={cid:c.id,aid:A.id,to,n0,n1};rClass();return}
    UI.tplAsk=null;save();rClass();toast('Đã đổi mẫu phiếu cho '+(A.short||A.name)+(n1>n0?` · hiện lại điểm của ${n1} bạn`:''))}
});
$('#hd_main').addEventListener('input',e=>{
  if(UI.tab!=='class')return;const c=cls();
  const kf=e.target.dataset.kf;if(kf&&kf!=='tpl'){c[kf]=e.target.value;save();if(kf==='name'){const ch=host.querySelector(`.cchip[data-cid="${c.id}"]`);if(ch)ch.firstChild.textContent=c.name}}
  const af=e.target.dataset.af;if(af&&af!=='tpl'){const A=c.asm[+e.target.closest('[data-ai]').dataset.ai];A[af]=af==='weight'?Math.max(0,Math.min(100,Math.round(num(e.target.value)||0))):e.target.value;save();wSum()}
  const sf=e.target.dataset.sf;if(sf){const s=c.students.find(x=>x.id===e.target.closest('[data-sid]').dataset.sid);
    if(sf==='stt'){const k=parseInt(e.target.value,10);if(!(k>0&&k<1000))return;freezeStt(c.students);s.stt=k;const dup=c.students.find(x=>x!==s&&x.stt===k);e.target.style.color=dup?'var(--warn)':'';if(dup)toast(`STT ${k} đang trùng với ${dup.name}`);save();return}
    s[sf]=e.target.value;save()}
});
$('#hd_main').addEventListener('click',e=>{
  if(UI.tab!=='class')return;const c=cls();
  if(e.target.id==='hd_kNew'){const k=Object.assign(blankClass(),{lecturer:c.lecturer,school:UI.fs&&UI.fs!==NOSCH?UI.fs:(c.school||''),term:UI.ft&&UI.ft!==NOTERM?UI.ft:(c.term||'')});S.classes.push(k);UI.cid=k.id;UI.parsed=null;save();rClass();return}
  if(e.target.id==='hd_aAdd'){c.asm.push(newAsm('Cột điểm mới','',0,'manual'));save();rClass();return}
  const ar=e.target.closest('[data-ai]');
  if(ar&&e.target.closest('[data-at]')){c.asm[+ar.dataset.ai].type=e.target.closest('[data-at]').dataset.at;save();rClass();return}
  const ta=e.target.closest('[data-tplask]');if(ta){const q=UI.tplAsk;UI.tplAsk=null;const A=q&&q.cid===c.id&&c.asm.find(x=>x.id===q.aid);if(A&&ta.dataset.tplask==='yes'){A.tpl=q.to;save();toast('Đã đổi phiếu. Điểm cũ được sao lưu, đổi lại phiếu cũ là hiện ra.')}rClass();return}
  const tb=e.target.closest('[data-tplback]');if(tb){const [aid,tid]=tb.dataset.tplback.split('|'),A=c.asm.find(x=>x.id===aid);if(A&&S.templates.some(t=>t.id===tid)){A.tpl=tid;save();rClass();toast(`Đã gắn lại phiếu cho ${A.short||A.name} · hiện lại điểm của ${markedIn(c,A)} bạn`)}return}
  if(ar&&e.target.closest('[data-adel]')){const dA=c.asm[+ar.dataset.ai];if(anyMarks(dA)&&!confirmDel(e.target.closest('[data-adel]'),'Có điểm, xoá?'))return;c.asm.splice(+ar.dataset.ai,1);save();rClass();return}
  if(e.target.id==='hd_kDup'){const d=todayISO();const k={id:uid(),name:c.name+' (bản sao)',course:c.course,school:c.school||'',term:c.term||'',lecturer:c.lecturer,date:d,students:[],asm:c.asm.map(A=>newAsm(A.name,A.short,A.weight,A.type,A.tpl))};
    S.classes.push(k);UI.cid=k.id;UI.parsed=null;UI.day='auto';UI.lastG='';save();rClass();const ni=host.querySelector('[data-kf=name]');if(ni){ni.focus();ni.select()}toast('Đã nhân đôi: giữ '+k.asm.length+' cột điểm & mẫu phiếu, danh sách và ngày để trống — đổi tên lớp mới');return}
  if(e.target.id==='hd_kDel'){if(!confirmDel(e.target,'Bấm lần nữa để xoá lớp '+c.name))return;S.classes=S.classes.filter(x=>x!==c);removeDoc('c',c.id);UI.cid=(fClasses()[0]||S.classes[0]).id;save();rClass();return}
  if(e.target.id==='hd_pParse'){UI.parsed=parseRoster($('#hd_paste').value);pPreview();return}
  if(e.target.id==='hd_nAdd'){addOne();return}
  if(e.target.id==='hd_pTpl'){rosterTemplate(c).catch(err=>toast(err.message));return}
  const dd=e.target.closest('[data-ddel]');if(dd){const [aid,d]=dd.dataset.ddel.split('|');const A=c.asm.find(x=>x.id===aid);if(!A||A.dates.length<2)return;if(!confirmDel(dd,'Bỏ?'))return;let n=0;Object.keys(A.sdate).forEach(k=>{if(A.sdate[k]===d){delete A.sdate[k];n++}});A.dates=A.dates.filter(x=>x!==d);syncDates(c);save();rClass();toast(`${A.short}: bỏ ngày ${dmy(d)}`+(n?' · '+n+' bạn chuyển về '+dShort(A.dates[0]):''));return}
  if(e.target.closest('[data-sdel]')){const id=e.target.closest('[data-sid]').dataset.sid;if(c.asm.some(A=>A.scores[id]!=null||(A.is[id]&&Object.keys(A.is[id]).length))&&!confirmDel(e.target.closest('[data-sdel]'),'Có điểm, xoá?'))return;freezeStt(c.students);c.students=c.students.filter(s=>s.id!==id);save();rClass();return}
  const imp=e.target.closest('[data-imp]');if(imp&&UI.parsed){
    if(imp.dataset.imp==='replace'&&c.asm.some(anyMarks)&&!confirmDel(imp,'Điểm của lớp sẽ bị xoá — bấm lần nữa'))return;
    let rows=UI.parsed.rows.map(s=>Object.assign({id:uid(),mssv:s.mssv,name:s.name,group:s.group},s.stt?{stt:s.stt}:{}));const pdates=UI.parsed.rows.map(s=>s.date||'');const tops=UI.parsed.rows.map(s=>s.topic||'');
    const gm=host.querySelector('input[name=gm]:checked');
    if(gm&&gm.value!=='none'){const n=Math.max(1,parseInt($('#hd_gN').value)||1);let order=rows.map((_,i)=>i);if(gm.value==='rnd')order.sort(()=>Math.random()-.5);const per=Math.ceil(rows.length/n);order.forEach((ri,k)=>rows[ri].group='Nhóm '+(Math.floor(k/per)+1))}
    if(imp.dataset.imp==='replace'){const old=new Map(c.students.filter(s=>s.mssv).map(s=>[String(s.mssv).replace(/\s+/g,'').toUpperCase(),s.id]));rows.forEach(s=>{const k=String(s.mssv||'').replace(/\s+/g,'').toUpperCase();if(old.has(k)){s.id=old.get(k);old.delete(k)}});/* v146: cùng MSSV thì giữ id để điểm danh không bị mất */c.students=rows;c.asm=c.asm.map(A=>Object.assign(newAsm(A.name,A.short,A.weight,A.type,A.tpl),{id:A.id,dates:(A.dates||[]).slice()}))}else{if(c.students.length){freezeStt(c.students);const used=new Set(c.students.map(s=>s.stt));if(rows.some(s=>s.stt&&used.has(s.stt)))rows.forEach(s=>{delete s.stt})}c.students=c.students.concat(rows)}
    const A0=rubricAsms(c)[0];if(A0){rows.forEach((s,i)=>{if(pdates[i])setGroupDate(c,A0,s,pdates[i])})}
    rows.forEach((s,i)=>{const tp=tops[i].trim();if(!tp)return;const k=gkey(s);rubricAsms(c).forEach(A=>{if(!A.topic[k])A.topic[k]=tp})});
    syncDates(c);UI.parsed=null;UI.day='auto';save();rClass();toast('Đã nhập '+rows.length+' sinh viên');
  }
});

/* ---------- 3. CHẤM ĐIỂM ---------- */
function noRubric(){$('#hd_main').innerHTML=`<div class="panel">${classChips()}<div class="box"><p>Lớp này chưa có cột điểm nào chấm bằng phiếu thuyết trình.</p><button class="btn sm" data-tab-go="class">Thêm cột điểm</button></div></div>`}
function asmChips(){const c=cls(),rs=rubricAsms(c);return rs.length?`<div class="cls-chips asmc"><span class="hint">Cột điểm:</span>${rs.map(a=>`<button class="cchip${a.id===UI.aid?' on':''}" data-asel="${a.id}">${esc(a.short||a.name)} · ${a.weight}%<small>${esc(tplOf(a).name)}</small></button>`).join('')}</div>`:''}
host.addEventListener('click',e=>{const b=e.target.closest('[data-asel]');if(b){UI.aid=b.dataset.asel;UI.gk=null;UI.day='auto';render()}});
function bwBox(r){const b=r.bw;return `<div class="bwbox${b.ok?'':' wait'}"><b>Không thuyết trình ở cột này</b> — điểm thuyết trình lấy từ <b>${esc(b.short)}</b>${b.ok?`: ${fmt(b.pI)}/${fmt(b.iT)}${b.lang?' ('+esc(b.lang)+')':''}${b.iT!==r.iT||fmt(b.pI)!==fmt(r.pI)?` → <b>${fmt(r.pI)}/${fmt(r.iT)}</b> ở đây`:''}.`:`. ${esc(b.short)} chưa chấm đủ phần thuyết trình của bạn này (${b.iF}/${b.iN}) — chấm xong sẽ tự cập nhật.`}<small>Điểm nội dung nhóm vẫn tính bình thường. Điểm đã gõ trước đó (nếu có) vẫn giữ, chọn lại “Có thuyết trình” để dùng.</small></div>`}
function rGrade(){
  if(!ctx()){noRubric();return}
  const c=ctx(),t=tplOf(c);
  if(!groups(c).length){$('#hd_main').innerHTML=`<div class="panel">${classChips()}<div class="box"><p>Lớp này chưa có danh sách. <button class="btn sm" data-tab-go="class">Nhập danh sách</button></p></div></div>`;return}
  const gs=dayGroups(c),day=curDay(c),multi=c.dates.length>1;
  if(!gs.length){$('#hd_main').innerHTML=`<div class="panel"><div class="ph"><div><h2>Chấm thuyết trình · ${esc(c.name)}</h2></div>${classChips()}</div>${asmChips()}${dayChips(c)}<div class="box"><p>Chưa có nhóm nào thuyết trình ngày ${esc(dmy(day))}. Gán ngày ở cột “Ngày TT” của bước <button class="btn sm" data-tab-go="class">Lớp & cột điểm</button></p></div></div>`;return}
  const dayS=gs.flatMap(x=>x.members);const gl0=groups(c).filter(x=>!x.solo).map(x=>x.label);
  if(!gs.find(g=>g.key===UI.gk))UI.gk=gs[0].key;
  const g=gs.find(x=>x.key===UI.gk),gi=gs.indexOf(g);
  const gCr=t.criteria.filter(x=>x.scope==='group'),iCr=t.criteria.filter(x=>x.scope==='indiv');
  const mixed=!!(gCr.length&&iCr.length),W=Math.min(100,Math.max(0,+t.wG||0)),P=isPts(t),LG=P&&t.langOn&&iCr.length;
  const doneN=dayS.filter(s=>result(c,s).done).length;const BO=bwOpts(c);
  const crRow=(cr,v,attrs)=>`<div class="crit"><div class="nm"><b>${esc(cr.name)}</b>${cr.desc?`<small>${esc(cr.desc)}</small>`:''}</div>
    <div class="score-in"><input ${attrs} data-cr="${cr.id}" inputmode="decimal" value="${v==null?'':fmt(v)}" placeholder="–" aria-label="${esc(cr.name)}"${v!=null&&v>cr.max?' class="over"':''}><span>/ ${fmt(cr.max)}</span></div>
    <div class="lv">${levelsOf(cr.max).map(([n,lv])=>`<button data-lv="${lv}" class="${v===lv?'on':''}" tabindex="-1">${n} ${fmt(lv)}</button>`).join('')}</div></div>`;
  const hRow=(h,cs)=>`<div class="crhead lv${h.lv===2?2:1}"><b>${esc(h.name||'(chưa đặt tên)')}</b><small>tối đa ${fmt(sumMax(cs))}</small></div>`;
  const qc=tgt=>t.quick.length?`<div class="qc">${t.quick.map(q=>`<button data-qc="${esc(q)}" data-qt="${tgt}" tabindex="-1">+ ${esc(q)}</button>`).join('')}</div>`:'';
  $('#hd_main').innerHTML=`<div class="panel">
  <div class="ph"><div><h2>Chấm thuyết trình · ${esc(c.name)}</h2><p><b>${esc(c.asmName)}</b> (${c.asmW}%) · ${esc(t.name)}${day!=='all'?' · <b>'+esc(dShort(day))+'</b>':''}. Gõ điểm hoặc bấm mức; Enter để sang ô kế tiếp. Điểm tự lưu.</p></div>${classChips()}</div>${asmChips()}${dayChips(c)}
  <select class="in side-sel" id="hd_gSel">${gs.map(x=>`<option value="${esc(x.key)}"${x.key===g.key?' selected':''}>${esc(x.label)}${x.solo?'':' ('+x.members.length+' bạn)'}</option>`).join('')}</select>
  <div class="gwrap">
    <aside class="box side"><div class="hint">Đã chấm đủ <b style="color:var(--fg)" id="hd_pTxt">${doneN}/${dayS.length}</b> bạn${day!=='all'?' · '+esc(dShort(day)):''}</div><div class="prog"><i id="hd_pBar" style="width:${100*doneN/dayS.length}%"></i></div>
      ${gs.map((x,xi)=>`${multi&&day==='all'&&(!xi||gDate(c,gs[xi-1])!==gDate(c,x))?`<div class="dsep">${esc(dShort(gDate(c,x)))}</div>`:''}<button class="gitem${x.key===g.key?' on':''}" data-gk="${esc(x.key)}"><span class="t">${esc(x.label)}<span class="dot ${gState(c,x)}" data-gdot="${esc(x.key)}"></span></span><span class="m">${x.solo?esc(x.members[0].mssv):x.members.map(s=>esc(s.name.split(' ').pop())).join(', ')}</span></button>`).join('')}
    </aside>
    <section style="display:grid;gap:16px;min-width:0">
      <div class="ghead"><div><h2>${esc(g.label)}</h2><span class="hint">${g.solo?esc(g.members[0].mssv):g.members.length+' thành viên'}</span></div>
        <div class="gmeta">${multi?`<select class="in" data-gday title="Ngày thuyết trình của ${g.solo?'bạn':'nhóm'} này">${c.dates.map(d=>`<option value="${d}"${gDate(c,g)===d?' selected':''}>${esc(dShort(d))}</option>`).join('')}</select>`:''}<input class="in" data-topic placeholder="Đề tài thuyết trình" value="${esc(c.topic[g.key]||'')}">${LG&&!g.solo?`<span class="seg lang" title="Đặt ngôn ngữ cho cả nhóm">${t.langs.map(l=>`<button type="button" data-lgall="${l.k}">Cả nhóm ${l.k}</button>`).join('')}</span>`:''}</div></div>
      ${gCr.length?`<div class="box"><h3><span><span class="pill g">Nhóm${P?' · tối đa '+fmt(t.gMax)+'đ':mixed?' · '+W+'%':''}</span> &nbsp;Nội dung — chấm chung cho cả nhóm</span><small>tối đa ${fmt(r2(gCr.reduce((a,x)=>a+x.max,0)))}đ → ${P?fmt(t.gMax)+'đ':'thang '+fmt(t.scale)}</small></h3>
        ${withHeads(t,gCr,cr=>crRow(cr,(c.gs[g.key]||{})[cr.id],'data-gs'),hRow)}
        <label class="lab" style="margin-top:10px">Nhận xét chung cho ${g.solo?'bài':'nhóm'}<textarea class="in" data-gc rows="2">${esc(c.gc[g.key]||'')}</textarea></label>${qc('g')}
        ${t.useContrib&&!g.solo?`<div class="ctbox"><h4>% đóng góp của từng thành viên <small>nhân vào điểm nhóm · mặc định 100%</small></h4>
          ${g.members.map(s=>{const r=result(c,s);return `<div class="ctrow" data-ctsid="${s.id}"><span class="nm">${esc(s.name)}</span>
            <span class="score-in"><input data-ct inputmode="numeric" value="${c.ct&&c.ct[s.id]!=null?c.ct[s.id]:''}" placeholder="100"><span>%</span></span>
            <span class="lv">${[100,90,80,70,50].map(v=>`<button data-ctv="${v}" class="${r.ct===v?'on':''}" tabindex="-1">${v}</button>`).join('')}</span>
            <span class="ctout">Nhóm nhận <b data-ctout>${fmt(r.gAdj)}</b></span></div>`}).join('')}</div>`:''}
      </div>`:''}
      <div class="members">${g.members.map(s=>{const r=result(c,s);return `<div class="mcard" data-sid="${s.id}">
        <header><div><b>${esc(s.name)}</b><small>${esc(s.mssv)}</small>${moveSel(s,gl0)}</div><div class="tot"><b data-tot>${fmt(r.conv)}</b><small>/ <span data-mx>${fmt(r.max)}</span> <span data-st>${r.done?'✓':r.filled+'/'+r.need}</span></small></div></header>
        <div class="breakdown" data-bd>${bdText(r)}</div>
        ${iCr.length?`<div style="display:flex;gap:6px;align-items:center;margin:4px 0 2px;flex-wrap:wrap"><span class="pill p">Cá nhân${P?' · tối đa <span data-imx>'+fmt(r.iT)+'</span>đ':mixed?' · '+(100-W)+'%':''}</span><span class="hint">Thuyết trình</span>${BO.length?`<select class="in bwsel${r.bw?' on':''}" data-bw title="Bạn này không thuyết trình ở ${esc(c.asmName)}? Lấy điểm thuyết trình từ cột khác"><option value="">Có thuyết trình</option>${BO.map(a=>`<option value="${a.id}"${r.bw&&r.bw.aid===a.id?' selected':''}>Vắng → lấy điểm TT ${esc(a.short||a.name)}</option>`).join('')}</select>`:''}${LG&&!r.bw?`<span class="seg lang" style="margin-left:auto">${t.langs.map(l=>`<button type="button" data-lg="${l.k}" class="${r.lang===l.k?'on':''}" title="${esc(l.name)} · tối đa ${fmt(l.max)}đ">${l.k} · ${fmt(l.max)}</button>`).join('')}</span>`:''}</div>`+(r.bw?bwBox(r):withHeads(t,iCr,cr=>crRow(cr,(c.is[s.id]||{})[cr.id],'data-is'),hRow)):''}
        <label class="lab" style="margin-top:8px">Nhận xét riêng<textarea class="in" data-sc rows="2">${esc(c.sc[s.id]||'')}</textarea></label>${qc('s')}
      </div>`}).join('')}</div>
      <div class="navrow"><button class="btn" data-gnav="-1"${gi?'':' disabled'}>← ${gi?esc(gs[gi-1].label):''}</button><button class="btn pri" data-gnav="1"${gi<gs.length-1?'':' disabled'}>${gi<gs.length-1?esc(gs[gi+1].label)+' →':'Nhóm cuối'}</button></div>
    </section>
  </div></div>`;
  lockGrade();
}
function refreshTotals(){
  const c=ctx(),t=tplOf(c);const gCr=t.criteria.some(x=>x.scope==='group');
  host.querySelectorAll('.mcard[data-sid]').forEach(card=>{const s=c.students.find(x=>x.id===card.dataset.sid);const r=result(c,s);
    card.querySelector('[data-tot]').textContent=fmt(r.conv);const mx=card.querySelector('[data-mx]');if(mx)mx.textContent=fmt(r.max);const imx=card.querySelector('[data-imx]');if(imx)imx.textContent=fmt(r.iT);card.querySelectorAll('[data-lg]').forEach(b=>b.classList.toggle('on',b.dataset.lg===r.lang));card.querySelector('[data-st]').textContent=r.done?'✓':r.filled+'/'+r.need;
    card.querySelector('[data-bd]').textContent=bdText(r)});
  host.querySelectorAll('.ctrow[data-ctsid]').forEach(row=>{const s=c.students.find(x=>x.id===row.dataset.ctsid);const r=result(c,s);row.querySelector('[data-ctout]').textContent=fmt(r.gAdj);row.querySelectorAll('[data-ctv]').forEach(b=>b.classList.toggle('on',+b.dataset.ctv===r.ct))});
  const dS=dayStudents(c),doneN=dS.filter(s=>result(c,s).done).length;const pt=$('#hd_pTxt');if(pt&&dS.length){pt.textContent=doneN+'/'+dS.length;$('#hd_pBar').style.width=(100*doneN/dS.length)+'%'}
  groups(c).forEach(g=>{const d=host.querySelector(`[data-gdot="${CSS.escape(g.key)}"]`);if(d)d.className='dot '+gState(c,g)});
}
function setScore(inp,v){
  const c=ctx(),t=tplOf(c);const cr=t.criteria.find(x=>x.id===inp.dataset.cr);
  let store;if(inp.hasAttribute('data-gs')){store=c.gs[UI.gk]||(c.gs[UI.gk]={})}else{const sid=inp.closest('[data-sid]').dataset.sid;store=c.is[sid]||(c.is[sid]={})}
  if(v==null)delete store[cr.id];else store[cr.id]=v;
  inp.classList.toggle('over',v!=null&&v>cr.max);
  inp.closest('.crit').querySelectorAll('[data-lv]').forEach(b=>b.classList.toggle('on',v!=null&&+b.dataset.lv===v));
  save();refreshTotals();
}
$('#hd_main').addEventListener('input',e=>{
  if(UI.tab!=='grade')return;const c=ctx(),el=e.target;
  if(el.dataset.cr)setScore(el,num(el.value));
  else if(el.hasAttribute('data-gc')){c.gc[UI.gk]=el.value;save()}
  else if(el.hasAttribute('data-sc')){c.sc[el.closest('[data-sid]').dataset.sid]=el.value;save()}
  else if(el.hasAttribute('data-topic')){c.topic[UI.gk]=el.value;save()}
  else if(el.hasAttribute('data-ct')){c.ct=c.ct||{};const sid=el.closest('[data-ctsid]').dataset.ctsid;let v=num(el.value);if(v==null)delete c.ct[sid];else c.ct[sid]=Math.max(0,Math.min(100,Math.round(v)));save();refreshTotals()}
});
$('#hd_main').addEventListener('focusout',e=>{if(UI.tab==='grade'&&e.target.dataset.cr){const v=num(e.target.value);e.target.value=v==null?'':fmt(v)}});
$('#hd_main').addEventListener('keydown',e=>{
  if(UI.tab!=='grade'||e.key!=='Enter'||!e.target.dataset.cr)return;e.preventDefault();
  const all=[...host.querySelectorAll('[data-cr]')];const i=all.indexOf(e.target);
  if(i<all.length-1){all[i+1].focus();all[i+1].select()}else{const b=host.querySelector('[data-gnav="1"]:not([disabled])');if(b)b.click()}
});
$('#hd_main').addEventListener('click',e=>{
  if(UI.tab!=='grade'){const go=e.target.closest('[data-tab-go]');if(go){UI.tab=go.dataset.tabGo;render()}return}
  const go=e.target.closest('[data-tab-go]');if(go){UI.tab=go.dataset.tabGo;render();return}
  const gk=e.target.closest('[data-gk]');if(gk){UI.gk=gk.dataset.gk;rGrade();toTop();return}
  const lv=e.target.closest('[data-lv]');if(lv){const inp=lv.closest('.crit').querySelector('[data-cr]');const v=+lv.dataset.lv;inp.value=fmt(v);setScore(inp,v);return}
  const lg=e.target.closest('[data-lg]');if(lg){const c=ctx();const sid=lg.closest('[data-sid]').dataset.sid;c.lang[sid]=lg.dataset.lg;save();refreshTotals();return}
  const la=e.target.closest('[data-lgall]');if(la){const c=ctx(),g=groups(c).find(x=>x.key===UI.gk);if(g){g.members.forEach(s=>c.lang[s.id]=la.dataset.lgall);save();refreshTotals();toast(g.label+' → '+la.dataset.lgall)}return}
  const cv=e.target.closest('[data-ctv]');if(cv){const row=cv.closest('[data-ctsid]');const c=ctx();c.ct=c.ct||{};const v=+cv.dataset.ctv;if(v===100)delete c.ct[row.dataset.ctsid];else c.ct[row.dataset.ctsid]=v;row.querySelector('[data-ct]').value=v===100?'':v;save();refreshTotals();return}
  const q=e.target.closest('[data-qc]');if(q){const box=q.closest('.box,.mcard');const ta=box.querySelector(q.dataset.qt==='g'?'[data-gc]':'[data-sc]');const cur=ta.value.trim();ta.value=cur?(/[.!?]$/.test(cur)?cur+' ':cur+'. ')+q.dataset.qc:q.dataset.qc;ta.dispatchEvent(new Event('input',{bubbles:true}));return}
  const nv=e.target.closest('[data-gnav]');if(nv&&!nv.disabled){const gs=dayGroups(ctx());const i=gs.findIndex(g=>g.key===UI.gk)+(+nv.dataset.gnav);if(gs[i]){UI.gk=gs[i].key;rGrade();toTop();const f=host.querySelector('[data-cr]');if(f)f.focus({preventScroll:true})}}
});
$('#hd_main').addEventListener('change',e=>{if(UI.tab==='grade'&&e.target.id==='hd_gSel'){UI.gk=e.target.value;rGrade()}
  if(UI.tab==='grade'&&e.target.hasAttribute('data-bw')){const c=ctx(),sid=e.target.closest('[data-sid]').dataset.sid,v=e.target.value,s=c.students.find(x=>x.id===sid);if(v)c.bw[sid]=v;else delete c.bw[sid];save();const y=opts.scroller?opts.scroller.scrollTop:0;rGrade();if(opts.scroller)opts.scroller.scrollTop=y;const r=result(c,s);toast(r.bw?`${s.name.split(' ').pop()}: thuyết trình lấy từ ${r.bw.short}${r.bw.ok?' → '+fmt(r.pI)+'/'+fmt(r.iT):' (chưa chấm)'}`:`${s.name.split(' ').pop()}: chấm thuyết trình bình thường`)}
  if(UI.tab==='grade'&&e.target.hasAttribute('data-gday')){const c=ctx(),g=groups(c).find(x=>x.key===UI.gk);if(!g)return;const d=e.target.value;g.members.forEach(s=>c.sdate[s.id]=d);if(UI.day!=='all')UI.day=d;save();rGrade();toast(`${g.label} → ${dShort(d)}`)}});

/* ---------- 4. PHIẾU & BẢNG ĐIỂM ---------- */
function sheetHTML(c,s){
  const t=tplOf(c),r=result(c,s),k=gkey(s),grp=s.group&&s.group.trim(),sc=fmt(t.scale);
  const d=dmy(grp?gDate(c,groups(c).find(x=>x.key===k)||{members:[s]}):stDate(c,s));let n=0;
  const G=t.criteria.filter(x=>x.scope==='group'),I=t.criteria.filter(x=>x.scope==='indiv');
  const hsum=cs=>{const vs=cs.map(cr=>val(c,cr,s)).filter(v=>v!=null);return vs.length?fmt(r2(vs.reduce((a,b)=>a+b,0))):''};
  const rows=list=>withHeads(t,list,cr=>{const v=val(c,cr,s);return `<tr${headMap(t).get(cr.id)&&headMap(t).get(cr.id).h1?' class="inh"':''}><td class="c">${++n}</td><td><b>${esc(cr.name)}</b>${cr.desc?`<small>${esc(cr.desc)}</small>`:''}</td><td class="c">${fmt(cr.max)}</td><td class="c"><b>${v==null?'':fmt(v)}</b></td></tr>`},(h,cs)=>`<tr class="hrow lv${h.lv===2?2:1}"><td></td><td>${esc(h.name)}</td><td class="c">${fmt(sumMax(cs))}</td><td class="c">${hsum(cs)}</td></tr>`);
  const sec=(lbl)=>`<tr><td colspan="4" class="sec">${lbl}</td></tr>`;
  const sub=(lbl,a,m,p,T)=>`<tr class="subt"><td colspan="2" class="r">${lbl}</td><td class="c">${fmt(m)}</td><td class="c">${r.filled?fmt(a):''}${m!==T&&r.filled?` <small>→ ${fmt(p)}/${fmt(T)}</small>`:''}</td></tr>`;
  let body='';
  if(G.length)body+=(r.mixed?sec(r.pts?`A. NỘI DUNG — điểm nhóm (tối đa ${fmt(r.gT)}đ)`:`A. NỘI DUNG — điểm nhóm (${r.wg}%)`):'')+rows(G)+sub('Điểm nhóm',r.gs,r.gm,r.pG,r.gT)+(r.useCt?`<tr class="subt"><td colspan="2" class="r">Mức đóng góp của thành viên: <b>${r.ct}%</b> → điểm nhóm cá nhân nhận</td><td class="c">${fmt(r.gT)}</td><td class="c">${r.filled?fmt(r.gAdj):''}</td></tr>`:'');
  if(I.length&&r.bw)body+=(r.mixed?sec(r.pts?`B. THUYẾT TRÌNH — điểm cá nhân (tối đa ${fmt(r.iT)}đ${r.lang?' · '+(r.lang==='TA'?'tiếng Anh':r.lang==='TV'?'tiếng Việt':r.lang):''})`:`B. THUYẾT TRÌNH — điểm cá nhân (${100-r.wg}%)`):'')+`<tr class="subt"><td colspan="2" class="r" style="text-align:left">Không thuyết trình ở ${esc(c.asmName||'cột này')} — lấy điểm thuyết trình từ <b style="display:inline">${esc(r.bw.name)}</b>${r.bw.ok?` (${fmt(r.bw.pI)}/${fmt(r.bw.iT)}${r.bw.lang?' '+esc(r.bw.lang):''})`:' (chưa chấm)'}</td><td class="c">${fmt(r.iT)}</td><td class="c">${r.bw.ok?fmt(r.pI):''}</td></tr>`;
  else if(I.length)body+=(r.mixed?sec(r.pts?`B. THUYẾT TRÌNH — điểm cá nhân (tối đa ${fmt(r.iT)}đ${r.lang?' · '+(r.lang==='TA'?'tiếng Anh':r.lang==='TV'?'tiếng Việt':r.lang):''})`:`B. THUYẾT TRÌNH — điểm cá nhân (${100-r.wg}%)`):'')+rows(I)+sub('Điểm cá nhân',r.is,r.im,r.pI,r.iT);
  const how=r.mixed?(r.pts?`${fmt(r.useCt?r.gAdj:r.pG)} + ${fmt(r.pI)}`:`${r.wg}% × ${fmt(r.useCt?r.gAdj:r.pG)} + ${100-r.wg}% × ${fmt(r.pI)}`):'';
  return `<div class="sheet"><h1>${esc(t.title)}</h1><div class="sub">Môn: ${esc(c.course)} · Lớp: ${esc(c.name)}${c.asmName?' · '+esc(c.asmName):''}${d?' · Ngày: '+d:''}</div>
  <div class="info"><div><span>Họ tên:</span> <b>${esc(s.name)}</b></div><div><span>MSSV:</span> ${esc(s.mssv)}</div><div><span>Nhóm:</span> ${grp?esc(grp):'Cá nhân'}${r.lang?` · <span>Ngôn ngữ:</span> ${esc(r.lang)}`:''}</div><div><span>Đề tài:</span> ${esc(c.topic[k]||'')}</div></div>
  <table><thead><tr><th class="c" style="width:28px">TT</th><th>Tiêu chí</th><th class="c" style="width:56px">Tối đa</th><th class="c" style="width:92px">Điểm</th></tr></thead>
  <tbody>${body}</tbody>
  <tfoot><tr><td colspan="2" class="r">ĐIỂM TỔNG KẾT${how&&r.filled?` <small style="display:inline;font-weight:500">= ${how}</small>`:''}</td><td class="c">${fmt(r.max)}</td><td class="c big">${r.filled?fmt(r.conv):''}</td></tr></tfoot></table>
  ${G.length&&grp?`<div class="cm"><b>Nhận xét chung của nhóm</b>${esc(c.gc[k]||'')}</div>`:''}
  <div class="cm"><b>Nhận xét ${grp?'riêng':''}</b>${esc(grp?(c.sc[s.id]||''):[c.gc[k],c.sc[s.id]].filter(Boolean).join(' '))}</div>
  <div class="sign"><div><i>Ngày ..... tháng ..... năm ${(c.date||'').slice(0,4)||'......'}</i><b>Giảng viên chấm</b><div style="margin-top:4px">${esc(c.lecturer||'')}</div></div></div></div>`;
}
function rOut(){
  if(!ctx()){noRubric();return}
  const c=ctx(),t=tplOf(c),day=curDay(c),list=dayStudents(c);const rs=list.map(s=>({s,r:result(c,s)}));const done=rs.filter(x=>x.r.done);
  const avg=done.length?r2(done.reduce((a,x)=>a+x.r.conv,0)/done.length):null;const hi=done.length?Math.max(...done.map(x=>x.r.conv)):null;
  if(!list.find(s=>s.id===UI.sel))UI.sel=list[0]&&list[0].id;
  const sel=list.find(s=>s.id===UI.sel);
  const gl=dayGroups(c).filter(g=>!g.solo),hasGroups=gl.length>0;const scope=day==='all'?'cả lớp':esc(dShort(day));
  if(!hasGroups)UI.pv='s';const selG=sel&&gl.find(g=>g.key===gkey(sel));
  const H={g:t.criteria.some(x=>x.scope==='group'),i:t.criteria.some(x=>x.scope==='indiv')};H.ct=H.g&&t.useContrib;const P=isPts(t);H.lg=P&&t.langOn&&H.i;const gTh=P?fmt(t.gMax):fmt(t.scale),iTh=P?(H.lg?'TA/TV':fmt(t.iMax)):fmt(t.scale);
  $('#hd_main').innerHTML=`<div class="panel">
  <div class="ph"><div><h2>Phiếu chấm · ${esc(c.name)}${day!=='all'?' · '+esc(dShort(day)):''}</h2><p>Mỗi bạn một phiếu riêng (A4), tự điền điểm, nhận xét và ngày thuyết trình. Chọn ngày để in riêng từng buổi, hoặc xuất Excel bảng điểm cả lớp.</p></div>${classChips()}</div>${asmChips()}${dayChips(c)}
  <div class="stats"><div class="stat"><small>Sinh viên</small><b>${list.length}</b></div><div class="stat"><small>Đã chấm đủ</small><b>${done.length}<em> / ${list.length}</em></b></div><div class="stat"><small>Điểm trung bình</small><b>${fmt(avg)}</b></div><div class="stat"><small>Cao nhất</small><b>${fmt(hi)}</b></div></div>
  <div class="exp">
    <div class="ecard"><h4>Phiếu từng bạn <small>mỗi bạn 1 trang A4</small></h4><div class="acts"><button class="btn pri sm" id="hd_oPrintAll"${list.length?'':' disabled'}>In / PDF ${scope} (${list.length})</button><button class="btn sm" id="hd_oPrintDone"${done.length?'':' disabled'}>Chỉ bạn đã chấm đủ (${done.length})</button></div></div>
    ${hasGroups?`<div class="ecard"><h4>Phiếu nhóm <small>mỗi nhóm 1 trang, đủ thành viên</small></h4><div class="acts"><button class="btn pri sm" id="hd_oPrintGroups">In / PDF phiếu nhóm (${gl.length})</button><button class="btn sm" id="hd_oPrintBundle" title="Mỗi nhóm: phiếu nhóm rồi tới phiếu từng thành viên">Trọn bộ theo nhóm</button></div></div>`:''}
    <div class="ecard"><h4>Excel <small>${hasGroups?'3 sheet: bảng điểm · theo nhóm · nhập hệ thống':'2 sheet: bảng điểm · nhập hệ thống'}</small></h4><div class="acts"><button class="btn pri sm" id="hd_oXlsx">Xuất Excel</button><button class="btn sm ghost" id="hd_oCopy">Copy MSSV + điểm</button></div></div>
  </div>
  <div class="out-grid">
    <div class="tw" style="max-height:640px;overflow:auto"><table><thead><tr><th>MSSV</th><th>Họ tên</th><th>Nhóm</th>${CR(t).map(cr=>`<th class="num" title="${esc(cr.name)}">${esc(cr.name.split(' ')[0])}<br><span style="font-weight:500">/${fmt(cr.max)}</span></th>`).join('')}${H.g?'<th class="num">Nhóm<br><span style="font-weight:500">/'+gTh+'</span></th>':''}${H.ct?'<th class="num">Đóng<br>góp</th>':''}${H.lg?'<th>NN</th>':''}${H.i&&H.g?'<th class="num">Cá nhân<br><span style="font-weight:500">/'+iTh+'</span></th>':''}<th class="num">Tổng kết<br><span style="font-weight:500">/${fmt(outOf(t))}</span></th><th></th></tr></thead>
    <tbody>${rs.map(({s,r})=>`<tr data-pick="${s.id}" class="${s.id===UI.sel?'sel':''}"><td class="mono">${esc(s.mssv)}</td><td>${esc(s.name)}</td><td>${esc(s.group||'—')}</td>${CR(t).map(cr=>`<td class="num">${fmt(val(c,cr,s))}</td>`).join('')}${H.g?`<td class="num">${r.filled?fmt(r.pG):'–'}</td>`:''}${H.ct?`<td class="num"${r.ct!==100?' style="color:var(--lamp)"':''}>${r.ct}%</td>`:''}${H.lg?`<td class="mono">${esc(r.lang||'')}</td>`:''}${H.i&&H.g?`<td class="num">${r.filled?fmt(r.pI):'–'}</td>`:''}<td class="num"><b>${r.filled?fmt(r.conv):'–'}</b></td><td>${r.done?'<span class="pill ok">Đủ</span>':r.filled?'<span class="pill warn">'+r.filled+'/'+r.need+'</span>':''}${r.bw?` <span class="pill p" title="Thuyết trình lấy từ ${esc(r.bw.name)}">TT←${esc(r.bw.short)}</span>`:''}</td></tr>`).join('')}</tbody></table></div>
    <div class="paperview">${hasGroups?`<div class="pvseg"><button class="${UI.pv!=='g'?'on':''}" data-pv="s">Phiếu cá nhân</button><button class="${UI.pv==='g'?'on':''}" data-pv="g">Phiếu ${selG?esc(selG.label):'nhóm'}</button></div>`:''}${sel?(UI.pv==='g'&&selG?groupSheetHTML(c,selG):sheetHTML(c,sel)):''}<div class="acts" style="margin-top:10px;justify-content:center"><button class="btn sm" id="hd_oPrintOne" style="background:#fff;color:#16161a;border-color:#bbb">In ${UI.pv==='g'&&selG?'phiếu '+esc(selG.label):'phiếu của '+(sel?esc(sel.name.split(' ').pop()):'')}</button><button class="btn sm" id="hd_oEdit" style="background:#fff;color:#16161a;border-color:#bbb">Sửa điểm</button></div></div>
  </div></div>`;
}
function printHTML(h){if(HX.busy){toast('Đang xuất hồ sơ đầy đủ, chờ xong rồi in.');return}let el=document.getElementById('hd-print');if(!el){el=document.createElement('div');el.id='hd-print';document.body.appendChild(el)}el.innerHTML=h;document.body.classList.add('hd-printing');
  const done=()=>{document.body.classList.remove('hd-printing');window.removeEventListener('afterprint',done)};window.addEventListener('afterprint',done);setTimeout(()=>{window.print();setTimeout(done,1500)},80)}
function printSheets(list){const c=ctx();printHTML(list.map(s=>sheetHTML(c,s)).join(''))}
function groupSheetHTML(c,g){
  const t=tplOf(c),k=g.key,sc=fmt(t.scale),d=dmy(gDate(c,g));
  const G=t.criteria.filter(x=>x.scope==='group'),I=t.criteria.filter(x=>x.scope==='indiv');
  const s0=g.members[0],r0=result(c,s0),mixed=r0.mixed,useCt=r0.useCt;
  const rs=g.members.map(s=>({s,r:result(c,s)}));const fin=rs.filter(x=>x.r.filled);
  const avg=fin.length?r2(fin.reduce((a,x)=>a+x.r.conv,0)/fin.length):null;
  return `<div class="sheet"><h1>${esc(t.title.replace(/CÁ NHÂN/i,'NHÓM'))}</h1><div class="sub">Môn: ${esc(c.course)} · Lớp: ${esc(c.name)}${c.asmName?' · '+esc(c.asmName):''}${d?' · Ngày: '+d:''}</div>
  <div class="info"><div><span>Nhóm:</span> <b>${esc(g.label)}</b> · ${g.members.length} thành viên</div><div><span>Đề tài:</span> ${esc(c.topic[k]||'')}</div></div>
  ${G.length?`<table><thead><tr><th colspan="2">${mixed?(r0.pts?`A. NỘI DUNG — điểm nhóm (tối đa ${fmt(r0.gT)}đ)`:`A. NỘI DUNG — điểm nhóm (${r0.wg}%)`):'Điểm nhóm'}</th><th class="c" style="width:56px">Tối đa</th><th class="c" style="width:70px">Điểm</th></tr></thead><tbody>
    ${(()=>{let i=0;const gv=cr=>(c.gs[k]||{})[cr.id];return withHeads(t,G,cr=>{const v=gv(cr);return `<tr><td class="c" style="width:28px">${++i}</td><td><b>${esc(cr.name)}</b>${cr.desc?`<small>${esc(cr.desc)}</small>`:''}</td><td class="c">${fmt(cr.max)}</td><td class="c"><b>${v==null?'':fmt(v)}</b></td></tr>`},(h,cs)=>{const vs=cs.map(gv).filter(v=>v!=null);return `<tr class="hrow lv${h.lv===2?2:1}"><td></td><td>${esc(h.name)}</td><td class="c">${fmt(sumMax(cs))}</td><td class="c">${vs.length?fmt(r2(vs.reduce((a,b)=>a+b,0))):''}</td></tr>`})})()}
    </tbody><tfoot><tr><td colspan="2" class="r">Điểm nhóm</td><td class="c">${fmt(r0.gm)}</td><td class="c">${fmt(r0.gs)}${r0.gm!==r0.gT?` <small style="display:inline">→ ${fmt(r0.pG)}/${fmt(r0.gT)}</small>`:''}</td></tr></tfoot></table>`:''}
  <table class="mt" style="margin-top:10px"><thead><tr><th class="c" style="width:26px">TT</th><th>Họ tên</th><th>MSSV</th>${r0.lang?'<th class="c">NN</th>':''}${useCt?'<th class="c">Đóng góp</th><th class="c">Nhóm nhận</th>':''}${I.map(cr=>`<th class="c" title="${esc(cr.name)}">${esc(cr.name)}<br><span style="font-weight:500">/${fmt(cr.max)}</span></th>`).join('')}${I.length&&G.length?`<th class="c">Cá nhân<br><span style="font-weight:500">/${r0.pts?(r0.lang?'tối đa':fmt(r0.iT)):sc}</span></th>`:''}<th class="c">Tổng kết<br><span style="font-weight:500">/${fmt(outOf(t))}</span></th></tr></thead>
  <tbody>${rs.map(({s,r},i)=>`<tr><td class="c">${i+1}</td><td><b>${esc(s.name)}</b>${r.bw?`<small>TT lấy từ ${esc(r.bw.short)}</small>`:''}</td><td>${esc(s.mssv)}</td>${r0.lang?`<td class="c">${esc(r.lang||'')}</td>`:''}${useCt?`<td class="c">${r.ct}%</td><td class="c">${r.filled?fmt(r.gAdj):''}</td>`:''}${I.map(cr=>`<td class="c">${fmt(val(c,cr,s)).replace('–','')}</td>`).join('')}${I.length&&G.length?`<td class="c">${r.filled?fmt(r.pI):''}</td>`:''}<td class="c big"><b>${r.filled?fmt(r.conv):''}</b></td></tr>`).join('')}</tbody>
  <tfoot><tr><td colspan="${3+(r0.lang?1:0)+(useCt?2:0)+I.length+(I.length&&G.length?1:0)}" class="r">Điểm trung bình của nhóm</td><td class="c">${fmt(avg)}</td></tr></tfoot></table>
  ${mixed?`<div class="hint" style="color:#555;margin-top:4px;font-size:.9em">${r0.pts?`Tổng kết = Nội dung (tối đa ${fmt(r0.gT)}đ)${useCt?' × % đóng góp':''} + Thuyết trình (tối đa ${t.langOn?t.langs.map(l=>fmt(l.max)+'đ '+l.k).join(' / '):fmt(t.iMax)+'đ'})`:`Tổng kết = ${r0.wg}% × Điểm nhóm${useCt?' × % đóng góp':''} + ${100-r0.wg}% × Điểm cá nhân`}</div>`:''}
  <div class="cm"><b>Nhận xét chung của nhóm</b>${esc(c.gc[k]||'')}</div>
  ${rs.some(x=>c.sc[x.s.id])?`<div class="cm"><b>Nhận xét từng thành viên</b>${rs.filter(x=>c.sc[x.s.id]).map(x=>`• <b style="display:inline">${esc(x.s.name)}:</b> ${esc(c.sc[x.s.id])}`).join('\n')}</div>`:''}
  <div class="sign"><div><i>Ngày ..... tháng ..... năm ${(c.date||'').slice(0,4)||'......'}</i><b>Giảng viên chấm</b><div style="margin-top:4px">${esc(c.lecturer||'')}</div></div></div></div>`;
}
$('#hd_main').addEventListener('click',async e=>{
  if(UI.tab!=='out')return;const c=ctx(),t=tplOf(c);
  const p=e.target.closest('[data-pick]');if(p){UI.sel=p.dataset.pick;rOut();return}
  const pv=e.target.closest('[data-pv]');if(pv){UI.pv=pv.dataset.pv;rOut();return}
  if(e.target.id==='hd_oPrintAll')printSheets(dayStudents(c));
  if(e.target.id==='hd_oPrintGroups')printHTML(dayGroups(c).filter(g=>!g.solo).map(g=>groupSheetHTML(c,g)).join(''));
  if(e.target.id==='hd_oPrintBundle')printHTML(dayGroups(c).map(g=>(g.solo?'':groupSheetHTML(c,g))+g.members.map(s=>sheetHTML(c,s)).join('')).join(''));
  if(e.target.id==='hd_oPrintDone')printSheets(dayStudents(c).filter(s=>result(c,s).done));
  if(e.target.id==='hd_oPrintOne'){const s=c.students.find(x=>x.id===UI.sel);if(!s)return;const g=groups(c).find(x=>x.key===gkey(s));if(UI.pv==='g'&&g&&!g.solo)printHTML(groupSheetHTML(c,g));else printSheets([s])}
  if(e.target.id==='hd_oEdit'){const s=c.students.find(x=>x.id===UI.sel);UI.gk=gkey(s);UI.tab='grade';render();toTop()}
  if(e.target.id==='hd_oCopy'){const txt=c.students.map(s=>{const r=result(c,s);return s.mssv+'\t'+s.name+'\t'+(r.filled?fmt(r.conv):'')}).join('\n');try{await navigator.clipboard.writeText(txt);toast('Đã copy '+c.students.length+' dòng — dán thẳng vào Excel')}catch(err){toast('Trình duyệt chặn copy')}}
  if(e.target.id==='hd_oXlsx'){try{const X=await loadXLSX();const head=['STT','MSSV','Họ tên','Nhóm','Ngày TT','Đề tài',...CR(t).map(cr=>`${cr.name} (${fmt(cr.max)})`),'Điểm nhóm /'+(isPts(t)?fmt(t.gMax):fmt(t.scale)),'% đóng góp',...(isPts(t)&&t.langOn?['Ngôn ngữ']:[]),'Điểm cá nhân /'+(isPts(t)?(t.langOn?t.langs.map(l=>fmt(l.max)+' '+l.k).join(' hoặc '):fmt(t.iMax)):fmt(t.scale)),'Tổng kết /'+fmt(outOf(t)),'Nhận xét nhóm','Nhận xét riêng'];
    const nos=classStt(c.students),rows=c.students.map((s,i)=>{const r=result(c,s),k=gkey(s);return [nos[i],s.mssv,s.name,s.group||'',dmy(stDate(c,s)),c.topic[k]||'',...CR(t).map(cr=>val(c,cr,s)),r.hasG&&r.filled?r.pG:null,r.useCt?r.ct/100:null,...(isPts(t)&&t.langOn?[r.lang||'']:[]),r.hasI&&r.filled?r.pI:null,r.filled?r.conv:null,c.gc[k]||'',(r.bw?`[Thuyết trình lấy từ ${r.bw.short}] `:'')+(c.sc[s.id]||'')]});
    const ws=X.utils.aoa_to_sheet([[t.title],[`${c.course} · ${c.name} · Ngày thuyết trình: ${c.dates.map(dmy).join(', ')}`],[],head,...rows]);ws['!cols']=head.map((h,i)=>({wch:i===2?24:i===5?30:i>=head.length-2?40:Math.max(8,Math.min(18,h.length))}));
    const wb=X.utils.book_new();X.utils.book_append_sheet(wb,ws,'Bảng điểm');
    const G=t.criteria.filter(x=>x.scope==='group'),gl=groups(c).filter(g=>!g.solo);
    if(gl.length){const gh=['Nhóm','Ngày TT','Đề tài','Số TV',...G.map(cr=>`${cr.name} (${fmt(cr.max)})`),'Điểm nhóm /'+(isPts(t)?fmt(t.gMax):fmt(t.scale)),'TB tổng kết của nhóm','Thành viên','Nhận xét nhóm'];
      const gr=gl.map(g=>{const r0=result(c,g.members[0]);const rr=g.members.map(s=>result(c,s)).filter(r=>r.filled);return [g.label,dmy(gDate(c,g)),c.topic[g.key]||'',g.members.length,...G.map(cr=>(c.gs[g.key]||{})[cr.id]??null),r0.hasG&&r0.filled?r0.pG:null,rr.length?r2(rr.reduce((a,r)=>a+r.conv,0)/rr.length):null,g.members.map(s=>s.name).join(', '),c.gc[g.key]||'']});
      const ws2=X.utils.aoa_to_sheet([gh,...gr]);ws2['!cols']=gh.map((h,i)=>({wch:i===2?30:i>=gh.length-2?45:Math.max(8,Math.min(18,h.length))}));X.utils.book_append_sheet(wb,ws2,'Theo nhóm')}
    const ws3=X.utils.aoa_to_sheet([['MSSV','Họ tên','Điểm'],...c.students.map(s=>{const r=result(c,s);return [s.mssv,s.name,r.filled?r.conv:null]})]);ws3['!cols']=[{wch:12},{wch:26},{wch:8}];X.utils.book_append_sheet(wb,ws3,'Nhập hệ thống');X.writeFile(wb,`Bang diem thuyet trinh ${c.name}.xlsx`);toast('Đã xuất Excel')}catch(err){toast(err.message)}}
});

/* ---------- 5. HỒ SƠ LỚP ---------- */
const gcol=k=>(GRADES.find(g=>g.k===k)||{}).c;
const lpill=k=>k?`<span class="lp" style="--c:${gcol(k)}">${k}</span>`:'<span class="hint">–</span>';
function classStats(c,list){list=list||c.students;const recs=list.map(s=>({s,R:record(c,s)}));const done=recs.filter(x=>x.R.total!=null);
  const cnt={};GRADES.forEach(g=>cnt[g.k]=0);done.forEach(x=>cnt[x.R.letter]++);
  const avg=done.length?r2(done.reduce((a,x)=>a+x.R.total,0)/done.length):null;
  const asmAvg=c.asm.map((A,i)=>{const v=recs.map(x=>x.R.parts[i].v).filter(v=>v!=null);return {A,n:v.length,avg:v.length?r2(v.reduce((a,b)=>a+b,0)/v.length):null}});
  return {recs,done,cnt,avg,asmAvg,pass:done.filter(x=>x.R.total>=5).length,hi:done.length?Math.max(...done.map(x=>x.R.total)):null,lo:done.length?Math.min(...done.map(x=>x.R.total)):null}}
function distHTML(st){const n=st.done.length||1,mx=Math.max(1,...Object.values(st.cnt));
  return GRADES.map(g=>`<div class="drow"><span class="lp" style="--c:${g.c}">${g.k}</span><span class="rng">${g.r}</span><div class="dbar"><i style="width:${100*st.cnt[g.k]/mx}%;background:${g.c}"></i></div><b class="mono">${st.cnt[g.k]}</b><span class="mono pct">${st.done.length?fmt(r2(100*st.cnt[g.k]/n),1)+'%':'–'}</span></div>`).join('')}
function recStatsHTML(c){const st=classStats(c);const W=c.asm.reduce((a,A)=>a+(+A.weight||0),0);
  return `<div class="stats"><div class="stat"><small>Sĩ số</small><b>${c.students.length}</b></div><div class="stat"><small>Đủ điểm tổng kết</small><b>${st.done.length}<em> / ${c.students.length}</em></b></div><div class="stat"><small>Điểm TB lớp</small><b>${fmt(st.avg)}</b></div><div class="stat"><small>Tỷ lệ đạt (≥ 5)</small><b>${st.done.length?fmt(r2(100*st.pass/st.done.length),1)+'<em>%</em>':'–'}</b></div></div>
  <div class="two"><div class="box"><h3>Phân bố xếp loại <small>${st.done.length} bạn đủ điểm${st.done.length<c.students.length?' · '+(c.students.length-st.done.length)+' bạn còn thiếu':''}</small></h3>${distHTML(st)}</div>
  <div class="box"><h3>Các cột điểm <small>${W===100?'tổng trọng số 100%':'<span style="color:var(--warn)">tổng trọng số '+W+'%</span>'}</small></h3>
   ${st.asmAvg.map(x=>`<div class="arow"><span class="ab">${esc(x.A.short||'?')}</span><div><b>${esc(x.A.name)}</b><small>${x.A.type==='rubric'?'Phiếu thuyết trình':'Nhập điểm'} · đã có ${x.n}/${c.students.length}</small></div><span class="w mono">${x.A.weight}%</span><span class="mono avg">TB ${fmt(x.avg)}</span></div>`).join('')}
   <div class="hint" style="margin-top:8px">Cao nhất ${fmt(st.hi)} · thấp nhất ${fmt(st.lo)}</div></div></div>`}
/* v143: ô hiện điểm thực tế, nhãn bên cạnh là phần cộng thêm */
const sgn=d=>(d>0?'+':'−')+fmt(Math.abs(d));
const hasAdj=(c,A)=>c.students.some(s=>adjOf(A,s));
const adjTip=x=>`${x.b==null?'Chưa có điểm thực tế, sẽ cộng khi có điểm':`Thực tế ${fmt(x.b)}, tính ${fmt(x.v)}`}${x.a.w?' · '+x.a.w:''}`;
function adjTag(c,x){return x.a?`<button type="button" class="adjb${x.a.d<0?' neg':''}" data-goadj="${x.A.id}" title="${esc(adjTip(x))}">${sgn(x.a.d)}</button>`:hasAdj(c,x.A)?'<span class="adjb none"></span>':''}
function cellFor(c,x,s){return `<span class="adjc">${rawCell(x.A,s,x.b)}${adjTag(c,x)}</span>`}
function rawCell(A,s,v){return A.type==='manual'?`<input class="cell-in num mono" data-ma="${A.id}" value="${v==null?'':fmt(v)}" placeholder="–" inputmode="decimal">`:`<button class="cbtn mono" data-goa="${A.id}" data-gos="${s.id}" title="Mở phiếu chấm">${v==null?'<span class="hint">chấm</span>':fmt(v)}</button>`}
function recRow(c,s,i,showGroup){const R=record(c,s);return `<tr data-rsid="${s.id}"><td class="mono" style="color:var(--muted)">${i+1}</td><td class="mono">${esc(s.mssv)}</td><td><button class="lnk" data-prof="${s.id}">${esc(s.name)}</button></td>${showGroup?`<td>${esc(s.group||'—')}</td>`:''}${R.parts.map(x=>`<td class="num">${cellFor(c,x,s)}</td>`).join('')}<td class="num"><b data-rt>${R.total==null?'<span class="hint" title="Thiếu '+R.miss.map(m=>esc(m.A.short)).join(', ')+'">thiếu</span>':fmt(R.total,1)}</b></td><td data-rl>${lpill(R.letter)}</td></tr>`}
function recHead(c,showGroup){return `<tr><th>#</th><th>MSSV</th><th>Họ tên</th>${showGroup?'<th>Nhóm</th>':''}${c.asm.map(A=>`<th class="num" title="${esc(A.name)}">${esc(A.short||A.name)}<br><span style="font-weight:500">${A.weight}%</span></th>`).join('')}<th class="num">Tổng kết</th><th>Loại</th></tr>`}
const adjDet=x=>x.a?`<div>${x.b==null?`Chờ điểm thực tế, ${x.a.d>0?'cộng':'trừ'} ${fmt(Math.abs(x.a.d))}`:`Thực tế ${fmt(x.b)}, ${x.a.d>0?'cộng thêm':'trừ'} ${fmt(Math.abs(x.a.d))}`}${x.a.w?` <span class="hint">(${esc(x.a.w)})</span>`:''}</div>`:'';
function profHTML(c,s){const R=record(c,s);const g=s.group&&s.group.trim();
  return `<div class="prof"><header><div><h3>${esc(s.name)}</h3><span class="hint mono">${esc(s.mssv)}${g?' · '+esc(g):''}</span></div><div class="big">${R.total==null?'<span class="hint">chưa đủ</span>':fmt(R.total,1)}${lpill(R.letter)}</div></header>
  <table><thead><tr><th>Cột điểm</th><th class="num">Trọng số</th><th class="num">Điểm</th><th class="num">Đóng góp</th><th>Chi tiết</th></tr></thead><tbody>
  ${R.parts.map(x=>{let det='';if(x.A.type==='rubric'){const X=mk(c,x.A),r=result(X,s);det=r.filled?esc(bdText(r)):'';const cm=[X.gc[gkey(s)],X.sc[s.id]].filter(Boolean).join(' ');if(cm)det+=`<div class="hint" style="white-space:normal">“${esc(cm)}”</div>`}det+=adjDet(x);
    return `<tr style="cursor:default"><td><b>${esc(x.A.short)}</b> <span class="hint">${esc(x.A.name)}</span></td><td class="num">${x.A.weight}%</td><td class="num"><b>${x.v==null?'–':fmt(x.v)}</b></td><td class="num">${x.v==null?'–':fmt(r2(x.v*x.A.weight/100))}</td><td style="white-space:normal;max-width:360px">${det}</td></tr>`}).join('')}
  </tbody><tfoot><tr><td><b>Tổng kết</b></td><td class="num">${R.W}%</td><td class="num"></td><td class="num"><b>${R.total==null?'–':fmt(R.total,1)}</b></td><td>${R.letter?'Xếp loại '+R.letter:''}</td></tr></tfoot></table></div>`}
function rRec(){
  const c=cls();const gl=groups(c);const hasG=gl.some(g=>!g.solo);if(!hasG&&UI.rv==='group')UI.rv='all';
  if(!c.students.find(s=>s.id===UI.rsid))UI.rsid=c.students[0]&&c.students[0].id;
  const manual=c.asm.filter(A=>A.type==='manual'),free=manual.filter(A=>!isLk(c,A)),pick=free.find(A=>A.id===UI.ma)||free[0]||manual[0];
  let body='';
  if(!c.students.length)body='<div class="box"><p class="hint">Lớp chưa có danh sách.</p></div>';
  else if(UI.rv==='enter')body=entryHTML(c,manual);
  else if(UI.rv==='adj')body=adjHTML(c);
  else if(UI.rv==='all')body=`<div class="tw" style="max-height:70vh;overflow:auto"><table class="rec"><thead>${recHead(c,hasG)}</thead><tbody>${c.students.map((s,i)=>recRow(c,s,i,hasG)).join('')}</tbody></table></div>`;
  else if(UI.rv==='group')body=`<div class="gcards">${gl.filter(g=>!g.solo).concat(gl.some(g=>g.solo)?[{label:'Chưa có nhóm',members:gl.filter(g=>g.solo).map(g=>g.members[0]),solo:true}]:[]).map(g=>{const st=classStats(c,g.members);const topic=c.asm.filter(A=>A.type==='rubric').map(A=>A.topic&&A.topic['g:'+g.label]).find(Boolean);
    return `<div class="box gcard"><h3><span>${esc(g.label)} <small>${g.members.length} bạn${topic?' · '+esc(topic):''}</small></span><span class="gsum">TB <b>${fmt(st.avg)}</b> ${GRADES.filter(x=>st.cnt[x.k]).map(x=>`<span class="lp sm" style="--c:${x.c}">${x.k}×${st.cnt[x.k]}</span>`).join('')}</span></h3>
    <div class="tw"><table class="rec"><thead>${recHead(c,false)}</thead><tbody>${g.members.map((s,i)=>recRow(c,s,i,false)).join('')}</tbody></table></div></div>`}).join('')}</div>`;
  else{const i=c.students.findIndex(s=>s.id===UI.rsid),s=c.students[i];
    body=`<div class="pnav"><button class="btn sm" data-pstep="-1"${i?'':' disabled'}>←</button><select class="in" id="hd_pSel">${c.students.map(x=>`<option value="${x.id}"${x.id===UI.rsid?' selected':''}>${esc(x.name)} · ${esc(x.mssv)}</option>`).join('')}</select><button class="btn sm" data-pstep="1"${i<c.students.length-1?'':' disabled'}>→</button><button class="btn sm" id="hd_pPrint">In hồ sơ bạn này</button><button class="btn pri sm" data-hxgo="one">Xuất hồ sơ đầy đủ (.zip)</button><label class="toggle"><input type="checkbox" data-rbk${UI.rbk?' checked':''}>Kèm rubric chi tiết</label></div>${profHTML(c,s)}${(h=>h?`<div class="paperview rbv"><div class="sheet">${h}</div></div>`:'')(UI.rbk?rubricPart(c,s):'')}`}
  if(UI.rv==='enter')loadExams();
  $('#hd_main').innerHTML=`<div class="panel">
  <div class="ph"><div><h2>Hồ sơ lớp · ${esc(c.name)}</h2><p>${esc(c.course)} · ${c.asm.map(A=>`${esc(A.short)} ${A.weight}%`).join(' + ')}. Ô điểm nhập tay gõ trực tiếp (Enter xuống dòng); ô thuyết trình bấm để mở phiếu chấm.${c.asm.some(A=>hasAdj(c,A))?' Ô điểm là điểm thực tế, nhãn +/− bên cạnh là phần cộng thêm đã tính vào tổng kết.':''}</p></div>${classChips()}</div>
  <div id="hd_recStats">${recStatsHTML(c)}</div>
  <div class="rtool"><div class="seg lamp"><button class="${UI.rv==='all'?'on':''}" data-rv="all">Cả lớp</button>${hasG?`<button class="${UI.rv==='group'?'on':''}" data-rv="group">Theo nhóm</button>`:''}<button class="${UI.rv==='one'?'on':''}" data-rv="one">Từng bạn</button><button class="${UI.rv==='enter'?'on':''}" data-rv="enter">✎ Nhập điểm</button><button class="${UI.rv==='adj'?'on':''}" data-rv="adj">± Cộng điểm</button></div>
   <div class="acts">${manual.length?'<button class="btn" id="hd_rPasteT">Nhập cột điểm (Excel)</button>':''}<button class="btn" id="hd_rPrintAll">In hồ sơ cả lớp</button><button class="btn" id="hd_rXlsx">Xuất Excel hồ sơ lớp</button><button class="btn pri" id="hd_hxT" aria-expanded="${!!HX.open}">Xuất hồ sơ đầy đủ</button></div></div>
  <div class="box hxbox" id="hd_hx"${HX.open?'':' hidden'}>${hxHTML(c)}</div>
  <div class="box" id="hd_rPasteBox" hidden><h3>Nhập một cột điểm <small>ví dụ điểm danh, bài tập, kiểm tra</small></h3>
    <div class="pcol"><label class="lab">Vào cột<select class="in" id="hd_rPA">${manual.map(A=>`<option value="${A.id}"${A===pick?' selected':''}>${esc(A.short)} · ${esc(A.name)}</option>`).join('')}</select></label>
    <div class="pcards"><div class="ecard"><h4>Bằng file Excel</h4><p class="hint">Xuất file có sẵn danh sách lớp, điền điểm vào cột cuối rồi tải lên. Ô để trống giữ nguyên điểm đang có.</p>
      <div class="acts"><button class="btn sm" id="hd_rPTpl">⬇ Xuất file Excel</button><label class="btn pri sm" style="cursor:pointer">⬆ Tải file đã điền<input type="file" id="hd_rPFile" accept=".xlsx,.xls,.csv" hidden></label></div></div>
    <div class="ecard"><h4>Hoặc dán từ Excel</h4><p class="hint">Mỗi dòng: MSSV ⇥ Điểm (copy 2 cột).</p><textarea class="in mono" id="hd_rPT" rows="4" aria-label="Dán MSSV và điểm" placeholder="22191203&#9;8,5&#10;22191210&#9;7"></textarea>
      <div class="acts" style="margin-top:8px"><button class="btn pri sm" id="hd_rPGo">Điền điểm</button></div></div></div></div></div>
  ${body}</div>`;
  lockRec();
}
/* v104: NHẬP ĐIỂM các cột nhập tay (điểm danh, kiểm tra…) — gõ tay, file Excel, lấy từ Phòng Chấm Thi */
const keyM=v=>String(v==null?'':v).trim().replace(/^0+(?=\d)/,'');
function findSt(c,mssv,name){const k=keyM(mssv);let st=k?c.students.find(s=>keyM(s.mssv)===k):null;if(!st&&name){const n=String(name).trim().toLowerCase();st=c.students.find(s=>s.name.trim().toLowerCase()===n)}return st}
function entryHTML(c,manual){
  if(!manual.length)return `<div class="box"><p>Lớp này chưa có cột điểm nhập tay. Thêm cột như <b>Điểm danh</b>, <b>Kiểm tra 15'</b>, <b>Cuối kỳ</b>… ở bước Lớp & cột điểm (chọn “Nhập điểm”).</p><button class="btn pri sm" data-tab-go="class">+ Thêm cột điểm</button></div>`;
  if(!manual.find(A=>A.id===UI.ma))UI.ma=manual[0].id;const A=manual.find(x=>x.id===UI.ma),n=c.students.length;
  const exOpts=UI.exams?UI.exams.map(x=>`<option value="${x.id}">${esc(x.title||'Bài kiểm tra')}${x.class_name?' · '+esc(x.class_name):''}${x.exam_date?' · '+esc(dmy(String(x.exam_date).slice(0,10))):''}</option>`).join(''):'';
  return `<div class="box entry">
  <div class="cls-chips" style="margin-bottom:12px"><span class="hint">Nhập vào cột:</span>${manual.map(x=>{const f=c.students.filter(s=>x.scores[s.id]!=null).length;return `<button class="cchip${x.id===A.id?' on':''}" data-masel="${x.id}">${esc(x.short||'?')} · ${esc(x.name)} · ${x.weight}%<small>${f}/${n}</small></button>`}).join('')}<button class="cchip" data-tab-go="class">+ Thêm cột</button></div>
  <div class="exp" style="margin-bottom:14px">
    <div class="ecard"><h4>① Gõ tay <small>ngay bảng bên dưới</small></h4><p class="hint" style="margin:0">Bấm vào ô của bạn đầu tiên, gõ điểm, Enter để xuống bạn kế. Bỏ trống = chưa có điểm.</p></div>
    <div class="ecard"><h4>② File Excel <small>mọi cột nhập tay cùng lúc</small></h4><div class="acts"><button class="btn sm" id="hd_eTpl">⬇ Tải file nhập điểm</button><label class="btn pri sm" style="cursor:pointer">⬆ Nhập từ file<input type="file" id="hd_eFile" accept=".xlsx,.xls,.csv" hidden></label></div><p class="hint" style="margin:6px 0 0">File có sẵn MSSV, Họ tên và các cột ${manual.map(x=>esc(x.short)).join(', ')}. Điền điểm rồi tải lên, cột trùng tên tự vào đúng chỗ, ô trống giữ nguyên.</p></div>
    <div class="ecard"><h4>③ Phòng Chấm Thi <small>điểm trắc nghiệm đã quét</small></h4>${wsStore.wsReady()?`<div class="acts"><select class="in" id="hd_eExam" style="max-width:260px">${UI.exams?(UI.exams.length?exOpts:'<option value="">Chưa có bài thi nào đã lưu</option>'):'<option value="">Đang tải danh sách bài thi…</option>'}</select><button class="btn pri sm" id="hd_eExamGo"${UI.exams&&UI.exams.length?'':' disabled'}>Lấy điểm vào ${esc(A.short)}</button></div><p class="hint" id="hd_eExamMsg" style="margin:6px 0 0">Khớp theo MSSV, điểm thang 10 của phiếu đã chấm.</p>`:'<p class="hint" style="margin:0">Cần đăng nhập Supabase (admin) để lấy kết quả từ Phòng Chấm Thi.</p>'}</div>
  </div>
  <div class="tw" style="max-height:62vh;overflow:auto"><table class="rec"><thead><tr><th>#</th><th>MSSV</th><th>Họ tên</th><th>Nhóm</th><th class="num">${esc(A.short)} <span style="font-weight:500">${A.weight}%</span></th><th class="num">Tổng kết</th><th>Loại</th></tr></thead><tbody>
  ${c.students.map((s,i)=>{const R=record(c,s),v=A.scores[s.id];return `<tr data-rsid="${s.id}" style="cursor:default"><td class="mono" style="color:var(--muted)">${i+1}</td><td class="mono">${esc(s.mssv)}</td><td>${esc(s.name)}</td><td>${esc(s.group||'—')}</td><td class="num"><span class="adjc"><input class="cell-in num mono" data-ma="${A.id}" value="${v==null?'':fmt(v)}" placeholder="–" inputmode="decimal" style="width:80px">${adjTag(c,R.parts.find(x=>x.A===A))}</span></td><td class="num"><b data-rt>${R.total==null?'<span class="hint">thiếu</span>':fmt(R.total,1)}</b></td><td data-rl>${lpill(R.letter)}</td></tr>`}).join('')}
  </tbody></table></div></div>`}
/* v143: CỘNG ĐIỂM — chọn vài bạn rồi cộng/trừ ở một cột bất kỳ; điểm thực tế không đổi */
const parseAdj=v=>num(String(v==null?'':v).replace(/[−–]/g,'-').replace(/\s+/g,''));
function adjPick(c){const A=c.asm.find(x=>x.id===UI.xa)||c.asm.find(x=>x.id===UI.ma)||c.asm.find(x=>x.type==='manual')||c.asm[0];if(A)UI.xa=A.id;return A}
function adjSel(c){const ids=new Set(c.students.map(s=>s.id));UI.xs=new Set([...(UI.xs||[])].filter(i=>ids.has(i)));return UI.xs}
function adjOut(c,A,s,R){const x=R.parts.find(p=>p.A===A);return {v:x.v==null?'<span class="hint">chưa có</span>':`<b${x.a?' class="adjv"':''}>${fmt(x.v)}</b>${x.a&&x.v!==r2(x.b+x.a.d)?`<small>${x.v===10?'tối đa 10':'thấp nhất 0'}</small>`:''}`,t:R.total==null?'<span class="hint">thiếu</span>':fmt(R.total,1)+(R.total!==R.total0?`<small>thực tế ${fmt(R.total0,1)}</small>`:'')}}
function adjHTML(c){
  const A=adjPick(c);if(!A)return '<div class="box"><p>Lớp này chưa có cột điểm.</p></div>';const X=adjSel(c),n=X.size,nA=x=>c.students.filter(s=>adjOf(x,s)).length;
  return `<div class="box entry adjbox">
  <div class="cls-chips" style="margin-bottom:12px"><span class="hint">Cộng vào cột:</span>${c.asm.map(x=>`<button class="cchip${x===A?' on':''}" data-xasel="${x.id}">${esc(x.short||'?')} · ${esc(x.name)} · ${x.weight}%<small>${nA(x)?nA(x)+' bạn được cộng':'chưa cộng'}${isLk(c,x)?' · 🔒':''}</small></button>`).join('')}</div>
  <div class="adjbar"><label class="lab">Số điểm<input class="in mono" id="hd_xD" inputmode="text" value="${esc(UI.xd==null?'0,5':UI.xd)}" autocomplete="off"></label>
    <div class="acts">${[.25,.5,1].map(d=>`<button class="btn sm" data-xq="${d}">+${fmt(d)}</button>`).join('')}</div>
    <label class="lab grow">Lý do (không bắt buộc)<input class="in" id="hd_xW" value="${esc(UI.xw||'')}" placeholder="vd Phát biểu tích cực" maxlength="120" autocomplete="off"></label>
    <div class="acts"><button class="btn pri" id="hd_xGo"${n?'':' disabled'}>${n?`Cộng cho ${n} bạn`:'Chọn bạn ở bảng dưới'}</button>${n&&[...X].some(id=>adjOf(A,{id}))?'<button class="btn" id="hd_xClr">Bỏ phần cộng</button>':''}</div></div>
  <p class="hint" style="margin:0 0 10px">Điểm thực tế luôn giữ nguyên. Cộng nhiều lần thì cộng dồn; gõ số âm (vd −0,5) để trừ; hoặc sửa thẳng ở cột Cộng thêm. Điểm tính nằm trong khoảng 0 đến 10.</p>
  <div class="tw" style="max-height:62vh;overflow:auto"><table class="rec"><thead><tr><th><input type="checkbox" id="hd_xAll" aria-label="Chọn cả lớp"${n&&n===c.students.length?' checked':''}></th><th>MSSV</th><th>Họ tên</th><th>Nhóm</th><th class="num">${esc(A.short||A.name)} thực tế</th><th class="num">Cộng thêm</th><th class="num">Điểm tính</th><th>Lý do</th><th class="num">Tổng kết</th><th>Loại</th></tr></thead><tbody>
  ${c.students.map(s=>{const R=record(c,s),x=R.parts.find(p=>p.A===A),o=adjOut(c,A,s,R);return `<tr data-rsid="${s.id}"${X.has(s.id)?' class="sel"':''}><td><input type="checkbox" data-xs aria-label="Chọn ${esc(s.name)}"${X.has(s.id)?' checked':''}></td><td class="mono">${esc(s.mssv)}</td><td><button type="button" class="lnk" data-xn>${esc(s.name)}</button></td><td>${esc(s.group||'—')}</td><td class="num">${fmt(x.b)}</td><td class="num"><input class="cell-in num mono" data-xd value="${x.a?sgn(x.a.d):''}" placeholder="–" inputmode="text" aria-label="Điểm cộng thêm của ${esc(s.name)}"></td><td class="num" data-xv>${o.v}</td><td><input class="cell-in" data-xw value="${esc(x.a?x.a.w:'')}" maxlength="120" style="min-width:150px" aria-label="Lý do cộng điểm của ${esc(s.name)}"${x.a?'':' disabled'}></td><td class="num" data-rt>${o.t}</td><td data-rl>${lpill(R.letter)}</td></tr>`}).join('')}
  </tbody></table></div></div>`}
/* vẽ lại nhưng giữ chỗ đang cuộn trong bảng */
function adjDraw(){const y=($('.adjbox .tw')||{}).scrollTop||0;rRec();const t=$('.adjbox .tw');if(t)t.scrollTop=y}
function adjRow(c,A,sid){const s=c.students.find(x=>x.id===sid),tr=$(`.adjbox tr[data-rsid="${sid}"]`);if(!s||!tr)return;const R=record(c,s),o=adjOut(c,A,s,R),w=tr.querySelector('[data-xw]');
  tr.querySelector('[data-xv]').innerHTML=o.v;tr.querySelector('[data-rt]').innerHTML=o.t;tr.querySelector('[data-rl]').innerHTML=lpill(R.letter);w.disabled=!adjOf(A,s)}
async function loadExams(){if(UI.exams||!wsStore.wsReady()||UI.exLoading)return;UI.exLoading=true;try{UI.exams=await wsStore.listExams()}catch(e){UI.exams=[];toast(e.message)}UI.exLoading=false;if(UI.tab==='rec'&&UI.rv==='enter')rRec()}
/* one = chỉ một cột (hộp “Nhập một cột điểm”); không có thì mọi cột nhập tay */
async function entryTemplate(c,one){const X=await loadXLSX(),M=one?[one]:c.asm.filter(A=>A.type==='manual');
  const head=['STT','MSSV','Họ tên','Nhóm',...M.map(A=>A.short||A.name)];
  const ws=X.utils.aoa_to_sheet([head,...c.students.map((s,i)=>[classStt(c.students)[i],s.mssv||'',s.name,s.group||'',...M.map(A=>A.scores[s.id]??null)])]);
  for(let r=1;r<=c.students.length;r++){const a=X.utils.encode_cell({r,c:1});ws[a]={t:'s',v:String(c.students[r-1].mssv||''),z:'@'}}
  ws['!cols']=[{wch:5},{wch:13},{wch:28},{wch:10},...M.map(()=>({wch:10}))];
  const g=X.utils.aoa_to_sheet([['NHẬP ĐIỂM — '+c.name+(c.course?' · '+c.course:'')],[],['Cột','Tên đầy đủ','Trọng số'],...M.map(A=>[A.short,A.name,A.weight/100]),[],['Gõ điểm thang 10 (dùng dấu phẩy hoặc chấm đều được). Ô bỏ trống sẽ không ghi đè điểm đang có.'],['Có thể xoá bớt cột không cần; có thể thêm dòng nhưng MSSV phải có trong lớp.'],[one?'Nhập: WorkStation → Phòng Hội Đồng → Hồ sơ lớp → Nhập cột điểm (Excel) → ⬆ Tải file đã điền.':'Nhập: WorkStation → Phòng Hội Đồng → Hồ sơ lớp → ✎ Nhập điểm → ⬆ Nhập từ file.']]);
  g['!cols']=[{wch:14},{wch:40},{wch:10}];
  const wb=X.utils.book_new();X.utils.book_append_sheet(wb,ws,'Nhập điểm');X.utils.book_append_sheet(wb,g,'Hướng dẫn');
  X.writeFile(wb,`Nhap diem ${String((c.name||'lop')+(one?' - '+(one.short||one.name).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D'):'')).replace(/[\\/:*?"<>|]/g,'-')}.xlsx`);toast(one?`Đã xuất file cột ${one.short||one.name}`:'Đã tải file nhập điểm')}
async function entryImport(c,f,one){const X=await loadXLSX(),wb=X.read(await f.arrayBuffer());const aoa=X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:true,defval:''});
  const hi=aoa.findIndex(r=>r.some(v=>/mssv|mã\s*s|họ.*tên/i.test(String(v))));if(hi<0)throw new Error('Không thấy dòng tiêu đề có cột MSSV hoặc Họ tên');
  const h=aoa[hi].map(v=>String(v).trim()),hl=h.map(v=>v.toLowerCase());const iM=hl.findIndex(v=>/mssv|mã\s*s/.test(v)),iN=hl.findIndex(v=>/họ.*tên|ho.*ten/.test(v));
  const M=one?[one]:c.asm.filter(A=>A.type==='manual'&&!isLk(c,A));if(!M.length)throw new Error('Các cột nhập tay đang khoá điểm.');const norm=v=>v.toLowerCase().replace(/\(.*?\)/g,'').replace(/\s+/g,' ').trim();
  const map=[];M.forEach(A=>{const j=h.findIndex((v,i)=>i!==iM&&i!==iN&&v&&(norm(v)===norm(A.short||'#')||norm(v)===norm(A.name)));if(j>=0)map.push([A,j])});
  if(one&&!map.length){const B=c.asm.find(A=>A!==one&&h.some((v,i)=>i!==iM&&i!==iN&&v&&(norm(v)===norm(A.short||'#')||norm(v)===norm(A.name))));if(B)throw new Error(`File này là của cột ${B.short||B.name}, không phải ${one.short||one.name}. Chọn đúng cột rồi tải lên lại.`)}
  if(!map.length){const cand=h.map((v,i)=>i).filter(i=>i!==iM&&i!==iN&&!/stt|nhóm|nhom|group|lớp/i.test(h[i])&&aoa.slice(hi+1).some(r=>num(r[i])!=null));const A=M.find(x=>x.id===UI.ma)||M[0];if(cand.length===1&&A)map.push([A,cand[0]]);else throw new Error('Không khớp được cột điểm nào. Đặt tên cột trùng với '+M.map(x=>x.short).join(', '))}
  let ok=0,miss=[],clip=0;const per=new Map(map.map(([A])=>[A.id,0]));
  aoa.slice(hi+1).forEach(r=>{const st=findSt(c,iM>=0?r[iM]:'',iN>=0?r[iN]:'');const vals=map.map(([A,j])=>[A,num(r[j])]).filter(x=>x[1]!=null);if(!vals.length)return;if(!st){miss.push(String(r[iM]||r[iN]||'?'));return}
    vals.forEach(([A,v])=>{if(v<0||v>10)clip++;A.scores[st.id]=Math.max(0,Math.min(10,r2(v)));per.set(A.id,per.get(A.id)+1)});ok++});
  if(!ok)throw new Error(miss.length?`Không dòng nào khớp danh sách lớp (${miss.slice(0,3).join(', ')}).`:'File chưa có điểm nào. Điền điểm rồi tải lên lại.');
  save();rRec();toast(`Đã nhập ${ok} bạn · ${map.map(([A])=>A.short+': '+per.get(A.id)).join(' · ')}${miss.length?` · ${miss.length} dòng không có trong lớp (${miss.slice(0,3).join(', ')})`:''}${clip?` · ${clip} ô ngoài thang 0–10 đã đưa về 0 hoặc 10`:''}`)}
async function entryFromExam(c){const id=$('#hd_eExam').value;if(!id)return;const A=c.asm.find(x=>x.id===UI.ma);if(isLk(c,A)){toast('Cột '+A.short+' đang khoá điểm');return}const msg=$('#hd_eExamMsg');msg.textContent='Đang lấy kết quả…';
  try{const rows=(await wsStore.listResults(id)).filter(r=>!(r.manual&&r.manual.cls)||r.manual.cls===c.id);/* v134: chỉ phiếu của lớp này */const best=new Map();rows.forEach(r=>{if(r.score==null||!r.mssv||/\?/.test(r.mssv))return;const k=keyM(r.mssv);if(!best.has(k)||(r.reviewed&&!best.get(k).reviewed))best.set(k,r)});
    let ok=0,out=[];best.forEach((r,k)=>{const st=findSt(c,k);if(!st){out.push(r.mssv);return}A.scores[st.id]=Math.max(0,Math.min(10,r2(+r.score)));ok++});
    const none=c.students.filter(s=>!best.has(keyM(s.mssv))).length;save();rRec();
    toast(`Đã lấy ${ok} điểm vào ${A.short}`+(out.length?` · ${out.length} MSSV không thuộc lớp`:'')+(none?` · ${none} bạn chưa có phiếu (vắng?)`:''))}catch(e){msg.textContent=e.message}}
function recRefresh(){const c=cls();$('#hd_recStats').innerHTML=recStatsHTML(c);if(UI.rv==='adj')return;
  host.querySelectorAll('tr[data-rsid]').forEach(tr=>{const s=c.students.find(x=>x.id===tr.dataset.rsid);const R=record(c,s);tr.querySelector('[data-rt]').innerHTML=R.total==null?'<span class="hint">thiếu</span>':fmt(R.total,1);tr.querySelector('[data-rl]').innerHTML=lpill(R.letter);
    tr.querySelectorAll('[data-goadj]').forEach(b=>{const x=R.parts.find(p=>p.A.id===b.dataset.goadj);if(x&&x.a)b.title=adjTip(x)})});
  host.querySelectorAll('.gcard').forEach(card=>{});}
let recT;
$('#hd_main').addEventListener('input',e=>{if(UI.tab!=='rec'||!e.target.dataset.ma)return;const c=cls(),A=c.asm.find(a=>a.id===e.target.dataset.ma),sid=e.target.closest('[data-rsid]').dataset.rsid;let v=num(e.target.value);
  if(v==null)delete A.scores[sid];else A.scores[sid]=Math.max(0,Math.min(10,v));e.target.classList.toggle('bad',v!=null&&(v<0||v>10));save();clearTimeout(recT);recT=setTimeout(recRefresh,120);
  host.querySelectorAll(`tr[data-rsid="${sid}"] [data-ma="${A.id}"]`).forEach(x=>{if(x!==e.target)x.value=e.target.value})});
$('#hd_main').addEventListener('input',e=>{if(UI.tab!=='rec'||UI.rv!=='adj')return;const t=e.target,c=cls(),A=adjPick(c);
  if(t.id==='hd_xD'){UI.xd=t.value;return}if(t.id==='hd_xW'){UI.xw=t.value;return}
  if((t.dataset.xd==null&&t.dataset.xw==null)||isLk(c,A))return;const sid=t.closest('[data-rsid]').dataset.rsid,o=adjOf(A,{id:sid}),w=t.closest('tr').querySelector('[data-xw]').value;
  if(t.dataset.xd!=null){const d=parseAdj(t.value);t.classList.toggle('bad',d!=null&&Math.abs(d)>10);setAdj(A,sid,d,w)}else if(o)setAdj(A,sid,o.d,w);else return;
  save();adjRow(c,A,sid);clearTimeout(recT);recT=setTimeout(()=>{if(UI.tab==='rec'&&!dead)recRefresh()},120)});
$('#hd_main').addEventListener('change',e=>{if(UI.tab!=='rec'||UI.rv!=='adj')return;const t=e.target,c=cls(),X=adjSel(c);
  if(t.id==='hd_xAll'){UI.xs=new Set(t.checked?c.students.map(s=>s.id):[]);adjDraw()}
  else if(t.dataset.xs!=null){const id=t.closest('[data-rsid]').dataset.rsid;if(t.checked)X.add(id);else X.delete(id);adjDraw();const n=$(`tr[data-rsid="${id}"] [data-xs]`);if(n)n.focus({preventScroll:true})}
  else if(t.dataset.xd!=null){const o=adjOf(adjPick(c),{id:t.closest('[data-rsid]').dataset.rsid});t.value=o?sgn(o.d):'';t.classList.remove('bad')}});
$('#hd_main').addEventListener('click',e=>{if(UI.tab!=='rec')return;const c=cls();
  const g=e.target.closest('[data-goadj]');if(g){UI.xa=g.dataset.goadj;UI.xs=new Set();UI.rv='adj';rRec();return}
  if(UI.rv!=='adj')return;const A=adjPick(c),X=adjSel(c);
  const a=e.target.closest('[data-xasel]');if(a){UI.xa=a.dataset.xasel;UI.xs=new Set();rRec();return}
  const q=e.target.closest('[data-xq]');if(q){UI.xd=fmt(+q.dataset.xq);$('#hd_xD').value=UI.xd;return}
  const nm=e.target.closest('[data-xn]');if(nm){const id=nm.closest('[data-rsid]').dataset.rsid;if(X.has(id))X.delete(id);else X.add(id);adjDraw();return}
  if(e.target.id!=='hd_xGo'&&e.target.id!=='hd_xClr')return;if(isLk(c,A)){toast('Cột '+A.short+' đang khoá điểm');return}if(!X.size)return;
  if(e.target.id==='hd_xClr'){if(!confirmDel(e.target,'Bấm lần nữa để bỏ'))return;let k=0;X.forEach(id=>{if(adjOf(A,{id})){setAdj(A,id,0);k++}});UI.xs=new Set();save();adjDraw();toast(`Đã bỏ phần cộng của ${k} bạn ở ${A.short||A.name}, điểm về lại điểm thực tế`);return}
  const d=parseAdj($('#hd_xD').value),w=$('#hd_xW').value.trim();if(!d||Math.abs(d)>10){toast('Nhập số điểm cộng, vd 0,5 (hoặc −0,5 để trừ)');$('#hd_xD').focus();return}
  let wait=0;const n=X.size;X.forEach(id=>{const o=adjOf(A,{id}),ws=o&&o.w?o.w.split('; '):[];if(w&&!ws.includes(w))ws.push(w);setAdj(A,id,(o?o.d:0)+d,ws.join('; '));if(baseOf(c,A,id)==null)wait++});
  UI.xs=new Set();save();adjDraw();toast(`${d>0?'Đã cộng':'Đã trừ'} ${fmt(Math.abs(d))} ở ${A.short||A.name} cho ${n} bạn`+(wait?` · ${wait} bạn chưa có điểm thực tế, sẽ tính khi có điểm`:''))});
const baseOf=(c,A,id)=>record(c,c.students.find(s=>s.id===id)).parts.find(x=>x.A===A).b;
$('#hd_main').addEventListener('keydown',e=>{if(UI.tab!=='rec'||UI.rv!=='adj'||e.key!=='Enter')return;const k=e.target.dataset.xd!=null?'[data-xd]':e.target.dataset.xw!=null?'[data-xw]:not(:disabled)':'';if(!k)return;e.preventDefault();const all=[...e.target.closest('table').querySelectorAll(k)],n=all[all.indexOf(e.target)+1];if(n){n.focus();n.select()}else e.target.blur()});
$('#hd_main').addEventListener('keydown',e=>{if(UI.tab!=='rec'||e.key!=='Enter'||!e.target.dataset.ma)return;e.preventDefault();const all=[...e.target.closest('table').querySelectorAll(`[data-ma="${e.target.dataset.ma}"]`)];const n=all[all.indexOf(e.target)+1];if(n){n.focus();n.select()}});
$('#hd_main').addEventListener('focusout',e=>{if(UI.tab==='rec'&&e.target.dataset.ma){const v=num(e.target.value);e.target.value=v==null?'':fmt(v)}});
$('#hd_main').addEventListener('change',e=>{if(UI.tab==='rec'&&e.target.id==='hd_pSel'){UI.rsid=e.target.value;rRec()}
  if(UI.tab==='rec'&&e.target.id==='hd_eFile'){const f=e.target.files[0];e.target.value='';if(f)entryImport(cls(),f).catch(err=>toast(err.message))}
  if(UI.tab==='rec'&&e.target.id==='hd_rPFile'){const f=e.target.files[0],c=cls(),A=c.asm.find(a=>a.id===$('#hd_rPA').value);e.target.value='';if(!f||!A)return;if(isLk(c,A)){toast('Cột '+A.short+' đang khoá điểm');return}UI.ma=A.id;entryImport(c,f,A).catch(err=>toast(err.message))}});
/* v145: RUBRIC — bảng tiêu chí × mức đạt. X = mk(lớp, cột), s: bảng của một bạn, tô mức bạn đạt; không có s: rubric trống để công bố cho lớp */
function rubricHTML(t,X,s){const r=s?result(X,s):null,G=t.criteria.filter(x=>x.scope==='group'),I=t.criteria.filter(x=>x.scope==='indiv'),mixed=!!(G.length&&I.length),pts=isPts(t),W=Math.min(100,Math.max(0,+t.wG||0));let n=0;
  const row=cr=>{const max=+cr.max||0,v=s?val(X,cr,s):null,f=lvFrom(max),k=v==null||!max?-1:lvIdx(max,v);
    return `<tr><td class="c">${++n}</td><td><b>${esc(cr.name)}</b>${cr.desc?`<small>${esc(cr.desc)}</small>`:''}</td>${LEVELS.map((_,i)=>`<td class="c lvc${i===k?' hit':''}">${i===k?'✓ ':''}${i?(i===LEVELS.length-1?fmt(max):'từ '+fmt(f[i])):'dưới '+fmt(f[1])}</td>`).join('')}<td class="c">${s?`<b>${v==null?'–':fmt(v)}</b>/${fmt(max)}`:fmt(max)}</td></tr>`};
  const head=(h,cs)=>{const vs=s?cs.map(cr=>val(X,cr,s)).filter(v=>v!=null):[];return `<tr class="hrow lv${h.lv===2?2:1}"><td></td><td colspan="6">${esc(h.name)}</td><td class="c">${vs.length?fmt(r2(vs.reduce((a,b)=>a+b,0)))+'/':''}${fmt(sumMax(cs))}</td></tr>`};
  const sec=x=>`<tr><td colspan="8" class="sec">${x}</td></tr>`,sub=(x,y)=>`<tr class="subt"><td colspan="7" class="r">${x}</td><td class="c">${y}</td></tr>`;
  const iMax=r?fmt(r.iT):t.langOn?t.langs.map(l=>`${fmt(l.max)}đ ${l.k}`).join(' / '):fmt(t.iMax);let b='';
  if(G.length){if(mixed)b+=sec(pts?`A. NỘI DUNG — điểm nhóm (tối đa ${fmt(t.gMax)}đ)`:`A. NỘI DUNG — điểm nhóm (${W}%)`);b+=withHeads(t,G,row,head);if(r&&r.useCt&&r.ct!==100)b+=sub('Mức đóng góp của bạn',r.ct+'%')}
  if(I.length){if(mixed)b+=sec(pts?`B. THUYẾT TRÌNH — điểm cá nhân (tối đa ${iMax}${r||!t.langOn?'đ':''}${r&&r.lang?' · '+esc(r.lang):''})`:`B. THUYẾT TRÌNH — điểm cá nhân (${100-W}%)`);
    b+=r&&r.bw?sub(`Không thuyết trình ở cột này, lấy điểm thuyết trình từ ${esc(r.bw.name)}`,r.bw.ok?`${fmt(r.pI)}/${fmt(r.iT)}`:'chưa chấm'):withHeads(t,I,row,head)}
  return `<table class="rbk"><thead>${s?`<tr><th colspan="8" class="rbt">${esc(X.asmName)}${X.topic[gkey(s)]?' · '+esc(X.topic[gkey(s)]):''}</th></tr>`:''}<tr><th class="c" style="width:28px">TT</th><th>Tiêu chí</th>${LEVELS.map(([x])=>`<th class="c" style="width:62px">${x}</th>`).join('')}<th class="c" style="width:62px">${s?'Điểm':'Tối đa'}</th></tr></thead><tbody>${b}</tbody>${r?`<tfoot><tr><td colspan="7" class="r">Điểm phiếu chấm <small style="display:inline;font-weight:500">${esc(bdText(r))}</small></td><td class="c">${r.done?`${fmt(r.conv)}/${fmt(r.max)}`:'chưa đủ'}</td></tr></tfoot>`:''}</table>`}
function rubricsOf(c,s){return rubricAsms(c).map(A=>mk(c,A)).filter(X=>result(X,s).filled).map(X=>rubricHTML(tplOf(X),X,s)).join('')}
const RBN='Số trong mỗi ô là mức điểm để đạt mức đó.';
function rubricPart(c,s){const h=rubricsOf(c,s);return h?`<div class="rbs"><h2>Chi tiết chấm theo rubric</h2><p>${RBN} Ô có dấu ✓ là mức bạn đạt.</p>${h}</div>`:''}
function rubricSheet(t){const P=isPts(t),G=t.criteria.some(x=>x.scope==='group'),ct=G&&t.useContrib;
  return `<div class="sheet"><h1>RUBRIC CHẤM ĐIỂM</h1><div class="sub">${esc(t.name)}</div><div class="rbs"><p>${RBN}</p>${rubricHTML(t)}<p><b>Cách tính điểm:</b> ${esc(wLabel(t))}${ct?'. Điểm nhóm nhân với % đóng góp của từng thành viên':''}. ${P?'Tổng tối đa':'Thang điểm'} ${fmt(outOf(t))}.</p></div></div>`}
function recSheetHTML(c,s){return `<div class="sheet"><h1>HỒ SƠ ĐIỂM HỌC PHẦN</h1><div class="sub">Môn: ${esc(c.course)} · Lớp: ${esc(c.name)}${c.term?' · '+esc(c.term):''}</div><div class="psheet">${profHTML(c,s)}</div>${UI.rbk?rubricPart(c,s):''}<div class="sign"><div><i>Ngày ..... tháng ..... năm ${(c.date||'').slice(0,4)||'......'}</i><b>Giảng viên</b><div style="margin-top:4px">${esc(c.lecturer||'')}</div></div></div></div>`}
$('#hd_main').addEventListener('click',async e=>{
  if(UI.tab!=='rec')return;const c=cls();
  const rv=e.target.closest('[data-rv]');if(rv){UI.rv=rv.dataset.rv;rRec();return}
  const pf=e.target.closest('[data-prof]');if(pf){UI.rsid=pf.dataset.prof;UI.rv='one';rRec();toTop();return}
  const ps=e.target.closest('[data-pstep]');if(ps){const i=c.students.findIndex(s=>s.id===UI.rsid)+(+ps.dataset.pstep);if(c.students[i]){UI.rsid=c.students[i].id;rRec()}return}
  const ga=e.target.closest('[data-goa]');if(ga){UI.aid=ga.dataset.goa;const s=c.students.find(x=>x.id===ga.dataset.gos);UI.gk=gkey(s);UI.tab='grade';render();toTop();return}
  const ms=e.target.closest('[data-masel]');if(ms){UI.ma=ms.dataset.masel;rRec();return}
  if(e.target.id==='hd_eTpl'){entryTemplate(c).catch(err=>toast(err.message));return}
  if(e.target.id==='hd_eExamGo'){entryFromExam(c);return}
  if(e.target.id==='hd_rPasteT'){$('#hd_rPasteBox').hidden=!$('#hd_rPasteBox').hidden;return}
  if(e.target.id==='hd_rPTpl'){const A=c.asm.find(a=>a.id===$('#hd_rPA').value);if(A)entryTemplate(c,A).catch(err=>toast(err.message));return}
  if(e.target.id==='hd_rPGo'){const A=c.asm.find(a=>a.id===$('#hd_rPA').value);if(isLk(c,A)){toast('Cột '+A.short+' đang khoá điểm');return}let ok=0,miss=[];
    $('#hd_rPT').value.split(/\r?\n/).map(l=>l.trim()).filter(Boolean).forEach(l=>{let p=l.split(/\t|;/).map(x=>x.trim()).filter(Boolean);if(p.length<2){const m=l.match(/^(.*?)[\s,]+(\d+(?:[.,]\d+)?)$/);p=m?[m[1].trim(),m[2]]:[]}if(p.length<2)return;const key=p[0],v=num(p[p.length-1]);if(v==null)return;
      const st=c.students.find(s=>s.mssv&&s.mssv===key)||c.students.find(s=>s.name.toLowerCase()===key.toLowerCase());if(st){A.scores[st.id]=Math.max(0,Math.min(10,v));ok++}else miss.push(key)});
    save();rRec();toast(`Đã điền ${ok} điểm vào ${A.short}`+(miss.length?` · ${miss.length} dòng không khớp: ${miss.slice(0,3).join(', ')}`:''));return}
  if(e.target.id==='hd_pPrint'){const s=c.students.find(x=>x.id===UI.rsid);printHTML(recSheetHTML(c,s));return}
  if(e.target.id==='hd_rPrintAll'){printHTML(c.students.map(s=>recSheetHTML(c,s)).join(''));return}
  if(e.target.id==='hd_rXlsx'){try{await recExcel(c)}catch(err){toast(err.message)}}
});
/* v144: XUẤT HỒ SƠ ĐẦY ĐỦ — mỗi bạn một thư mục: phiếu điểm, phiếu chấm mọi cột, trắc nghiệm đã chấm, điểm danh (lib/workstation/hoso.js) */
function hxHTML(c){const o=HX.opt,d=HX.busy?' disabled':'',ck=(k,t,h)=>`<label class="toggle"><input type="checkbox" data-hxo="${k}"${o[k]?' checked':''}${d}><span>${t}${h?` <small class="hint">${h}</small>`:''}</span></label>`;
  return `<h3>Xuất hồ sơ đầy đủ <small>file .zip, mỗi bạn một thư mục MSSV - Họ tên</small></h3>
  <div class="hxopts">${ck('rec','Phiếu điểm học phần','PDF')}<label class="toggle hxsub"><input type="checkbox" data-rbk${UI.rbk?' checked':''}${d}><span>Kèm rubric chi tiết <small class="hint">từng tiêu chí và mức bạn đạt, áp dụng cả khi in hồ sơ</small></span></label>${ck('rub','Phiếu chấm thuyết trình','PDF, mọi cột chấm bằng phiếu')}${ck('grp','Phiếu nhóm','có điểm và nhận xét của cả nhóm, bỏ chọn nếu gửi riêng từng bạn')}${ck('exam','Bài trắc nghiệm đã chấm','PDF phiếu scan, kèm Excel lời giải nếu đã nhập')}${ck('att','Tóm tắt điểm danh','PDF')}</div>
  <div class="acts"><button class="btn pri sm" data-hxgo="all"${d||(c.students.length?'':' disabled')}>Xuất cả lớp (${c.students.length} bạn)</button><span class="hint">Xuất một bạn: mở “Từng bạn”.</span></div>
  <p class="hint" data-hxnote role="status">${esc(HX.note)}</p>`}
function hxDraw(){const c=cls(),b=$('#hd_hx');if(b&&c)b.innerHTML=hxHTML(c);host.querySelectorAll('[data-hxgo="one"]').forEach(x=>{x.disabled=HX.busy})}
async function hxGo(c,list,single){
  if(HX.busy)return;if(!opts.loadLib||!opts.saveFile)return;if(!Object.values(HX.opt).some(Boolean)){toast('Chọn ít nhất một mục để xuất.');return}
  const say=t=>{HX.note=t;const el=$('[data-hxnote]');if(el)el.textContent=t};
  HX.busy=true;HX.open=true;const b=$('#hd_hx');if(b)b.hidden=false;hxDraw();
  let st=document.getElementById('hd-print');if(!st){st=document.createElement('div');st.id='hd-print';document.body.appendChild(st)}st.innerHTML='';st.classList.add('hd-shot');document.body.classList.add('hd-shooting');
  try{const r=await buildHoso({c,list:list.slice(),opt:{...HX.opt},live:LIVE,calc,html:{rec:recSheetHTML,sheet:sheetHTML,group:groupSheetHTML},groups,stage:st,loadLib:opts.loadLib,say,alive:()=>!dead,single});
    if(r){await opts.saveFile(single?`Ho so ${folderOf(list[0])}.zip`:`Ho so day du ${safeName([c.name,c.term].filter(Boolean).join(' - '))}.zip`,r.blob);
      const miss=r.rows.filter(x=>x.miss.length).length;
      say(single?[`Đã xuất hồ sơ ${list[0].name}`,r.rows[0].miss.length?'Còn thiếu: '+r.rows[0].miss.join('; '):'',...r.notes].filter(Boolean).join('. ')+'.':[`Đã xuất ${r.rows.filter(x=>x.dir).length} bạn`,miss?`${miss} bạn còn thiếu điểm hoặc phiếu, xem cột “Còn thiếu” trong file Tổng hợp`:'',...r.notes].filter(Boolean).join('. ')+'.')}}
  catch(e){say('Chưa xuất được. '+e.message);toast(e.message)}
  st.classList.remove('hd-shot');document.body.classList.remove('hd-shooting');st.innerHTML='';HX.busy=false;if(!dead)hxDraw()}
host.addEventListener('change',e=>{if(e.target.dataset&&e.target.dataset.rbk!=null){if(HX.busy){e.target.checked=UI.rbk;return}UI.rbk=e.target.checked;rRec();return}const k=e.target.dataset&&e.target.dataset.hxo;if(k)HX.opt[k]=e.target.checked});
host.addEventListener('click',e=>{if(e.target.id==='hd_hxT'){HX.open=!HX.open;$('#hd_hx').hidden=!HX.open;e.target.setAttribute('aria-expanded',HX.open);return}
  const g=e.target.closest('[data-hxgo]');if(!g)return;const c=cls();if(g.dataset.hxgo==='all')hxGo(c,c.students);else{const s=c.students.find(x=>x.id===UI.rsid);if(s)hxGo(c,[s],true)}});
async function recExcel(c){
  const X=await loadXLSX(),E=(r,cc)=>X.utils.encode_cell({r,c:cc}),col=cc=>X.utils.encode_col(cc);
  const wb=X.utils.book_new(),n=c.students.length,A=c.asm,W=A.reduce((a,x)=>a+(+x.weight||0),0);
  // Sheet 1: Tổng kết (có công thức)
  const head=['STT','MSSV','Họ tên','Nhóm',...A.map(x=>`${x.short} (${x.weight}%)`),'Tổng kết','Xếp loại'];
  const aoa=[[`HỒ SƠ ĐIỂM — ${c.course} — Lớp ${c.name}`],[`Tổng kết = ${A.map(x=>x.short+'×'+x.weight+'%').join(' + ')} (làm tròn 1 chữ số). Xếp loại: A 8,5–10 · B 7–8,4 · C 6–6,9 · D 5–5,9 · F < 5${A.some(x=>hasAdj(c,x))?'. Điểm cột đã gồm phần cộng thêm, điểm thực tế xem sheet Cộng điểm':''}`],[],head];
  const R0=4,c0=4,ct=c0+A.length;
  const nos=classStt(c.students);c.students.forEach((s,i)=>{const R=record(c,s);aoa.push([nos[i],s.mssv,s.name,s.group||'',...R.parts.map(x=>x.v),R.total,R.letter||''])});
  const ws=X.utils.aoa_to_sheet(aoa);
  c.students.forEach((s,i)=>{const r=R0+i,R=record(c,s);const rng=`${E(r,c0)}:${E(r,ct-1)}`;
    const f=`IF(COUNT(${rng})<${A.length},"",ROUND((${A.map((x,j)=>E(r,c0+j)+'*'+(+x.weight||0)).join('+')})/${W||1},1))`;
    ws[E(r,ct)]=R.total==null?{t:'s',v:'',f}:{t:'n',v:R.total,f};
    const L=E(r,ct);ws[E(r,ct+1)]={t:'s',v:R.letter||'',f:`IF(${L}="","",IF(${L}>=8.5,"A",IF(${L}>=7,"B",IF(${L}>=6,"C",IF(${L}>=5,"D","F")))))`}});
  ws['!cols']=head.map((h,i)=>({wch:i===2?26:i===1?12:i===3?10:11}));ws['!merges']=[{s:{r:0,c:0},e:{r:0,c:head.length-1}},{s:{r:1,c:0},e:{r:1,c:head.length-1}}];
  X.utils.book_append_sheet(wb,ws,'Tổng kết');
  // Sheet 2: Thống kê
  const st=classStats(c),last=R0+n-1,LR=`'Tổng kết'!${col(ct+1)}${R0+1}:${col(ct+1)}${last+1}`,TR=`'Tổng kết'!${col(ct)}${R0+1}:${col(ct)}${last+1}`;
  const s2=[['THỐNG KÊ XẾP LOẠI — Lớp '+c.name],[],['Xếp loại','Khoảng điểm','Số SV','Tỷ lệ']];
  GRADES.forEach(g=>s2.push([g.k,g.r,st.cnt[g.k],st.done.length?st.cnt[g.k]/st.done.length:0]));
  s2.push(['Tổng','',st.done.length,st.done.length?1:0],[],['Sĩ số',n],['Đủ điểm tổng kết',st.done.length],['Điểm TB lớp',st.avg],['Cao nhất',st.hi],['Thấp nhất',st.lo],['Tỷ lệ đạt (≥5)',st.done.length?st.pass/st.done.length:0],[],['Điểm TB từng cột','Trọng số','Điểm TB','Số bài có điểm'],...st.asmAvg.map(x=>[x.A.short+' – '+x.A.name,x.A.weight/100,x.avg,x.n]));
  const ws2=X.utils.aoa_to_sheet(s2);const D=st.done.length;
  GRADES.forEach((g,i)=>{const r=3+i;ws2[E(r,2)]={t:'n',v:st.cnt[g.k],f:`COUNTIF(${LR},"${g.k}")`};ws2[E(r,3)]={t:'n',v:D?st.cnt[g.k]/D:0,f:`IF(${E(8,2)}=0,0,${E(r,2)}/${E(8,2)})`,z:'0.0%'}});
  ws2[E(8,2)]={t:'n',v:D,f:`SUM(${E(3,2)}:${E(7,2)})`};ws2[E(8,3)]={t:'n',v:D?1:0,z:'0.0%'};
  ws2[E(12,1)]={t:'n',v:st.avg||0,f:`IFERROR(ROUND(AVERAGE(${TR}),2),"")`};ws2[E(13,1)]={t:'n',v:st.hi||0,f:`MAX(${TR})`};ws2[E(14,1)]={t:'n',v:st.lo||0,f:`MIN(${TR})`};
  ws2[E(15,1)]={t:'n',v:D?st.pass/D:0,f:`IF(${E(8,2)}=0,0,COUNTIF(${TR},">=5")/${E(8,2)})`,z:'0.0%'};
  st.asmAvg.forEach((x,i)=>{const r=18+i;ws2[E(r,1)].z='0%';ws2[E(r,2)]={t:'n',v:x.avg||0,f:`IFERROR(ROUND(AVERAGE('Tổng kết'!${col(c0+i)}${R0+1}:${col(c0+i)}${last+1}),2),"")`}});
  ws2['!cols']=[{wch:30},{wch:14},{wch:10},{wch:10}];X.utils.book_append_sheet(wb,ws2,'Thống kê');
  // Sheet 3: Theo nhóm
  const gl=groups(c).filter(g=>!g.solo);
  if(gl.length){const h3=['Nhóm','Số TV','Thành viên',...A.map(x=>'TB '+x.short),'TB tổng kết',...GRADES.map(g=>g.k)];
    const rows=gl.map(g=>{const s3=classStats(c,g.members);return [g.label,g.members.length,g.members.map(m=>m.name).join(', '),...s3.asmAvg.map(x=>x.avg),s3.avg,...GRADES.map(x=>s3.cnt[x.k])]});
    const ws3=X.utils.aoa_to_sheet([h3,...rows]);ws3['!cols']=h3.map((h,i)=>({wch:i===2?60:10}));X.utils.book_append_sheet(wb,ws3,'Theo nhóm');}
  // Sheet chi tiết từng cột thuyết trình
  A.filter(x=>x.type==='rubric').forEach(x=>{const Xc=mk(c,x),t=tplOf(Xc);const hh=['MSSV','Họ tên','Nhóm','Ngày TT','Đề tài',...CR(t).map(cr=>`${cr.name} (${fmt(cr.max)})`),'Điểm nhóm','% đóng góp','Ngôn ngữ','Điểm cá nhân','Tổng /'+fmt(outOf(t)),'Nhận xét nhóm','Nhận xét riêng'];
    const rr=c.students.map(s=>{const r=result(Xc,s),k=gkey(s);return [s.mssv,s.name,s.group||'',dmy(stDate(Xc,s)),Xc.topic[k]||'',...CR(t).map(cr=>val(Xc,cr,s)),r.hasG&&r.filled?r.pG:null,r.useCt?r.ct/100:null,r.lang||'',r.hasI&&r.filled?r.pI:null,r.filled?r.conv:null,Xc.gc[k]||'',(r.bw?`[Thuyết trình lấy từ ${r.bw.short}] `:'')+(Xc.sc[s.id]||'')]});
    const w=X.utils.aoa_to_sheet([hh,...rr]);w['!cols']=hh.map((h,i)=>({wch:i===1?24:i===4?28:i>=hh.length-2?40:11}));X.utils.book_append_sheet(wb,w,(x.short+' chi tiết').slice(0,31))});
  // v143: sheet Cộng điểm — điểm thực tế và phần cộng thêm của từng bạn
  const ad=c.students.flatMap(s=>record(c,s).parts.filter(x=>x.a).map(x=>[s.mssv,s.name,s.group||'',x.A.short||x.A.name,x.b,x.a.d,x.v,x.a.w]));
  if(ad.length){const w=X.utils.aoa_to_sheet([['MSSV','Họ tên','Nhóm','Cột điểm','Điểm thực tế','Cộng thêm','Điểm tính','Lý do'],...ad]);ad.forEach((r,i)=>{if(r[4]!=null)w[E(i+1,6)]={t:'n',v:r[6],f:`MAX(0,MIN(10,ROUND(${E(i+1,4)}+${E(i+1,5)},2)))`}});w['!cols']=[{wch:12},{wch:26},{wch:10},{wch:10},{wch:12},{wch:11},{wch:10},{wch:40}];X.utils.book_append_sheet(wb,w,'Cộng điểm')}
  // Sheet nhập hệ thống
  const ws5=X.utils.aoa_to_sheet([['MSSV','Họ tên',...A.map(x=>x.short),'Tổng kết','Xếp loại'],...c.students.map(s=>{const R=record(c,s);return [s.mssv,s.name,...R.parts.map(p=>p.v),R.total,R.letter||'']})]);ws5['!cols']=[{wch:12},{wch:26}];X.utils.book_append_sheet(wb,ws5,'Nhập hệ thống');
  X.writeFile(wb,`Ho so diem ${c.name}.xlsx`);toast('Đã xuất Excel hồ sơ lớp');
}


/* ---------- 6. KHOÁ & SAO LƯU (v140) ----------
   Khoá nằm ở cơ sở dữ liệu (trigger ws_gradebook_guard); giao diện chỉ tắt ô nhập cho dễ thấy.
   Bản sao lưu do máy chủ tự ghi trước mỗi lần điểm bị đổi nhiều, đổi phiếu, xoá… và 10 phút/lần khi đang chấm. */
let LK={ready:false,missing:false,hasPw:false,set:new Set(),at:new Map()};
let BK={gid:null,list:null,del:null,view:null,ask:null,err:'',busy:false};
async function loadLocks(){try{const r=await store.lockStatus();LK={ready:true,missing:false,hasPw:!!r.hasPw,set:new Set(r.locks.map(x=>x.gid+'|'+x.aid)),at:new Map(r.locks.map(x=>[x.gid+'|'+x.aid,x.at]))}}catch(e){LK={ready:false,missing:!!e.missing,err:e.message,hasPw:false,set:new Set(),at:new Map()}}}
function isLk(c,A){return !!(c&&A&&LK.set.has(c.id+'|'+A.id))}
function lockedOf(c){return c.asm.filter(A=>isLk(c,A))}
function tplLock(tid){for(const c of S.classes)for(const A of c.asm)if(A.type==='rubric'&&A.tpl===tid&&isLk(c,A))return `${c.name} · ${A.short||A.name}`;return ''}
async function reloadAll(){const d=await store.loadAll();if(dead)return;S={templates:d.templates.map(normTpl),classes:d.classes.map(normClass)};last.clear();
  S.templates.forEach(t=>last.set('t:'+t.id,JSON.stringify(t)));S.classes.forEach(c=>last.set('c:'+c.id,JSON.stringify(c)));
  if(!S.classes.length)S.classes=[blankClass()];if(!S.classes.some(c=>c.id===UI.cid))UI.cid=(fClasses()[0]||S.classes[0]).id;await loadLocks();if(!dead)render()}
async function saveNow(){clearTimeout(saveT);saveT=null;if(await flush()===false)throw new Error('Chưa lưu được thay đổi đang dở, thử lại sau.')}
const hasKeys=o=>!!o&&Object.keys(o).length>0;
function anyMarks(A){return hasKeys(A.scores)||Object.values(A.gs||{}).some(hasKeys)||Object.values(A.is||{}).some(hasKeys)}
/* số bạn đang hiện điểm ở một cột, theo phiếu đang gắn (đủ hoặc một phần) */
function markedIn(c,A){if(A.type==='manual')return c.students.filter(s=>A.scores[s.id]!=null).length;const X=mk(c,A);X._nb=1;return c.students.filter(s=>result(X,s).filled).length}
function critUsed(tid,cid){return S.classes.some(c=>c.asm.some(A=>A.type==='rubric'&&A.tpl===tid&&[...Object.values(A.gs||{}),...Object.values(A.is||{})].some(o=>o&&o[cid]!=null)))}
function tplAskHTML(c,A){const q=UI.tplAsk;if(!q||q.cid!==c.id||q.aid!==A.id)return '';const t=S.templates.find(x=>x.id===q.to);
  return `<div class="hd-ask" role="alert"><p><b>Khoan đã: cột ${esc(A.short||A.name)} đang có điểm của ${q.n0} bạn.</b> Đổi sang phiếu “${esc(t?t.name:'')}” thì chỉ còn hiện ${q.n1} bạn, vì hai phiếu có tiêu chí khác nhau.</p><div class="acts"><button class="btn pri sm" data-tplask="no">Giữ phiếu cũ</button><button class="btn sm danger" data-tplask="yes">Vẫn đổi phiếu</button></div></div>`}
/* cột có điểm chấm theo phiếu khác nên đang bị ẩn → chỉ ra phiếu đúng */
function hiddenHTML(c,A){if(A.type!=='rubric'||(UI.tplAsk&&UI.tplAsk.aid===A.id)||!anyMarks(A))return '';const now=markedIn(c,A);let best=null;
  S.templates.forEach(t=>{if(t.id===A.tpl)return;const n=markedIn(c,Object.assign({},A,{tpl:t.id}));if(n>now&&(!best||n>best.n))best={t,n}});if(!best)return '';
  return `<div class="hd-ask"><p><b>Có điểm đang bị ẩn.</b> ${best.n} bạn đã được chấm theo phiếu “${esc(best.t.name)}”, nhưng cột ${esc(A.short||A.name)} đang gắn phiếu khác nên chỉ hiện ${now} bạn.</p>${isLk(c,A)?'':`<div class="acts"><button class="btn pri sm" data-tplback="${A.id}|${best.t.id}">Gắn lại phiếu đó</button></div>`}</div>`}
const off=(root,sel,why)=>root.querySelectorAll(sel).forEach(x=>{x.disabled=true;if(why)x.title=why});
const WHY='Cột này đang khoá điểm';
function lockNote(txt){return `<div class="hd-lock">🔒 <span>${txt}</span><button class="btn sm" data-tab-safe>Mở khoá…</button></div>`}
function lockTpl(){const t=S.templates.find(x=>x.id===UI.tid),ed=$('#hd_tEd');if(!t||!ed)return;const w=tplLock(t.id);if(!w)return;
  off(ed,'[data-cf="max"],[data-scope],.crit-row:not(.head) [data-cdel],[data-hadd],#hd_cAdd,[data-tf="scale"],#hd_wBox input,#hd_wBox select,#hd_wBox [data-mode],#hd_tDel','Mẫu đang dùng cho cột đã khoá');
  if(!ed.querySelector('.hd-lock'))ed.insertAdjacentHTML('afterbegin',lockNote(`Mẫu này đang dùng cho cột đã khoá (<b>${esc(w)}</b>) nên không sửa được tiêu chí và cách tính. Cần phiếu khác thì bấm <b>Nhân đôi mẫu</b>.`))}
function lockClassTab(){const c=cls(),L=lockedOf(c);if(!L.length)return;const m=$('#hd_main');
  c.asm.forEach((A,i)=>{if(isLk(c,A)){const r=m.querySelector(`.asm-row[data-ai="${i}"]`);if(r){r.classList.add('lk');off(r,'[data-af="weight"],[data-af="tpl"],[data-at],[data-adel]',WHY)}}});
  off(m,'#hd_kDel,[data-sdel],[data-imp="replace"]','Lớp có cột đang khoá điểm');
  if(L.some(A=>A.type==='rubric'))off(m,'[data-sf="group"],[data-move]','Lớp có cột thuyết trình đang khoá điểm');
  m.querySelector('.panel .ph').insertAdjacentHTML('afterend',lockNote(`Đang khoá điểm: <b>${L.map(A=>esc(A.short||A.name)).join(', ')}</b>.`))}
function lockGrade(){const c=cls(),A=curA();if(!isLk(c,A)){if(lockedOf(c).some(x=>x.type==='rubric'))off($('#hd_main'),'[data-move]','Lớp có cột thuyết trình đang khoá điểm');return}
  const sec=$('#hd_main .gwrap section');if(!sec)return;off(sec,'input,textarea,select,button:not([data-gnav])',WHY);
  sec.insertAdjacentHTML('afterbegin',lockNote(`Cột <b>${esc(A.short||A.name)}</b> đang khoá điểm, chỉ xem được.`))}
function lockRec(){const c=cls();lockedOf(c).forEach(A=>{off($('#hd_main'),`[data-ma="${A.id}"],#hd_rPA option[value="${A.id}"]`,WHY)});
  const A=c.asm.find(x=>x.id===UI.ma);if(UI.rv==='enter'&&isLk(c,A))off($('#hd_main'),'#hd_eExamGo',WHY);
  if(UI.rv==='adj'&&isLk(c,adjPick(c)))off($('#hd_main'),'[data-xd],[data-xw],[data-xs],#hd_xAll,#hd_xD,#hd_xW,[data-xq],#hd_xGo,#hd_xClr',WHY)}
host.addEventListener('click',e=>{if(e.target.closest('[data-tab-safe]')){UI.tab='safe';BK.gid=null;render();toTop()}});

const REASON={auto:'Tự động khi đang chấm',big:'Trước khi nhiều điểm bị đổi hoặc xoá',tpl:'Trước khi đổi phiếu của cột',rubric:'Trước khi sửa mẫu phiếu',delete:'Trước khi xoá lớp',lock:'Lúc khoá điểm',manual:'Bạn bấm sao lưu',before_restore:'Trước khi khôi phục',first:'Bản đầu tiên'};
const dt=x=>{const d=new Date(x);return `${pad2(d.getHours())}:${pad2(d.getMinutes())} · ${WD[d.getDay()]} ${pad2(d.getDate())}/${pad2(d.getMonth()+1)}/${d.getFullYear()}`};
/* tính điểm của bản sao lưu bằng chính mẫu phiếu lúc đó */
function withSnap(b,fn){const keep=S;try{const c=normClass(JSON.parse(JSON.stringify(Object.assign({},b.data,{id:b.gid}))));S={templates:(b.rubrics||[]).map(r=>normTpl(JSON.parse(JSON.stringify(Object.assign({quick:[],criteria:[]},r.data,{id:r.id}))))),classes:[c]};if(!S.templates.length)S.templates=[normTpl({id:'-',criteria:[],quick:[]})];return fn(c)}finally{S=keep}}
function rSafe(){
  const c=cls(),m=$('#hd_main');
  const head=`<div class="ph"><div><h2>Khoá & sao lưu · ${esc(c.name)}</h2><p>Khoá cột đã chấm xong để không ai (kể cả bạn) lỡ tay sửa. Mọi thay đổi điểm đều được sao lưu để quay lại được.</p></div>${classChips()}</div>`;
  if(!LK.ready){m.innerHTML=`<div class="panel">${head}<div class="box"><p>${!LIVE?'Cần nối Supabase để khoá và sao lưu điểm.':LK.missing?'Chạy file <code>migration_v140_khoa_sao_luu.sql</code> trong Supabase SQL Editor một lần, rồi tải lại trang.':esc(LK.err||'Chưa tải được trạng thái khoá.')}</p></div></div>`;return}
  if(BK.gid!==c.id){BK={gid:c.id,list:null,del:BK.del,view:null,ask:null,err:'',busy:false};loadBK()}
  const L=lockedOf(c),q=BK.ask,un=c.asm.filter(A=>!isLk(c,A));
  const form=q?`<form class="hd-pw" id="hd_pwF" autocomplete="off"><b>${q.k==='set'?'Đặt mật khẩu khoá điểm':q.k==='chg'?'Đổi mật khẩu khoá điểm':'Mở khoá '+q.aids.map(i=>esc((c.asm.find(A=>A.id===i)||{}).short||'')).join(', ')}</b>
    ${q.k==='set'?'<span class="hint">Dùng chung cho mọi lớp, ít nhất 6 ký tự. Nên khác mật khẩu đăng nhập Knoworld.</span>':''}
    <div class="acts">${q.k!=='set'?`<input class="in" type="password" name="old" placeholder="${q.k==='chg'?'Mật khẩu hiện tại':'Mật khẩu khoá điểm'}" aria-label="Mật khẩu khoá điểm" autocomplete="off" required>`:''}${q.k!=='un'?'<input class="in" type="password" name="pw" placeholder="Mật khẩu mới" aria-label="Mật khẩu mới" autocomplete="new-password" minlength="6" required><input class="in" type="password" name="pw2" placeholder="Nhập lại" aria-label="Nhập lại mật khẩu mới" autocomplete="new-password" required>':''}
    <button class="btn pri" type="submit"${BK.busy?' disabled':''}>${q.k==='un'?'Mở khoá':'Lưu mật khẩu'}</button><button class="btn" type="button" data-bk="cancel">Huỷ</button></div>${BK.err?`<p class="hd-err" role="alert">${esc(BK.err)}</p>`:''}</form>`:'';
  m.innerHTML=`<div class="panel">${head}
  <div class="box"><h3>Khoá điểm <span class="acts">${LK.hasPw?'<button class="btn sm" data-bk="chg">Đổi mật khẩu</button>':''}${un.length>1&&LK.hasPw?'<button class="btn sm pri" data-bk="lockall">🔒 Khoá tất cả cột</button>':''}${L.length>1?'<button class="btn sm" data-bk="unall">Mở khoá tất cả</button>':''}</span></h3>
    ${LK.hasPw||q?'':'<div class="hd-ask"><p><b>Chưa có mật khẩu khoá điểm.</b> Đặt một lần, dùng cho mọi lớp.</p><div class="acts"><button class="btn pri sm" data-bk="set">Đặt mật khẩu</button></div></div>'}${form}
    <div class="hd-lks">${c.asm.map(A=>{const k=isLk(c,A),n=markedIn(c,A),at=LK.at.get(c.id+'|'+A.id),bw=A.type==='rubric'?[...new Set(Object.entries(A.bw||{}).filter(([sid])=>c.students.some(s=>s.id===sid)).map(x=>x[1]))].map(i=>c.asm.find(x=>x.id===i)).filter(x=>x&&!isLk(c,x)):[];
      return `<div class="hd-lkr${k?' on':''}"><span class="ab">${esc(A.short||'?')}</span><div><b>${esc(A.name)}</b><small>${A.weight}% · đã có điểm ${n}/${c.students.length} bạn${k&&at?' · khoá lúc '+dt(at):''}</small>${bw.length?`<small class="w">Có bạn lấy điểm thuyết trình từ ${bw.map(x=>esc(x.short)).join(', ')}, nên điểm của bạn đó còn đổi theo cho tới khi khoá cả cột đó.</small>`:''}</div>${k?`<button class="btn sm" data-un="${A.id}">Mở khoá</button>`:`<button class="btn sm pri" data-lk="${A.id}"${LK.hasPw?'':' disabled title="Đặt mật khẩu trước"'}>🔒 Khoá</button>`}</div>`}).join('')}</div></div>
  ${BK.view?viewHTML(c):''}
  <div class="box"><h3>Bản sao lưu <span class="acts"><button class="btn sm" data-bk="file" title="File .json gồm mọi lớp và mẫu phiếu">⬇ Tải tất cả lớp về máy</button><button class="btn sm pri" data-bk="now">Sao lưu lớp này ngay</button></span></h3>
    <p class="hint" style="margin:0 0 10px">Máy tự sao lưu trước khi nhiều điểm bị đổi, khi đổi phiếu, sửa phiếu, xoá; và cách nhau 10 phút trong lúc bạn chấm.</p>
    ${BK.list==null?'<p class="hint">Đang tải…</p>':!BK.list.length?'<p class="hint">Chưa có bản nào. Bản đầu tiên sẽ có khi bạn sửa điểm, hoặc bấm “Sao lưu lớp này ngay”.</p>':`<div class="hd-bks">${BK.list.map(b=>`<div class="hd-bkr${BK.view&&BK.view.id===b.id?' on':''}"><b class="mono">${dt(b.created_at)}</b><span>${esc(REASON[b.reason]||b.reason)}</span><button class="btn sm" data-bv="${b.id}">Xem & khôi phục</button></div>`).join('')}</div>`}</div>
  ${(()=>{const seen=new Set(),D=(BK.del||[]).filter(b=>!S.classes.some(x=>x.id===b.gid)&&!seen.has(b.gid)&&seen.add(b.gid));return D.length?`<div class="box"><h3>Lớp đã xoá <small>${D.length} lớp khôi phục được</small></h3><div class="hd-bks">${D.map(b=>`<div class="hd-bkr"><b>${esc(b.name)}</b><span>${esc(b.course)} · xoá lúc ${dt(b.created_at)}</span><button class="btn sm" data-bdel="${b.id}">Khôi phục lớp</button></div>`).join('')}</div></div>`:''})()}
  </div>`;
  const f=$('#hd_pwF input');if(f&&!BK.busy)f.focus();
}
function viewHTML(c){const b=BK.view,now=new Map(c.students.map(s=>[s.id,s]));
  const snap=withSnap(b,x=>({asm:x.asm.map(A=>({id:A.id,short:A.short||A.name,n:markedIn(x,A)})),rows:x.students.map(s=>({id:s.id,mssv:s.mssv,name:s.name,v:x.asm.map(A=>asmScore(x,A,s))}))}));
  const cur=(aid,sid)=>{const A=c.asm.find(x=>x.id===aid),s=now.get(sid);return A&&s?asmScore(c,A,s):undefined};let diff=0;
  const body=snap.rows.map((r,i)=>`<tr style="cursor:default"><td class="mono" style="color:var(--muted)">${i+1}</td><td class="mono">${esc(r.mssv)}</td><td>${esc(r.name)}</td>${r.v.map((v,k)=>{const w=cur(snap.asm[k].id,r.id),d=(w??null)!==(v??null);if(d)diff++;return `<td class="num${d?' hd-df':''}">${fmt(v)}${d?`<small>nay ${fmt(w)}</small>`:''}</td>`}).join('')}</tr>`).join('');
  return `<div class="box hd-view"><h3><span>Bản lúc ${dt(b.created_at)} <small>${esc(REASON[b.reason]||b.reason)}</small></span><button class="btn sm" data-bk="close">Đóng</button></h3>
   <p style="margin:0 0 10px">${diff?`<b>${diff} ô điểm khác với hiện tại</b> (ô tô màu, số nhỏ là điểm đang có).`:'Điểm tính ra giống hệt hiện tại.'}</p>
   <div class="acts" style="margin-bottom:12px">${snap.asm.map(A=>{const k=LK.set.has(c.id+'|'+A.id);return `<button class="btn sm" data-br="${A.id}"${k||BK.busy?' disabled':''}${k?` title="${WHY}, mở khoá trước"`:''}>Khôi phục cột ${esc(A.short)} (${A.n} bạn)${k?' 🔒':''}</button>`}).join('')}<button class="btn sm danger" data-br=""${BK.busy?' disabled':''}>Khôi phục cả lớp</button></div>
   <div class="tw" style="max-height:46vh;overflow:auto"><table class="rec"><thead><tr><th>#</th><th>MSSV</th><th>Họ tên</th>${snap.asm.map(A=>`<th class="num">${esc(A.short)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div></div>`}
async function loadBK(){const g=BK.gid;try{const [l,d]=await Promise.all([store.listBackups(g),store.listDeleted()]);if(BK.gid!==g||dead)return;BK.list=l;BK.del=d}catch(e){if(BK.gid===g)BK.list=[];toast(e.message)}if(!dead&&UI.tab==='safe'&&!BK.ask)rSafe()}
async function act(fn,msg){if(BK.busy)return;BK.busy=true;BK.err='';try{await saveNow();const r=await fn();await loadLocks();BK.ask=null;BK.busy=false;if(dead)return;if(msg)toast(typeof msg==='function'?msg(r):msg);if(UI.tab==='safe'){rSafe();loadBK()}}
  catch(e){BK.busy=false;if(dead)return;if(BK.ask)BK.err=e.message;else toast(e.message);if(UI.tab==='safe')rSafe()}}
$('#hd_main').addEventListener('submit',e=>{if(e.target.id!=='hd_pwF')return;e.preventDefault();const F=new FormData(e.target),q=BK.ask,c=cls();if(!q)return;
  if(q.k!=='un'&&F.get('pw')!==F.get('pw2')){BK.err='Hai lần nhập mật khẩu chưa giống nhau.';rSafe();return}
  if(q.k==='un')act(()=>store.unlockCols(c.id,q.aids,String(F.get('old'))),'Đã mở khoá. Sửa xong nhớ khoá lại.');
  else act(()=>store.setLockPw(String(F.get('pw')),q.k==='chg'?String(F.get('old')):null),'Đã lưu mật khẩu khoá điểm')});
$('#hd_main').addEventListener('click',async e=>{if(UI.tab!=='safe')return;const c=cls();
  const k=e.target.closest('[data-lk]');if(k){act(()=>store.lockCols(c.id,[k.dataset.lk]),'Đã khoá và sao lưu');return}
  const u=e.target.closest('[data-un]');if(u){BK.ask={k:'un',aids:[u.dataset.un]};BK.err='';rSafe();return}
  const v=e.target.closest('[data-bv]');if(v){try{await saveNow();const b=await store.getBackup(+v.dataset.bv);if(BK.gid!==b.gid)return;BK.view=b;rSafe();const el=$('.hd-view');if(el)el.scrollIntoView({block:'start',behavior:'smooth'})}catch(err){toast(err.message)}return}
  const r=e.target.closest('[data-br]');if(r){if(!confirmDel(r,'Bấm lần nữa để khôi phục'))return;const id=BK.view.id,aid=r.dataset.br;
    act(async()=>{await store.restoreBackup(id,aid);BK.view=null;await reloadAll()},'Đã khôi phục. Bản ngay trước đó cũng được sao lưu.');return}
  const d=e.target.closest('[data-bdel]');if(d){act(async()=>{const x=await store.restoreBackup(+d.dataset.bdel);UI.cid=x.gid;UI.fs='';UI.ft='';saveFilter();await reloadAll()},'Đã khôi phục lớp');return}
  const b=e.target.closest('[data-bk]');if(!b)return;const t=b.dataset.bk;
  if(t==='set'||t==='chg'){BK.ask={k:t};BK.err='';rSafe()}
  else if(t==='cancel'){BK.ask=null;BK.err='';rSafe()}
  else if(t==='close'){BK.view=null;rSafe()}
  else if(t==='unall'){BK.ask={k:'un',aids:lockedOf(c).map(A=>A.id)};BK.err='';rSafe()}
  else if(t==='lockall')act(()=>store.lockCols(c.id,c.asm.map(A=>A.id)),'Đã khoá mọi cột và sao lưu');
  else if(t==='now')act(()=>store.backupNow(c.id),'Đã sao lưu');
  else if(t==='file'){try{await saveNow();const x=await store.loadAll(),n=new Date(),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'knoworld-hoidong',at:n.toISOString(),...x},null,1)],{type:'application/json'}));a.download=`Sao luu diem Phong Hoi Dong ${todayISO()} ${pad2(n.getHours())}h${pad2(n.getMinutes())}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);toast('Đã tải file sao lưu')}catch(err){toast(err.message)}}
});

init();
return {
  refresh() { if (S.classes.length) render(); },
  open(cid) { goto(cid); render(); }, // v141: Kho Điểm mở thẳng hồ sơ một lớp
  flush() { return saveT ? flush() : null; }, // v141: ghi thay đổi đang chờ trước khi Kho Điểm đọc
  destroy() { dead = true; if (saveT) { clearTimeout(saveT); flush(); } host.innerHTML = ''; },
};
}
