'use client';

// v136: form đăng nhập lại, dùng ở cổng vào (VisitorGate) và trang /login.
import { useState } from 'react';
import { returnLogin } from '@/lib/returnLogin';
import './returnLogin.css';

export default function ReturnLogin({ initial = {}, onDone, onRegister }) {
  const [role, setRole] = useState(initial.role === 'stranger' ? 'stranger' : 'student');
  const [studentId, setStudentId] = useState(initial.studentId || '');
  const [fullName, setFullName] = useState(initial.fullName || '');
  const [email, setEmail] = useState(initial.email || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const student = role === 'student';

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!(student ? studentId : fullName).trim() || !email.trim()) {
      setError(student ? 'Bạn điền đủ MSSV và email nhé.' : 'Bạn điền đủ họ tên và email nhé.');
      return;
    }
    setBusy(true);
    let r;
    try { r = await returnLogin({ role, email, studentId, fullName }); } catch { r = { ok: false, error: 'net' }; }
    if (r.ok) { onDone(r); return; }
    setBusy(false);
    if (r.blocked) setError('Thẻ cư dân này đang bị khóa. Bạn liên hệ giảng viên để được mở lại nhé.');
    else if (r.notFound) {
      setError(student
        ? 'Không tìm thấy thẻ có MSSV và email này. Bạn thử email khác (email trường hoặc cá nhân). Nếu hồi đăng ký chưa nhập MSSV, chọn "Khách".'
        : 'Không tìm thấy thẻ có họ tên và email này. Bạn nhập họ tên đúng như lúc đăng ký, có dấu. Nếu đã đăng ký bằng MSSV, chọn "Sinh viên".');
    } else setError('Chưa kết nối được. Bạn thử lại sau ít phút nhé.');
  }

  const pick = (r) => { setRole(r); setError(''); };
  return (
    <form onSubmit={submit} className="rl" noValidate>
      <div className="rl-tabs" role="group" aria-label="Loại thẻ">
        <button type="button" aria-pressed={student} onClick={() => pick('student')}>Sinh viên</button>
        <button type="button" aria-pressed={!student} onClick={() => pick('stranger')}>Khách</button>
      </div>
      {student ? (
        <label key="sid"><span>MSSV</span>
          <input value={studentId} onChange={(e) => setStudentId(e.target.value)} placeholder="VD: 2153xxxx" autoComplete="username" autoCapitalize="characters" />
        </label>
      ) : (
        <label key="name"><span>Họ tên lúc đăng ký</span>
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Nguyễn Văn A" autoComplete="name" />
        </label>
      )}
      <label><span>Email lúc đăng ký</span>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ban@example.com" autoComplete="email" />
      </label>
      {error && <p className="rl-err" role="alert">{error}</p>}
      <button type="submit" className="rl-go" disabled={busy}>{busy ? 'Đang tìm thẻ của bạn…' : 'Đăng nhập lại'}</button>
      {onRegister && <p className="rl-foot">Chưa có thẻ? <button type="button" onClick={onRegister}>Đăng ký mới</button></p>}
    </form>
  );
}
