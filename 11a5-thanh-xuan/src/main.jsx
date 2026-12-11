import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, ChevronRight, CircleUserRound, LogIn, LogOut, Music2, Pencil, Search, ShieldCheck, Sparkles, Users, X } from 'lucide-react';
import { isConfigured, supabase } from './supabase';
import { DEFAULTS, fetchRoster, isMissingColumn, MAX_IMAGE_BYTES, musicLink, PHOTO_TYPES, SONG_COVER_TYPES } from './lib/profiles';
import Welcome from './Welcome';
import AuthPage, { verifyClassPassword } from './AuthPage';
import ProfileView, { Avatar } from './components/ProfileView';
import ProfileEditor from './components/ProfileEditor';
import RichText from './components/RichText';
import './typography.css';
import './style.css';

const GATE_KEY = '11a5-gate';
const PATHS = { home: '/', auth: '/tai-khoan', profile: '/ho-so', roster: '/danh-sach-lop' };
const TITLES = { home: '11A5 — Những ngày mình đã ở đây', auth: 'Tài khoản · 11A5', profile: 'Trang của tớ · 11A5', roster: 'Danh sách lớp · 11A5', member: 'Thành viên · 11A5' };

function parseRoute() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const member = path.match(/^\/danh-sach-lop\/([0-9a-f-]{36})$/i);
  if (member) return { screen: 'member', memberId: member[1].toLowerCase() };
  const screen = Object.keys(PATHS).find(key => PATHS[key] === path) ?? 'home';
  return { screen, memberId: null };
}
const pathFor = (screen, memberId) => (screen === 'member' ? `${PATHS.roster}/${memberId}` : PATHS[screen]);

/** Accent-insensitive search for Vietnamese names ("Nguyễn" matches "nguyen"). */
const fold = value => String(value || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

function App() {
  const [gate, setGate] = useState(() => sessionStorage.getItem(GATE_KEY) === 'yes');
  const [gatePass, setGatePass] = useState('');
  const [gateError, setGateError] = useState('');
  const [route, setRoute] = useState(parseRoute);
  const [animateWelcome, setAnimateWelcome] = useState(true);
  const [authMode, setAuthMode] = useState('login');
  const [busy, setBusy] = useState(false);
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(!supabase);
  const [profile, setProfile] = useState(DEFAULTS);
  const [savedProfile, setSavedProfile] = useState(null);
  const [songCoverSupported, setSongCoverSupported] = useState(true);
  const [pendingSongCover, setPendingSongCover] = useState(null);
  const [profileRetry, setProfileRetry] = useState(0);
  const [profileError, setProfileError] = useState('');
  const [editing, setEditing] = useState(false);
  const [roster, setRoster] = useState([]);
  const [rosterStatus, setRosterStatus] = useState('idle');
  const [rosterVersion, setRosterVersion] = useState(0);
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');
  const userId = user?.id;
  const initialName = user?.user_metadata?.display_name;
  const { screen, memberId } = route;
  const inDirectory = screen === 'roster' || screen === 'member';
  const pendingRef = useRef(null);
  pendingRef.current = pendingSongCover;

  function navigate(next, { replace = false, memberId: id = null } = {}) {
    const path = pathFor(next, id);
    if (window.location.pathname !== path) window.history[replace ? 'replaceState' : 'pushState'](null, '', path);
    setRoute({ screen: next, memberId: id });
    window.scrollTo({ top: 0 });
  }

  useEffect(() => {
    const pop = () => setRoute(parseRoute());
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
  }, []);

  useEffect(() => { document.title = TITLES[screen] ?? TITLES.home; }, [screen]);

  useEffect(() => {
    if (!supabase) return;
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthReady(true);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  // A signed-in member does not need the account page.
  useEffect(() => { if (screen === 'auth' && user) navigate('profile', { replace: true }); }, [screen, user]);

  // Release the local preview URL when it is replaced or the app unmounts.
  useEffect(() => () => { if (pendingRef.current) URL.revokeObjectURL(pendingRef.current.url); }, []);
  function setPending(next) {
    setPendingSongCover(previous => { if (previous) URL.revokeObjectURL(previous.url); return next; });
  }

  // Own profile (authenticated only).
  useEffect(() => {
    setProfile(DEFAULTS); setSavedProfile(null); setProfileError(''); setEditing(false); setPending(null);
    if (!userId) return;
    let active = true;
    (async () => {
      try {
        let result = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
        if (!active) return;
        if (!result.error && !result.data) {
          result = await supabase.from('profiles').insert({ id: userId, display_name: initialName || 'Thành viên 11A5' }).select().single();
          if (result.error?.code === '23505' && active) result = await supabase.from('profiles').select('*').eq('id', userId).single();
        }
        if (result.error) throw result.error;
        if (!active) return;
        setSongCoverSupported('song_cover_url' in result.data);
        const loaded = { ...DEFAULTS, ...result.data };
        setSavedProfile(loaded); setProfile(loaded);
      } catch (error) {
        if (active) setProfileError('Chưa tải được hồ sơ: ' + error.message);
      }
    })();
    return () => { active = false; };
  }, [userId, initialName, profileRetry]);

  // Public class directory (anon or authenticated, read-only).
  useEffect(() => {
    if (!inDirectory || !supabase) { if (!supabase && inDirectory) setRosterStatus('error'); return; }
    const controller = new AbortController();
    setRosterStatus(status => (status === 'ready' ? 'refreshing' : 'loading'));
    fetchRoster(controller.signal)
      .then(data => { if (!controller.signal.aborted) { setRoster(data); setRosterStatus('ready'); } })
      .catch(error => {
        if (controller.signal.aborted) return;
        setRosterStatus(error?.code === '42501' || error?.status === 401 ? 'denied' : 'error');
      });
    return () => controller.abort();
  }, [inDirectory, userId, rosterVersion]);

  async function enterGate(e) {
    e.preventDefault(); setGateError(''); setBusy(true);
    try {
      await verifyClassPassword(gatePass);
      markGate(); setGatePass(''); setAuthMode('signup'); setAnimateWelcome(false); navigate('auth');
    } catch (err) { setGateError(err.message); }
    finally { setBusy(false); }
  }
  function markGate() { sessionStorage.setItem(GATE_KEY, 'yes'); setGate(true); }

  function openAuth(mode) { setAuthMode(mode); setAnimateWelcome(false); navigate('auth'); }

  function setField(key, value) { setProfile(p => ({ ...p, [key]: value })); }

  function startEditing() { setNotice(''); setEditing(true); }
  function cancelEditing() { setEditing(false); setProfile(savedProfile); setPending(null); setNotice(''); }

  async function uploadToStorage(file, field) {
    const extension = (field === 'song_cover_url' ? SONG_COVER_TYPES : PHOTO_TYPES)[file.type];
    const path = `${userId}/${field}-${crypto.randomUUID()}.${extension}`;
    const photos = supabase.storage.from('class-photos');
    const { error } = await photos.upload(path, file, { contentType: file.type });
    if (error) throw error;
    return photos.getPublicUrl(path).data.publicUrl;
  }

  async function uploadImage(file, field) {
    if (!file || !userId || busy || !editing) return;
    if (!PHOTO_TYPES[file.type]) { setNotice('Vui lòng chọn ảnh JPEG, PNG, WebP hoặc GIF.'); return; }
    if (file.size > MAX_IMAGE_BYTES) { setNotice('Ảnh tối đa 6MB nhé.'); return; }
    setBusy(true);
    try {
      const url = await uploadToStorage(file, field);
      setField(field, url);
      setNotice('Ảnh đã cập nhật — nhớ bấm Lưu hồ sơ nhé.');
    } catch (error) { setNotice('Tải ảnh thất bại: ' + error.message); }
    finally { setBusy(false); }
  }

  function pickSongCover(file) {
    if (!file) return;
    if (!SONG_COVER_TYPES[file.type]) { setNotice('Ảnh bìa bài hát cần là JPG, PNG hoặc WEBP.'); return; }
    if (file.size > MAX_IMAGE_BYTES) { setNotice('Ảnh tối đa 6MB nhé.'); return; }
    setPending({ file, url: URL.createObjectURL(file) });
    setNotice('Đang xem trước ảnh bìa — bấm Lưu hồ sơ để giữ lại.');
  }
  function removeSongCover() { setPending(null); setField('song_cover_url', ''); }

  async function saveProfile() {
    if (!savedProfile || savedProfile.id !== userId || busy) return;
    const normalizedLink = musicLink(profile.song_url);
    if (profile.song_url.trim() && !normalizedLink) { setNotice('Link bài hát cần bắt đầu bằng https:// hoặc http://.'); return; }
    setBusy(true); setNotice('');
    try {
      let songCoverUrl = profile.song_cover_url || '';
      if (pendingSongCover && songCoverSupported) songCoverUrl = await uploadToStorage(pendingSongCover.file, 'song_cover_url');
      const payload = {
        display_name: profile.display_name.trim() || 'Một thành viên 11A5', class_name: profile.class_name, relationship: profile.relationship,
        quote: profile.quote, avatar_url: profile.avatar_url, cover_url: profile.cover_url, song_title: profile.song_title.trim(),
        song_artist: profile.song_artist.trim(), song_url: normalizedLink, bio: profile.bio, updated_at: new Date().toISOString(),
      };
      if (songCoverSupported) payload.song_cover_url = songCoverUrl;
      let { data, error } = await supabase.from('profiles').update(payload).eq('id', userId).select().single();
      if (error && isMissingColumn(error) && 'song_cover_url' in payload) {
        delete payload.song_cover_url; setSongCoverSupported(false);
        ({ data, error } = await supabase.from('profiles').update(payload).eq('id', userId).select().single());
      }
      if (error) throw error;
      const next = { ...DEFAULTS, ...data };
      setProfile(next); setSavedProfile(next); setPending(null); setEditing(false); setRosterVersion(v => v + 1);
      setNotice('Đã lưu góc nhỏ của bạn ✿');
    } catch (error) { setNotice('Lưu chưa thành công: ' + error.message); }
    finally { setBusy(false); }
  }

  async function logout() {
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) { setNotice('Chưa thể đăng xuất: ' + error.message); return; }
    setNotice(''); setQuery(''); setAuthMode('login'); navigate('home', { replace: true });
  }

  const visibleRoster = useMemo(() => {
    const needle = fold(query.trim());
    if (!needle) return roster;
    return roster.filter(p => fold(`${p.display_name} ${p.relationship} ${p.bio} ${p.quote} ${p.song_title} ${p.song_artist}`).includes(needle));
  }, [roster, query]);

  if (screen === 'home') {
    return <Welcome password={gatePass} onPassword={setGatePass} onSubmit={enterGate} busy={busy} error={gateError} animate={animateWelcome}
      signedIn={Boolean(user)} onBrowse={() => navigate('roster')} onProfile={() => navigate('profile')} />;
  }

  if (screen === 'auth') {
    if (!authReady || user) return <main className="auth-page"><p role="status">Đang tải tài khoản…</p></main>;
    return <AuthPage initialMode={authMode} gateVerified={gate} onBack={() => navigate('home')} onBrowse={() => navigate('roster')} onAuthenticated={() => navigate('profile', { replace: true })} />;
  }

  const songPreview = pendingSongCover ? pendingSongCover.url : profile.song_cover_url;
  const member = screen === 'member' ? roster.find(m => m.id === memberId) : null;
  const rosterLoading = rosterStatus === 'loading' || rosterStatus === 'idle';

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">Bỏ qua điều hướng</a>
      <header className="topbar">
        <div className="topbar-inner container">
          <a className="brand" href="/" onClick={e => { e.preventDefault(); navigate('home'); }}>
            <span className="brand-mark">11</span>
            <span className="brand-text">NHẤT TRUNG <small>CLASS OF 11A5</small></span>
          </a>
          <nav className="topnav" aria-label="Điều hướng chính">
            <a href={PATHS.roster} className={inDirectory ? 'is-active' : ''} aria-current={inDirectory ? 'page' : undefined} onClick={e => { e.preventDefault(); navigate('roster'); }}>
              <Users size={18} aria-hidden="true" /><span className="label-long">Danh sách lớp</span><span className="label-short">Cả lớp</span>
            </a>
            <a href={PATHS.profile} className={screen === 'profile' ? 'is-active' : ''} aria-current={screen === 'profile' ? 'page' : undefined} onClick={e => { e.preventDefault(); navigate('profile'); }}>
              {user ? <CircleUserRound size={18} aria-hidden="true" /> : <LogIn size={18} aria-hidden="true" />}
              <span className="label-long">{user ? 'Trang cá nhân' : 'Đăng nhập'}</span><span className="label-short">{user ? 'Của tớ' : 'Đăng nhập'}</span>
            </a>
            {user && <button type="button" className="topnav-icon" aria-label="Đăng xuất" title="Đăng xuất" disabled={busy} onClick={logout}><LogOut size={18} aria-hidden="true" /></button>}
          </nav>
        </div>
      </header>

      {notice && <div className="toast" role="status"><span>{notice}</span><button type="button" aria-label="Đóng thông báo" onClick={() => setNotice('')}><X size={15} /></button></div>}

      <main id="main" className="page container">
        {screen === 'profile' && !authReady && <p className="empty-state" role="status">Đang tải tài khoản…</p>}
        {screen === 'profile' && authReady && !user && (
          <AuthPage embedded initialMode={authMode} gateVerified={gate} onBrowse={() => navigate('roster')} />
        )}
        {screen === 'profile' && user && savedProfile?.id !== userId && (
          <div className="empty-state" role="status">
            <p>{profileError || 'Đang tải hồ sơ…'}</p>
            {profileError && <button type="button" className="btn btn-outline" onClick={() => setProfileRetry(c => c + 1)}>Thử lại</button>}
          </div>
        )}
        {screen === 'profile' && user && savedProfile?.id === userId && (
          <>
            <header className="page-intro">
              <div className="page-intro-text">
                <span className="eyebrow">A PAGE FROM OUR YOUTH</span>
                <h1>Every little thing<br /><em>becomes a memory.</em></h1>
                <p>Những mảnh ghép nhỏ của 11A5, được lưu lại theo cách của riêng mỗi người.</p>
              </div>
              <div className="stamp" aria-hidden="true">EST.<b>11A5</b>FOREVER</div>
            </header>
            <ProfileView
              profile={profile} editable editing={editing} busy={busy} onEdit={startEditing} onUpload={uploadImage}
              songCover={songPreview}
              editor={<ProfileEditor profile={profile} setField={setField} busy={busy} songCoverPreview={songPreview} songCoverSupported={songCoverSupported}
                onPickSongCover={pickSongCover} onRemoveSongCover={removeSongCover} onCancel={cancelEditing} onSave={saveProfile} />}
              aside={<>
                <div className="card note-card"><Sparkles size={18} aria-hidden="true" /><p>“Chúng ta đã từng ở đây, cùng nhau, trong những năm tháng đẹp nhất.”</p><small>— 11A5 YEARBOOK</small></div>
                <button type="button" className="card roster-cta" onClick={() => navigate('roster')}><Users size={18} aria-hidden="true" /><span><b>Gặp lại cả lớp</b><small>Xem những mảnh ghép 11A5</small></span><ChevronRight size={18} aria-hidden="true" /></button>
              </>}
            />
          </>
        )}

        {screen === 'roster' && (
          <>
            <header className="page-intro">
              <div className="page-intro-text">
                <span className="eyebrow">OUR CLASS, OUR STORIES</span>
                <h1>Những người<br /><em>mình cùng thanh xuân.</em></h1>
                <p>Mỗi hồ sơ là một thế giới nhỏ. Ghé thăm, đọc và lưu lại những điều đẹp đẽ nhé.</p>
              </div>
              <div className="stamp stamp--count"><Users size={18} aria-hidden="true" /><b>{roster.length}</b>THÀNH VIÊN</div>
            </header>
            <h2 className="roster-heading">Danh sách lớp</h2>
            <div className="toolbar">
              <label className="search-box"><Search size={17} aria-hidden="true" /><input type="search" aria-label="Tìm thành viên" placeholder="Tìm một người bạn…" value={query} onChange={e => setQuery(e.target.value)} /></label>
              {!user && <button type="button" className="btn btn-outline" onClick={() => openAuth('login')}><LogIn size={15} aria-hidden="true" /> Thành viên đăng nhập</button>}
            </div>
            {rosterLoading && <p className="empty-state" role="status">Đang tải danh sách lớp…</p>}
            {rosterStatus === 'denied' && <p className="empty-state" role="alert">Danh sách lớp chưa được mở công khai. Thành viên có thể đăng nhập để xem.</p>}
            {rosterStatus === 'error' && <div className="empty-state" role="alert"><p>Không tải được danh sách lớp.</p><button type="button" className="btn btn-outline" onClick={() => setRosterVersion(v => v + 1)}>Thử lại</button></div>}
            {(rosterStatus === 'ready' || rosterStatus === 'refreshing') && (
              visibleRoster.length === 0
                ? <p className="empty-state">Chưa tìm thấy thành viên nào.</p>
                : <ul className="member-grid">{visibleRoster.map(m => <li key={m.id}><MemberCard member={m} isMe={m.id === userId} onOpen={() => navigate('member', { memberId: m.id })} /></li>)}</ul>
            )}
            <p className="read-only-note"><ShieldCheck size={15} aria-hidden="true" /> Đây là danh sách xem chung, chỉ đọc. Chỉ chủ tài khoản mới có thể chỉnh sửa hồ sơ của mình.</p>
          </>
        )}

        {screen === 'member' && (
          <>
            <button type="button" className="back-link" onClick={() => navigate('roster')}><ArrowLeft size={16} aria-hidden="true" /> Danh sách lớp</button>
            {member
              ? <ProfileView profile={member}
                  headerAction={member.id === userId ? <button type="button" className="btn btn-outline profile-edit" onClick={() => navigate('profile')}><Pencil size={15} aria-hidden="true" /> <span>Trang của tớ</span></button> : null} />
              : rosterLoading || rosterStatus === 'refreshing'
                ? <p className="empty-state" role="status">Đang tải hồ sơ…</p>
                : rosterStatus === 'denied'
                  ? <p className="empty-state" role="alert">Danh sách lớp chưa được mở công khai. Thành viên có thể đăng nhập để xem.</p>
                  : <p className="empty-state">Không tìm thấy thành viên này.</p>}
          </>
        )}
      </main>

      <footer className="site-footer">
        <div className="container site-footer-inner">
          <span>MADE OF LITTLE MOMENTS · 11A5 · NHẤT TRUNG</span>
          {!isConfigured && <span>Website chưa kết nối dịch vụ tài khoản.</span>}
        </div>
      </footer>
    </div>
  );
}

function MemberCard({ member, isMe, onOpen }) {
  const songLine = [member.song_title, member.song_artist].filter(Boolean).join(' — ');
  return (
    <a className="card member-card" href={pathFor('member', member.id)} onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); onOpen(); }}>
      <div className={`member-card-cover${member.cover_url ? '' : ' is-default'}`}>{member.cover_url && <img src={member.cover_url} alt="" loading="lazy" decoding="async" />}</div>
      <div className="member-card-body">
        <div className="member-card-head">
          <Avatar src={member.avatar_url} size="sm" />
          <div className="member-card-name">
            <span className="member-card-eyebrow">A MEMBER OF 11A5</span>
            <b>{member.display_name}</b>
            {!isMe && <small>{member.class_name}</small>}
          </div>
        </div>
        {member.quote?.trim() && <RichText text={member.quote} className="member-card-quote" />}
        {member.bio?.trim() && <RichText text={member.bio} className="member-card-bio" />}
        <div className="member-card-foot">
          <span className="member-card-song">{songLine ? <><Music2 size={14} aria-hidden="true" /> <span>{songLine}</span></> : <span>{member.relationship}</span>}</span>
          <span className="member-card-more">Xem <ChevronRight size={15} aria-hidden="true" /></span>
        </div>
      </div>
    </a>
  );
}

createRoot(document.getElementById('root')).render(<App />);
