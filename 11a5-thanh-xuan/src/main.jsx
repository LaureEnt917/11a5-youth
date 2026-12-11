import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowDown, ArrowLeft, ArrowRight, Bell, Camera, Check, ChevronRight, CircleUserRound, Heart, ImagePlus, LogIn, LogOut, Music2, Pencil, Save, Search, ShieldCheck, Sparkles, Users, X } from 'lucide-react';
import { isConfigured, supabase } from './supabase';
import './style.css';

const DEFAULTS = { display_name: '', class_name: '11A5 · Trường Tư Thục Nhất Trung', relationship: 'Đang viết nên câu chuyện của mình', quote: '“Có những ngày bình thường, sau này nhớ lại lại thấy thật rực rỡ.”', avatar_url: '', cover_url: '', song_title: '', song_artist: '', song_url: '', bio: '' };

function App() {
  const [gate, setGate] = useState(() => sessionStorage.getItem('11a5-gate') === 'yes');
  const [gatePass, setGatePass] = useState('');
  const [gateError, setGateError] = useState('');
  const [screen, setScreen] = useState('home');
  const [authMode, setAuthMode] = useState('signup');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [busy, setBusy] = useState(false);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(DEFAULTS);
  const [editing, setEditing] = useState(false);
  const [roster, setRoster] = useState([]);
  const [selected, setSelected] = useState(null);
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [theme, setTheme] = useState({ accent: '#6f1f3b', light: '#e2a6ba', ink: '#3a071f' });

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => { if (data.session?.user) setUser(data.session.user); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => { if (user) loadOwnProfile(); else { setProfile(DEFAULTS); setScreen('home'); } }, [user]);

  async function loadOwnProfile() {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
    if (error) { setNotice('Chưa tải được hồ sơ: ' + error.message); return; }
    if (data) setProfile({ ...DEFAULTS, ...data });
    else {
      const initial = { ...DEFAULTS, display_name: user.user_metadata?.display_name || 'Thành viên 11A5' };
      const { data: created } = await supabase.from('profiles').insert({ id: user.id, ...initial }).select().single();
      if (created) setProfile({ ...DEFAULTS, ...created });
    }
    setScreen('profile');
  }

  async function enterGate(e) {
    e.preventDefault(); setGateError(''); setBusy(true);
    try {
      const res = await fetch('/.netlify/functions/verify-gate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: gatePass }) });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.message || 'Mật khẩu chưa đúng.');
      sessionStorage.setItem('11a5-gate', 'yes'); setGate(true);
    } catch (err) { setGateError(err.message || 'Không kết nối được.'); }
    finally { setBusy(false); }
  }

  const emailFor = (name) => `${name.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 30)}@members.11a5.school`;
  async function authenticate(e) {
    e.preventDefault(); setAuthError(''); setBusy(true);
    try {
      if (!isConfigured) throw new Error('Website chưa kết nối Supabase. Hãy thêm hai biến môi trường trong Netlify theo file README.');
      const clean = username.trim();
      if (!/^[a-zA-Z0-9._-]{3,30}$/.test(clean)) throw new Error('Tên đăng nhập cần 3–30 ký tự, chỉ gồm chữ không dấu, số, dấu chấm, _ hoặc -.');
      if (password.length < 6) throw new Error('Mật khẩu tài khoản cần ít nhất 6 ký tự.');
      if (authMode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email: emailFor(clean), password, options: { data: { display_name: clean } } });
        if (error) throw error;
        if (data.user && data.session) { setUser(data.user); setScreen('profile'); }
        else setAuthError('Tài khoản đã được tạo. Nếu Supabase đang bật xác minh email, hãy tắt Email confirmations trong Supabase Auth để dùng kiểu đăng nhập tên + mật khẩu này.');
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email: emailFor(clean), password });
        if (error) throw error; setUser(data.user); setScreen('profile');
      }
    } catch (err) { setAuthError(err.message || 'Có lỗi xảy ra.'); }
    finally { setBusy(false); }
  }

  async function saveProfile() {
    setBusy(true); setNotice('');
    const payload = { display_name: profile.display_name.trim() || 'Một thành viên 11A5', class_name: profile.class_name, relationship: profile.relationship, quote: profile.quote, avatar_url: profile.avatar_url, cover_url: profile.cover_url, song_title: profile.song_title, song_artist: profile.song_artist, song_url: profile.song_url, bio: profile.bio, updated_at: new Date().toISOString() };
    const { data, error } = await supabase.from('profiles').upsert({ id: user.id, ...payload }).select().single();
    if (error) setNotice('Lưu chưa thành công: ' + error.message);
    else { setProfile({ ...DEFAULTS, ...data }); setEditing(false); setNotice('Đã lưu góc nhỏ của bạn ✿'); }
    setBusy(false);
  }

  async function uploadImage(file, field) {
    if (!file || !user) return;
    if (!file.type.startsWith('image/')) { setNotice('Vui lòng chọn tệp hình ảnh.'); return; }
    if (file.size > 6 * 1024 * 1024) { setNotice('Ảnh tối đa 6MB nhé.'); return; }
    setBusy(true);
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const path = `${user.id}/${field}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('class-photos').upload(path, file, { upsert: true, contentType: file.type });
    if (error) setNotice('Tải ảnh thất bại: ' + error.message);
    else {
      const { data } = supabase.storage.from('class-photos').getPublicUrl(path);
      setProfile(p => ({ ...p, [field]: data.publicUrl }));
      setNotice('Ảnh đã cập nhật — nhớ bấm Lưu hồ sơ nhé.');
      if (field === 'cover_url' || field === 'avatar_url') extractTheme(data.publicUrl);
    }
    setBusy(false);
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
  }
  useEffect(() => { const src = profile.cover_url || profile.avatar_url; if (src) extractTheme(src); }, [profile.cover_url, profile.avatar_url]);

  async function loadRoster() {
    const { data, error } = await supabase.from('profiles').select('id,display_name,class_name,relationship,quote,avatar_url,cover_url,song_title,song_artist,bio').order('display_name');
    if (error) setNotice('Không tải được danh sách lớp: ' + error.message); else setRoster(data || []);
    setSelected(null); setScreen('roster');
  }
  async function logout() { await supabase.auth.signOut(); setUser(null); setScreen('home'); }
  const visibleRoster = useMemo(() => roster.filter(p => `${p.display_name} ${p.relationship} ${p.bio}`.toLowerCase().includes(query.toLowerCase())), [roster, query]);

  if (!gate) return <main className="gate-page"><div className="gate-glow"/><section className="gate-card"><div className="eyebrow"><Sparkles size={14}/> A LITTLE PLACE FOR 11A5</div><div className="phone-mini"><div className="speaker"/><div className="phone-date">THỨ HAI, 07:15</div><div className="phone-title">Trường Tư Thục Nhất Trung</div><div className="notification"><div className="notif-icon"><Bell size={18}/></div><div><b>Thông báo mới · Lớp 11A5</b><p>Gửi những người bạn của tuổi mười bảy. Hôm nay nhớ đến lớp, nhớ mang theo nụ cười và một chút dịu dàng nhé. Những ngày bình thường này rồi sẽ thành kỷ niệm.</p><small>vừa xong · năm tháng thanh xuân</small></div></div><div className="phone-bottom">◦ ◦ ◦</div></div><h1>cậu có phải là<br/><em>một mảnh ghép 11A5?</em></h1><p className="gate-copy">“Bạn là thành viên của 11A5? Đọc nhỏ mật khẩu cho tớ nghe nhé.”</p><form onSubmit={enterGate} className="gate-form"><input type="password" placeholder="mật khẩu bí mật…" value={gatePass} onChange={e=>setGatePass(e.target.value)} autoComplete="off"/><button disabled={busy}>{busy?'Đang mở…':'Mở cánh cửa 11A5'} <ArrowRight size={16}/></button></form>{gateError && <p className="error">{gateError}</p>}<div className="gate-foot">TRƯỜNG TƯ THỤC NHẤT TRUNG · 11A5</div></section></main>;

  if (!user) return <main className="auth-page"><div className="auth-orb"/><button className="back-link" onClick={()=>setScreen('home')}><ArrowLeft size={16}/> Trang đầu</button><section className="auth-card"><div className="eyebrow"><Heart size={14}/> OUR LITTLE YEARBOOK</div><h1>{authMode==='signup'?'Lưu tên cậu ở đây nhé.':'Mừng cậu trở lại.'}</h1><p className="muted">Một tài khoản nhỏ, một góc riêng để cất giữ thanh xuân.</p><div className="tabs"><button className={authMode==='signup'?'active':''} onClick={()=>{setAuthMode('signup');setAuthError('')}}>Đăng ký</button><button className={authMode==='login'?'active':''} onClick={()=>{setAuthMode('login');setAuthError('')}}>Đăng nhập</button></div><form onSubmit={authenticate} className="stack-form"><label>Tên đăng nhập<input value={username} onChange={e=>setUsername(e.target.value)} placeholder="ví dụ: minhanh_11a5" autoComplete="username" required/></label><label>Mật khẩu<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="ít nhất 6 ký tự" autoComplete={authMode==='signup'?'new-password':'current-password'} required/></label><button className="primary-btn" disabled={busy}>{busy?'Đang xử lý…':authMode==='signup'?'Tạo tài khoản':'Vào trang cá nhân'} <ArrowRight size={16}/></button></form>{authError&&<p className="error">{authError}</p>}<p className="tiny-note"><ShieldCheck size={14}/> Hồ sơ của cậu chỉ được chỉnh sửa bởi chính cậu.</p></section></main>;

  return <main className="app-shell" style={{'--accent':theme.accent,'--light':theme.light}}><header className="topbar"><button className="brand" onClick={()=>setScreen('profile')}><span className="brand-mark">11</span><span>NHẤT TRUNG <small>CLASS OF 11A5</small></span></button><nav><button className={screen==='profile'?'nav-active':''} onClick={()=>setScreen('profile')}>Trang cá nhân</button><button className={screen==='roster'?'nav-active':''} onClick={loadRoster}><Users size={15}/> Danh sách lớp</button></nav><button className="icon-btn" title="Đăng xuất" onClick={logout}><LogOut size={17}/></button></header>
    {notice&&<div className="toast" role="status">{notice}<button onClick={()=>setNotice('')}><X size={14}/></button></div>}
    {screen==='profile' && <section className="profile-wrap"><div className="profile-intro"><div><div className="eyebrow">A PAGE FROM OUR YOUTH</div><h1>Every little thing<br/><em>becomes a memory.</em></h1><p>Những mảnh ghép nhỏ của 11A5, được lưu lại theo cách của riêng mỗi người.</p></div><div className="intro-stamp">EST.<br/><b>11A5</b><br/>FOREVER</div></div>
      <div className="profile-grid"><article className="profile-main"><div className="cover" style={{
        backgroundImage: profile.cover_url
          ? 'linear-gradient(180deg,transparent 45%,rgba(30,8,17,.45)),url("' + profile.cover_url + '")'
          : 'linear-gradient(135deg,#6f1f3b,#b65a7c 55%,#e2a6ba)'
      }}>{editing&&<label className="upload-chip"><Camera size={14}/> Đổi ảnh bìa<input type="file" accept="image/*" onChange={e=>uploadImage(e.target.files?.[0],'cover_url')}/></label>}<span className="cover-caption">THE DAYS WE KEEP</span></div><div className="profile-content"><div className="avatar-row"><div className="avatar">{profile.avatar_url?<img src={profile.avatar_url} alt="Ảnh đại diện"/>:<CircleUserRound size={54} />}{editing&&<label className="avatar-upload"><Camera size={13}/><input type="file" accept="image/*" onChange={e=>uploadImage(e.target.files?.[0],'avatar_url')}/></label>}</div><div className="name-block"><div className="eyebrow">A MEMBER OF 11A5</div><h2>{profile.display_name||'Tên của cậu'}</h2><span>{profile.class_name}</span></div>{!editing&&<button className="edit-btn" onClick={()=>setEditing(true)}><Pencil size={15}/> Chỉnh sửa</button>}</div>
      {editing?<div className="editor"><div className="form-grid"><label>Tên hiển thị<input value={profile.display_name} onChange={e=>setProfile({...profile,display_name:e.target.value})}/></label><label>Lớp<input value={profile.class_name} onChange={e=>setProfile({...profile,class_name:e.target.value})}/></label><label className="wide">Mối quan hệ<input value={profile.relationship} onChange={e=>setProfile({...profile,relationship:e.target.value})} placeholder="Ví dụ: độc thân, đang thương một người…"/></label><label className="wide">Trích dẫn yêu thích<textarea rows="2" value={profile.quote} onChange={e=>setProfile({...profile,quote:e.target.value})}/></label><label className="wide">Đôi điều về mình<textarea rows="3" value={profile.bio} onChange={e=>setProfile({...profile,bio:e.target.value})} placeholder="Viết vài dòng để mọi người hiểu cậu hơn…"/></label><label>Tên bài hát<input value={profile.song_title} onChange={e=>setProfile({...profile,song_title:e.target.value})} placeholder="Tên bài hát"/></label><label>Nghệ sĩ<input value={profile.song_artist} onChange={e=>setProfile({...profile,song_artist:e.target.value})} placeholder="Ca sĩ / ban nhạc"/></label><label className="wide">Link bài hát (Spotify, YouTube… )<input value={profile.song_url} onChange={e=>setProfile({...profile,song_url:e.target.value})} placeholder="https://…"/></label></div><div className="editor-actions"><button className="quiet-btn" onClick={()=>{setEditing(false);loadOwnProfile()}}>Hủy</button><button className="primary-btn" onClick={saveProfile} disabled={busy}><Save size={15}/> {busy?'Đang lưu…':'Lưu hồ sơ'}</button></div></div>:<><blockquote>{profile.quote}</blockquote><div className="bio-text">{profile.bio||'Chưa có đôi dòng giới thiệu. Có lẽ câu chuyện sẽ được viết tiếp…'}</div><div className="details-row"><div><small>RELATIONSHIP</small><b>{profile.relationship}</b></div><div><small>CLASS</small><b>{profile.class_name}</b></div></div></>}
      </div></article><aside className="side-column"><div className="side-card song-card"><div className="side-heading"><Music2 size={17}/> OUR SOUNDTRACK</div><div className="song-art"><Music2 size={30}/><span>11A5<br/>PLAYLIST</span></div><h3>{profile.song_title||'Một bài hát cho thanh xuân'}</h3><p>{profile.song_artist||'Chọn một giai điệu của riêng cậu'}</p>{profile.song_url?<a className="listen-link" href={profile.song_url} target="_blank" rel="noreferrer">Mở bài hát <ArrowRight size={14}/></a>:<span className="listen-disabled">Chưa thêm liên kết</span>}</div><div className="side-card note-card"><Sparkles size={18}/><p>“Chúng ta đã từng ở đây, cùng nhau, trong những năm tháng đẹp nhất.”</p><small>— 11A5 YEARBOOK</small></div><button className="roster-cta" onClick={loadRoster}><Users size={18}/><span><b>Gặp lại cả lớp</b><small>Xem những mảnh ghép 11A5</small></span><ChevronRight size={18}/></button></aside></div><footer className="page-footer">MADE OF LITTLE MOMENTS · 11A5 · NHẤT TRUNG</footer></section>}
    {screen==='roster'&&<section className="roster-wrap"><div className="roster-heading"><div><div className="eyebrow">OUR CLASS, OUR STORIES</div><h1>Những người<br/><em>mình cùng thanh xuân.</em></h1><p>Mỗi hồ sơ là một thế giới nhỏ. Ghé thăm, đọc và lưu lại những điều đẹp đẽ nhé.</p></div><div className="roster-count"><Users size={20}/><b>{roster.length}</b><small>THÀNH VIÊN</small></div></div><div className="search-box"><Search size={17}/><input placeholder="Tìm một người bạn…" value={query} onChange={e=>setQuery(e.target.value)}/></div>{selected?<div className="member-detail"><button className="back-link" onClick={()=>setSelected(null)}><ArrowLeft size={15}/> Danh sách lớp</button><div className="member-cover" style={{
        backgroundImage: selected.cover_url ? 'url("' + selected.cover_url + '")' : undefined
      }}/><div className="member-info"><div className="avatar large">{selected.avatar_url?<img src={selected.avatar_url} alt=""/>:<CircleUserRound size={56}/>}</div><div><div className="eyebrow">A MEMBER OF 11A5</div><h2>{selected.display_name}</h2><span>{selected.class_name}</span></div></div><blockquote>{selected.quote}</blockquote><p>{selected.bio}</p><div className="details-row"><div><small>RELATIONSHIP</small><b>{selected.relationship}</b></div><div><small>SOUNDTRACK</small><b>{selected.song_title||'Chưa cập nhật'}</b></div></div>{selected.song_url&&<a className="listen-link" href={selected.song_url} target="_blank" rel="noreferrer">Nghe bài hát <ArrowRight size={14}/></a>}</div>:<div className="member-grid">{visibleRoster.map(member=><button className="member-card" key={member.id} onClick={()=>setSelected(member)}><div className="member-card-cover" style={{
        backgroundImage: member.cover_url ? 'url("' + member.cover_url + '")' : undefined
      }}/><div className="member-card-info"><div className="avatar small">{member.avatar_url?<img src={member.avatar_url} alt=""/>:<CircleUserRound size={28}/>}</div><div><b>{member.display_name}</b><small>{member.class_name}</small></div><ChevronRight size={17}/></div><p>{member.quote||member.relationship}</p></button>)}</div>}{visibleRoster.length===0&&<p className="empty-state">Chưa tìm thấy thành viên nào.</p>}<p className="read-only-note"><ShieldCheck size={15}/> Đây là danh sách xem chung. Chỉ chủ tài khoản mới có thể chỉnh sửa hồ sơ của mình.</p></section>}
  </main>;
}

createRoot(document.getElementById('root')).render(<App/>);
