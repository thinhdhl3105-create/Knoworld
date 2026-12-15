import './globals.css';
import Nav from './components/Nav';
import Footer from './components/Footer';
import { AuthProvider } from './components/AuthProvider';
import ReviewWidget from './components/ReviewWidget';
import VisitorGate from './components/VisitorGate';
import EngagementLayer from './components/EngagementLayer';
import HolidayLayer from './components/holiday/HolidayLayer';
import SiteChrome from './components/SiteChrome';
import InstallWidget from './components/InstallWidget';
import PlaneTransit from './components/PlaneTransit';
import IntroGate from './components/IntroGate';

export const metadata = {
  title: 'Knoworld — Explore knowledge like a universe',
  description: 'A celestial platform for scientific precision in knowledge discovery.',
  applicationName: 'Knoworld',
  appleWebApp: { capable: true, title: 'Knoworld', statusBarStyle: 'black-translucent' },
};

export const viewport = {
  themeColor: '#0e0b1f',
};

// v96: che trang chủ cho tới khi intro hiện (cùng điều kiện với public/kw-intro.js); tự mở sau 6s phòng khi script lỗi.
const INTRO_CSS = 'html.intro-pending body > * { visibility: hidden; } html.intro-pending body { background: #05060c; }';
const INTRO_BOOT = "(function(){try{var q=new URLSearchParams(location.search),ss=null;try{ss=sessionStorage.getItem('kw-intro-session')}catch(e){}"
  + "var on=location.pathname==='/'&&q.get('intro')!=='0'&&(q.has('intro')||(!location.hash.replace('#','')&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&ss!=='1'));"
  + "if(on){var h=document.documentElement;h.classList.add('intro-pending');setTimeout(function(){h.classList.remove('intro-pending')},6000)}}catch(e){}})();";

// v121: Thanh tab khi cài app trên máy tính.
//  • Cửa sổ app (máy tính, chuột) → chuyển sang /tabs (vỏ thanh tab), trừ khi đã tắt (localStorage kw-tabs-off).
//  • Trang chạy bên trong một tab: giữ hoạt cảnh khi tab bị ẩn, Ctrl/chuột giữa vào link → mở tab mới,
//    phím tắt Ctrl+T/W/Tab/1…9 chuyển lên thanh tab.
//  • Tắt thanh tab mà cửa sổ vẫn ở chế độ thanh tiêu đề gộp → chừa chỗ cho nút cửa sổ.
const TABS_CSS = 'html.kw-tabs-go body{visibility:hidden}'
  + '@media (display-mode: window-controls-overlay){html.kw-wco-plain body{padding-top:env(titlebar-area-height,0px)}'
  + 'html.kw-wco-plain body::before{content:"";position:fixed;left:0;top:0;width:100%;height:env(titlebar-area-height,0px);background:#0e0b1f;z-index:2147483000;-webkit-app-region:drag;app-region:drag}}';
const TABS_BOOT = "(function(){try{var w=window,d=document.documentElement,inT=false;"
  + "try{inT=w.top!==w&&w.parent.location.pathname==='/tabs'}catch(e){}"
  + "if(inT){d.classList.add('kw-in-tabs');"
  + "var raf=w.requestAnimationFrame.bind(w),caf=w.cancelAnimationFrame.bind(w),q={},n=0;w.__kwPaused=false;"
  + "w.requestAnimationFrame=function(cb){if(w.__kwPaused){n++;q[-n]=cb;return -n}return raf(cb)};"
  + "w.cancelAnimationFrame=function(id){if(id<0)delete q[id];else caf(id)};"
  + "w.__kwSetPaused=function(p){p=!!p;if(p===w.__kwPaused)return;w.__kwPaused=p;if(!p){var c=q;q={};for(var k in c)raf(c[k])}"
  + "try{w.dispatchEvent(new CustomEvent('kw-tab-visibility',{detail:{hidden:p}}))}catch(e){}};"
  + "var post=function(m){try{w.parent.postMessage(m,location.origin)}catch(e){}};"
  + "var lnk=function(e){var a=e.target&&e.target.closest&&e.target.closest('a[href]');if(!a||a.hasAttribute('download'))return null;var u;try{u=new URL(a.href,location.href)}catch(x){return null}if(u.origin!==location.origin)return null;return{a:a,url:u.pathname+u.search+u.hash}};"
  + "document.addEventListener('click',function(e){if(e.button!==0)return;var l=lnk(e);if(!l)return;var bl=l.a.target==='_blank';if(!(e.ctrlKey||e.metaKey||e.shiftKey||bl))return;e.preventDefault();e.stopImmediatePropagation();post({kw:'open',url:l.url,bg:!bl&&!e.shiftKey})},true);"
  + "document.addEventListener('auxclick',function(e){if(e.button!==1)return;var l=lnk(e);if(!l)return;e.preventDefault();e.stopImmediatePropagation();post({kw:'open',url:l.url,bg:true})},true);"
  + "document.addEventListener('mousedown',function(e){if(e.button===1&&lnk(e))e.preventDefault()},true);"
  + "w.addEventListener('keydown',function(e){if(!(e.ctrlKey||e.metaKey)||e.altKey)return;var k=e.key||'',l=k.toLowerCase();if(l==='t'||l==='w'||k==='Tab'||k==='PageUp'||k==='PageDown'||/^[1-9]$/.test(k)){e.preventDefault();e.stopImmediatePropagation();post({kw:'key',key:k,shift:e.shiftKey})}},true);"
  + "w.addEventListener('focus',function(){post({kw:'focus'})});return}"
  + "if(w.top!==w)return;var mm=function(s){return !!(w.matchMedia&&w.matchMedia(s).matches)};"
  + "var wco=mm('(display-mode: window-controls-overlay)'),app=wco||mm('(display-mode: standalone)'),ua=navigator.userAgent||'';"
  + "var desk=mm('(hover: hover) and (pointer: fine)')&&!/Android|iPhone|iPad|iPod|Mobile/i.test(ua)&&!(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);"
  + "var off=false;try{off=localStorage.getItem('kw-tabs-off')==='1'}catch(e){}"
  + "if(app&&desk&&!off&&location.pathname!=='/tabs'){d.classList.add('kw-tabs-go');location.replace('/tabs#open='+encodeURIComponent(location.pathname+location.search+location.hash));return}"
  + "if(wco&&location.pathname!=='/tabs')d.classList.add('kw-wco-plain')}catch(e){}})();";

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: INTRO_CSS }} />
        <script dangerouslySetInnerHTML={{ __html: INTRO_BOOT }} />
        <style dangerouslySetInnerHTML={{ __html: TABS_CSS }} />
        <script dangerouslySetInnerHTML={{ __html: TABS_BOOT }} />
      </head>
      <body className="bg-background text-on-background min-h-screen flex flex-col">
        <AuthProvider>
          {/* v64: Creative City (/creative) là thành phố riêng -> không hiện các lớp của Knoworld City */}
          <SiteChrome><Nav /></SiteChrome>
          <main className="flex-1">{children}</main>
          <SiteChrome>
            <Footer />
            <ReviewWidget />
            <VisitorGate />
            <EngagementLayer />
            <HolidayLayer />
          </SiteChrome>
          <InstallWidget />
          {/* v89: máy bay chở bạn qua khi đi tới / rời WorkStation */}
          <PlaneTransit />
          {/* v96: intro chào khi vào trang chủ */}
          <IntroGate />
        </AuthProvider>
      </body>
    </html>
  );
}
