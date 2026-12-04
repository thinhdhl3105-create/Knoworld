'use client';

// v93: PARTY ISLANDS trên điện thoại — /party?r=PIN (quét QR trên màn chiếu Game Island).
import { useEffect, useRef, useState } from 'react';
import { mountLivePhone } from '@/lib/partyLive';

const clean = (s) => String(s || '').replace(/\D/g, '').slice(0, 6);

export default function PartyPhonePage() {
  const [code, setCode] = useState('');
  const [ready, setReady] = useState(false);
  const [pin, setPin] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    const r = clean(new URLSearchParams(window.location.search).get('r'));
    let last = ''; try { last = localStorage.getItem('kw_party_last') || ''; } catch { /* ignore */ }
    setCode(r); setPin(r || last); setReady(true);
  }, []);

  useEffect(() => {
    if (!code || !ref.current) return undefined;
    try { localStorage.setItem('kw_party_last', code); } catch { /* ignore */ }
    const app = mountLivePhone(ref.current, code, {
      onLeave: () => { const u = new URL(window.location.href); u.searchParams.delete('r'); window.history.replaceState(null, '', u); setCode(''); },
    });
    return () => app.destroy();
  }, [code]);

  if (!ready) return <div className="pp-root" />;
  if (!code) {
    return (
      <div className="pp-root">
        <div className="pp-wrap">
          <section className="pp-card pp-enter">
            <div className="pp-logo" aria-hidden="true"><span /><span /><span /></div>
            <div className="pp-kicker">Knoworld · Game Island</div>
            <h1>Party Islands</h1>
            <p className="pp-muted">Nhập mã phòng 6 số trên màn chiếu, hoặc quét mã QR.</p>
            <form onSubmit={(e) => { e.preventDefault(); const c = clean(pin); if (c.length === 6) { const u = new URL(window.location.href); u.searchParams.set('r', c); window.history.replaceState(null, '', u); setCode(c); } }}>
              <input inputMode="numeric" autoComplete="off" maxLength={6} value={pin} onChange={(e) => setPin(clean(e.target.value))} placeholder="123456" aria-label="Mã phòng" className="pp-pin" />
              <button className="pp-btn big" disabled={clean(pin).length !== 6}>Vào phòng</button>
            </form>
          </section>
        </div>
      </div>
    );
  }
  return <div className="pp-root" ref={ref} />;
}
