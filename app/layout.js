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

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: INTRO_CSS }} />
        <script dangerouslySetInnerHTML={{ __html: INTRO_BOOT }} />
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
