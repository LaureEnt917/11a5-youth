import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Heart, KeyRound, ShieldCheck, Users } from 'lucide-react';
import { getSignupStatus, isConfigured, MIN_PASSWORD_LENGTH, SIGNUP_CLOSED_MESSAGES, supabase } from './supabase';
import { cleanUsername, usernameEmail } from './username';

/** Verifies the shared class password on the server (Netlify Function). The password never ships to the browser. */
export async function verifyClassPassword(password) {
  let res, data;
  try {
    res = await fetch('/.netlify/functions/verify-gate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) });
    data = await res.json();
  } catch {
    throw new Error('Không kết nối được với cổng vào. Hãy thử lại nhé.');
  }
  if (!res.ok || !data.ok) throw new Error(data?.message || 'Mật khẩu chưa đúng.');
}

function PasswordInput({ id, value, onChange, autoComplete, describedBy, placeholder }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="password-control">
      <input id={id} type={visible ? 'text' : 'password'} value={value} onChange={e => onChange(e.target.value)} autoComplete={autoComplete} aria-describedby={describedBy} placeholder={placeholder} maxLength={100} required />
      <button type="button" aria-controls={id} aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} onClick={() => setVisible(v => !v)}>
        {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
      </button>
    </div>
  );
}

function authErrorMessage(err) {
  if (['user_already_exists', 'email_exists'].includes(err.code)) return 'Tên đăng nhập này đã có người dùng. Cậu chọn tên khác nhé.';
  if (err.code === 'invalid_credentials') return 'Tên đăng nhập hoặc mật khẩu chưa đúng.';
  if (err.code === 'email_not_confirmed') return 'Tài khoản chưa được kích hoạt. Cậu báo quản trị viên lớp nhé.';
  if (err.code === 'weak_password' && err.reasons?.includes('length')) return 'Mật khẩu chưa đủ độ dài tối thiểu. Cậu chọn mật khẩu dài hơn nhé.';
  if (err.code === 'weak_password') return 'Dịch vụ tài khoản chưa chấp nhận mật khẩu này. Cậu thử một mật khẩu khác nhé.';
  if (err.code === 'signup_disabled') return SIGNUP_CLOSED_MESSAGES.signup_disabled;
  if (err.code === 'email_provider_disabled') return SIGNUP_CLOSED_MESSAGES.email_provider_disabled;
  if (['over_request_rate_limit', 'over_email_send_rate_limit'].includes(err.code) || err.status === 429) return 'Có quá nhiều lượt thử trong thời gian ngắn. Cậu đợi vài phút rồi thử lại nhé.';
  if (err.code === 'user_banned') return 'Tài khoản này đang bị tạm khóa. Cậu báo quản trị viên lớp nhé.';
  if (err.status || err instanceof TypeError) return 'Chưa kết nối được với dịch vụ tài khoản. Cậu thử lại nhé.';
  return err.message || 'Có lỗi xảy ra.';
}

export default function AuthPage({ initialMode = 'login', gateVerified, onGateVerified, onBack, onBrowse, onAuthenticated, embedded = false }) {
  const [mode, setMode] = useState(initialMode);
  const [gatePass, setGatePass] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [signupStatus, setSignupStatus] = useState(null);

  useEffect(() => { setMode(initialMode); }, [initialMode]);

  useEffect(() => {
    if (mode !== 'signup' || !gateVerified || !isConfigured) return;
    let active = true;
    getSignupStatus().then(status => { if (active) setSignupStatus(status); });
    return () => { active = false; };
  }, [mode, gateVerified]);

  function selectMode(next) { setMode(next); setError(''); }

  async function submitGate(e) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      await verifyClassPassword(gatePass);
      setGatePass('');
      onGateVerified();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function authenticate(e) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      if (!isConfigured) throw new Error('Website chưa kết nối dịch vụ tài khoản.');
      const clean = cleanUsername(username);
      if (!clean || clean.length > 64) throw new Error('Tên đăng nhập phải có từ 1 đến 64 ký tự.');
      const email = await usernameEmail(clean);
      if (mode === 'signup') {
        // Registration is only offered after the shared class password was verified by the server.
        if (!gateVerified) throw new Error('Cậu cần nhập đúng mật khẩu lớp trước khi đăng ký.');
        if (password.length < MIN_PASSWORD_LENGTH) throw new Error(`Mật khẩu cần ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`);
        // Internal addresses are not real mailboxes: never sign up while Supabase requires email confirmation.
        const status = await getSignupStatus();
        setSignupStatus(status);
        if (!status.open) throw new Error(SIGNUP_CLOSED_MESSAGES[status.reason]);
        const { data, error: signUpError } = await supabase.auth.signUp({ email, password, options: { data: { display_name: clean } } });
        if (signUpError) throw signUpError;
        if (!data.session && data.user?.identities?.length === 0) throw new Error('Tên đăng nhập này đã có người dùng. Cậu chọn tên khác nhé.');
        if (!data.session) throw new Error('Chưa thể mở phiên đăng nhập. Cậu báo quản trị viên lớp nhé.');
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
      }
      setPassword('');
      onAuthenticated?.();
    } catch (err) { setError(authErrorMessage(err)); }
    finally { setBusy(false); }
  }

  const needsGate = mode === 'signup' && !gateVerified;
  const card = (
    <section className="card auth-card">
      <div className="eyebrow eyebrow--center"><Heart size={14} aria-hidden="true" /> OUR LITTLE YEARBOOK</div>
      <div className="auth-heading">
        <h1>{mode === 'signup' ? 'Lưu tên cậu ở đây nhé.' : 'Mừng cậu trở lại.'}</h1>
        <p className="muted">{mode === 'signup' ? 'Chỉ thành viên 11A5 biết mật khẩu lớp mới có thể tạo tài khoản. Không cần email.' : 'Đăng nhập để chỉnh sửa góc nhỏ của riêng cậu.'}</p>
      </div>
      <div className="tabs" role="tablist">
        <button type="button" role="tab" disabled={busy} className={mode === 'login' ? 'active' : ''} aria-selected={mode === 'login'} onClick={() => selectMode('login')}>Đăng nhập</button>
        <button type="button" role="tab" disabled={busy} className={mode === 'signup' ? 'active' : ''} aria-selected={mode === 'signup'} onClick={() => selectMode('signup')}>Đăng ký</button>
      </div>

      {needsGate ? (
        <form onSubmit={submitGate} className="stack-form">
          <div className="auth-step"><KeyRound size={16} aria-hidden="true" /> Bước 1/2 · Xác minh cậu là thành viên lớp</div>
          <div className="field">
            <label htmlFor="gate-password">Mật khẩu chung của lớp</label>
            <PasswordInput id="gate-password" value={gatePass} onChange={setGatePass} autoComplete="off" placeholder="Mật khẩu của lớp" />
          </div>
          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Đang kiểm tra…' : 'Xác minh'} <ArrowRight size={16} aria-hidden="true" /></button>
        </form>
      ) : (
        <form onSubmit={authenticate} className="stack-form">
          {mode === 'signup' && <div className="auth-step auth-step--ok"><ShieldCheck size={16} aria-hidden="true" /> Bước 2/2 · Đã xác minh mật khẩu lớp</div>}
          {mode === 'signup' && signupStatus && !signupStatus.open && <p className="notice" role="status">{SIGNUP_CLOSED_MESSAGES[signupStatus.reason]}</p>}
          <label className="field">Tên đăng nhập<input value={username} onChange={e => setUsername(e.target.value)} placeholder="Tên cậu tự chọn" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={64} required /></label>
          <div className="field">
            <label htmlFor="account-password">Mật khẩu</label>
            <PasswordInput id="account-password" value={password} onChange={setPassword} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} describedBy={mode === 'signup' ? 'password-hint' : undefined} />
            {mode === 'signup' && <small id="password-hint" className="field-hint">Ít nhất {MIN_PASSWORD_LENGTH} ký tự. Không bắt buộc chữ hoa, số hay ký tự đặc biệt.</small>}
          </div>
          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Đang xử lý…' : mode === 'signup' ? 'Tạo tài khoản' : 'Vào trang cá nhân'} <ArrowRight size={16} aria-hidden="true" /></button>
        </form>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="auth-foot">
        <p className="tiny-note"><ShieldCheck size={14} aria-hidden="true" /> Hồ sơ của cậu chỉ được chỉnh sửa bởi chính cậu.</p>
        {onBrowse && <button type="button" className="btn btn-ghost" onClick={onBrowse}><Users size={15} aria-hidden="true" /> Xem danh sách lớp không cần đăng nhập</button>}
      </div>
    </section>
  );

  if (embedded) return <div className="auth-embedded">{card}</div>;
  return (
    <main className="auth-page">
      <div className="auth-orb" aria-hidden="true" />
      {onBack && <button type="button" className="back-link auth-back" disabled={busy} onClick={onBack}><ArrowLeft size={16} aria-hidden="true" /> Trang đầu</button>}
      {card}
    </main>
  );
}
