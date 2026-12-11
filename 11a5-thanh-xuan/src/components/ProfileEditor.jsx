import React from 'react';
import { ImagePlus, RefreshCw, Save, Trash2 } from 'lucide-react';

/** Profile editing form. Only ever rendered for the signed-in owner of the profile. */
export default function ProfileEditor({ profile, setField, busy, songCoverPreview, songCoverSupported, onPickSongCover, onRemoveSongCover, onCancel, onSave }) {
  const field = (key) => ({ value: profile[key] ?? '', onChange: e => setField(key, e.target.value) });
  return (
    <form className="editor" onSubmit={e => { e.preventDefault(); onSave(); }}>
      <fieldset className="editor-group" disabled={busy}>
        <legend>Thông tin của cậu</legend>
        <div className="form-grid">
          <label className="field">Tên hiển thị<input {...field('display_name')} maxLength={80} /></label>
          <label className="field">Lớp<input {...field('class_name')} maxLength={80} /></label>
          <label className="field wide">Mối quan hệ<input {...field('relationship')} maxLength={120} placeholder="Ví dụ: độc thân, đang thương một người…" /></label>
          <label className="field wide">Trích dẫn yêu thích<textarea rows="2" {...field('quote')} maxLength={400} /></label>
          <label className="field wide">Đôi điều về mình
            <textarea rows="6" {...field('bio')} maxLength={4000} placeholder={'Viết vài dòng để mọi người hiểu cậu hơn…\nXuống dòng sẽ được giữ nguyên.'} />
            <small className="field-hint">Xuống dòng và đoạn trống được giữ nguyên khi hiển thị.</small>
          </label>
        </div>
      </fieldset>

      <fieldset className="editor-group" disabled={busy}>
        <legend>Bài hát của thanh xuân</legend>
        <div className="form-grid">
          <label className="field">Tên bài hát<input {...field('song_title')} maxLength={120} placeholder="Tên bài hát" /></label>
          <label className="field">Nghệ sĩ<input {...field('song_artist')} maxLength={120} placeholder="Ca sĩ / ban nhạc" /></label>
          <label className="field wide">Link bài hát (Spotify, YouTube…)<input {...field('song_url')} inputMode="url" placeholder="https://…" /></label>
        </div>
        <div className="cover-picker">
          <div className={`cover-picker-preview${songCoverPreview ? '' : ' is-empty'}`}>
            {songCoverPreview ? <img src={songCoverPreview} alt="Xem trước ảnh bìa bài hát" /> : <span>Ảnh mặc định</span>}
          </div>
          <div className="cover-picker-body">
            <b>Ảnh bìa bài hát</b>
            <p>JPG, PNG hoặc WEBP, tối đa 6MB. Ảnh hiện ở đĩa than và bìa album; chỉ được lưu khi bấm <em>Lưu hồ sơ</em>.</p>
            {songCoverSupported ? (
              <div className="cluster">
                <label className="btn btn-outline file-btn">
                  {songCoverPreview ? <RefreshCw size={15} aria-hidden="true" /> : <ImagePlus size={15} aria-hidden="true" />}
                  {songCoverPreview ? 'Đổi ảnh' : 'Tải ảnh lên'}
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => { onPickSongCover(e.target.files?.[0]); e.target.value = ''; }} />
                </label>
                {songCoverPreview && <button type="button" className="btn btn-ghost" onClick={onRemoveSongCover}><Trash2 size={15} aria-hidden="true" /> Gỡ ảnh</button>}
              </div>
            ) : <p className="field-hint">Tính năng này sẽ mở sau khi quản trị viên cập nhật cơ sở dữ liệu.</p>}
          </div>
        </div>
      </fieldset>

      <div className="editor-actions">
        <button type="button" className="btn btn-outline" disabled={busy} onClick={onCancel}>Hủy</button>
        <button type="submit" className="btn btn-primary" disabled={busy}><Save size={15} aria-hidden="true" /> {busy ? 'Đang lưu…' : 'Lưu hồ sơ'}</button>
      </div>
    </form>
  );
}
