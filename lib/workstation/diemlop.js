// v141: cách tính điểm của Phòng Hội Đồng, tách ra để Kho Điểm hiện đúng cùng một con số (không chép công thức hai nơi).
// makeCalc(getS): getS() trả { templates, classes } đang xét. Hàm thuần, không đụng giao diện.
export function makeCalc(getS) {
const S={get templates(){return getS().templates},get classes(){return getS().classes}};
const r2=x=>Math.round(x*100)/100;
function normTpl(t){return Object.assign(t,{mode:t.mode||'weighted',gMax:t.gMax!=null?t.gMax:7,iMax:t.iMax!=null?t.iMax:3,langOn:!!t.langOn,langDef:t.langDef||'TV',langs:Array.isArray(t.langs)&&t.langs.length?t.langs:[{k:'TA',name:'Tiếng Anh',max:3},{k:'TV',name:'Tiếng Việt',max:2.5}]})}
const isPts=t=>t&&t.mode==='points';
const isHead=x=>!!x&&x.kind==='head';
const CR=t=>t.criteria.filter(x=>!isHead(x));
const sumMax=cs=>r2(cs.reduce((a,x)=>a+(+x.max||0),0));
const langMaxTop=t=>t.langOn?Math.max(...t.langs.map(l=>+l.max||0)):(+t.iMax||0);
function outOf(t){if(!isPts(t))return +t.scale||10;const G=t.criteria.some(x=>x.scope==='group'),I=t.criteria.some(x=>x.scope==='indiv');return r2((G?+t.gMax||0:0)+(I?langMaxTop(t):0))||10}
function mk(c,A){return {id:c.id,aid:A.id,name:c.name,course:c.course,lecturer:c.lecturer,date:(A.dates&&A.dates[0])||c.date,dates:A.dates||(A.dates=[]),sdate:A.sdate||(A.sdate={}),students:c.students,asmName:A.name,asmW:A.weight,tpl:A.tpl,gs:A.gs,is:A.is,gc:A.gc,sc:A.sc,topic:A.topic,ct:A.ct||(A.ct={}),lang:A.lang||(A.lang={}),bw:A.bw||(A.bw={})}}
const tplOf=c=>S.templates.find(t=>t.id===c.tpl)||S.templates[0];
const gkey=s=>s.group&&s.group.trim()?'g:'+s.group.trim():'s:'+s.id;
function val(c,cr,s){const o=cr.scope==='group'?c.gs[gkey(s)]:c.is[s.id];return o&&o[cr.id]!=null?o[cr.id]:null}
const contribOf=(c,s)=>c.ct&&c.ct[s.id]!=null?c.ct[s.id]:100;
/* v120: bạn vắng buổi thuyết trình ở cột này → lấy điểm thuyết trình (phần cá nhân) từ một cột chấm phiếu khác của cùng lớp.
   A.bw[sid] = id cột nguồn. Điểm mượn theo tỉ lệ: (điểm TT nguồn / tối đa nguồn) × tối đa ở cột này, ngôn ngữ theo cột nguồn. Điểm nội dung nhóm giữ nguyên. */
function bwSrc(c,s){const aid=c.bw&&c.bw[s.id];if(!aid||aid===c.aid)return null;const C=S.classes.find(x=>x.id===c.id);const A=C&&C.asm.find(a=>a.id===aid&&a.type==='rubric');if(!A)return null;if(!tplOf(A).criteria.some(x=>x.scope==='indiv'))return null;return {C,A}}
function result(c,s){const t=tplOf(c);const G=t.criteria.filter(x=>x.scope==='group'),I=t.criteria.filter(x=>x.scope==='indiv');
  const B=I.length&&!c._nb?bwSrc(c,s):null;let br=null;if(B){const X=mk(B.C,B.A);X._nb=1;br=result(X,s)}
  let filled=0;const sum=arr=>arr.reduce((x,cr)=>{const v=val(c,cr,s);if(v!=null){filled++;return x+v}return x},0);
  const gs=sum(G),fG=filled,is=br?0:sum(I),iF=filled-fG,gm=r2(G.reduce((a,x)=>a+(+x.max||0),0)),im=r2(I.reduce((a,x)=>a+(+x.max||0),0));
  const bOk=!!(br&&br.iN&&br.iF===br.iN);if(br&&bOk)filled+=I.length;
  const sc=+t.scale||10,ct=G.length&&t.useContrib?contribOf(c,s):100,mixed=!!(G.length&&I.length),pts=isPts(t);
  let lang=null,gT=sc,iT=sc;
  if(pts){gT=+t.gMax||0;iT=+t.iMax||0;if(t.langOn&&I.length){const k=(br&&br.lang)||(c.lang&&c.lang[s.id])||t.langDef;const L=t.langs.find(l=>l.k===k)||t.langs.find(l=>l.k===t.langDef)||t.langs[0];lang=L.k;iT=+L.max||0}}
  const pG=gm?gs/gm*gT:0,pI=br?(bOk&&br.iT?br.pI/br.iT*iT:0):(im?is/im*iT:0),wg=pts?0:(mixed?Math.min(100,Math.max(0,+t.wG||0)):(G.length?100:0));
  const conv=pts?pG*ct/100+pI:wg/100*pG*ct/100+(100-wg)/100*pI;
  const max=pts?r2((G.length?gT:0)+(I.length?iT:0)):sc;
  const bw=B?{aid:B.A.id,short:B.A.short||B.A.name,name:B.A.name,ok:bOk,pI:br.pI,iT:br.iT,lang:br.lang,iF:br.iF,iN:br.iN}:null;
  return {tot:r2(gs+is),filled,need:CR(t).length,done:filled===CR(t).length,conv:r2(conv),ms:r2(gm+im),gs:r2(gs),is:r2(is),gm,im,pG:r2(pG),pI:r2(pI),gAdj:r2(pG*ct/100),ct,mixed,wg,hasG:!!G.length,hasI:!!I.length,useCt:!!(G.length&&t.useContrib),pts,lang,gT,iT,max,iF,iN:I.length,bw}}
const GRADES=[{k:'A',min:8.5,r:'8,5 – 10',c:'#4fe0a0'},{k:'B',min:7,r:'7,0 – 8,4',c:'#7ee8ff'},{k:'C',min:6,r:'6,0 – 6,9',c:'#ffcf5a'},{k:'D',min:5,r:'5,0 – 5,9',c:'#ffa26b'},{k:'F',min:0,r:'dưới 5,0',c:'#ff6b7a'}];
const letterOf=x=>x==null?null:GRADES.find(g=>x>=g.min-1e-9).k;
const r1=x=>Math.round((x+1e-9)*10)/10;
/* v143: điểm cộng thêm. Điểm thực tế (A.scores hoặc phiếu chấm) giữ nguyên; phần cộng/trừ nằm riêng ở A.gc['+'][sid] = {d: số điểm, w: lý do}.
   Đặt trong gc (chỉ được đọc theo khoá nhóm 'g:…'/'s:…') để khoá điểm ở cơ sở dữ liệu (ws_asm_core, v140) chặn luôn phần này, không cần thêm SQL. */
const adjOf=(A,s)=>{const x=A.gc&&A.gc['+']&&A.gc['+'][s.id];return x&&+x.d?{d:+x.d,w:x.w||''}:null};
function setAdj(A,sid,d,w){A.gc=A.gc||{};const m=A.gc['+']||(A.gc['+']={});d=Math.max(-10,Math.min(10,r2(+d||0)));if(d)m[sid]={d,w:String(w||'').trim()};else delete m[sid];if(!Object.keys(m).length)delete A.gc['+']}
const plusAdj=(v,a)=>v==null||!a?v:Math.max(0,Math.min(10,r2(v+a.d)));
/* điểm thực tế của một cột, chưa cộng thêm */
function baseScore(c,A,s){if(A.type==='rubric'){const X=mk(c,A),r=result(X,s);if(!r.done||!r.need)return null;return r2(r.conv/outOf(tplOf(X))*10)}const v=A.scores[s.id];return v==null?null:v}
const asmScore=(c,A,s)=>plusAdj(baseScore(c,A,s),adjOf(A,s));
/* parts: v = điểm tính, b = điểm thực tế, a = phần cộng thêm (null nếu không có); total0 = tổng kết theo điểm thực tế */
function record(c,s){const parts=c.asm.map(A=>{const b=baseScore(c,A,s),a=adjOf(A,s);return {A,b,a,v:plusAdj(b,a)}});const W=c.asm.reduce((a,A)=>a+(+A.weight||0),0);
  const miss=parts.filter(x=>x.v==null),sum=parts.reduce((a,x)=>a+(x.v||0)*(+x.A.weight||0),0);
  const total=!miss.length&&W?r1(sum/W):null,total0=total==null?null:r1(parts.reduce((a,x)=>a+x.b*(+x.A.weight||0),0)/W);return {parts,total,total0,letter:letterOf(total),miss,W}}
/* bổ sung các ô còn thiếu của hồ sơ đọc thẳng từ cơ sở dữ liệu để tính điểm (không ghi ngược lại) */
function prep(d){const none={id:'-',criteria:[],quick:[]};return {templates:(d.templates&&d.templates.length?d.templates:[none]).map(t=>normTpl(Object.assign({quick:[],criteria:[]},t))),classes:(d.classes||[]).map(c=>Object.assign({},c,{students:c.students||[],asm:(c.asm||[]).map(A=>Object.assign({gs:{},is:{},gc:{},sc:{},topic:{},ct:{},scores:{},lang:{}},A))}))}}
return {r1,r2,normTpl,isPts,isHead,CR,sumMax,langMaxTop,outOf,mk,tplOf,gkey,val,contribOf,bwSrc,result,GRADES,letterOf,adjOf,setAdj,baseScore,asmScore,record,prep};
}
