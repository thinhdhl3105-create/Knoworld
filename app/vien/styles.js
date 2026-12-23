// v130: CSS của Viện Nghiên Cứu, nằm trong Shadow DOM nên không đụng Tailwind của Knoworld.
export const CSS = `
:host{color-scheme:light;--bg:#e6edee;--card:#fff;--ink:#12262d;--mut:#51666e;--rule:#c9d5d8;--pet:#0d5a63;--pet2:#d5e8e8;--stamp:#c8321f;--stamp2:#fbe4e0;--amb:#8a5a00;--amb2:#fdeecb;--ok:#1d6b3f;--ok2:#dcf0e3;--hl:#ffe88a;--d:"Bricolage Grotesque","Be Vietnam Pro",sans-serif;--b:"Be Vietnam Pro",system-ui,sans-serif;--m:"JetBrains Mono",ui-monospace,monospace}
*{box-sizing:border-box}[hidden]{display:none!important}

button,input,select{font:inherit;color:inherit}button{cursor:pointer}
:focus-visible{outline:3px solid var(--stamp);outline-offset:2px}
h1,h2,h3{font-family:var(--d);line-height:1.15;margin:0;text-wrap:balance}p{margin:0}
header{position:sticky;top:0;z-index:9;background:var(--pet);color:#fff;display:flex;align-items:center;gap:20px;padding:0 24px}
.brand{font:800 20px var(--d);background:none;border:0;color:#fff;padding:14px 0;white-space:nowrap}
nav{display:flex;overflow-x:auto;scrollbar-width:none;flex:1}nav::-webkit-scrollbar{display:none}
nav button{background:none;border:0;color:#cfe5e6;padding:16px 12px 13px;border-bottom:3px solid transparent;white-space:nowrap;font-weight:500}
nav button:hover{color:#fff}nav button[aria-current=page]{color:#fff;border-color:var(--hl)}
main{max-width:1160px;margin:0 auto;padding:32px 24px 80px}
.head{max-width:760px;margin-bottom:24px}.head h1{font-size:clamp(28px,4vw,40px);font-weight:800;margin-bottom:8px}.head p{color:var(--mut);font-size:16px}
.card{background:var(--card);border-radius:10px;padding:20px}
.tag{display:inline-block;font-size:12.5px;font-weight:600;padding:2px 9px;border-radius:5px;background:var(--pet2);color:#0a444b;white-space:nowrap}
.tag.bad{background:var(--stamp2);color:#9a2212}.tag.warn{background:var(--amb2);color:#6d4700}.tag.ok{background:var(--ok2);color:var(--ok)}.tag.no{background:#e8edee;color:var(--mut)}
.pid{font:700 13px var(--m);color:var(--pet)}
mark{background:var(--hl);color:inherit;padding:1px 3px}
.src{font-size:13px;color:var(--mut)}
.more{margin-top:12px;border-top:1px solid var(--rule);padding-top:10px;font-size:14px;overflow-wrap:anywhere}.more summary{cursor:pointer;font-weight:600;min-height:28px}.more h4{margin:12px 0 4px;font-size:14px}.more a{color:inherit}
.btn{background:var(--pet);color:#fff;border:0;border-radius:7px;padding:10px 18px;font-weight:600}.btn:hover{background:#0a464d}.btn.alt{background:#fff;color:var(--pet);box-shadow:inset 0 0 0 1.5px var(--pet)}
.tabs{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:18px}.tabs button{border:0;background:#fff;border-radius:7px;padding:8px 15px;font-weight:600;color:var(--mut)}.tabs button[aria-pressed=true]{background:var(--ink);color:#fff}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:0;margin:20px 0 32px;background:#fff;border-radius:10px}.stats div{padding:16px 20px;border-left:1px solid var(--rule)}.stats div:first-child{border:0}.stats b{font:800 28px var(--d);display:block}.stats span{color:var(--mut);font-size:13.5px}
.two{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.alert{border-left:5px solid var(--stamp)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:14px}
.k{display:grid;grid-template-columns:92px 1fr;gap:3px 10px;font-size:14px;margin-top:10px}.k dt{color:var(--mut)}.k dd{margin:0}
.filters{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px;align-items:center}.filters input,.filters select{border:1.5px solid var(--rule);background:#fff;border-radius:7px;padding:8px 12px}.filters input{flex:1;min-width:200px}
.tw{overflow-x:auto;background:#fff;border-radius:10px}table{border-collapse:collapse;width:100%;font-size:14.5px}th,td{text-align:left;padding:11px 14px;border-bottom:1px solid var(--rule);vertical-align:top}th{font-weight:600;color:var(--mut);font-size:13px;white-space:nowrap}tr:last-child td{border:0}
.mx td.c,.mx th.c{text-align:center;padding:5px;min-width:62px}.mx td.c button{width:100%;min-width:44px;height:36px;border:0;border-radius:5px;background:var(--pet);color:#fff;font-weight:700}.mx td.c button:hover{background:#0a464d}.mx td.c button[aria-pressed=true]{background:var(--stamp)}.mx td.c span{display:block;height:36px;border-radius:5px;background:#edf2f3}
.quote{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:14px 0}.quote>div{background:#f3f7f7;padding:14px;border-radius:7px}.quote q{display:block;margin-bottom:6px}
.drop{border:2.5px dashed #7ba3a8;border-radius:12px;padding:22px;background:#f3f8f8}.file{display:flex;gap:12px;align-items:center;width:100%;text-align:left;background:#fff;border:1.5px solid var(--rule);border-radius:8px;padding:11px 14px;margin-top:8px}.file:hover,.file[aria-pressed=true]{border-color:var(--pet)}.file i{flex:none;font:700 11px var(--m);background:var(--stamp);color:#fff;border-radius:4px;padding:5px 6px}
.steps{list-style:none;padding:0;margin:18px 0;display:grid;gap:7px}.steps li{color:#8a9ba0}.steps li.on{color:var(--ink);font-weight:600}.steps li.ok{color:var(--ok)}
.gates{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:18px 0}.gate{background:#fff;border-radius:10px;padding:16px;border-top:5px solid var(--rule);opacity:.45;transition:opacity .3s}.gate.show{opacity:1}.gate.show.bad{border-color:var(--stamp)}.gate.show.warn{border-color:#d99a1c}.gate b{font-family:var(--d);font-size:17px;display:block}.gate p{font-size:14px;margin-top:4px}
.verdict{display:flex;gap:26px;align-items:center;background:#fff;border-radius:12px;padding:24px;margin:18px 0}.st{flex:none;border:4px solid var(--stamp);color:var(--stamp);font:800 21px/1.15 var(--d);padding:12px 16px;border-radius:8px;transform:rotate(-5deg);max-width:210px;text-align:center}
.must{counter-reset:m;list-style:none;padding:0;margin:0;display:grid;gap:12px}.must li{counter-increment:m;background:#fff;border-radius:10px;padding:18px 20px 18px 60px;position:relative}.must li::before{content:counter(m);position:absolute;left:20px;top:14px;font:800 27px var(--d);color:var(--stamp)}.must h3{font-size:18px}.fix{margin-top:8px;color:var(--ok);font-weight:500}
h2{font-size:24px;margin:34px 0 14px}
ul.pl{padding-left:20px;margin:8px 0 0}ul.pl li{margin:4px 0}
.gap{display:grid;grid-template-columns:52px 1fr;gap:4px 12px}
pre{font:500 13.5px/1.7 var(--m);background:#fff;border-radius:10px;padding:18px;overflow-x:auto;margin:0}
footer{color:var(--mut);font-size:13.5px;border-top:1px solid #bccacd;margin-top:44px;padding-top:16px}
@container(max-width:760px){.stats{grid-template-columns:1fr 1fr}.stats div{border:0}.two,.quote{grid-template-columns:1fr}.gates{grid-template-columns:1fr 1fr}.verdict{flex-direction:column;align-items:flex-start}.stage{overflow-x:auto}.stage svg{width:860px}.must li{padding:52px 16px 16px}.grid{grid-template-columns:1fr}}

:host{position:fixed;inset:0;display:block;background:var(--bg);color:var(--ink);font:15px/1.6 var(--b);z-index:1}.app{height:100%;display:flex;flex-direction:column;overflow:hidden}header{position:relative;flex:none}
#world{position:relative;flex:1;min-height:0;background:#a9c98c;overflow:hidden}:host([data-night="1"]) #world{background:#1c2b2c}#cv{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab}
#labels{position:absolute;inset:0;pointer-events:none;overflow:hidden}.lb{position:absolute;left:0;top:0;pointer-events:auto;border:0;background:#fff;border-radius:8px;padding:6px 12px 7px;text-align:center;box-shadow:0 3px 10px rgba(40,25,10,.28);transition:opacity .25s;line-height:1.25;white-space:nowrap}.lb b{display:block;font:800 15px var(--d)}.lb span{font-size:12.5px;color:var(--mut)}.lb.hot{background:var(--stamp);color:#fff}.lb.hot span{color:#ffe3dd}.lb:hover{background:var(--hl);color:var(--ink)}.lb:hover span{color:var(--ink)}.lb.off{opacity:0;pointer-events:none;visibility:hidden}
.ctl{position:absolute;left:16px;bottom:16px;display:flex;gap:6px}.ctl button{min-width:44px;height:44px;border:0;border-radius:8px;background:#fff;font-weight:700;padding:0 12px;box-shadow:0 2px 8px rgba(40,25,10,.22)}.ctl button:hover{background:var(--hl)}
#panel{position:absolute;top:0;right:0;bottom:0;width:min(680px,54%);background:var(--bg);box-shadow:-6px 0 26px rgba(20,20,20,.25);transform:translateX(105%);visibility:hidden;transition:transform .45s cubic-bezier(.2,.8,.2,1),visibility .45s;display:flex;flex-direction:column}#panel.open{transform:none;visibility:visible}#panel.full{width:100%}
.pbar{display:flex;justify-content:flex-end;gap:6px;padding:10px 16px 0;flex:none}.pbar button{border:0;background:#fff;border-radius:7px;min-height:40px;padding:0 14px;font-weight:600}.pbar button:hover{background:var(--hl)}
main{flex:1;overflow:auto;width:100%;max-width:none;padding:12px 24px 50px;container-type:inline-size;outline:none}#panel.full main{padding-inline:max(24px,calc(50% - 580px))}.head h1{font-size:30px}
#fail{position:absolute;inset:0;overflow:auto;padding:20px}
@media(max-width:760px){header{padding:0 14px;gap:10px}.brand{font-size:16px}#panel{top:auto;left:0;width:100%;height:66%;transform:translateY(105%);box-shadow:0 -6px 26px rgba(20,20,20,.25);border-radius:14px 14px 0 0;overflow:hidden}#panel.full{height:100%;border-radius:0}main{padding:8px 16px 40px}.lb{padding:4px 8px 5px}.lb b{font-size:12px}.lb span{display:none}.ctl{left:10px;bottom:10px}}
@media(prefers-reduced-motion:reduce){#panel{transition:none}}

.home{color:#cfe5e6;text-decoration:none;font-weight:600;white-space:nowrap;padding:8px 0}.home:hover{color:#fff;text-decoration:underline}
.sync{display:grid;gap:12px}.sync .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.drop.over{background:#e2f3ef;border-color:var(--pet)}
.act{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.act button{border:0;border-radius:6px;padding:7px 12px;font-weight:600;background:var(--pet2);color:#0a444b;min-height:36px}.act button:hover{background:var(--hl);color:var(--ink)}
.toast{position:absolute;left:50%;bottom:22px;transform:translateX(-50%);background:var(--ink);color:#fff;border-radius:8px;padding:12px 18px;max-width:min(560px,92%);z-index:20;box-shadow:0 6px 24px rgba(0,0,0,.35)}
.boot{height:100%;display:grid;place-items:center;text-align:center;padding:24px}.boot .card{max-width:520px}
code{font:500 13px var(--m);background:#eef3f3;padding:2px 5px;border-radius:4px}
@media(max-width:760px){.home{font-size:13px}.home[href="/workstation"]{display:none}}
`;
