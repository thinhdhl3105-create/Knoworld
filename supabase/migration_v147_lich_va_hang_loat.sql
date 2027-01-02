-- ============================================================================
-- migration_v147_lich_va_hang_loat.sql
-- PHÒNG GIÁO VỤ: theo lịch Thinh's Island (nghỉ, học bù, dời buổi) + chế độ "Vắng hết rồi quét QR".
-- Chạy 1 lần trong Supabase → SQL Editor. Cần đã chạy migration_v146_tu_dien_va_nhom.sql.
-- Không tạo bảng mới, không sửa dữ liệu đang có. An toàn khi chạy lại.
-- Sinh viên chỉ thấy NGÀY nghỉ và ngày bù, không thấy lý do nghỉ hay phần còn lại của lịch riêng.
-- ============================================================================

-- quét QR: buổi đang để "Vắng hết" thì ai quét được đổi từ Vắng sang Có mặt / Trễ
create or replace function public.dd_mark_live(p_gid text, p_sid text, L public.ws_dd_live, p_at timestamptz) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d jsonb; v text; cur text; v_all boolean;
begin
  if L.phase = 'dau' then
    if p_at > L.until then return jsonb_build_object('ok', false, 'err', 'late'); end if;
    insert into public.ws_dd_marks (gid, sid, k, dg) values (p_gid, p_sid, L.k, true)
    on conflict (gid, sid, k) do update set dg = true, updated_at = now();
    return jsonb_build_object('ok', true, 'v', 'E', 'k', L.k);
  end if;
  select data into d from public.ws_dd_classes where gid = p_gid;
  v := case when L.phase = 'cuoi' or p_at <= L.until or not coalesce((d->'opt'->>'late')::boolean, true) then 'C' else 'T' end;
  v_all := coalesce(d->'bulk'->(d->'sessions'->>L.k)->>'m', '') = 'V';
  insert into public.ws_dd_marks (gid, sid, k, cg) values (p_gid, p_sid, L.k, v)
  on conflict (gid, sid, k) do update set cg = case when v_all and ws_dd_marks.cg = 'V' then excluded.cg else coalesce(ws_dd_marks.cg, excluded.cg) end, updated_at = now()
  returning cg into cur;
  return jsonb_build_object('ok', true, 'v', cur, 'k', L.k);
end $$;
revoke all on function public.dd_mark_live(text, text, public.ws_dd_live, timestamptz) from public, anon, authenticated;

-- bảng điểm danh của sinh viên: thêm ngày nghỉ / ngày bù
create or replace function public.dd_view(p_gid text, p_mssv text, p_name text, p_count boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_sid text; g jsonb; d jsonb; mask boolean;
begin
  v_sid := public.dd_find(p_gid, p_mssv, p_name);
  if v_sid is null then return jsonb_build_object('error','denied'); end if;
  if p_count then
    insert into public.ws_dd_visits (gid, sid, count) values (p_gid, v_sid, 1)
    on conflict (gid, sid) do update set count = ws_dd_visits.count + 1, last_at = now();
  end if;
  select data into g from public.ws_gradebooks where id = p_gid;
  select data into d from public.ws_dd_classes where gid = p_gid;
  mask := coalesce((d->'opt'->>'mask')::boolean, true);
  return jsonb_build_object(
    'cls', jsonb_build_object('gid', p_gid, 'name', g->>'name', 'course', g->>'course', 'school', g->>'school', 'term', g->>'term'),
    'opt', d->'opt', 'sessions', coalesce(d->'sessions','[]'::jsonb), 'me', v_sid,
    'cal', jsonb_build_object('mk', coalesce(d->'cal'->'mk','{}'::jsonb),
             'off', coalesce((select jsonb_agg(jsonb_build_object('d', o->>'d', 'to', o->'to') order by o->>'d') from jsonb_array_elements(coalesce(d->'cal'->'off','[]'::jsonb)) o), '[]'::jsonb)),
    'roster', coalesce((select jsonb_agg(jsonb_build_object('sid', p.sid, 'name', p.name, 'grp', p.grp, 'tmp', p.tmp,
                 'mssv', case when p.sid = v_sid or not mask then p.mssv else left(p.mssv,4) || '•••' || right(p.mssv,3) end) order by p.ord)
               from public.dd_people(p_gid) p), '[]'::jsonb),
    'marks', coalesce((select jsonb_agg(jsonb_build_object('sid', m.sid, 'k', m.k, 'cg', m.cg, 'dg', m.dg)) from public.ws_dd_marks m where m.gid = p_gid), '[]'::jsonb),
    'live', (select jsonb_build_object('k', l.k, 'phase', l.phase, 'until', l.until, 'now', now()) from public.ws_dd_live l
             where l.gid = p_gid and not l.closed and l.opened_at > now() - interval '4 hours'),
    'leaves', coalesce((select jsonb_agg(jsonb_build_object('k', v.k, 'status', v.status, 'at', v.created_at) order by v.created_at) from public.ws_dd_leaves v where v.gid = p_gid and v.sid = v_sid), '[]'::jsonb)
  );
end $$;

-- Đổi lịch buổi học trong MỘT giao dịch: dấu điểm danh, phiếu nghỉ đi theo đúng buổi.
--   p_old   : lịch cũ mà web đang thấy (khác với máy chủ thì từ chối, tránh ghi đè)
--   p_patch : phần thay vào data {sessions, cal, link, bulk}
--   p_map   : {"buổi cũ": buổi mới hoặc null}
--   p_force : false mà có dấu điểm danh sẽ mất thì KHÔNG đổi gì, trả về số dấu
create or replace function public.dd_resched(p_gid text, p_old jsonb, p_patch jsonb, p_map jsonb, p_force boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d jsonb; j jsonb; n int; nl int;
begin
  if not public.cc_is_admin() then raise exception 'not admin'; end if;
  select data into d from public.ws_dd_classes where gid = p_gid for update;
  if not found then return jsonb_build_object('ok', false, 'err', 'gone'); end if;
  if coalesce(d->'sessions','[]'::jsonb) <> coalesce(p_old,'[]'::jsonb) then return jsonb_build_object('ok', false, 'err', 'changed'); end if;
  if exists (select 1 from public.ws_dd_live where gid = p_gid and not closed and opened_at > now() - interval '4 hours') then return jsonb_build_object('ok', false, 'err', 'live'); end if;
  select count(*) into n from public.ws_dd_marks m where m.gid = p_gid and (p_map->>m.k::text) is null;
  if n > 0 and not p_force then return jsonb_build_object('ok', false, 'err', 'drop', 'n', n); end if;
  select jsonb_agg(to_jsonb(m)) into j from public.ws_dd_marks m where m.gid = p_gid and (p_map->>m.k::text) is not null;
  delete from public.ws_dd_marks where gid = p_gid;
  insert into public.ws_dd_marks (gid, sid, k, cg, dg, updated_at)
    select p_gid, r.sid, (p_map->>r.k::text)::int, r.cg, r.dg, r.updated_at
    from jsonb_to_recordset(coalesce(j,'[]'::jsonb)) as r(sid text, k int, cg text, dg boolean, updated_at timestamptz) order by r.k
  on conflict (gid, sid, k) do update set cg = coalesce(ws_dd_marks.cg, excluded.cg), dg = ws_dd_marks.dg or excluded.dg;
  delete from public.ws_dd_leaves where gid = p_gid and (p_map->>k::text) is null; -- buổi đã nghỉ thì phiếu không còn cần
  get diagnostics nl = row_count;
  update public.ws_dd_leaves set k = (p_map->>k::text)::int where gid = p_gid;
  update public.ws_dd_regs set k = coalesce((p_map->>k::text)::int, 0) where gid = p_gid;
  update public.ws_dd_classes set data = data || p_patch, updated_at = now() where gid = p_gid;
  return jsonb_build_object('ok', true, 'n', n, 'leaves', nl);
end $$;
revoke all on function public.dd_resched(text, jsonb, jsonb, jsonb, boolean) from public, anon;
grant execute on function public.dd_resched(text, jsonb, jsonb, jsonb, boolean) to authenticated;

notify pgrst, 'reload schema';
select 'Xong v147: lịch Thinh''s Island + có mặt / vắng hết đã sẵn sàng' as "Kết quả";
