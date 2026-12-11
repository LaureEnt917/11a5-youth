import React from 'react';
import { Camera, CircleUserRound, Pencil } from 'lucide-react';
import RichText from './RichText';
import VinylCard from './VinylCard';

export function Avatar({ src, size = 'md', children }) {
  return (
    <div className={`avatar avatar--${size}`}>
      {src ? <img src={src} alt="" loading="lazy" decoding="async" /> : <CircleUserRound aria-hidden="true" />}
      {children}
    </div>
  );
}

/**
 * Shared profile layout used by a member's own page and by the public member detail page.
 * Editing controls only render when `editable` is true (the signed-in owner of this profile).
 */
export default function ProfileView({ profile, editable = false, editing = false, busy = false, onEdit, onUpload, editor, songCover, aside, headerAction }) {
  const cover = profile.cover_url;
  return (
    <div className="profile-layout">
      <article className="card profile-card">
        <div className={`profile-cover${cover ? '' : ' profile-cover--default'}`}>
          {cover && <img src={cover} alt="" decoding="async" />}
          <span className="profile-cover-caption">THE DAYS WE KEEP</span>
          {editable && editing && (
            <label className="upload-chip">
              <Camera size={15} aria-hidden="true" /> Đổi ảnh bìa
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={busy} onChange={e => { onUpload(e.target.files?.[0], 'cover_url'); e.target.value = ''; }} />
            </label>
          )}
        </div>
        <div className="profile-body">
          <div className="profile-identity">
            <Avatar src={profile.avatar_url} size="lg">
              {editable && editing && (
                <label className="avatar-upload" title="Đổi ảnh đại diện">
                  <Camera size={15} aria-hidden="true" />
                  <input aria-label="Đổi ảnh đại diện" type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={busy} onChange={e => { onUpload(e.target.files?.[0], 'avatar_url'); e.target.value = ''; }} />
                </label>
              )}
            </Avatar>
            <div className="profile-name">
              <span className="eyebrow">A MEMBER OF 11A5</span>
              <h2>{profile.display_name || 'Tên của cậu'}</h2>
              <span className="profile-class">{profile.class_name}</span>
            </div>
            {editable && !editing && <button type="button" className="btn btn-outline profile-edit" onClick={onEdit}><Pencil size={15} aria-hidden="true" /> <span>Chỉnh sửa</span></button>}
            {headerAction}
          </div>

          {editing ? editor : (
            <div className="profile-sections">
              {profile.quote?.trim() && <blockquote className="profile-quote"><RichText text={profile.quote} /></blockquote>}
              <section className="about">
                <h3 className="section-label">A LITTLE ABOUT ME · ĐÔI ĐIỀU VỀ MÌNH</h3>
                <RichText text={profile.bio} fallback="Chưa có đôi dòng giới thiệu. Có lẽ câu chuyện sẽ được viết tiếp…" className="about-text" />
              </section>
              <dl className="details-row">
                <div><dt>RELATIONSHIP</dt><dd>{profile.relationship || '—'}</dd></div>
                <div><dt>CLASS</dt><dd>{profile.class_name || '—'}</dd></div>
              </dl>
            </div>
          )}
        </div>
      </article>
      <aside className="profile-aside">
        <VinylCard title={profile.song_title} artist={profile.song_artist} url={profile.song_url} cover={songCover ?? profile.song_cover_url} />
        {aside}
      </aside>
    </div>
  );
}
