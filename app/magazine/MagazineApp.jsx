'use client';

// v76: SẠP BÁO GÓC NHÌN — dùng chung cho Knoworld City (/magazine) và Creative City (/creative/magazine).
// ?so=<id> mở một số để đọc; không có thì hiện kệ báo.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/app/components/AuthProvider';
import MagReader, { Cover, splitIssue } from './MagReader';
import {
  MAG_NAME, fetchShelf, fetchIssue, fetchKeeps, addKeep, toggleHeart, isHearted, magError,
  readProgress, saveProgress, isMagAdmin,
  magLayout,
} from '@/lib/magazine';
import './magazine.css';
import LiveScene from '@/app/components/scenes/LiveScene';

export const MAG_FONTS = 'https://fonts.googleapis.com/css2?family=Anton&family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,600;12..96,800&family=Caveat:wght@600&family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,700;1,9..144,400;1,9..144,600&family=IBM+Plex+Mono:wght@500&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400&display=swap';
export function MagFonts() { return <link rel="stylesheet" href={MAG_FONTS} />; }

// Bìa thu nhỏ: vẽ bìa thật ở khổ 820px rồi thu về vừa ô.
export function MiniCover({ issue, locked = false, children }) {
  const box = useRef(null);
  const [k, setK] = useState(0.25);
  useEffect(() => {
    const el = box.current; if (!el) return undefined;
    const fit = () => setK(el.clientWidth / 820);
    fit();
    const ro = new ResizeObserver(fit); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const n = Number(issue.layout) || 1;
  const chaps = useMemo(() => splitIssue(issue.blocks || []).chaps, [issue.blocks]);
  const style = issue.color ? (n === 3 ? { '--pg': issue.color, '--acc2': issue.color } : { '--acc': issue.color }) : undefined;
  return (
    <div ref={box} className={`mgs-cov${locked ? ' locked' : ''}`}>
      <div className="sc" style={{ transform: `scale(${k})` }} aria-hidden="true">
        <div className={`mgz L${n}`} style={style}><Cover I={issue} chaps={chaps} n={n} thumb /></div>
      </div>
      {children}
    </div>
  );
}

function Shelf({ city }) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    fetchShelf(city).then(setData).catch((e) => { setErr(magError(e)); setData({ issues: [], upcoming: [] }); });
  }, [city]);
  const creative = city === 'creative';
  const base = creative ? '/creative/magazine' : '/magazine';
  const fmtDate = (iso) => new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
  return (
    <main className={`mgs${creative ? ' creative' : ''}`} style={{ '--mg-top': creative ? '0px' : '76px' }}>
      <MagFonts />
      <div className="mg-wrap">
        {creative && (
          <div className="mgs-top">
            <Link href="/?city=creative" className="mgs-pill"><span className="material-symbols-outlined">arrow_back</span>Creative City</Link>
          </div>
        )}
        <section className="mgs-head">
          <span className="mg-eyebrow">Sạp Báo · {creative ? 'Creative City' : 'Knoworld City'}</span>
          <h1>Tạp chí <em>{MAG_NAME}</em></h1>
          <p>Mỗi số là một bài học, viết và dàn trang như một tạp chí. Chọn một số trên kệ để đọc.</p>
          {isMagAdmin(user) && !creative && (
            <div><Link href="/magazine/toa-soan" className="mgs-pill gold"><span className="material-symbols-outlined">edit_note</span>Tòa soạn</Link></div>
          )}
        </section>
        {/* v77: sạp báo sống động thay cho dải sọc mái hiên */}
        {data && <LiveScene id="mag" name="sạp báo" data={{ covers: data.issues.slice().sort((a, b) => a.no - b.no).map((it) => ({ no: it.no, color: it.color || magLayout(it.layout).color })) }} />}

        {!data ? <p className="mg-eyebrow" style={{ padding: '30px 0' }}>Đang bày báo lên kệ…</p>
          : data.issues.length + data.upcoming.length === 0 ? (
            <div className="mgs-empty"><b>Kệ báo đang chờ số đầu tiên</b><span>{err || 'Số mới sẽ lên kệ ngay khi thầy phát hành.'}</span></div>
          ) : (
            <section className="mgs-shelf" aria-label="Các số tạp chí">
              {data.issues.map((it) => {
                const p = readProgress(it.id);
                return (
                  <Link key={it.id} className="mgs-issue" href={`${base}?so=${it.id}`}>
                    <MiniCover issue={it} />
                    <div className="mgs-cap"><b>Số {String(it.no).padStart(2, '0')} · {it.lesson || it.title.replace(/\*/g, '')}</b><span>{it.read_min} phút</span></div>
                    <div className="mgs-prog" aria-label={`Đã đọc ${Math.round(p * 100)}%`}><i style={{ width: `${p * 100}%` }} /></div>
                  </Link>
                );
              })}
              {data.upcoming.map((it) => (
                <div key={it.id} className="mgs-issue">
                  <MiniCover issue={it} locked><div className="mgs-lock"><b>Sắp phát hành</b>Mở ngày {fmtDate(it.publish_at)}</div></MiniCover>
                  <div className="mgs-cap"><b>Số {String(it.no).padStart(2, '0')} · {it.lesson || it.title.replace(/\*/g, '')}</b><span>—</span></div>
                  <div className="mgs-prog"><i style={{ width: 0 }} /></div>
                </div>
              ))}
            </section>
          )}

        <section className="mgs-foot" aria-label="Cách đọc">
          <div className="mgs-note"><h3>Một bài học, một số báo</h3><p>Mỗi số là một bài thầy biên soạn từ sách và tài liệu, dàn trang như tạp chí để đọc trên điện thoại hay máy tính.</p></div>
          <div className="mgs-note"><h3>Đọc theo nhịp của em</h3><p>Thanh dưới mỗi bìa nhớ em đọc tới đâu. Không có bài kiểm tra, chỉ có hoạt động nhỏ "Thử ngay".</p></div>
          <div className="mgs-note"><h3>Câu mang về</h3><p>Cuối mỗi số, em ghim một câu mình mang về. Tường câu dùng chung cho Knoworld City và Creative City.</p></div>
        </section>
      </div>
    </main>
  );
}

function Reader({ id, city }) {
  const router = useRouter();
  const { user } = useAuth();
  const [issue, setIssue] = useState(undefined);
  const [keeps, setKeeps] = useState([]);
  const [heart, setHeart] = useState({ on: false, count: 0 });
  const wrap = useRef(null);
  const bar = useRef(null);
  const creative = city === 'creative';
  const base = creative ? '/creative/magazine' : '/magazine';

  useEffect(() => {
    let live = true;
    setIssue(undefined);
    fetchIssue(id).then((r) => {
      if (!live) return;
      setIssue(r || null);
      if (r) {
        setHeart({ on: false, count: r.hearts || 0 });
        isHearted(r.id).then((on) => live && setHeart((h) => ({ ...h, on })));
        fetchKeeps(r.id).then((k) => live && setKeeps(k));
      }
    }).catch(() => live && setIssue(null));
    window.scrollTo(0, 0);
    return () => { live = false; };
  }, [id]);

  // thanh tiến độ + lưu tiến độ đọc
  useEffect(() => {
    if (!issue) return undefined;
    const on = () => {
      const el = wrap.current; if (!el) return;
      const r = el.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - window.innerHeight)));
      if (bar.current) bar.current.style.width = `${(p * 100).toFixed(1)}%`;
      saveProgress(issue.id, p > 0.97 ? 1 : p);
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, [issue]);

  const onAdd = useCallback(async (txt) => {
    await addKeep(issue.id, txt, user?.user_metadata?.full_name || user?.email?.split('@')[0] || '', city);
    setKeeps(await fetchKeeps(issue.id));
  }, [issue, user, city]);
  const onHeart = async () => {
    setHeart((h) => ({ on: !h.on, count: Math.max(0, h.count + (h.on ? -1 : 1)) }));
    try { const r = await toggleHeart(issue.id); setHeart({ on: !!r.on, count: r.hearts }); } catch { /* giữ trạng thái tạm */ }
  };

  const top = creative ? '0px' : '76px';
  return (
    <main className="mgr" style={{ '--mg-top': top }}>
      <MagFonts />
      <div className="mgr-top">
        <div className="mg-wrap">
          <Link href={base}><span className="material-symbols-outlined">arrow_back</span>Sạp báo</Link>
          <span className="t">{issue ? `${MAG_NAME} · Số ${String(issue.no).padStart(2, '0')}` : MAG_NAME}</span>
          {issue && isMagAdmin(user) && <Link href={`/magazine/toa-soan?so=${issue.id}`}><span className="material-symbols-outlined">edit</span>Sửa</Link>}
        </div>
        <div className="mgr-bar" aria-hidden="true"><i ref={bar} /></div>
      </div>
      {issue === undefined && <p className="mgr-state">Đang mở số báo…</p>}
      {issue === null && (
        <div className="mgr-state">
          <p>Số này chưa phát hành hoặc không còn trên kệ.</p>
          <button type="button" className="mge-btn" style={{ color: '#17141f' }} onClick={() => router.push(base)}>Về sạp báo</button>
        </div>
      )}
      {issue && (
        <div ref={wrap}>
          <MagReader issue={issue} keep={{ list: keeps, onAdd, err: magError }} heart={{ ...heart, onToggle: onHeart }} />
        </div>
      )}
    </main>
  );
}

export default function MagazineApp({ city = 'knoworld' }) {
  const sp = useSearchParams();
  const id = sp.get('so');
  return id ? <Reader id={id} city={city} /> : <Shelf city={city} />;
}
