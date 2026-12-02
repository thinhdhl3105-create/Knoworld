'use client';

// v64: CREATIVE CITY — màn chiếu của giáo viên (chỉ tài khoản admin).
// Chọn/tạo phòng, chuyển trạm cho cả lớp, điều khiển câu đố Tiên Đoán, bấm giờ vẽ,
// duyệt tranh, xem Phòng Tranh & word cloud cỡ lớn, sửa bộ câu hỏi và danh sách thương hiệu.
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { useAuth } from '@/app/components/AuthProvider';
import {
  CC_ADMIN_EMAIL, CC_STATIONS, ccChannel, ccError, ccState, normRoom,
  adminRooms, adminCreateRoom, adminUpdateRoom, adminResetRoom, adminPlayers, adminQuestions, adminSaveQuestion,
  adminDeleteQuestion, adminUploadQuizImage, adminArt, adminSetArt, adminBrands, adminSaveBrand, adminDeleteBrand,
  adminClearWords, adminQuiz, adminDraw, adminShuffleQuestions, adminScans, withZoom, parseQuizImage,
  adminDeleteRoom, ccZone, ccStation, joinLink, CC_ZONES, randomPin, publicUrl, CC_ANON,
  adminRoomCounts, adminAsks, adminAsksExport, adminSetAsk, adminPinAsk, adminClearAsks, adminSetDrawPrompt, CC_ZONE_VIEWS, CC_QUIZ_SECONDS, CC_QUIZ_COUNT,
} from '@/lib/creative';
import { Av, Board, Cloud, Pin, QuizPhoto, Ring, Shape, TILE_COLORS } from '../ui';
import { HostWords, HostLab, HostSurvey, downloadWordsXlsx, downloadLabXlsx, downloadSurveyXlsx } from './islandsHost';
import LiveScene from '@/app/components/scenes/LiveScene';
import { CC_DISTRICTS } from '@/app/components/city/ccDistricts';
import { CC_SCENE } from '@/app/components/scenes/sceneArt';

const ms = (iso) => (iso ? Date.parse(iso) : 0);
const fmtClock = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
const zoneName = (z) => ccStation(z)?.full || 'Cả thành phố';

// v79: TẢI VỀ — tranh của một lớp (.zip) và câu hỏi Đảo Câu Hỏi kèm họ tên (.xlsx)
const safeName = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
  .replace(/[^A-Za-z0-9 _-]+/g, '').trim().replace(/\s+/g, '-').slice(0, 40) || 'x';
const stamp = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`; };
const fmtTime = (iso) => (iso ? new Date(iso).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob); const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
const ART_STATUS = { ok: 'Đang hiện', pending: 'Chờ duyệt', hidden: 'Đã ẩn' };
async function downloadArtZip(code, title, onProgress) {
  const all = await adminArt(code);
  const list = all.filter((a) => a.status !== 'hidden').reverse(); // cũ -> mới
  if (!list.length) throw new Error('Lớp này chưa có tranh nào để tải.');
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const rows = [['STT', 'File', 'Tác giả', 'Đề', 'Tim', 'Trạng thái', 'Nộp lúc']];
  let n = 0; let fail = 0;
  for (const a of list) {
    n += 1; onProgress?.(n, list.length);
    const ext = (String(a.image_path).match(/\.(png|jpe?g|webp)$/i) || [, 'png'])[1].toLowerCase();
    const file = `${String(n).padStart(2, '0')}_${safeName(a.author)}_${safeName(a.brand)}.${ext}`;
    try {
      const res = await fetch(publicUrl(a.image_path)); if (!res.ok) throw new Error(String(res.status));
      zip.file(file, await res.blob());
      rows.push([n, file, a.author, a.brand || '', a.hearts || 0, ART_STATUS[a.status] || a.status, fmtTime(a.created_at)]);
    } catch { fail += 1; }
  }
  const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
  zip.file('danh-sach-tranh.csv', `\ufeff${csv}`);
  saveBlob(await zip.generateAsync({ type: 'blob' }), `Tranh_${code}_${safeName(title)}_${stamp()}.zip`);
  return { count: list.length - fail, fail };
}
const ASK_STATUS = { new: 'Chưa trả lời', answered: 'Đã trả lời', hidden: 'Đã ẩn' };
async function downloadAsksXlsx(code, title) {
  const list = await adminAsksExport(code);
  if (!list.length) throw new Error('Lớp này chưa có câu hỏi nào.');
  const XLSX = await import('xlsx');
  const rows = list.map((a, i) => ({
    STT: i + 1, 'Họ tên': a.author_name || 'Ẩn danh', 'Câu hỏi': a.body, 'Bạn cũng muốn hỏi': a.votes || 0,
    'Trạng thái': ASK_STATUS[a.status] || a.status, 'Gửi lúc': fmtTime(a.created_at),
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [{ wch: 5 }, { wch: 26 }, { wch: 70 }, { wch: 12 }, { wch: 14 }, { wch: 18 }];
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Cau hoi');
  XLSX.writeFile(wb, `CauHoi_${code}_${safeName(title)}_${stamp()}.xlsx`);
  return list.length;
}
// nút tải dùng chung: hiện tiến độ + lỗi ngay trên nút
function DlBtn({ run, label, icon = 'download', className = 'cc-btn ghost sm' }) {
  const [st, setSt] = useState('');
  const go = async () => {
    if (st && !st.startsWith('!')) return;
    setSt('Đang chuẩn bị…');
    try { await run((i, n) => setSt(`Đang tải ${i}/${n}…`)); setSt('Đã tải ✓'); setTimeout(() => setSt(''), 2500); } catch (e) { setSt(`!${ccError(e)}`); setTimeout(() => setSt(''), 4000); }
  };
  return (
    <button type="button" className={className} onClick={go} disabled={!!st && !st.startsWith('!')} title={st.startsWith('!') ? st.slice(1) : label}>
      <span className="material-symbols-outlined" style={{ fontSize: 17 }}>{icon}</span>{st ? (st.startsWith('!') ? st.slice(1) : st) : label}
    </button>
  );
}
const TABS = [...CC_STATIONS.map((s) => ({ id: s.id, label: s.name, color: s.color, live: true, zoneOnly: !!s.zoneOnly })),
  { id: 'questions', label: 'Bộ câu hỏi', icon: 'quiz' }, { id: 'brands', label: 'Đề vẽ', icon: 'sell' }, { id: 'rooms', label: 'Phòng', icon: 'meeting_room' }];

export default function CreativeHostPage() {
  const { user, loading } = useAuth();
  const isAdmin = (user?.email || '').toLowerCase() === CC_ADMIN_EMAIL;
  if (loading) return <main className="cc"><div className="cc-wide" style={{ paddingTop: 80 }}><span className="cc-hint">Đang kiểm tra tài khoản…</span></div></main>;
  if (!isAdmin) {
    return (
      <main className="cc"><div className="cc-wrap" style={{ paddingTop: 80 }}>
        <div className="cc-glass cc-card">
          <span className="cc-label">Creative City · Màn chiếu</span>
          <h1 style={{ fontSize: 26 }}>Chỉ giáo viên mới mở được màn chiếu</h1>
          <p style={{ margin: 0, color: 'var(--soft)' }}>Đăng nhập bằng tài khoản admin của Knoworld để điều khiển buổi học. Học sinh vào ở trang Creative City bằng mã phòng.</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Link className="cc-btn" href="/login">Đăng nhập</Link>
            <Link className="cc-btn ghost" href="/creative">Trang học sinh</Link>
          </div>
        </div>
      </div></main>
    );
  }
  return <Host />;
}

function Host() {
  const [rooms, setRooms] = useState([]);
  const [code, setCode] = useState('');
  const [tab, setTab] = useState('gate');
  // v81: tổng quan của một khu (bấm "Mở màn chiếu" ở khu nào thì mở tổng quan khu đó trước, chưa vào lớp nào)
  const [overview, setOverview] = useState(null); // null | 'all' | mã khu
  const [st, setSt] = useState(null);
  const [players, setPlayers] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [err, setErr] = useState('');
  const [offset, setOffset] = useState(0);
  const chRef = useRef(null);
  // v79: đo chiều cao thanh trên cùng để cột QR bên phải dính ngay bên dưới khi cuộn
  const topRef = useRef(null);
  useEffect(() => {
    const el = topRef.current; if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const set = () => document.documentElement.style.setProperty('--cc-hosttop', `${Math.round(el.getBoundingClientRect().bottom) + 14}px`);
    set(); const ro = new ResizeObserver(set); ro.observe(el); window.addEventListener('resize', set);
    return () => { ro.disconnect(); window.removeEventListener('resize', set); };
  }, []);
  const rawRoom = rooms.find((r) => r.code === code) || null;
  const room = useMemo(() => {
    if (!rawRoom) return null;
    let z = ccZone(rawRoom.zone);
    if (!z) { try { z = ccZone(localStorage.getItem(`cc_host_zone_${rawRoom.code}`)); } catch { /* ignore */ } }
    return { ...rawRoom, zone: z };
  }, [rawRoom]);
  const zone = room?.zone || null;
  const tabs = useMemo(() => (zone
    ? TABS.filter((t) => !t.live || t.id === 'gate' || CC_ZONE_VIEWS[zone].includes(t.id) || (zone === 'draw' && t.id === 'wall'))
    : TABS.filter((t) => !t.zoneOnly)), [zone]);

  const loadRooms = useCallback(async () => {
    try {
      const list = await adminRooms(); setRooms(list);
      setCode((c) => {
        if (c && list.some((r) => r.code === c)) return c;
        let saved = ''; try { saved = localStorage.getItem('cc_host_room') || ''; } catch { /* ignore */ }
        return list.some((r) => r.code === saved) ? saved : (list[0]?.code || '');
      });
    } catch (e) { setErr(ccError(e)); }
  }, []);
  const loadQuestions = useCallback(async () => { try { setQuestions(await adminQuestions()); } catch (e) { setErr(ccError(e)); } }, []);
  useEffect(() => { loadRooms(); loadQuestions(); }, [loadRooms, loadQuestions]);
  useEffect(() => { if (code) { try { localStorage.setItem('cc_host_room', code); } catch { /* ignore */ } } }, [code]);

  const refresh = useCallback(async () => {
    if (!code) return;
    try { const d = await ccState(code, null); setSt(d); setOffset(ms(d.now) - Date.now()); } catch { /* phòng đóng */ }
  }, [code]);
  // v67: ai vừa vào lớp -> bật thông báo trên màn chiếu; đếm số máy đã quét QR.
  const [scans, setScans] = useState(() => new Set());
  const [toasts, setToasts] = useState([]);
  const seen = useRef(null);
  const pushToast = useCallback((t) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((xs) => [...xs.slice(-4), { ...t, id }]);
    setTimeout(() => setToasts((xs) => xs.filter((x) => x.id !== id)), 4200);
  }, []);
  const refreshPlayers = useCallback(async () => {
    if (!code) return;
    try {
      const list = await adminPlayers(code);
      setPlayers(list);
      if (seen.current) list.forEach((p) => { if (!seen.current.has(p.id) && p.name !== CC_ANON) pushToast({ name: p.name, color: p.color }); });
      seen.current = new Set(list.map((p) => p.id));
    } catch { /* ignore */ }
  }, [code, pushToast]);
  const refreshScans = useCallback(async () => {
    if (!code) return;
    const rows = await adminScans(code);
    if (rows) setScans((s) => { const n = new Set(s); rows.forEach((r) => n.add(r.visitor)); return n.size === s.size ? s : n; });
  }, [code]);

  useEffect(() => {
    if (!code) return undefined;
    setSt(null); seen.current = null; setScans(new Set()); setToasts([]);
    refresh(); refreshPlayers(); refreshScans();
    const a = setInterval(refresh, 1500); const b = setInterval(refreshPlayers, 2000); const c = setInterval(refreshScans, 4000);
    chRef.current = ccChannel(code, (m) => {
      if (m?.kind === 'scan' && m.v) setScans((s) => (s.has(m.v) ? s : new Set(s).add(m.v)));
      else if (m?.kind === 'join') refreshPlayers();
      refresh();
    });
    return () => { clearInterval(a); clearInterval(b); clearInterval(c); chRef.current?.close(); chRef.current = null; };
  }, [code, refresh, refreshPlayers, refreshScans]);

  const ping = () => chRef.current?.ping({ at: Date.now() });
  const patchRoom = async (patch) => {
    setErr('');
    try { const r = await adminUpdateRoom(code, patch); setRooms((xs) => xs.map((x) => (x.code === code ? r : x))); ping(); refresh(); } catch (e) { setErr(ccError(e)); }
  };
  // v68: luôn gửi kèm số câu (trước đây gửi rỗng -> máy chủ đặt về câu 1).
  const quiz = useCallback(async (phase, index) => {
    setErr('');
    try { await adminQuiz(code, phase, index ?? room?.quiz_index ?? 0); await loadRooms(); ping(); refresh(); } catch (e) { setErr(ccError(e)); }
  }, [code, room?.quiz_index, loadRooms, refresh]);
  const goStation = (id) => { setTab(id); if (room && room.station !== id) patchRoom({ station: id }); };

  // v65: Tạo lớp mới kiểu Kahoot — một chạm, mã PIN 6 số, mở ngay sảnh chờ.
  const [creating, setCreating] = useState(false);
  const [menu, setMenu] = useState(false);
  const newClass = useCallback(async (zoneId = null) => {
    setCreating(true); setErr(''); setMenu(false);
    const z = ccZone(zoneId);
    const d = new Date();
    const title = `${z ? `${ccStation(z).name} · ` : ''}Lớp ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} · ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    try {
      for (let i = 0; i < 6; i += 1) {
        const pin = randomPin();
        try {
          await adminCreateRoom(pin, title, z);
          try { if (z) localStorage.setItem(`cc_host_zone_${pin}`, z); } catch { /* ignore */ }
          if (!z || z === 'guess') { try { await adminShuffleQuestions(); await loadQuestions(); } catch { /* vẫn dùng thứ tự cũ */ } }
          await loadRooms(); setOverview(null); setCode(pin); setTab(z === 'survey' ? 'survey' : 'gate'); return; // v80: phiếu khảo sát mở thẳng trình soạn
        } catch (e) { if (e?.code !== '23505') throw e; }
      }
      throw new Error('Không tạo được mã PIN, thử lại nhé.');
    } catch (e) { setErr(ccError(e)); } finally { setCreating(false); }
  }, [loadRooms, loadQuestions]);
  const autoNew = useRef(false);
  useEffect(() => {
    if (autoNew.current) return;
    const sp = new URLSearchParams(window.location.search);
    if (sp.get('new') === '1') {
      autoNew.current = true;
      try { window.history.replaceState(null, '', '/creative/host'); } catch { /* ignore */ }
      newClass(sp.get('zone'));
    } else if (sp.get('overview')) {
      autoNew.current = true;
      const o = sp.get('overview');
      setOverview(o === 'all' ? 'all' : (ccZone(o) || 'all'));
      try { window.history.replaceState(null, '', '/creative/host'); } catch { /* ignore */ }
    }
  }, [newClass]);
  const openRoom = (c) => {
    const r = rooms.find((x) => x.code === c);
    const z = ccZone(r?.zone);
    setOverview(null); setCode(c); setTab(z === 'survey' ? 'survey' : 'gate');
  };

  const joinUrl = typeof window !== 'undefined' && code ? joinLink(window.location.origin, code, zone) : '';
  const deleteRoom = async (c) => {
    setErr('');
    try {
      await adminDeleteRoom(c);
      try { localStorage.removeItem(`cc_host_zone_${c}`); if (localStorage.getItem('cc_host_room') === c) localStorage.removeItem('cc_host_room'); } catch { /* ignore */ }
      // v81: xoá xong vẫn ở lại tab Phòng (hoặc trang tổng quan khu), không nhảy về Cổng
      if (c === code) setCode('');
      await loadRooms();
    } catch (e) { setErr(ccError(e)); }
  };
  const newMenu = (
    <div className="cc-newmenu">
      <button type="button" className="cc-btn gold sm" onClick={() => setMenu((m) => !m)} disabled={creating} aria-expanded={menu}>
        <span className="material-symbols-outlined" style={{ fontSize: 17 }}>add</span>{creating ? 'Đang tạo…' : 'Tạo lớp mới'}
        <span className="material-symbols-outlined" style={{ fontSize: 17 }}>expand_more</span>
      </button>
      {menu && (
        <div className="cc-newmenu-pop cc-glass" role="menu">
          <span className="cc-label">Tạo lớp trong khu…</span>
          {CC_ZONES.map((z) => (
            <button key={z} type="button" role="menuitem" onClick={() => newClass(z)}>
              <span className="cc-dot" style={{ background: ccStation(z).color }} /><b>{ccStation(z).full}</b><small>QR chỉ vào {ccStation(z).name}</small>
            </button>
          ))}
          <button type="button" role="menuitem" onClick={() => newClass(null)}>
            <span className="cc-dot" style={{ background: '#ffd27a' }} /><b>Cả thành phố</b><small>Đi qua tất cả các trạm</small>
          </button>
        </div>
      )}
    </div>
  );
  return (
    <main className="cc">
      <header className="cc-host-top" ref={topRef}>
        <div className="cc-wide"><div className="row">
          <span className="cc-pill cc-brand"><span className="cc-logo" />Creative City</span>
          <span className="cc-label" style={{ marginLeft: 4 }}>Màn chiếu giáo viên</span>
          <select className="cc-input" style={{ width: 'auto', height: 36, marginLeft: 'auto' }} value={code} onChange={(e) => setCode(e.target.value)} aria-label="Chọn phòng">
            {!rooms.length && <option value="">Chưa có lớp</option>}
            {rooms.map((r) => <option key={r.code} value={r.code}>{r.code} · {r.title}</option>)}
          </select>
          {newMenu}
          <button type="button" className={`cc-btn sm ${overview ? '' : 'ghost'}`} onClick={() => setOverview(overview ? null : (zone || 'all'))} aria-pressed={!!overview}>
            <span className="material-symbols-outlined" style={{ fontSize: 17 }}>dashboard</span>{overview ? 'Về lớp đang mở' : 'Tổng quan khu'}
          </button>
          <button type="button" className="cc-btn ghost sm" onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}>Toàn màn hình</button>
          <Link className="cc-btn ghost sm" href="/?city=creative"><span className="material-symbols-outlined" style={{ fontSize: 17 }}>flight</span>Creative City</Link>
          <Link className="cc-btn ghost sm" href="/"><span className="material-symbols-outlined" style={{ fontSize: 17 }}>home</span>Knoworld City</Link>
        </div></div>
      </header>
      <div className="cc-wide">
        {err && <p className="cc-err" style={{ marginTop: 10 }}>{err}</p>}
        {overview ? (
          <ZoneOverview which={overview} rooms={rooms} creating={creating} current={code}
            onPick={setOverview} onOpen={openRoom} onCreate={(z) => newClass(z)} onDelete={deleteRoom} />
        ) : !room ? (
          <div style={{ display: 'grid', gap: 16, paddingTop: 24 }}>
            <div className="cc-glass cc-card" style={{ justifyItems: 'start' }}>
              <span className="cc-label">Bắt đầu buổi học</span>
              <h2 style={{ fontSize: 28 }}>Tạo lớp mới, nhận mã PIN cho học sinh</h2>
              <p style={{ margin: 0, color: 'var(--soft)' }}>Giống Kahoot: chọn khu, bấm một lần là có mã PIN 6 số và mã QR. Quét QR của khu nào thì học sinh vào thẳng khu đó.</p>
              <div className="cc-zonepick">
                {CC_ZONES.map((z) => (
                  <button key={z} type="button" disabled={creating} onClick={() => newClass(z)} style={{ '--c': ccStation(z).color }}>
                    <span className="material-symbols-outlined">{ccStation(z).icon}</span><b>{ccStation(z).full}</b>
                  </button>
                ))}
                <button type="button" disabled={creating} onClick={() => newClass(null)} style={{ '--c': '#ffd27a' }}>
                  <span className="material-symbols-outlined">location_city</span><b>Cả thành phố</b>
                </button>
              </div>
            </div>
            <RoomsPanel rooms={rooms} onCreated={async (c) => { await loadRooms(); setCode(c); }} onDelete={deleteRoom} />
          </div>
        ) : (
          <div className="cc-host">
            <div className="cc-glass cc-host-main">
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                {zone && <span className="cc-zonetag" style={{ '--c': ccStation(zone).color }}>Lớp khu {ccStation(zone).name}</span>}
                {tabs.map((t) => (
                  <button key={t.id} type="button" className={`cc-chip${tab === t.id ? ' on' : ''}`} onClick={() => (t.live ? goStation(t.id) : setTab(t.id))}>
                    {t.live ? <span className="cc-dot" style={{ background: t.color }} /> : <span className="material-symbols-outlined" style={{ fontSize: 16 }}>{t.icon}</span>}
                    {t.label}{t.live && room.station === t.id && <span className="live" />}
                  </button>
                ))}
              </div>
              {CC_SCENE[tab] && !(tab === 'guess' && room.quiz_phase && room.quiz_phase !== 'idle') && (
                <div style={{ marginTop: 12 }}>
                  <LiveScene key={tab} id={CC_SCENE[tab]} name={ccStation(tab)?.full || ''}
                    data={tab === 'gate' ? { pin: code, players: st?.players ?? players.length } : tab === 'plaza' ? { words: (st?.words || []).slice(0, 15) } : undefined} />
                </div>
              )}
              {tab === 'gate' && <HostGate room={room} players={players} scans={Math.max(scans.size, players.length)} patchRoom={patchRoom} joinUrl={joinUrl} onStart={() => goStation(zone || 'guess')} />}
              {tab === 'guess' && <HostGuess room={room} st={st} offset={offset} questions={questions.filter((x) => x.active).slice(0, room.quiz_count ?? CC_QUIZ_COUNT)} allCount={questions.filter((x) => x.active).length} quiz={quiz} reloadQuestions={loadQuestions} patchRoom={patchRoom} />}
              {tab === 'draw' && <HostDraw room={room} st={st} offset={offset} players={players} code={code} ping={ping} reload={loadRooms} goWall={() => goStation('wall')} />}
              {tab === 'wall' && <HostWall code={code} title={room.title} />}
              {tab === 'plaza' && <HostPlaza st={st} code={code} refresh={refresh} ping={ping} />}
              {tab === 'ask' && <HostAsk code={code} title={room.title} ping={ping} />}
              {tab === 'words' && <HostWords room={room} code={code} title={room.title} patchRoom={patchRoom} ping={ping} />}
              {tab === 'lab' && <HostLab room={room} code={code} title={room.title} players={players} patchRoom={patchRoom} ping={ping} reloadRooms={loadRooms} />}
              {tab === 'survey' && <HostSurvey key={code} room={room} code={code} title={room.title} patchRoom={patchRoom} ping={ping} />}
              {tab === 'questions' && <QuestionsEditor questions={questions} reload={loadQuestions} />}
              {tab === 'brands' && <BrandsEditor />}
              {tab === 'rooms' && <RoomsPanel rooms={rooms} current={room} onCreated={async (c) => { await loadRooms(); setCode(c); }} patchRoom={patchRoom} onDelete={deleteRoom}
                onReset={async () => { try { await adminResetRoom(code); ping(); await loadRooms(); refresh(); refreshPlayers(); } catch (e) { setErr(ccError(e)); } }} />}
            </div>
            <aside className="cc-host-side">
              <JoinCard url={joinUrl} code={code} zone={zone} players={st?.players ?? players.length} scans={Math.max(scans.size, players.length)} />
              {(!zone || zone === 'guess') && <div className="cc-glass cc-card"><span className="cc-label">Bảng điểm Tiên Đoán</span><Board rows={st?.top} /></div>}
            </aside>
          </div>
        )}
      </div>
      <div className="cc-toasts" aria-live="polite">
        {toasts.map((t) => <div key={t.id} className="cc-toast"><Av name={t.name} color={t.color} /><span><b>{t.name}</b> vừa vào lớp</span><span className="cc-toast-pop">🎉</span></div>)}
      </div>
    </main>
  );
}

function HH({ title, sub, children }) {
  return <div className="cc-hh"><div><span className="cc-label">{sub}</span><h2>{title}</h2></div><div className="ctrl">{children}</div></div>;
}

// v68: bấm vào mã QR -> phóng to toàn màn hình để cả lớp quét; nút X (hoặc Esc) thu nhỏ lại.
function useQr(url, width) {
  const [img, setImg] = useState('');
  useEffect(() => { if (!url) { setImg(''); return; } QRCode.toDataURL(url, { margin: 1, width, color: { dark: '#13121b', light: '#ffffff' } }).then(setImg).catch(() => setImg('')); }, [url, width]);
  return img;
}
function QrBig({ url, code, zone, onClose }) {
  const img = useQr(url, 1000);
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  const pin = /^\d{6}$/.test(code) ? `${code.slice(0, 3)} ${code.slice(3)}` : code;
  return (
    <div className="cc-qrbig" role="dialog" aria-modal="true" aria-label="Mã QR phóng to" onClick={onClose}>
      <button type="button" className="cc-qrbig-x" onClick={onClose} aria-label="Thu nhỏ mã QR"><span className="material-symbols-outlined">close</span></button>
      <div className="cc-qrbig-in" onClick={(e) => e.stopPropagation()}>
        {img && <img src={img} alt={`Mã QR vào lớp ${code}`} />}
        <div className="cc-qrbig-txt">
          <span>{zone ? `Quét để vào ${zoneName(zone)}` : 'Quét để vào Creative City'}</span>
          <strong>{pin}</strong>
        </div>
      </div>
    </div>
  );
}
function QrThumb({ url, code, zone, width = 400, className = 'cc-qr', children }) {
  const img = useQr(url, width);
  const [big, setBig] = useState(false);
  return (
    <>
      <button type="button" className={`${className} cc-qr-btn`} onClick={() => setBig(true)} title="Bấm để phóng to" aria-label="Phóng to mã QR">
        {img && <img src={img} alt={`Mã QR vào lớp ${code}`} />}
        <span className="cc-qr-zoom material-symbols-outlined" aria-hidden="true">zoom_out_map</span>
        {children}
      </button>
      {big && <QrBig url={url} code={code} zone={zone} onClose={() => setBig(false)} />}
    </>
  );
}

function JoinCard({ url, code, zone, players, scans }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="cc-glass cc-card">
      <span className="cc-label">{zone ? `Quét để vào ${ccStation(zone).name}` : 'Quét để vào'}</span>
      <QrThumb url={url} code={code} zone={zone} />
      <div className="cc-code">{code}</div>
      <button type="button" className="cc-btn ghost sm" onClick={() => { navigator.clipboard?.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => {}); }}>{copied ? 'Đã chép link' : 'Chép link vào phòng'}</button>
      <div className="cc-stat"><span>Đã quét QR</span><b>{scans}</b></div>
      <div className="cc-stat"><span>Đã vào lớp</span><b>{players}</b></div>
    </div>
  );
}

/* ------------------------------------------------------------------ Cổng */
function Lobby({ room, players, scans, joinUrl, onStart }) {
  const host = typeof window !== 'undefined' ? window.location.host : '';
  const [tick, setTick] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setTick(Date.now()), 5000); return () => clearInterval(id); }, []);
  const online = players.filter((p) => tick - ms(p.last_seen) < 45000).length;
  const pin = /^\d{6}$/.test(room.code) ? `${room.code.slice(0, 3)} ${room.code.slice(3)}` : room.code;
  return (
    <div className="cc-lobby">
      <div className="cc-lobby-pin">
        {room.zone && <span className="cc-zonetag" style={{ '--c': ccStation(room.zone).color }}>Lớp khu {zoneName(room.zone)}</span>}
        <span>Vào <b>{host}/creative</b> và nhập mã PIN</span>
        <strong>{pin}</strong>
        <span className="cc-hint">{room.title}</span>
      </div>
      <QrThumb url={joinUrl} code={room.code} zone={room.zone} width={520} className="cc-lobby-qr"><span>hoặc quét mã · bấm để phóng to</span></QrThumb>
      <div className="cc-lobby-stats">
        <Counter label="Đã quét QR" value={scans} color="#7ee8ff" />
        <Counter label="Đã đăng ký vào lớp" value={players.length} color="#ffd27a" />
        <Counter label="Đang online" value={online} color="#5ee0a0" />
      </div>
      {players.length > 0 && (
        <div className="cc-lobby-crowd">
          {players.slice(0, 48).map((p) => <span key={p.id} className="cc-joiner pop"><Av name={p.name} color={p.color} />{p.name}</span>)}
          {players.length > 48 && <span className="cc-joiner">+{players.length - 48}</span>}
        </div>
      )}
      <div className="cc-lobby-foot">
        <span className="cc-lobby-count"><b>{players.length}</b> học sinh đã vào</span>
        <button type="button" className="cc-btn" onClick={onStart} disabled={!players.length}>Bắt đầu · {zoneName(room.zone || 'guess')}</button>
      </div>
    </div>
  );
}

function Counter({ label, value, color }) {
  const [bump, setBump] = useState(0);
  const prev = useRef(value);
  useEffect(() => { if (value > prev.current) setBump((b) => b + 1); prev.current = value; }, [value]);
  return (
    <div className="cc-counter" style={{ '--c': color }}>
      <b key={bump} className={bump ? 'bump' : ''}>{value}</b>
      <span>{label}</span>
    </div>
  );
}

function HostGate({ room, players, scans, patchRoom, joinUrl, onStart }) {
  const [menti, setMenti] = useState(room.menti_code || '');
  const [embed, setEmbed] = useState(room.menti_embed || '');
  useEffect(() => { setMenti(room.menti_code || ''); setEmbed(room.menti_embed || ''); }, [room.code, room.menti_code, room.menti_embed]);
  const embedSrc = useMemo(() => {
    const m = String(room.menti_embed || '').match(/src=['"]([^'"]+)['"]/); const u = m ? m[1] : room.menti_embed;
    return /^https:\/\/(www\.)?mentimeter\.com\//.test(u || '') ? u : '';
  }, [room.menti_embed]);
  return (
    <>
      <Lobby room={room} players={players} scans={scans} joinUrl={joinUrl} onStart={onStart} />
      <HH title="Cổng thành phố" sub="Trạm 0 · check-in" />
      <div className="cc-split">
        <div style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
          <span className="cc-label">Vừa vào phòng ({players.length})</span>
          {players.length ? <div className="cc-joiners">{players.slice(0, 60).map((p) => <span key={p.id} className="cc-joiner"><Av name={p.name} color={p.color} />{p.name}</span>)}</div>
            : <div className="cc-empty">Chưa có ai. Mời học sinh quét QR bên phải.</div>}
        </div>
        <div style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
          <span className="cc-label">Mentimeter khởi động</span>
          {embedSrc ? <iframe className="cc-iframe" src={embedSrc} title="Kết quả Mentimeter" allowFullScreen /> : <div className="cc-empty">Dán mã nhúng kết quả Mentimeter bên dưới để hiện kết quả ở đây.</div>}
          <div className="cc-field"><label htmlFor="cc-menti">Mã Mentimeter (học sinh thấy trên điện thoại)</label><input id="cc-menti" className="cc-input" value={menti} onChange={(e) => setMenti(e.target.value)} placeholder="VD: 1234 5678" /></div>
          <div className="cc-field"><label htmlFor="cc-embed">Mã nhúng kết quả (Share → Embed slides)</label><input id="cc-embed" className="cc-input" value={embed} onChange={(e) => setEmbed(e.target.value)} placeholder="Dán đoạn <iframe …> hoặc link …/embed" /></div>
          <button type="button" className="cc-btn sm" style={{ justifySelf: 'start' }} onClick={() => patchRoom({ menti_code: menti.trim(), menti_embed: embed.trim() })}>Lưu Mentimeter</button>
          <span className="cc-hint">Mentimeter không cho trả lời trong khung nhúng, nên học sinh vẫn bình chọn trên menti.com. Khung nhúng có kèm công cụ trình bày, nên chỉ hiện ở màn chiếu này.</span>
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ Tiên Đoán */
// v68: chế độ TỰ CHẠY — bấm Bắt đầu một lần: mỗi câu 10 giây -> hết giờ lộ đáp án (5 giây)
// -> bảng điểm (5 giây) -> tự sang câu tiếp theo, tới hết bộ câu hỏi.
const REVEAL_S = 5;
const BOARD_S = 5;
// v70: admin chỉnh số câu mỗi lượt + số giây mỗi câu (lưu theo lớp)
function QuizSettings({ room, allCount, patchRoom }) {
  const [count, setCount] = useState(room.quiz_count ?? CC_QUIZ_COUNT);
  const [secs, setSecs] = useState(room.quiz_seconds);
  const [saved, setSaved] = useState(false);
  useEffect(() => { setCount(room.quiz_count ?? CC_QUIZ_COUNT); setSecs(room.quiz_seconds); }, [room.code, room.quiz_count, room.quiz_seconds]);
  const dirty = count !== (room.quiz_count ?? CC_QUIZ_COUNT) || secs !== room.quiz_seconds;
  const save = async () => {
    const c = Math.min(Math.max(1, Math.round(count) || 1), Math.max(1, allCount), 100);
    const sec = Math.min(120, Math.max(3, Math.round(secs) || CC_QUIZ_SECONDS));
    setCount(c); setSecs(sec);
    await patchRoom({ quiz_count: c, quiz_seconds: sec });
    setSaved(true); setTimeout(() => setSaved(false), 1500);
  };
  const step = (set, v, d, lo, hi) => set(Math.min(hi, Math.max(lo, (Number(v) || 0) + d)));
  return (
    <div className="cc-qset">
      <span className="cc-label">Cài đặt lượt chơi</span>
      <div className="cc-qset-row">
        <label>Số câu
          <span className="cc-step">
            <button type="button" onClick={() => step(setCount, count, -1, 1, allCount || 100)} aria-label="Bớt 1 câu">−</button>
            <input type="number" min={1} max={allCount || 100} value={count} onChange={(e) => setCount(Number(e.target.value))} aria-label="Số câu mỗi lượt" />
            <button type="button" onClick={() => step(setCount, count, 1, 1, allCount || 100)} aria-label="Thêm 1 câu">+</button>
          </span>
          <small>/ {allCount} câu trong bộ</small>
        </label>
        <label>Giây mỗi câu
          <span className="cc-step">
            <button type="button" onClick={() => step(setSecs, secs, -1, 3, 120)} aria-label="Bớt 1 giây">−</button>
            <input type="number" min={3} max={120} value={secs} onChange={(e) => setSecs(Number(e.target.value))} aria-label="Số giây mỗi câu" />
            <button type="button" onClick={() => step(setSecs, secs, 1, 3, 120)} aria-label="Thêm 1 giây">+</button>
          </span>
          <small>3–120 giây</small>
        </label>
        <button type="button" className="cc-btn sm" disabled={!dirty} onClick={save}>{saved ? 'Đã lưu ✓' : 'Lưu'}</button>
      </div>
    </div>
  );
}

function HostGuess({ room, st, offset, questions, allCount, quiz, reloadQuestions, patchRoom }) {
  const [mixing, setMixing] = useState(false);
  const mix = async () => { setMixing(true); try { await adminShuffleQuestions(); await reloadQuestions(); await quiz('idle', 0); } catch { /* ignore */ } finally { setMixing(false); } };
  const autoKey = `cc_auto_${room.code}`;
  const [auto, setAutoRaw] = useState(() => { try { return sessionStorage.getItem(autoKey) === '1'; } catch { return false; } });
  const setAuto = useCallback((v) => { setAutoRaw(v); try { if (v) sessionStorage.setItem(autoKey, '1'); else sessionStorage.removeItem(autoKey); } catch { /* ignore */ } }, [autoKey]);
  const [now, setNow] = useState(Date.now());
  const q = questions[room.quiz_index] || null;
  const phase = room.quiz_phase;
  const n = room.quiz_index;
  const isLast = n >= questions.length - 1;
  useEffect(() => { if (phase !== 'run' && !auto) return undefined; const id = setInterval(() => setNow(Date.now()), 200); return () => clearInterval(id); }, [phase, auto]);
  const left = phase === 'run' ? room.quiz_seconds - (now + offset - ms(room.quiz_started_at)) / 1000 : 0;
  const answered = st?.quiz?.answered ?? 0;
  const players = st?.players ?? 0;

  // thời điểm vào pha hiện tại (để đếm 5 giây lộ đáp án / bảng điểm)
  const phaseKey = `${room.code}-${n}-${phase}-${room.quiz_started_at}`;
  const phaseAt = useRef({ key: '', t: 0 });
  if (phaseAt.current.key !== phaseKey) phaseAt.current = { key: phaseKey, t: Date.now() };
  const since = (now - phaseAt.current.t) / 1000;
  const fired = useRef('');
  const step = useCallback((key, fn) => { if (fired.current === key) return; fired.current = key; fn(); }, []);

  useEffect(() => {
    if (!q) return;
    if (phase === 'run') {
      // tự chạy: đúng 10 giây mới lộ đáp án; bấm tay: hết giờ hoặc cả lớp trả lời xong
      if (left <= 0 && (auto || left <= -0.6)) step(`${phaseKey}-r`, () => quiz('reveal', n));
      else if (!auto && players > 0 && answered >= players) step(`${phaseKey}-r`, () => quiz('reveal', n));
      return;
    }
    if (!auto) return;
    if (phase === 'idle') step(`${phaseKey}-go`, () => quiz('run', n));
    else if (phase === 'reveal' && since >= REVEAL_S) step(`${phaseKey}-b`, () => quiz('board', n));
    else if (phase === 'board' && since >= BOARD_S) {
      if (isLast) step(`${phaseKey}-end`, () => setAuto(false));
      else step(`${phaseKey}-n`, () => quiz('run', n + 1));
    }
  }, [q, phase, left, since, auto, answered, players, n, isLast, phaseKey, quiz, step, setAuto]);

  const startAuto = async () => {
    fired.current = '';
    setAuto(true);
    if (phase === 'board' && isLast) quiz('run', 0);
  };

  if (!questions.length) return <><HH title="Phòng Tiên Đoán" sub="Trạm 1" /><div className="cc-empty">Chưa có câu hỏi đang bật. Thêm ở tab Bộ câu hỏi.</div></>;
  if (!q) return <><HH title="Phòng Tiên Đoán" sub="Trạm 1 · đã hết câu hỏi"><button type="button" className="cc-btn" onClick={() => quiz('idle', 0)}>Về câu 1</button></HH><div className="cc-empty">Đã chơi hết {questions.length} câu.</div></>;

  const autoBar = auto ? (
    <div className="cc-autobar">
      <span className="cc-pulse" />
      <span>
        <b>Đang tự chạy</b> · {room.quiz_seconds} giây/câu
        {phase === 'reveal' && ` · bảng điểm sau ${Math.max(0, Math.ceil(REVEAL_S - since))}s`}
        {phase === 'board' && (isLast ? ' · câu cuối' : ` · câu ${n + 2} sau ${Math.max(0, Math.ceil(BOARD_S - since))}s`)}
      </span>
      <button type="button" className="cc-btn ghost sm" onClick={() => setAuto(false)}>⏸ Tạm dừng</button>
    </div>
  ) : null;

  if (phase === 'board') {
    const done = isLast && !auto;
    return (
      <>
        <HH title={done ? 'Bảng điểm chung cuộc' : 'Bảng điểm'} sub={`Sau câu ${n + 1}/${questions.length}`}>
          {!auto && !isLast && <button type="button" className="cc-btn gold" onClick={startAuto}>▶ Tự chạy tiếp</button>}
          {!auto && isLast && <button type="button" className="cc-btn gold" disabled={mixing} onClick={mix}>{mixing ? 'Đang xáo…' : `🔀 Lượt mới · ${questions.length} câu khác`}</button>}
          {!auto && <button type="button" className="cc-btn ghost" onClick={() => (isLast ? quiz('idle', 0) : quiz('run', n + 1))}>{isLast ? 'Chơi lại đúng các câu này' : 'Câu tiếp theo'}</button>}
        </HH>
        {autoBar}
        <div style={{ maxWidth: 620 }}><Board rows={st?.top} /></div>
      </>
    );
  }
  const reveal = phase === 'reveal';
  const dist = st?.quiz?.dist || [0, 0, 0, 0];
  const maxD = Math.max(1, ...dist);
  return (
    <>
      <HH title={q.question} sub={`Trạm 1 · câu ${n + 1}/${questions.length}`}>
        {phase === 'idle' && !auto && <>
          {n === 0 && <button type="button" className="cc-btn ghost sm" disabled={mixing} onClick={mix} title="Đổi thứ tự câu hỏi và vị trí đáp án">{mixing ? 'Đang xáo…' : '🔀 Xáo trộn'}</button>}
          <button type="button" className="cc-btn ghost sm" disabled={n === 0} onClick={() => quiz('idle', n - 1)}>← Câu trước</button>
          <button type="button" className="cc-btn ghost sm" disabled={isLast} onClick={() => quiz('idle', n + 1)}>Câu sau →</button>
          <button type="button" className="cc-btn gold" onClick={startAuto}>▶ Bắt đầu tự động · {questions.length} câu · {room.quiz_seconds} giây/câu</button>
        </>}
        {phase === 'run' && !auto && <button type="button" className="cc-btn gold" onClick={() => quiz('reveal', n)}>Lộ đáp án</button>}
        {reveal && !auto && <>
          <button type="button" className="cc-btn" onClick={() => quiz('board', n)}>Bảng điểm</button>
          <button type="button" className="cc-btn gold sm" onClick={startAuto}>▶ Tự chạy tiếp</button>
        </>}
      </HH>
      {autoBar}
      {phase === 'idle' && !auto && n === 0 && <QuizSettings room={room} allCount={allCount} patchRoom={patchRoom} />}
      <div className="cc-split">
        <QuizPhoto q={q} uid={`h${n}`} full={reveal}>{phase === 'run' && <Ring left={left} total={room.quiz_seconds} />}</QuizPhoto>
        <div style={{ display: 'grid', gap: 14, alignContent: 'start' }}>
          <div className="cc-stat"><span>Đã trả lời</span><b>{answered} / {players}</b></div>
          <div className="cc-progress"><i style={{ width: `${players ? Math.min(100, (answered / players) * 100) : 0}%` }} /></div>
          {reveal && (
            <div className="cc-vbars">
              {dist.map((d, j) => <div key={j} className="cc-vbar"><b>{d}</b><i style={{ height: `${(d / maxD) * 150}px`, background: TILE_COLORS[j], opacity: j === q.ok ? 1 : 0.35 }} /></div>)}
            </div>
          )}
          <div className="cc-tiles" style={{ marginTop: 0 }}>
            {q.opts.map((o, j) => (
              <div key={j} className={`cc-tile cc-t${j}${reveal && j !== q.ok ? ' dim' : ''}`}><Shape i={j} /><span>{o}</span>{reveal && j === q.ok && <span className="tick">✓</span>}</div>
            ))}
          </div>
          <span className="cc-hint">{phase === 'idle' ? `Bấm Bắt đầu tự động: ${questions.length} câu, mỗi câu ${room.quiz_seconds} giây, hết giờ hiện đáp án, rồi bảng điểm, rồi tự sang câu tiếp.` : phase === 'run' ? (auto ? `Hết ${room.quiz_seconds} giây sẽ tự lộ đáp án.` : 'Hết giờ hoặc cả lớp trả lời xong sẽ tự lộ đáp án.') : 'Đáp án đúng đã hiện trên mọi điện thoại.'}</span>
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ Xưởng Vẽ (bấm giờ + duyệt tranh) */
function HostDraw({ room, st, offset, players, code, ping, reload, goWall }) {
  const [mins, setMins] = useState(room.draw_minutes || 4);
  const [art, setArt] = useState([]);
  const [brands, setBrands] = useState([]);
  const [rolling, setRolling] = useState(null); // tên đề đang quay khi bốc
  const [now, setNow] = useState(Date.now());
  const [err, setErr] = useState('');
  const started = ms(room.draw_started_at);
  useEffect(() => { if (!started) return undefined; const id = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(id); }, [started]);
  useEffect(() => { adminBrands().then((b) => setBrands(b.filter((x) => x.active))).catch(() => {}); }, []);
  const loadArt = useCallback(async () => { try { setArt(await adminArt(code)); } catch (e) { setErr(ccError(e)); } }, [code]);
  useEffect(() => { loadArt(); const id = setInterval(loadArt, 3000); return () => clearInterval(id); }, [loadArt]);
  const leftS = started ? room.draw_minutes * 60 - (now + offset - started) / 1000 : null;
  const over = leftS != null && leftS <= 0;
  const pending = art.filter((a) => a.status === 'pending');
  const roundArt = started ? art.filter((a) => ms(a.created_at) >= started - 5000) : [];
  const recent = started ? roundArt : art.slice(0, 30); // v87: tranh nộp là lên Phòng Tranh ngay; ở đây chỉ để thầy ẩn bức không phù hợp
  const set = async (ids, status) => { try { await Promise.all(ids.map((id) => adminSetArt(id, status))); loadArt(); ping(); } catch (e) { setErr(ccError(e)); } };
  const timer = async (m) => { setErr(''); try { await adminDraw(code, m); await reload(); ping(); } catch (e) { setErr(ccError(e)); } };
  const endNow = async () => {
    setErr('');
    try { await adminUpdateRoom(code, { draw_started_at: new Date(Date.now() + offset - room.draw_minutes * 60000 - 1000).toISOString() }); await reload(); ping(); } catch (e) { setErr(ccError(e)); }
  };
  const prompt = brands.find((b) => b.name === room.draw_brand) || (room.draw_brand ? { name: room.draw_brand, item: room.draw_brand } : null);
  // 🎲 bốc đề: quay vòng các đề khoảng 1,6 giây rồi dừng ở một đề ngẫu nhiên (khác đề đang có)
  const roll = async () => {
    if (!brands.length) { setErr('Chưa có đề vẽ nào đang bật. Thêm ở tab Đề vẽ.'); return; }
    setErr('');
    const pool = brands.length > 1 ? brands.filter((b) => b.name !== room.draw_brand) : brands;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    let i = 0;
    await new Promise((res) => {
      const tick = () => {
        i += 1; setRolling(brands[i % brands.length].item);
        if (i < 16) setTimeout(tick, 50 + i * 9); else res();
      };
      tick();
    });
    setRolling(null);
    try { await adminSetDrawPrompt(code, pick.name); await reload(); ping(); } catch (e) { setErr(ccError(e)); }
  };
  const stepMin = (d) => setMins((m) => Math.min(60, Math.max(1, (Number(m) || 1) + d)));
  // v79: thầy tự ghi đề mong muốn (ngoài danh sách đề) — dùng ngay cho cả lớp
  const [own, setOwn] = useState('');
  const useOwn = async (e) => {
    e?.preventDefault();
    const t = own.trim().replace(/\s+/g, ' ').slice(0, 120);
    if (!t) { setErr('Ghi đề trước đã, VD: Vẽ chiếc ô tô của năm 2050.'); return; }
    setErr('');
    try { await adminSetDrawPrompt(code, t); setOwn(''); await reload(); ping(); } catch (ex) { setErr(ccError(ex)); }
  };
  const locked = !!rolling || (started && !over);
  return (
    <>
      <HH title="Xưởng Vẽ Sáng Tạo" sub="Trạm 2 · giáo viên bốc một đề chung, cả lớp vẽ cùng đề trên điện thoại xoay ngang" />
      {err && <p className="cc-err">{err}</p>}
      <div className="cc-drawhost">
        <div className="cc-promptcard">
          <span className="cc-label" style={{ color: 'var(--pink)' }}>① Đề chung của cả lớp</span>
          <div className={`cc-promptcard-main${rolling ? ' rolling' : ''}`}>{rolling || prompt?.item || 'Chưa bốc đề'}</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="cc-btn gold" onClick={roll} disabled={!!rolling || (started && !over)}>🎲 {prompt ? 'Bốc đề khác' : 'Bốc đề cho cả lớp'}</button>
            {prompt && !started && <button type="button" className="cc-btn ghost" onClick={async () => { await adminSetDrawPrompt(code, null); await reload(); ping(); }}>Bỏ đề</button>}
          </div>
          <form className="cc-owndraw" onSubmit={useOwn}>
            <span className="cc-label">…hoặc tự ghi đề thầy muốn</span>
            <div style={{ display: 'flex', gap: 8 }}>
              <input className="cc-input" value={own} onChange={(e) => setOwn(e.target.value)} maxLength={120} disabled={locked} placeholder="VD: Vẽ chiếc ô tô của năm 2050" aria-label="Tự ghi đề vẽ" />
              <button type="submit" className="cc-btn sm" disabled={locked || !own.trim()}>Dùng đề này</button>
            </div>
          </form>
        </div>
        <div className="cc-promptcard timer">
          <span className="cc-label">② Thời gian vẽ</span>
          <div className={`cc-bigclock${!over && leftS != null && leftS <= 15 ? ' hot' : ''}`}>{leftS == null ? `${mins}:00` : over ? 'Hết giờ!' : fmtClock(leftS)}</div>
          {(!started || over) ? (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="cc-step">
                <button type="button" onClick={() => stepMin(-1)} aria-label="Bớt 1 phút">−</button>
                <input type="number" min={1} max={60} value={mins} onChange={(e) => setMins(Number(e.target.value) || 1)} aria-label="Số phút vẽ" />
                <button type="button" onClick={() => stepMin(1)} aria-label="Thêm 1 phút">+</button>
              </span>
              <span className="cc-hint">phút</span>
              <button type="button" className="cc-btn" onClick={() => timer(mins)} disabled={!prompt || !!rolling}>▶ {over ? 'Vẽ lượt mới' : 'Bắt đầu vẽ'}</button>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="cc-btn ghost" onClick={endNow}>⏹ Kết thúc ngay (tự nộp bài)</button>
            </div>
          )}
          <span className="cc-hint">{!prompt ? 'Bốc đề trước, rồi bấm Bắt đầu vẽ.' : !started ? 'Bấm Bắt đầu: điện thoại cả lớp tự mở khung vẽ toàn màn hình, xoay ngang.' : over ? 'Tranh đã tự nộp và lên Phòng Tranh. Mở Phòng Tranh để cả lớp bình chọn.' : 'Hết giờ tranh tự nộp, lên Phòng Tranh ngay.'}</span>
        </div>
        <div className="cc-promptcard">
          <span className="cc-label">③ Đã nộp lượt này</span>
          <div className="cc-bigclock" style={{ color: 'var(--mint)' }}>{roundArt.length}<small style={{ fontSize: '.4em', color: 'var(--muted)' }}> / {st?.players ?? players.length}</small></div>
          <div className="cc-progress"><i style={{ width: `${players.length ? Math.min(100, (roundArt.length / players.length) * 100) : 0}%` }} /></div>
          <button type="button" className="cc-btn mint" onClick={async () => { if (pending.length) await set(pending.map((a) => a.id), 'ok'); goWall(); }}>
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>how_to_vote</span>{'Mở Phòng Tranh để bình chọn'}
          </button>
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span className="cc-label">{started ? 'Tranh lượt này' : 'Tranh vừa nộp'} ({recent.length}) · đã lên Phòng Tranh, ẩn bức nào không phù hợp</span>
        <span style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          {pending.length > 0 && <button type="button" className="cc-btn mint sm" onClick={() => set(pending.map((a) => a.id), 'ok')}>Đăng {pending.length} tranh cũ còn chờ</button>}
          <DlBtn label={`Tải tất cả tranh lớp này (.zip)`} run={(p) => downloadArtZip(code, room.title, p)} />
        </span>
      </div>
      {recent.length ? (
        <div className="cc-masonry wide">
          {recent.map((a) => (
            <Pin key={a.id} a={{ ...a, pending: false }} extra={(
              <div style={{ display: 'flex', gap: 6, marginTop: 4, alignItems: 'center' }}>
                <span className="cc-hint">{ART_STATUS[a.status] || a.status}</span>
                {a.status !== 'ok' && <button type="button" className="cc-btn mint sm" onClick={() => set([a.id], 'ok')}>Hiện</button>}
                {a.status !== 'hidden' && <button type="button" className="cc-btn ghost sm" onClick={() => set([a.id], 'hidden')}>Ẩn</button>}
              </div>
            )} />
          ))}
        </div>
      ) : <div className="cc-empty">Chưa có tranh nào được nộp.</div>}
    </>
  );
}

/* ------------------------------------------------------------------ Phòng Tranh */
// v73: kiểu Pinterest + bảng vàng top 3 (nhiều tim nhất)
function HostWall({ code, title }) {
  const [art, setArt] = useState([]);
  const [sort, setSort] = useState('new');
  const [open, setOpen] = useState(null);
  const load = useCallback(async () => { try { setArt(await adminArt(code)); } catch { /* ignore */ } }, [code]);
  useEffect(() => { load(); const id = setInterval(load, 4000); return () => clearInterval(id); }, [load]);
  let list = art.filter((a) => a.status === 'ok');
  const top = [...list].filter((a) => a.hearts > 0).sort((a, b) => b.hearts - a.hearts).slice(0, 3);
  const ranks = new Map(top.map((a, i) => [a.id, i + 1]));
  if (sort === 'hot') list = [...list].sort((a, b) => b.hearts - a.hearts);
  const podium = top.length === 3 ? [top[1], top[0], top[2]] : top;
  return (
    <>
      <HH title="Phòng Tranh" sub={`Trạm 3 · ${list.length} tác phẩm · cả lớp thả tim bình chọn trên điện thoại`}>
        <DlBtn label="Tải tranh (.zip)" run={(p) => downloadArtZip(code, title, p)} />
        <div className="cc-sortseg">
          <button type="button" className={sort === 'new' ? 'on' : ''} onClick={() => setSort('new')}>Mới nhất</button>
          <button type="button" className={sort === 'hot' ? 'on' : ''} onClick={() => setSort('hot')}>♥ Nhiều tim nhất</button>
        </div>
      </HH>
      {sort === 'hot' && top.length > 0 && (
        <div className="cc-podium">
          {podium.map((a) => (
            <figure key={a.id}>
              <img src={publicUrl(a.image_path)} alt={a.title || `Tranh của ${a.author}`} />
              <figcaption>{['🥇', '🥈', '🥉'][ranks.get(a.id) - 1]} {a.author} · ♥ {a.hearts}</figcaption>
            </figure>
          ))}
        </div>
      )}
      {list.length ? (
        <div className="cc-masonry wide">
          {list.map((a) => <Pin key={a.id} a={a} rank={ranks.get(a.id)} onOpen={setOpen} extra={<button type="button" className="cc-btn ghost sm" style={{ justifySelf: 'start' }} onClick={async () => { await adminSetArt(a.id, 'hidden'); load(); }}>Ẩn tranh</button>} />)}
        </div>
      ) : <div className="cc-empty">Chưa có tranh nào được duyệt.</div>}
      {open && (
        <div className="cc-lightbox" role="dialog" aria-modal="true" onClick={() => setOpen(null)}>
          <div className="cc-lightbox-in" style={{ width: 'min(900px,100%)' }}>
            <img src={publicUrl(open.image_path)} alt={open.title || 'Tranh'} style={{ maxHeight: '76vh' }} />
            <div className="cc-lightbox-meta"><h3>{open.title || `Tranh của ${open.author}`}</h3><span className="cc-hint">{open.brand} · bởi {open.author} · ♥ {open.hearts}</span>
              <span onClick={(e) => e.stopPropagation()}><DlBtn label="Tải tranh này" run={async () => { const r = await fetch(publicUrl(open.image_path)); saveBlob(await r.blob(), `${safeName(open.author)}_${safeName(open.brand)}.${(String(open.image_path).match(/\.(png|jpe?g|webp)$/i) || [, 'png'])[1]}`); }} /></span></div>
          </div>
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ v73: Đảo Câu Hỏi */
// Câu hỏi ẩn danh hiện lên màn chiếu như đang hỏi trực tiếp. Không ghim câu nào -> tự chiếu câu mới nhất.
function HostAsk({ code, title, ping }) {
  const [asks, setAsks] = useState(null);
  const [tab, setTab] = useState('hot');
  const [confirm, setConfirm] = useState(false);
  const [err, setErr] = useState('');
  const load = useCallback(async () => { try { setAsks(await adminAsks(code)); } catch (e) { setErr(ccError(e)); } }, [code]);
  useEffect(() => {
    load(); const id = setInterval(load, 2500);
    const ch = ccChannel(code, (m) => { if (m?.kind === 'ask') load(); });
    return () => { clearInterval(id); ch.close(); };
  }, [load, code]);
  const all = asks || [];
  const open = all.filter((a) => a.status === 'new');
  const pinned = all.find((a) => a.pinned && a.status !== 'hidden');
  const spot = pinned || open[0] || null; // không ghim -> câu mới nhất chưa trả lời
  const act = async (fn) => { setErr(''); try { await fn(); await load(); ping(); } catch (e) { setErr(ccError(e)); } };
  const nextTop = () => [...open].filter((a) => a.id !== spot?.id).sort((a, b) => b.votes - a.votes || Date.parse(a.created_at) - Date.parse(b.created_at))[0];
  let list = all.filter((a) => (tab === 'done' ? a.status === 'answered' : tab === 'hidden' ? a.status === 'hidden' : a.status === 'new'));
  if (tab === 'hot') list = [...list].sort((a, b) => b.votes - a.votes || Date.parse(b.created_at) - Date.parse(a.created_at));
  return (
    <>
      <HH title="Đảo Câu Hỏi" sub={`Trạm 5 · màn chiếu không hiện tên · ${open.length} câu chờ trả lời / ${all.filter((a) => a.status !== 'hidden').length} câu`}>
        <DlBtn label="Tải câu hỏi + họ tên (.xlsx)" run={() => downloadAsksXlsx(code, title)} />
        {confirm
          ? <><span className="cc-hint">Xoá toàn bộ câu hỏi?</span><button type="button" className="cc-btn danger sm" onClick={() => { setConfirm(false); act(() => adminClearAsks(code)); }}>Xoá</button><button type="button" className="cc-btn ghost sm" onClick={() => setConfirm(false)}>Giữ lại</button></>
          : <button type="button" className="cc-btn ghost sm" onClick={() => setConfirm(true)}>Xoá tất cả câu hỏi</button>}
      </HH>
      {err && <p className="cc-err">{err}</p>}
      <div className="cc-askhost">
        <div className="cc-spot">
          {spot ? (
            <>
              <div className="cc-spot-who"><span className="cc-anon"><span className="material-symbols-outlined">visibility_off</span></span>Một bạn hỏi{pinned ? '' : ' · vừa gửi'}</div>
              <div key={spot.id} className={`cc-spot-bubble${spot.body.length > 140 ? ' long' : ''}`}>{spot.body}</div>
              <div className="cc-spot-meta">
                <span><b>{spot.votes}</b> bạn cũng muốn hỏi</span>
                <span style={{ marginLeft: 'auto', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="cc-btn mint" onClick={() => act(async () => { await adminSetAsk(spot.id, { status: 'answered', pinned: false }); const n = nextTop(); if (n && pinned) await adminPinAsk(code, n.id); })}>✓ Đã trả lời{pinned ? ' · câu tiếp' : ''}</button>
                  {nextTop() && <button type="button" className="cc-btn ghost" onClick={() => act(() => adminPinAsk(code, nextTop().id))}>Câu nổi bật tiếp ›</button>}
                  {pinned && <button type="button" className="cc-btn ghost sm" onClick={() => act(() => adminPinAsk(code, null))}>Bỏ ghim (tự chiếu câu mới)</button>}
                </span>
              </div>
            </>
          ) : (
            <div className="cc-spot-empty"><span className="q">?</span>Chưa có câu hỏi nào<span className="cc-hint" style={{ fontSize: 15 }}>Mời học sinh quét QR để hỏi ẩn danh. Câu hỏi sẽ hiện lên đây ngay.</span></div>
          )}
        </div>
        <div className="cc-glass cc-card" style={{ alignContent: 'start' }}>
          <div className="cc-sortseg" role="tablist">
            <button type="button" className={tab === 'hot' ? 'on' : ''} onClick={() => setTab('hot')}>Nổi bật</button>
            <button type="button" className={tab === 'new' ? 'on' : ''} onClick={() => setTab('new')}>Mới</button>
            <button type="button" className={tab === 'done' ? 'on' : ''} onClick={() => setTab('done')}>Đã trả lời</button>
            <button type="button" className={tab === 'hidden' ? 'on' : ''} onClick={() => setTab('hidden')}>Đã ẩn</button>
          </div>
          {asks == null ? <span className="cc-hint">Đang tải…</span> : list.length ? (
            <div className="cc-askq">
              {list.map((a) => (
                <div key={a.id} className={`cc-askq-item${spot?.id === a.id ? ' on' : ''}${a.status === 'answered' ? ' done' : ''}`}>
                  <p>{a.body}</p>
                  <div className="cc-askq-row">
                    <span className="v">▲ {a.votes}</span>
                    {a.status === 'hidden'
                      ? <button type="button" className="cc-btn ghost sm" onClick={() => act(() => adminSetAsk(a.id, { status: 'new' }))}>Hiện lại</button>
                      : <>
                        {spot?.id !== a.id && <button type="button" className="cc-btn gold sm" onClick={() => act(async () => { if (a.status !== 'new') await adminSetAsk(a.id, { status: 'new' }); await adminPinAsk(code, a.id); })}>Chiếu</button>}
                        {a.status === 'new' && <button type="button" className="cc-btn ghost sm" onClick={() => act(() => adminSetAsk(a.id, { status: 'answered', pinned: false }))}>✓</button>}
                        <button type="button" className="cc-btn ghost sm" onClick={() => act(() => adminSetAsk(a.id, { status: 'hidden', pinned: false }))}>Ẩn</button>
                      </>}
                    <span className="cc-hint" style={{ marginLeft: 'auto' }}>{new Date(a.created_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : <div className="cc-empty">Không có câu nào.</div>}
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ Quảng trường */
function HostPlaza({ st, code, refresh, ping }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <HH title="Quảng trường Ngôn Từ" sub="Trạm 4 · kết bài · từ nào nhiều người viết càng to, càng sáng">
        {confirm
          ? <><span className="cc-hint">Xoá toàn bộ từ?</span><button type="button" className="cc-btn danger sm" onClick={async () => { await adminClearWords(code); setConfirm(false); ping(); refresh(); }}>Xoá</button><button type="button" className="cc-btn ghost sm" onClick={() => setConfirm(false)}>Giữ lại</button></>
          : <button type="button" className="cc-btn ghost sm" onClick={() => setConfirm(true)}>Xoá word cloud</button>}
      </HH>
      <div style={{ fontFamily: 'var(--display)', fontSize: 24, color: 'var(--soft)' }}>Sáng tạo với em là…</div>
      <Cloud words={st?.words} big />
    </>
  );
}

/* ------------------------------------------------------------------ Bộ câu hỏi */
function QuestionsEditor({ questions, reload }) {
  const blank = { question: 'Đây là gì?', opts: ['', '', '', ''], ok: 0, sort: (questions.at(-1)?.sort || 0) + 1, active: true, image_path: null, builtin: null };
  return (
    <>
      <HH title="Bộ câu hỏi Tiên Đoán" sub={`Dùng chung cho mọi phòng · ${questions.filter((x) => x.active).length} câu đang bật`}>
        <button type="button" className="cc-btn ghost sm" onClick={async () => { await adminShuffleQuestions(); reload(); }}>🔀 Xáo trộn thứ tự + đáp án</button>
      </HH>
      <p className="cc-hint" style={{ margin: 0 }}>Ảnh thật được phóng sát vào một chi tiết; khi lộ đáp án mới hiện toàn cảnh. Chỉnh độ phóng và điểm phóng ngay dưới ảnh. Mỗi lần tạo lớp mới, bộ câu hỏi tự xáo trộn.</p>
      <div style={{ display: 'grid', gap: 10 }}>
        {questions.map((q) => <QuestionRow key={q.id} q={q} reload={reload} />)}
        <QuestionRow key={`new-${questions.length}`} q={blank} reload={reload} isNew />
      </div>
    </>
  );
}

function QuestionRow({ q, reload, isNew }) {
  const [row, setRow] = useState(q);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  useEffect(() => { setRow(q); }, [q]);
  const set = (k, v) => setRow((r) => ({ ...r, [k]: v }));
  const save = async (patch = {}) => {
    const next = { ...row, ...patch };
    if (!next.question.trim() || next.opts.some((o) => !String(o).trim())) { setMsg('Điền câu hỏi và đủ 4 đáp án.'); return; }
    if (!next.image_path) { setMsg('Phòng Tiên Đoán chỉ dùng ảnh thật — tải ảnh hoặc dán link ảnh trước.'); return; }
    setBusy(true); setMsg('');
    try { await adminSaveQuestion({ ...next, opts: next.opts.map((o) => String(o).trim()) }); setMsg('Đã lưu'); await reload(); } catch (e) { setMsg(ccError(e)); } finally { setBusy(false); }
  };
  const upload = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    setBusy(true); setMsg('Đang tải ảnh…');
    try { const path = withZoom(await adminUploadQuizImage(f), 4, 50, 50); setRow((r) => ({ ...r, image_path: path })); if (!isNew) await save({ image_path: path }); else setMsg('Đã chọn ảnh, bấm Thêm câu hỏi để lưu.'); } catch (ex) { setMsg(ccError(ex)); } finally { setBusy(false); e.target.value = ''; }
  };
  const hasPic = !!row.image_path;
  const im = parseQuizImage(row.image_path);
  const setZoom = (z, x, y) => set('image_path', withZoom(row.image_path, z, x, y));
  return (
    <div className="cc-qrow" style={isNew ? { borderStyle: 'dashed' } : undefined}>
      <div style={{ display: 'grid', gap: 6, alignContent: 'start' }}>
        <div className="thumb">{hasPic ? <QuizPhoto q={row} uid={`e${row.id || 'new'}`} /> : <div style={{ display: 'grid', placeItems: 'center', height: '100%', color: '#555', fontSize: 11 }}>Chưa có ảnh</div>}</div>
        <label className="cc-btn ghost sm" htmlFor={`qf-${row.id || 'new'}`} style={{ cursor: 'pointer' }}>{row.image_path ? 'Đổi ảnh' : 'Tải ảnh thật'}</label>
        <input id={`qf-${row.id || 'new'}`} type="file" accept="image/*" className="cc-sr" onChange={upload} />
        {im && (
          <div style={{ display: 'grid', gap: 4, fontSize: 11 }} className="cc-hint">
            <label>Phóng {im.z}x<input type="range" min={1} max={8} step={0.5} value={im.z} onChange={(e) => setZoom(Number(e.target.value), im.x, im.y)} style={{ width: '100%' }} /></label>
            {im.z > 1 && <>
              <label>Ngang {im.x}%<input type="range" min={0} max={100} step={5} value={im.x} onChange={(e) => setZoom(im.z, Number(e.target.value), im.y)} style={{ width: '100%' }} /></label>
              <label>Dọc {im.y}%<input type="range" min={0} max={100} step={5} value={im.y} onChange={(e) => setZoom(im.z, im.x, Number(e.target.value))} style={{ width: '100%' }} /></label>
            </>}
          </div>
        )}
        <input className="cc-input" style={{ height: 32, fontSize: 11 }} placeholder="…hoặc dán link ảnh" value={im && /^https?:/.test(im.base) ? im.base : ''} onChange={(e) => set('image_path', e.target.value.trim() ? withZoom(e.target.value.trim(), im?.z || 4, im?.x ?? 50, im?.y ?? 50) : null)} aria-label="Link ảnh" />
      </div>
      <div style={{ display: 'grid', gap: 8, minWidth: 0 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <input className="cc-input" style={{ width: 70 }} type="number" value={row.sort} onChange={(e) => set('sort', Number(e.target.value) || 0)} aria-label="Thứ tự" title="Thứ tự" />
          <input className="cc-input" value={row.question} onChange={(e) => set('question', e.target.value)} aria-label="Câu hỏi" placeholder="Câu hỏi" />
        </div>
        <div className="cc-opts-edit">
          {row.opts.map((o, i) => (
            <label key={i} className="cc-opt-edit">
              <input type="radio" name={`ok-${row.id || 'new'}`} checked={row.ok === i} onChange={() => set('ok', i)} aria-label={`Đáp án ${i + 1} là đáp án đúng`} />
              <span className="cc-dot" style={{ background: TILE_COLORS[i] }} />
              <input className="cc-input" style={{ height: 36 }} value={o} onChange={(e) => set('opts', row.opts.map((x, k) => (k === i ? e.target.value : x)))} placeholder={`Đáp án ${i + 1}`} />
            </label>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {!isNew && <label className="cc-hint" style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={row.active} onChange={(e) => set('active', e.target.checked)} />Đang dùng</label>}
          <button type="button" className="cc-btn sm" disabled={busy} onClick={() => save()}>{isNew ? 'Thêm câu hỏi' : 'Lưu'}</button>
          {!isNew && (confirmDel
            ? <><button type="button" className="cc-btn danger sm" onClick={async () => { await adminDeleteQuestion(row.id); reload(); }}>Xoá hẳn</button><button type="button" className="cc-btn ghost sm" onClick={() => setConfirmDel(false)}>Giữ lại</button></>
            : <button type="button" className="cc-btn ghost sm" onClick={() => setConfirmDel(true)}>Xoá</button>)}
          <span className="cc-hint">Chấm tròn đánh dấu đáp án đúng.</span>
          {msg && <span className={msg === 'Đã lưu' ? 'cc-ok' : 'cc-hint'}>{msg}</span>}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Thương hiệu */
function BrandsEditor() {
  const [list, setList] = useState([]);
  const [err, setErr] = useState('');
  const [nb, setNb] = useState({ name: '', item: '' });
  const load = useCallback(async () => { try { setList(await adminBrands()); } catch (e) { setErr(ccError(e)); } }, []);
  useEffect(() => { load(); }, [load]);
  const save = async (row, old) => { setErr(''); try { await adminSaveBrand(row, old); load(); } catch (e) { setErr(ccError(e)); } };
  return (
    <>
      <HH title="Đề vẽ cho Xưởng Vẽ" sub="Mỗi học sinh bốc ngẫu nhiên một đề, chia đều trong lớp" />
      {err && <p className="cc-err">{err}</p>}
      <table className="cc-table">
        <thead><tr><th>Tên ngắn (dùng để lọc tranh)</th><th>Đề hiện cho học sinh</th><th>Dùng</th><th /></tr></thead>
        <tbody>
          {list.map((b) => <BrandRow key={b.name} b={b} onSave={save} onDelete={async () => { await adminDeleteBrand(b.name); load(); }} />)}
          <tr>
            <td><input className="cc-input" value={nb.name} onChange={(e) => setNb({ ...nb, name: e.target.value })} placeholder="VD: Khỉ đi siêu thị" /></td>
            <td><input className="cc-input" value={nb.item} onChange={(e) => setNb({ ...nb, item: e.target.value })} placeholder="VD: Một chú khỉ đang đẩy xe đi siêu thị — nó mua gì?" /></td>
            <td />
            <td><button type="button" className="cc-btn sm" onClick={async () => { if (!nb.name.trim() || !nb.item.trim()) return; await save({ name: nb.name.trim(), item: nb.item.trim(), sort: list.length + 1 }); setNb({ name: '', item: '' }); }}>Thêm</button></td>
          </tr>
        </tbody>
      </table>
    </>
  );
}
function BrandRow({ b, onSave, onDelete }) {
  const [r, setR] = useState(b);
  useEffect(() => { setR(b); }, [b]);
  const dirty = r.name !== b.name || r.item !== b.item;
  return (
    <tr>
      <td><input className="cc-input" value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} /></td>
      <td><input className="cc-input" value={r.item} onChange={(e) => setR({ ...r, item: e.target.value })} /></td>
      <td><input type="checkbox" checked={r.active} onChange={(e) => onSave({ ...r, active: e.target.checked }, b.name)} aria-label="Đang dùng" /></td>
      <td style={{ whiteSpace: 'nowrap' }}>
        {dirty && <button type="button" className="cc-btn sm" onClick={() => onSave(r, b.name)}>Lưu</button>}{' '}
        <button type="button" className="cc-btn ghost sm" onClick={onDelete}>Xoá</button>
      </td>
    </tr>
  );
}

/* ------------------------------------------------------------------ Phòng */
/* ------------------------------------------------------------------ v81: Tổng quan khu */
// Bấm "Mở màn chiếu" ở một khu trong Creative City -> trang này: giới thiệu khu, số liệu, danh sách lớp của khu,
// nút tạo lớp mới cho đúng khu. Chọn một lớp mới vào điều khiển lớp đó.
function RoomDl({ r }) {
  return (<>
    {['draw', 'wall', null].includes(ccZone(r.zone)) && <DlBtn label="Tranh" run={(p) => downloadArtZip(r.code, r.title, p)} />}
    {[null, 'ask'].includes(ccZone(r.zone)) && <DlBtn label="Câu hỏi" run={() => downloadAsksXlsx(r.code, r.title)} />}
    {[null, 'words'].includes(ccZone(r.zone)) && <DlBtn label="Chơi chữ" run={() => downloadWordsXlsx(r.code, r.title)} />}
    {r.zone === 'lab' && <DlBtn label="Bài + điểm" run={() => downloadLabXlsx(r.code, r.title)} />}
    {r.zone === 'survey' && <DlBtn label="Khảo sát" run={() => downloadSurveyXlsx(r.code, r.title, r.form)} />}
  </>);
}
function ZoneOverview({ which, rooms, creating, current, onPick, onOpen, onCreate, onDelete }) {
  const z = which === 'all' ? null : ccZone(which);
  const st = z ? ccStation(z) : null;
  const dist = z ? CC_DISTRICTS.find((d) => d.station === z) : CC_DISTRICTS.find((d) => d.id === 'hub');
  const list = useMemo(() => rooms.filter((r) => (z ? ccZone(r.zone) === z : true)), [rooms, z]);
  const [counts, setCounts] = useState({});
  const [delCode, setDelCode] = useState('');
  const key = list.map((r) => r.code).join(',');
  useEffect(() => {
    let live = true;
    const codes = key ? key.split(',') : [];
    adminRoomCounts(codes).then((c) => { if (live) setCounts(c); }).catch(() => {});
    return () => { live = false; };
  }, [key]);
  const total = list.reduce((n, r) => n + (counts[r.code] || 0), 0);
  const openN = list.filter((r) => r.is_open).length;
  const color = st?.color || '#ffd27a';
  const byZone = (id) => rooms.filter((r) => ccZone(r.zone) === id);
  return (
    <div style={{ display: 'grid', gap: 16, paddingTop: 24 }}>
      <div className="cc-zonepick" role="tablist" aria-label="Chọn khu" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(120px,1fr))' }}>
        <button type="button" role="tab" aria-selected={!z} onClick={() => onPick('all')} style={{ '--c': '#ffd27a', outline: !z ? '2px solid #ffd27a' : 'none' }}>
          <span className="material-symbols-outlined">location_city</span><b>Toàn thành phố</b><small style={{ color: 'var(--soft)' }}>{rooms.length} lớp</small>
        </button>
        {CC_ZONES.map((id) => (
          <button key={id} type="button" role="tab" aria-selected={z === id} onClick={() => onPick(id)} style={{ '--c': ccStation(id).color, outline: z === id ? `2px solid ${ccStation(id).color}` : 'none' }}>
            <span className="material-symbols-outlined">{ccStation(id).icon}</span><b>{ccStation(id).name}</b><small style={{ color: 'var(--soft)' }}>{byZone(id).length} lớp</small>
          </button>
        ))}
      </div>

      <div className="cc-glass cc-card" style={{ justifyItems: 'start', borderColor: `color-mix(in srgb, ${color} 45%, transparent)` }}>
        <span className="cc-zonetag" style={{ '--c': color, justifySelf: 'start' }}>
          <span className="material-symbols-outlined" style={{ fontSize: 15 }}>{st?.icon || 'location_city'}</span>{z ? 'Tổng quan khu' : 'Tổng quan Creative City'}
        </span>
        <h2 style={{ fontSize: 30, margin: 0 }}>{st?.full || 'Toàn bộ Creative City'}</h2>
        {dist?.desc && <p style={{ margin: 0, color: 'var(--soft)', maxWidth: 820 }}>{dist.desc}</p>}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', width: '100%' }}>
          <div className="cc-stat" style={{ minWidth: 150, gap: 14, padding: '10px 14px', border: '1px solid var(--line)', borderRadius: 12 }}><span>Số lớp</span><b>{list.length}</b></div>
          <div className="cc-stat" style={{ minWidth: 150, gap: 14, padding: '10px 14px', border: '1px solid var(--line)', borderRadius: 12 }}><span>Đang mở</span><b>{openN}</b></div>
          <div className="cc-stat" style={{ minWidth: 150, gap: 14, padding: '10px 14px', border: '1px solid var(--line)', borderRadius: 12 }}><span>Lượt vào lớp</span><b>{total}</b></div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="cc-btn gold" disabled={creating} onClick={() => onCreate(z)}>
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>{creating ? 'Đang tạo…' : z ? `Tạo lớp ${st.name}` : 'Tạo lớp Cả thành phố'}
          </button>
        </div>
        <span className="cc-hint">{z ? `Lớp mới có mã PIN và QR riêng, quét là vào thẳng ${st.full}.` : 'Lớp "Cả thành phố" đi qua tất cả các trạm. Muốn QR vào đúng một khu thì chọn khu ở trên.'}</span>
      </div>

      <div className="cc-glass cc-card">
        <HH title={z ? `Các lớp của ${st.name}` : 'Tất cả các lớp'} sub="Chọn một lớp để mở màn chiếu điều khiển" />
        {!list.length ? (
          <p className="cc-hint" style={{ margin: 0 }}>Khu này chưa có lớp nào. Bấm “{z ? `Tạo lớp ${st.name}` : 'Tạo lớp'}” ở trên để bắt đầu.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="cc-table">
              <thead><tr><th>Mã</th><th>Buổi học</th>{!z && <th>Khu</th>}<th>Đã vào</th><th>Trạng thái</th><th>Tạo lúc</th><th style={{ textAlign: 'right' }}>Mở · Tải về · Xoá</th></tr></thead>
              <tbody>{list.map((r) => (
                <tr key={r.code} style={r.code === current ? { background: 'rgba(255,255,255,.05)' } : undefined}>
                  <td><b>{r.code}</b></td><td>{r.title}</td>{!z && <td>{zoneName(ccZone(r.zone))}</td>}
                  <td>{counts[r.code] || 0}</td><td>{r.is_open ? 'Đang mở' : 'Đã đóng'}</td><td>{fmtTime(r.created_at)}</td>
                  <td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                    <button type="button" className="cc-btn sm" onClick={() => onOpen(r.code)}><span className="material-symbols-outlined" style={{ fontSize: 16 }}>cast</span>Mở lớp</button>{' '}
                    <RoomDl r={r} />{' '}
                    {delCode === r.code
                      ? <><button type="button" className="cc-btn danger sm" onClick={() => { setDelCode(''); onDelete(r.code); }}>Xoá hẳn</button>{' '}<button type="button" className="cc-btn ghost sm" onClick={() => setDelCode('')}>Huỷ</button></>
                      : <button type="button" className="cc-btn ghost sm" onClick={() => setDelCode(r.code)} aria-label={`Xoá lớp ${r.code}`}><span className="material-symbols-outlined" style={{ fontSize: 16 }}>delete</span>Xoá</button>}
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function RoomsPanel({ rooms, current, onCreated, patchRoom, onReset, onDelete }) {
  const [delCode, setDelCode] = useState('');
  // v73: mã phòng tự có sẵn (6 số ngẫu nhiên, không trùng lớp đang có); vẫn sửa được
  const freshPin = useCallback(() => { let c = randomPin(); for (let i = 0; i < 20 && rooms.some((r) => r.code === c); i += 1) c = randomPin(); return c; }, [rooms]);
  const [code, setCode] = useState('');
  useEffect(() => { setCode((c) => c || freshPin()); }, [freshPin]);
  const [title, setTitle] = useState('');
  const [newZone, setNewZone] = useState('');
  const [err, setErr] = useState('');
  const [confirm, setConfirm] = useState(false);
  const create = async (e) => {
    e.preventDefault(); setErr('');
    const c = normRoom(code);
    if (!/^[A-Z0-9-]{3,16}$/.test(c)) { setErr('Mã phòng 3–16 ký tự: chữ không dấu, số hoặc dấu gạch.'); return; }
    try { await adminCreateRoom(c, title.trim() || 'Creative City', newZone || null); try { if (newZone) localStorage.setItem(`cc_host_zone_${c}`, newZone); } catch { /* ignore */ } setCode(randomPin()); setTitle(''); onCreated(c); } catch (ex) { setErr(ex?.code === '23505' ? 'Mã phòng này đã có.' : ccError(ex)); }
  };
  return (
    <div style={{ display: 'grid', gap: 16, paddingTop: current ? 0 : 18 }}>
      <HH title="Phòng học" sub="Mỗi buổi dạy một phòng; tường tranh và điểm của từng phòng được giữ riêng" />
      {current && (
        <div className="cc-glass cc-card">
          <span className="cc-label">Phòng đang mở · {current.code}</span>
          <div className="cc-field"><label htmlFor="cc-rt">Tên buổi học</label><input id="cc-rt" className="cc-input" defaultValue={current.title} onBlur={(e) => e.target.value.trim() && e.target.value !== current.title && patchRoom({ title: e.target.value.trim() })} /></div>
          <div className="cc-field"><label htmlFor="cc-qs">Số giây mỗi câu Tiên Đoán</label><input id="cc-qs" className="cc-input" style={{ width: 100 }} type="number" min={3} max={120} defaultValue={current.quiz_seconds} key={`s${current.quiz_seconds}`} onBlur={(e) => { const v = Math.min(120, Math.max(3, Number(e.target.value) || CC_QUIZ_SECONDS)); if (v !== current.quiz_seconds) patchRoom({ quiz_seconds: v }); }} /></div>
          <div className="cc-field"><label htmlFor="cc-qc">Số câu Tiên Đoán mỗi lượt</label><input id="cc-qc" className="cc-input" style={{ width: 100 }} type="number" min={1} max={100} defaultValue={current.quiz_count ?? CC_QUIZ_COUNT} key={`c${current.quiz_count}`} onBlur={(e) => { const v = Math.min(100, Math.max(1, Number(e.target.value) || CC_QUIZ_COUNT)); if (v !== (current.quiz_count ?? CC_QUIZ_COUNT)) patchRoom({ quiz_count: v }); }} /></div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="button" className="cc-btn ghost sm" onClick={() => patchRoom({ is_open: !current.is_open })}>{current.is_open ? 'Đóng phòng' : 'Mở lại phòng'}</button>
            {confirm
              ? <><span className="cc-hint">Xoá người chơi, điểm, tranh và word cloud của phòng này?</span><button type="button" className="cc-btn danger sm" onClick={() => { setConfirm(false); onReset(); }}>Làm mới phòng</button><button type="button" className="cc-btn ghost sm" onClick={() => setConfirm(false)}>Huỷ</button></>
              : <button type="button" className="cc-btn danger sm" onClick={() => setConfirm(true)}>Làm mới phòng…</button>}
          </div>
          {!current.is_open && <span className="cc-err">Phòng đang đóng: học sinh không vào được.</span>}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', borderTop: '1px solid rgba(255,255,255,.08)', paddingTop: 10 }}>
            {delCode === current.code
              ? <><span className="cc-hint">Xoá hẳn lớp {current.code}? Người chơi, điểm, tranh và word cloud mất luôn, không khôi phục được.</span>
                <button type="button" className="cc-btn danger sm" onClick={() => { setDelCode(''); onDelete?.(current.code); }}>Xoá lớp</button>
                <button type="button" className="cc-btn ghost sm" onClick={() => setDelCode('')}>Huỷ</button></>
              : <button type="button" className="cc-btn danger sm" onClick={() => setDelCode(current.code)}><span className="material-symbols-outlined" style={{ fontSize: 16 }}>delete</span>Xoá lớp này…</button>}
          </div>
        </div>
      )}
      <form className="cc-glass cc-card" onSubmit={create}>
        <span className="cc-label">Tạo phòng mới · mã có sẵn, bấm 🎲 để đổi</span>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <span className="cc-codefield">
            <input className="cc-input" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Mã phòng" aria-label="Mã phòng (tự có sẵn, sửa được)" />
            <button type="button" onClick={() => setCode(freshPin())} title="Đổi mã khác" aria-label="Đổi mã khác"><span className="material-symbols-outlined" style={{ fontSize: 18 }}>casino</span></button>
          </span>
          <select className="cc-input" style={{ width: 'auto' }} value={newZone} onChange={(e) => setNewZone(e.target.value)} aria-label="Khu">
            <option value="">Cả thành phố</option>
            {CC_ZONES.map((z) => <option key={z} value={z}>{ccStation(z).full}</option>)}
          </select>
          <input className="cc-input" style={{ flex: 1, minWidth: 200 }} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Tên buổi, VD: THPT Lê Quý Đôn · 11A2" aria-label="Tên buổi" />
          <button className="cc-btn" type="submit">Tạo phòng</button>
        </div>
        {err && <span className="cc-err">{err}</span>}
      </form>
      {rooms.length > 0 && (
        <table className="cc-table">
          <thead><tr><th>Mã</th><th>Buổi học</th><th>Khu</th><th>Trạng thái</th><th style={{ textAlign: 'right' }}>Tải về · Xoá</th></tr></thead>
          <tbody>{rooms.map((r) => (
            <tr key={r.code}>
              <td><b>{r.code}</b></td><td>{r.title}</td><td>{zoneName(ccZone(r.zone))}</td><td>{r.is_open ? 'Đang mở' : 'Đã đóng'}</td>
              <td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                {(!r.zone || ['draw', 'wall'].includes(r.zone)) && <><DlBtn label="Tranh" run={(p) => downloadArtZip(r.code, r.title, p)} />{' '}</>}
                {(!r.zone || r.zone === 'ask') && <><DlBtn label="Câu hỏi" run={() => downloadAsksXlsx(r.code, r.title)} />{' '}</>}
                {(!r.zone || r.zone === 'words') && <><DlBtn label="Chơi chữ" run={() => downloadWordsXlsx(r.code, r.title)} />{' '}</>}
                {r.zone === 'lab' && <><DlBtn label="Bài + điểm" run={() => downloadLabXlsx(r.code, r.title)} />{' '}</>}
                {r.zone === 'survey' && <><DlBtn label="Khảo sát" run={() => downloadSurveyXlsx(r.code, r.title, r.form)} />{' '}</>}
                {delCode === r.code
                  ? <><button type="button" className="cc-btn danger sm" onClick={() => { setDelCode(''); onDelete?.(r.code); }}>Xoá hẳn</button>{' '}<button type="button" className="cc-btn ghost sm" onClick={() => setDelCode('')}>Huỷ</button></>
                  : <button type="button" className="cc-btn ghost sm" onClick={() => setDelCode(r.code)} aria-label={`Xoá lớp ${r.code}`}><span className="material-symbols-outlined" style={{ fontSize: 16 }}>delete</span>Xoá</button>}
              </td>
            </tr>
          ))}</tbody>
        </table>
      )}
    </div>
  );
}
