import React, { useState } from 'react';
import { ArrowRight, Bell, Eye, EyeOff, Sparkles } from 'lucide-react';
import './welcome.css';

export default function Welcome({ password, onPassword, onSubmit, busy, error, animate }) {
  const [visible, setVisible] = useState(false);
  return (
    <main className={`welcome${animate ? ' welcome--animate' : ''}`}>
      <section className="welcome-layout" aria-labelledby="welcome-title">
        <div className="welcome-kicker"><span><Sparkles size={14} aria-hidden="true" /> 11A5 YEARBOOK</span><span className="welcome-kicker-separator" aria-hidden="true">·</span><span>MỘT THỜI ĐỂ NHỚ</span></div>
        <div className="welcome-phone">
          <div className="welcome-screen">
            <div className="welcome-speaker" aria-hidden="true" />
            <div className="welcome-school">TRƯỜNG TƯ THỤC NHẤT TRUNG</div>
            <div className="welcome-class">LỚP 11A5</div>
            <article className="welcome-notification">
              <div className="welcome-meta"><span className="welcome-bell"><Bell size={15} aria-hidden="true" /></span><span className="welcome-meta-label">LỜI NHẮN THANH XUÂN</span><span className="welcome-time">vừa xong</span></div>
              <h1 id="welcome-title">Một lời nhắn gửi đến 11A5...</h1>
              <p>Có những năm tháng, chúng ta sẽ chẳng thể quay lại. Có những người bạn, sau này dù đi đến đâu cũng sẽ nhớ.</p>
              <p>Chào mừng cậu trở về với thanh xuân của chúng ta. 11A5 vẫn luôn ở đây.</p>
            </article>
            <div className="welcome-indicator" aria-hidden="true" />
          </div>
        </div>
        <div className="welcome-unlock">
          <form className="welcome-form" onSubmit={onSubmit}>
            <label htmlFor="class-password">Bạn là thành viên của 11A5? Đọc nhỏ mật khẩu cho tớ nghe nhé.</label>
            <div className="welcome-fields">
              <div className="welcome-password">
                <input id="class-password" type={visible ? 'text' : 'password'} placeholder="Mật khẩu của lớp" value={password} onChange={event => onPassword(event.target.value)} autoComplete="off" required maxLength={100} aria-invalid={Boolean(error)} aria-describedby={error ? 'welcome-error' : undefined} />
                <button type="button" className="welcome-toggle" aria-controls="class-password" aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} onClick={() => setVisible(v => !v)}>
                  {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                </button>
              </div>
              <button type="submit" disabled={busy}>{busy ? 'Đang mở…' : 'Mở cánh cửa'} <ArrowRight size={16} aria-hidden="true" /></button>
            </div>
          </form>
          {error && <p className="welcome-error" id="welcome-error" role="alert">{error}</p>}
        </div>
      </section>
    </main>
  );
}
