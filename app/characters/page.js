'use client';

// v92: My Characters — khu đứng riêng, tới / rời bằng máy bay (PlaneTransit). v132: căn phòng ấm + nhân vật mới (lib/char3d).
// Ai cũng vào được (khách hay đã đăng nhập): nhân vật gắn với trình duyệt, đăng nhập thì theo cả tài khoản.
import { useEffect, useMemo, useRef } from 'react';
import DressUp3D from '../components/DressUp3D';
import { loadCharacter, saveCharacter, localCharacter, pingCharacter, fetchNeighbors, fetchCharacterProgress } from '@/lib/characters';

export default function CharactersPage() {
  const alive = useRef(true), api = useRef(null), saveT = useRef(0), pending = useRef(null), loaded = useRef(false);
  const flush = () => { clearTimeout(saveT.current); const p = pending.current; if (!p || !loaded.current) return; pending.current = null; saveCharacter({ name: p.cfg.name || '', cfg: p.cfg, state: p.state }).then((r) => { if (r?.id) api.current?.setResident(r.id); }); };
  const options = useMemo(() => {
    const l = typeof window !== 'undefined' ? localCharacter() : null;
    return {
      mode: 'home', exitHref: '/', cfg: l?.cfg, name: l?.name, state: l?.state, resident: l?.id,
      onChange: (p) => { pending.current = p; clearTimeout(saveT.current); saveT.current = setTimeout(flush, 700); },
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    alive.current = true;
    pingCharacter(); const t = setInterval(pingCharacter, 60000);
    window.addEventListener('pagehide', flush);
    return () => { alive.current = false; clearInterval(t); window.removeEventListener('pagehide', flush); flush(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function ready(a) {
    api.current = a;
    loadCharacter().then(({ rec }) => {
      if (!alive.current) return;
      loaded.current = true;
      // đã kịp thay đồ trong lúc chờ máy chủ thì giữ bản đang mặc
      if (!pending.current && rec) a.sync(rec); else flush();
    });
    fetchCharacterProgress().then((p) => { if (alive.current) a.setProgress(p); }).catch(() => {});
    fetchNeighbors(3).then((n) => { if (alive.current) a.setNeighbors(n); });
  }
  return <DressUp3D options={options} onReady={ready} />;
}
