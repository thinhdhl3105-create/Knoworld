-- v128: Hội Trường Tốt Nghiệp theo ĐỢT tốt nghiệp (trường + năm).
-- Chạy 1 lần trong Supabase → SQL Editor, SAU migration_v127_hoi_truong_tot_nghiep.sql. Không tạo bảng mới.
-- Danh sách của một đợt nằm trong ws_tn_classes.data.students: [{id, mssv, name, cls, entry, hometown, dob, gender, credits, gpa, rank, major, gradDate, email}].
-- Hội trường cũ theo lớp (danh sách lấy từ ws_gradebooks) vẫn chạy như trước.
-- Sinh viên chỉ nhận thông tin của CHÍNH MÌNH, và chỉ những mục thầy bật trong data.show (GPA mặc định tắt). Email không bao giờ gửi ra.

-- nguồn chung: mỗi hội trường + danh sách sinh viên của nó
create or replace function public.tn_src()
returns table(gid text, students jsonb, label text, sub text, is_open boolean, created timestamptz, cd jsonb)
language sql stable security definer set search_path = public as $$
  select c.gid,
    coalesce(case when jsonb_typeof(c.data->'students') = 'array' then c.data->'students' end, g.data->'students', '[]'::jsonb),
    coalesce(nullif(c.data->>'title',''), g.data->>'name', 'Hội trường tốt nghiệp'),
    case when jsonb_typeof(c.data->'students') = 'array'
      then concat_ws(' · ', nullif(c.data->>'school',''), 'Tốt nghiệp ' || nullif(c.data->>'year',''))
      else concat_ws(' · ', g.data->>'name', nullif(g.data->>'course','')) end,
    coalesce((c.data->>'open')::boolean, true),
    coalesce(g.created_at, c.updated_at),
    c.data
  from public.ws_tn_classes c left join public.ws_gradebooks g on g.id = c.gid
$$;

create or replace function public.tn_find(p_gid text, p_mssv text, p_name text) returns text
language sql stable security definer set search_path = public as $$
  select s->>'id'
  from public.tn_src() t cross join lateral jsonb_array_elements(t.students) s
  where t.gid = p_gid and t.is_open
    and btrim(s->>'mssv') = btrim(p_mssv)
    and public.dd_norm(s->>'name') = public.dd_norm(p_name)
  limit 1
$$;

create or replace function public.tn_me(p_mssv text, p_name text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare n_any int; res jsonb; nm text;
begin
  if coalesce(btrim(p_mssv),'') = '' then return jsonb_build_object('error','none'); end if;
  select count(*) into n_any
  from public.tn_src() t cross join lateral jsonb_array_elements(t.students) s
  where t.is_open and btrim(s->>'mssv') = btrim(p_mssv);
  if n_any = 0 then return jsonb_build_object('error','none'); end if;
  select jsonb_agg(jsonb_build_object('gid', t.gid, 'title', t.label, 'sub', t.sub) order by t.created), max(s->>'name')
    into res, nm
  from public.tn_src() t cross join lateral jsonb_array_elements(t.students) s
  where t.is_open and btrim(s->>'mssv') = btrim(p_mssv) and public.dd_norm(s->>'name') = public.dd_norm(p_name);
  if res is null then return jsonb_build_object('error','name'); end if;
  return jsonb_build_object('name', nm, 'mssv', btrim(p_mssv), 'classes', res);
end $$;

create or replace function public.tn_open(p_gid text, p_mssv text, p_name text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_sid text; t record; c jsonb; me jsonb; sh jsonb; v_look jsonb; v_mates jsonb; v_stats jsonb;
begin
  v_sid := public.tn_find(p_gid, p_mssv, p_name);
  if v_sid is null then return jsonb_build_object('error','denied'); end if;
  insert into public.ws_tn_visits (gid, sid, count) values (p_gid, v_sid, 1)
  on conflict (gid, sid) do update set count = ws_tn_visits.count + 1, last_at = now()
  returning look into v_look;
  select * into t from public.tn_src() x where x.gid = p_gid;
  c := coalesce(t.cd, '{}'::jsonb);
  sh := coalesce(c->'show', '{}'::jsonb);
  select s into me from jsonb_array_elements(t.students) s where s->>'id' = v_sid limit 1;
  me := coalesce(me, '{}'::jsonb) - 'id' - 'mssv' - 'email';
  if not coalesce((sh->>'home')::boolean, true) then me := me - 'hometown'; end if;
  if not coalesce((sh->>'years')::boolean, true) then me := me - 'entry' - 'gradDate'; end if;
  if not coalesce((sh->>'mates')::boolean, true) then me := me - 'cls'; end if;
  if not coalesce((sh->>'credits')::boolean, true) then me := me - 'credits'; end if;
  if not coalesce((sh->>'rank')::boolean, true) then me := me - 'rank'; end if;
  if not coalesce((sh->>'gpa')::boolean, false) then me := me - 'gpa'; end if;
  if not coalesce((sh->>'bday')::boolean, true) then me := me - 'dob'; end if;
  -- bạn cùng lớp (cùng mã lớp) trong đợt
  if coalesce(me->>'cls','') <> '' then
    select coalesce(jsonb_agg(s->>'name' order by s->>'name'), '[]'::jsonb) into v_mates
    from jsonb_array_elements(t.students) s where s->>'cls' = me->>'cls' and s->>'id' <> v_sid;
  end if;
  if jsonb_typeof(c->'students') = 'array' then
    select jsonb_build_object('n', count(*), 'prov', count(distinct nullif(btrim(s->>'hometown'),'')), 'cls', count(distinct nullif(btrim(s->>'cls'),'')))
      into v_stats from jsonb_array_elements(t.students) s;
  end if;
  return jsonb_build_object(
    'gid', p_gid, 'sid', v_sid, 'name', me->>'name', 'look', v_look,
    'title', t.label,
    'major', coalesce(nullif(me->>'major',''), nullif(c->>'major',''), 'Ngành Truyền thông'),
    'teacher', coalesce(nullif(c->>'teacher',''), 'Thầy'),
    'letter', coalesce(nullif(c->'lines'->>v_sid,''), c->>'letter', ''),
    'school', coalesce(nullif(c->>'school',''), 'Đại học Hoa Sen (HSU)'),
    'addr', c->>'addr', 'year', c->>'year', 'cohort', jsonb_typeof(c->'students') = 'array',
    'me', me, 'mates', coalesce(v_mates, '[]'::jsonb), 'stats', v_stats,
    'classmates', case when coalesce((c->>'credits')::boolean, true)
      then coalesce((select jsonb_agg(s->>'name' order by i) from jsonb_array_elements(t.students) with ordinality as x(s, i) where coalesce(s->>'name','') <> ''), '[]'::jsonb)
      else '[]'::jsonb end,
    'notes', coalesce((select jsonb_agg(jsonb_build_object('name', n.name, 'body', n.body) order by n.created_at desc)
      from (select * from public.ws_tn_notes where gid = p_gid and not hidden order by created_at desc limit 80) n), '[]'::jsonb)
  );
end $$;

create or replace function public.tn_note(p_gid text, p_mssv text, p_name text, p_body text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_sid text; v_name text;
begin
  v_sid := public.tn_find(p_gid, p_mssv, p_name);
  if v_sid is null then return jsonb_build_object('ok', false, 'err', 'denied'); end if;
  if coalesce(btrim(p_body),'') = '' then return jsonb_build_object('ok', false, 'err', 'empty'); end if;
  if (select count(*) from public.ws_tn_notes where gid = p_gid and sid = v_sid) >= 5 then return jsonb_build_object('ok', false, 'err', 'max'); end if;
  select s->>'name' into v_name from public.tn_src() t cross join lateral jsonb_array_elements(t.students) s where t.gid = p_gid and s->>'id' = v_sid limit 1;
  insert into public.ws_tn_notes (gid, sid, name, body) values (p_gid, v_sid, coalesce(v_name,''), left(btrim(p_body), 160));
  return jsonb_build_object('ok', true, 'notes', coalesce((select jsonb_agg(jsonb_build_object('name', n.name, 'body', n.body) order by n.created_at desc)
      from (select * from public.ws_tn_notes where gid = p_gid and not hidden order by created_at desc limit 80) n), '[]'::jsonb));
end $$;

revoke all on function public.tn_src() from public, anon, authenticated;
revoke all on function public.tn_find(text, text, text) from public, anon, authenticated;
grant execute on function public.tn_me(text, text) to anon, authenticated;
grant execute on function public.tn_open(text, text, text) to anon, authenticated;
grant execute on function public.tn_note(text, text, text, text) to anon, authenticated;
