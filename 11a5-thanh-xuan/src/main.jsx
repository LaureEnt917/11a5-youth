import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, ArrowRight, Camera, ChevronRight, CircleUserRound, Eye, EyeOff, Heart, LogOut, Music2, Pencil, Save, Search, ShieldCheck, Sparkles, Users, X } from 'lucide-react';
import { getSignupStatus, isConfigured, MIN_PASSWORD_LENGTH, SIGNUP_CLOSED_MESSAGES, supabase } from './supabase';
import { cleanUsername, usernameEmail } from './username';
import './style.css';
import './typography.css';
import './auth.css';
import Welcome from './Welcome';

const DEFAULTS = { display_name: '', class_name: '11A5 · Trường Tư Thục Nhất Trung', relationship: 'Đang viết nên câu chuyện của mình', quote: '“Có những ngày bình thường, sau này nhớ lại lại thấy thật rực rỡ.”', avatar_url: '', cover_url: '', song_title: '', song_artist: '', song_url: '', bio: '' };
const DEFAULT_THEME = { accent: '#6f1f3b', light: '#e2a6ba' };
const IMAGE_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
const ROUTES = { home: '/', profile: '/ho-so', roster: '/danh-sach-lop' };
const getScreen = () => Object.keys(ROUTES).find(key => ROUTES[key] === window.location.pathname.replace(/\/$/, '') || ROUTES[key] === window.location.pathname) ?? 'home';

function musicLink(value) {
  try {
    const url = new URL(value.trim());
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch { return ''; }
}

function App() {
  const [gate, setGate] = useState(() => sessionStorage.getItem('11a5-gate') === 'yes');
  const [gatePass, setGatePass] = useState('');
  const [gateError, setGateError] = useState('');
  const [screen, setScreen] = useState(getScreen);
  const [animateWelcome, setAnimateWelcome] = useState(true);
  const [authMode, setAuthMode] = useState('signup');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [busy, setBusy] = useState(false);
  const [signupStatus, setSignupStatus] = useState(null);
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(!supabase);
  const [profile, setProfile] = useState(DEFAULTS);
  const [savedProfile, setSavedProfile] = useState(null);
  const [profileRetry, setProfileRetry] = useState(0);
  const [profileError, setProfileError] = useState('');
  const [editing, setEditing] = useState(false);
  const [roster, setRoster] = useState([]);
  const [rosterStatus, setRosterStatus] = useState('loading');
  const [selected, setSelected] = useState(null);
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [theme, setTheme] = useState(DEFAULT_THEME);
  const userId = user?.id;
  const initialName = user?.user_metadata?.display_name;
  const activeScreen = screen === 'roster' ? 'roster' : 'profile';

  function navigate(next, replace = false) {
    if (window.location.pathname !== ROUTES[next]) {
      window.history[replace ? 'replaceState' : 'pushState'](null, '', ROUTES[next]);
    }
    setScreen(next);
    setSelected(null);
  }

  useEffect(() => {
    function pop() { setScreen(getScreen()); setSelected(null); }
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthReady(true);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const needsAuth = gate && authReady && !user;
  useEffect(() => {
    if (!needsAuth || !isConfigured) return;
    let active = true;
    getSignupStatus().then(status => {
      if (!active) return;
      setSignupStatus(status);
      // Sign-up cannot work right now; start on the login tab so existing members are not confused.
      if (!status.open) setAuthMode(mode => (mode === 'signup' ? 'login' : mode));
    });
    return () => { active = false; };
  }, [needsAuth]);

  useEffect(() => {
    setProfile(DEFAULTS);
    setSavedProfile(null);
    setProfileError('');
    setEditing(false);
    if (!userId) return;
    let active = true;
    async function load() {
      try {
        let result = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
        if (!active) return;
        if (!result.error && !result.data) {
          result = await supabase.from('profiles').insert({ id: userId, display_name: initialName || 'Thành viên 11A5' }).select().single();
          if (result.error?.code === '23505' && active) result = await supabase.from('profiles').select('*').eq('id', userId).single();
        }
        if (result.error) throw result.error;
        if (active) {
          const loaded = { ...DEFAULTS, ...result.data };
          setSavedProfile(loaded);
          setProfile(loaded);
        }
      } catch (error) {
        if (active) setProfileError('Chưa tải được hồ sơ: ' + error.message);
      }
    }
    load();
    return () => { active = false; };
  }, [userId, initialName, profileRetry]);

  async function enterGate(e) {
    e.preventDefault(); setGateError(''); setBusy(true);
    try {
      const res = await fetch('/.netlify/functions/verify-gate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: gatePass }) });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.message || 'Mật khẩu chưa đúng.');
      sessionStorage.setItem('11a5-gate', 'yes'); setGate(true); setAnimateWelcome(false); setGatePass('');
    } catch (err) { setGateError(err instanceof SyntaxError || err instanceof TypeError ? 'Không kết nối được với cổng vào. Hãy thử lại nhé.' : err.message); }
    finally { setBusy(false); }
  }

  function selectAuthMode(mode) {
    setAuthMode(mode);
    setShowPassword(false);
    setAuthError('');
  }

  async function authenticate(e) {
    e.preventDefault(); setAuthError(''); setBusy(true);
    try {
      if (!isConfigured) throw new Error('Website chưa kết nối dịch vụ tài khoản.');
      const clean = cleanUsername(username);
      if (!clean || clean.length > 64) throw new Error('Tên đăng nhập phải có từ 1 đến 64 ký tự.');
      if (authMode === 'signup' && password.length < MIN_PASSWORD_LENGTH) throw new Error(`Mật khẩu cần ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`);
      const email = await usernameEmail(clean);
      if (authMode === 'signup') {
        // Never call signUp while Supabase requires email confirmation: the internal addresses are not real
        // mailboxes, so the account would stay unconfirmed, lock the username and cause bounced emails.
        const status = await getSignupStatus();
        setSignupStatus(status);
        if (!status.open) throw new Error(SIGNUP_CLOSED_MESSAGES[status.reason]);
        const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { display_name: clean } } });
        if (error) throw error;
        if (!data.session && data.user?.identities?.length === 0) throw new Error('Tên đăng nhập này đã có người dùng. Cậu chọn tên khác nhé.');
        if (!data.session) throw new Error('Chưa thể mở phiên đăng nhập. Cậu báo quản trị viên lớp nhé.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
      if (screen === 'home') navigate('profile', true);
      setPassword(''); setShowPassword(false);
    } catch (err) {
      if (['user_already_exists', 'email_exists'].includes(err.code)) setAuthError('Tên đăng nhập này đã có người dùng. Cậu chọn tên khác nhé.');
      else if (err.code === 'invalid_credentials') setAuthError('Tên đăng nhập hoặc mật khẩu chưa đúng.');
      else if (err.code === 'email_not_confirmed') setAuthError('Tài khoản chưa được kích hoạt. Cậu báo quản trị viên lớp nhé.');
      else if (err.code === 'weak_password' && err.reasons?.includes('length')) setAuthError('Mật khẩu chưa đủ độ dài tối thiểu. Cậu chọn mật khẩu dài hơn nhé.');
      else if (err.code === 'weak_password') setAuthError('Dịch vụ tài khoản chưa chấp nhận mật khẩu này. Cậu thử một mật khẩu khác nhé.');
      else if (err.code === 'signup_disabled') setAuthError(SIGNUP_CLOSED_MESSAGES.signup_disabled);
      else if (err.code === 'email_provider_disabled') setAuthError(SIGNUP_CLOSED_MESSAGES.email_provider_disabled);
      else if (['over_request_rate_limit', 'over_email_send_rate_limit'].includes(err.code) || err.status === 429) setAuthError('Có quá nhiều lượt thử trong thời gian ngắn. Cậu đợi vài phút rồi thử lại nhé.');
      else if (err.code === 'user_banned') setAuthError('Tài khoản này đang bị tạm khóa. Cậu báo quản trị viên lớp nhé.');
      else if (err.status || err instanceof TypeError) setAuthError('Chưa kết nối được với dịch vụ tài khoản. Cậu thử lại nhé.');
      else setAuthError(err.message || 'Có lỗi xảy ra.');
    }
    finally { setBusy(false); }
  }

  async function saveProfile() {
    if (!savedProfile || savedProfile.id !== userId || busy) return;
    const normalizedLink = musicLink(profile.song_url);
    if (profile.song_url.trim() && !normalizedLink) { setNotice('Link bài hát cần bắt đầu bằng https:// hoặc http://.'); return; }
    setBusy(true); setNotice('');
    try {
      const payload = { display_name: profile.display_name.trim() || 'Một thành viên 11A5', class_name: profile.class_name, relationship: profile.relationship, quote: profile.quote, avatar_url: profile.avatar_url, cover_url: profile.cover_url, song_title: profile.song_title, song_artist: profile.song_artist, song_url: normalizedLink, bio: profile.bio, updated_at: new Date().toISOString() };
      const { data, error } = await supabase.from('profiles').update(payload).eq('id', userId).select().single();
      if (error) throw error;
      setProfile({ ...DEFAULTS, ...data }); setSavedProfile({ ...DEFAULTS, ...data }); setEditing(false); setNotice('Đã lưu góc nhỏ của bạn ✿');
    } catch (error) { setNotice('Lưu chưa thành công: ' + error.message); }
    finally { setBusy(false); }
  }

  async function uploadImage(file, field) {
    if (!file || !userId || busy) return;
    const extension = IMAGE_TYPES[file.type];
    if (!extension) { setNotice('Vui lòng chọn ảnh JPEG, PNG, WebP hoặc GIF.'); return; }
    if (file.size > 6 * 1024 * 1024) { setNotice('Ảnh tối đa 6MB nhé.'); return; }
    setBusy(true);
    try {
      const path = `${userId}/${field}-${crypto.randomUUID()}.${extension}`;
      const photos = supabase.storage.from('class-photos');
      const { error } = await photos.upload(path, file, { contentType: file.type });
      if (error) throw error;
      const { data } = photos.getPublicUrl(path);
      setProfile(p => ({ ...p, [field]: data.publicUrl }));
      setNotice('Ảnh đã cập nhật — nhớ bấm Lưu hồ sơ nhé.');
    } catch (error) { setNotice('Tải ảnh thất bại: ' + error.message); }
    finally { setBusy(false); }
  }

  function extractTheme(src) {
    const img = new Image(); img.crossOrigin = 'anonymous'; img.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = c.height = 24;
        const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0, 24, 24);
        const d = ctx.getImageData(0, 0, 24, 24).data; let r=0,g=0,b=0,n=0;
        for (let i=0;i<d.length;i+=4) { const mx=Math.max(d[i],d[i+1],d[i+2]), mn=Math.min(d[i],d[i+1],d[i+2]); if (d[i+3]>180 && mx-mn>22 && mx>45 && mx<235) { r+=d[i];g+=d[i+1];b+=d[i+2];n++; } }
        if (n) { r=Math.round(r/n);g=Math.round(g/n);b=Math.round(b/n); const accent=`rgb(${Math.round(r*.68)}, ${Math.round(g*.58)}, ${Math.round(b*.65)})`; setTheme({ accent, light:`rgb(${Math.min(255,Math.round(r*.7+255*.3))}, ${Math.min(255,Math.round(g*.7+255*.3))}, ${Math.min(255,Math.round(b*.7+255*.3))})`, ink:'#3a071f' }); }
      } catch { /* Một số ảnh ngoài miền có thể chặn đọc pixel; vẫn hiển thị ảnh bình thường. */ }
    }; img.src = src;
    return () => { img.onload = null; };
  }
  useEffect(() => {
    setTheme(DEFAULT_THEME);
    const src = profile.cover_url || profile.avatar_url;
    if (src) return extractTheme(src);
  }, [profile.cover_url, profile.avatar_url]);

  useEffect(() => {
    if (!userId || screen !== 'roster') return;
    const controller = new AbortController();
    setRoster([]);
    setRosterStatus('loading');
    async function load() {
      try {
        const { data, error } = await supabase.from('profiles').select('id,display_name,class_name,relationship,quote,avatar_url,cover_url,song_title,song_artist,song_url,bio').order('display_name').abortSignal(controller.signal);
        if (error) throw error;
        if (!controller.signal.aborted) { setRoster(data || []); setRosterStatus('ready'); }
      } catch {
        if (!controller.signal.aborted) setRosterStatus('error');
      }
    }
    load();
    return () => controller.abort();
  }, [screen, userId]);

  async function logout() {
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) { setNotice('Chưa thể đăng xuất: ' + error.message); return; }
    setNotice(''); setRoster([]); setQuery(''); setAuthMode('login'); navigate('home', true);
  }
  const visibleRoster = useMemo(() => roster.filter(p => `${p.display_name} ${p.relationship} ${p.bio}`.toLowerCase().includes(query.toLowerCase())), [roster, query]);

  if (!gate) return <Welcome password={gatePass} onPassword={setGatePass} onSubmit={enterGate} busy={busy} error={gateError} animate={animateWelcome}/>;

  if (!authReady) return <main className="auth-page"><p role="status">Đang tải tài khoản…</p></main>;

  if (!user) return (
    <main className="auth-page">
      <div className="auth-orb"/>
      <button className="back-link" disabled={busy} onClick={()=>{sessionStorage.removeItem('11a5-gate');setGate(false);navigate('home', true)}}><ArrowLeft size={16}/> Trang đầu</button>
      <section className="auth-card">
        <div className="eyebrow"><Heart size={14}/> OUR LITTLE YEARBOOK</div>
        <h1>{authMode==='signup'?'Lưu tên cậu ở đây nhé.':'Mừng cậu trở lại.'}</h1>
        <p className="muted">Một tài khoản nhỏ, một góc riêng để cất giữ thanh xuân. Không cần email.</p>
        <div className="tabs">
          <button type="button" disabled={busy} className={authMode==='signup'?'active':''} aria-pressed={authMode==='signup'} onClick={()=>selectAuthMode('signup')}>Đăng ký</button>
          <button type="button" disabled={busy} className={authMode==='login'?'active':''} aria-pressed={authMode==='login'} onClick={()=>selectAuthMode('login')}>Đăng nhập</button>
        </div>
        {authMode==='signup'&&signupStatus&&!signupStatus.open&&<p className="auth-notice" role="status">{SIGNUP_CLOSED_MESSAGES[signupStatus.reason]}</p>}
        <form onSubmit={authenticate} className="stack-form">
          <label>Tên đăng nhập<input value={username} onChange={e=>setUsername(e.target.value)} placeholder="Tên cậu tự chọn" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={64} required/></label>
          <div className="auth-password">
            <label htmlFor="account-password">Mật khẩu</label>
            <div className="auth-password-control">
              <input id="account-password" type={showPassword?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} autoComplete={authMode==='signup'?'new-password':'current-password'} aria-describedby={authMode==='signup'?'password-hint':undefined} required/>
              <button type="button" aria-controls="account-password" aria-label={showPassword?'Ẩn mật khẩu':'Hiện mật khẩu'} onClick={()=>setShowPassword(visible=>!visible)}>
                {showPassword?<EyeOff size={19} aria-hidden="true"/>:<Eye size={19} aria-hidden="true"/>}
              </button>
            </div>
            {authMode==='signup'&&<small id="password-hint" className="auth-hint">Ít nhất {MIN_PASSWORD_LENGTH} ký tự. Không bắt buộc chữ hoa, số hay ký tự đặc biệt.</small>}
          </div>
          <button className="primary-btn" disabled={busy}>{busy?'Đang xử lý…':authMode==='signup'?'Tạo tài khoản':'Vào trang cá nhân'} <ArrowRight size={16}/></button>
        </form>
        {authError&&<p className="error" role="alert">{authError}</p>}
        <p className="tiny-note"><ShieldCheck size={14}/> Hồ sơ của cậu chỉ được chỉnh sửa bởi chính cậu.</p>
      </section>
    </main>
  );

  return <main className="app-shell" style={{'--accent':theme.accent,'--light':theme.light}}><header className="topbar"><button className="brand" onClick={()=>navigate('profile')}><span className="brand-mark">11</span><span>NHẤT TRUNG <small>CLASS OF 11A5</small></span></button><nav><button className={activeScreen==='profile'?'nav-active':''} onClick={()=>navigate('profile')} aria-label="Trang cá nhân"><CircleUserRound size={15}/> Trang cá nhân</button><button className={activeScreen==='roster'?'nav-active':''} onClick={()=>navigate('roster')}><Users size={15}/> Danh sách lớp</button></nav><button className="icon-btn" aria-label="Đăng xuất" disabled={busy} onClick={logout}><LogOut size={17}/></button></header>
    {notice&&<div className="toast" role="status">{notice}<button onClick={()=>setNotice('')}><X size={14}/></button></div>}
    {activeScreen==='profile' && savedProfile?.id !== userId && <section className="profile-wrap" role="status">{profileError || 'Đang tải hồ sơ…'} {profileError && <button className="quiet-btn" onClick={()=>setProfileRetry(count=>count+1)}>Thử lại</button>}</section>}
    {activeScreen==='profile' && savedProfile?.id === userId && <section className="profile-wrap"><div className="profile-intro"><div><div className="eyebrow">A PAGE FROM OUR YOUTH</div><h1>Every little thing<br/><em>becomes a memory.</em></h1><p>Những mảnh ghép nhỏ của 11A5, được lưu lại theo cách của riêng mỗi người.</p></div><div className="intro-stamp">EST.<br/><b>11A5</b><br/>FOREVER</div></div>
      <div className="profile-grid"><article className="profile-main"><div className="cover" style={{
        backgroundImage: profile.cover_url
          ? 'linear-gradient(180deg,transparent 45%,rgba(30,8,17,.45)),url("' + profile.cover_url + '")'
          : 'linear-gradient(135deg,#6f1f3b,#b65a7c 55%,#e2a6ba)'
      }}>{editing&&<label className="upload-chip"><Camera size={14}/> Đổi ảnh bìa<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={busy} onChange={e=>uploadImage(e.target.files?.[0],'cover_url')}/></label>}<span className="cover-caption">THE DAYS WE KEEP</span></div><div className="profile-content"><div className="avatar-row"><div className="avatar">{profile.avatar_url?<img src={profile.avatar_url} alt="Ảnh đại diện"/>:<CircleUserRound size={54} />}{editing&&<label className="avatar-upload"><Camera size={13} aria-hidden="true"/><input aria-label="Đổi ảnh đại diện" type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={busy} onChange={e=>uploadImage(e.target.files?.[0],'avatar_url')}/></label>}</div><div className="name-block"><div className="eyebrow">A MEMBER OF 11A5</div><h2>{profile.display_name||'Tên của cậu'}</h2><span>{profile.class_name}</span></div>{!editing&&<button className="edit-btn" aria-label="Chỉnh sửa hồ sơ" onClick={()=>setEditing(true)}><Pencil size={15}/> Chỉnh sửa</button>}</div>
      {editing?<div className="editor"><fieldset className="form-grid" disabled={busy}><label>Tên hiển thị<input value={profile.display_name} onChange={e=>setProfile({...profile,display_name:e.target.value})}/></label><label>Lớp<input value={profile.class_name} onChange={e=>setProfile({...profile,class_name:e.target.value})}/></label><label className="wide">Mối quan hệ<input value={profile.relationship} onChange={e=>setProfile({...profile,relationship:e.target.value})} placeholder="Ví dụ: độc thân, đang thương một người…"/></label><label className="wide">Trích dẫn yêu thích<textarea rows="2" value={profile.quote} onChange={e=>setProfile({...profile,quote:e.target.value})}/></label><label className="wide">Đôi điều về mình<textarea rows="3" value={profile.bio} onChange={e=>setProfile({...profile,bio:e.target.value})} placeholder="Viết vài dòng để mọi người hiểu cậu hơn…"/></label><label>Tên bài hát<input value={profile.song_title} onChange={e=>setProfile({...profile,song_title:e.target.value})} placeholder="Tên bài hát"/></label><label>Nghệ sĩ<input value={profile.song_artist} onChange={e=>setProfile({...profile,song_artist:e.target.value})} placeholder="Ca sĩ / ban nhạc"/></label><label className="wide">Link bài hát (Spotify, YouTube… )<input value={profile.song_url} onChange={e=>setProfile({...profile,song_url:e.target.value})} placeholder="https://…"/></label></fieldset><div className="editor-actions"><button className="quiet-btn" disabled={busy} onClick={()=>{setEditing(false);setProfile(savedProfile);setNotice('')}}>Hủy</button><button className="primary-btn" onClick={saveProfile} disabled={busy}><Save size={15}/> {busy?'Đang lưu…':'Lưu hồ sơ'}</button></div></div>:<><blockquote>{profile.quote}</blockquote><div className="bio-text">{profile.bio||'Chưa có đôi dòng giới thiệu. Có lẽ câu chuyện sẽ được viết tiếp…'}</div><div className="details-row"><div><small>RELATIONSHIP</small><b>{profile.relationship}</b></div><div><small>CLASS</small><b>{profile.class_name}</b></div></div></>}
      </div></article><aside className="side-column"><div className="side-card song-card"><div className="side-heading"><Music2 size={17}/> OUR SOUNDTRACK</div><div className="song-art"><Music2 size={30}/><span>11A5<br/>PLAYLIST</span></div><h3>{profile.song_title||'Một bài hát cho thanh xuân'}</h3><p>{profile.song_artist||'Chọn một giai điệu của riêng cậu'}</p>{musicLink(profile.song_url)?<a className="listen-link" href={musicLink(profile.song_url)} target="_blank" rel="noreferrer">Mở bài hát <ArrowRight size={14}/></a>:<span className="listen-disabled">Chưa thêm liên kết</span>}</div><div className="side-card note-card"><Sparkles size={18}/><p>“Chúng ta đã từng ở đây, cùng nhau, trong những năm tháng đẹp nhất.”</p><small>— 11A5 YEARBOOK</small></div><button className="roster-cta" onClick={()=>navigate('roster')}><Users size={18}/><span><b>Gặp lại cả lớp</b><small>Xem những mảnh ghép 11A5</small></span><ChevronRight size={18}/></button></aside></div><footer className="page-footer">MADE OF LITTLE MOMENTS · 11A5 · NHẤT TRUNG</footer></section>}
    {activeScreen==='roster'&&<section className="roster-wrap"><div className="roster-heading"><div><div className="eyebrow">OUR CLASS, OUR STORIES</div><h1>Những người<br/><em>mình cùng thanh xuân.</em></h1><p>Mỗi hồ sơ là một thế giới nhỏ. Ghé thăm, đọc và lưu lại những điều đẹp đẽ nhé.</p></div><div className="roster-count"><Users size={20}/><b>{roster.length}</b><small>THÀNH VIÊN</small></div></div><div className="search-box"><Search size={17}/><input aria-label="Tìm thành viên" placeholder="Tìm một người bạn…" value={query} onChange={e=>setQuery(e.target.value)}/></div>{selected?<div className="member-detail"><button className="back-link" onClick={()=>setSelected(null)}><ArrowLeft size={15}/> Danh sách lớp</button><div className="member-cover" style={{
        backgroundImage: selected.cover_url ? 'url("' + selected.cover_url + '")' : undefined
      }}/><div className="member-info"><div className="avatar large">{selected.avatar_url?<img src={selected.avatar_url} alt=""/>:<CircleUserRound size={56}/>}</div><div><div className="eyebrow">A MEMBER OF 11A5</div><h2>{selected.display_name}</h2><span>{selected.class_name}</span></div></div><blockquote>{selected.quote}</blockquote><p>{selected.bio}</p><div className="details-row"><div><small>RELATIONSHIP</small><b>{selected.relationship}</b></div><div><small>SOUNDTRACK</small><b>{selected.song_title||'Chưa cập nhật'}</b></div></div>{musicLink(selected.song_url)&&<a className="listen-link" href={musicLink(selected.song_url)} target="_blank" rel="noreferrer">Nghe bài hát <ArrowRight size={14}/></a>}</div>:<div className="member-grid">{visibleRoster.map(member=><button className="member-card" key={member.id} onClick={()=>setSelected(member)}><div className="member-card-cover" style={{
        backgroundImage: member.cover_url ? 'url("' + member.cover_url + '")' : undefined
      }}/><div className="member-card-info"><div className="avatar small">{member.avatar_url?<img src={member.avatar_url} alt=""/>:<CircleUserRound size={28}/>}</div><div><b>{member.display_name}</b><small>{member.class_name}</small></div><ChevronRight size={17}/></div><p>{member.quote||member.relationship}</p></button>)}</div>}{rosterStatus==='loading'&&<p className="empty-state" role="status">Đang tải danh sách lớp…</p>}{rosterStatus==='error'&&<p className="empty-state" role="alert">Không tải được danh sách lớp. Hãy tải lại trang để thử lại.</p>}{rosterStatus==='ready'&&!selected&&visibleRoster.length===0&&<p className="empty-state">Chưa tìm thấy thành viên nào.</p>}<p className="read-only-note"><ShieldCheck size={15}/> Đây là danh sách xem chung. Chỉ chủ tài khoản mới có thể chỉnh sửa hồ sơ của mình.</p></section>}
  </main>;
}

createRoot(document.getElementById('root')).render(<App/>);
