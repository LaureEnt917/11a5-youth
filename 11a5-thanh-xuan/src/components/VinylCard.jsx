import React from 'react';
import { ArrowUpRight, Music2 } from 'lucide-react';
import { musicEmbedURL, musicLink, musicSource } from '../lib/profiles';

/**
 * Turntable-style music card: an album sleeve with the record sliding out of it.
 * The record spins slowly and continuously; the artwork sits on the sleeve and on the record label.
 */
export default function VinylCard({ title, artist, url, cover, compact = false }) {
  const href = musicLink(url);
  const source = musicSource(href);
  const embed = musicEmbedURL(href);
  return (
    <section className={`card vinyl-card${compact ? ' vinyl-card--compact' : ''}`} aria-label="Bài hát của thanh xuân">
      <header className="card-kicker"><Music2 size={16} aria-hidden="true" /> OUR SOUNDTRACK</header>
      <div className="vinyl-stage" aria-hidden="true">
        <div className="vinyl-record">
          <div className="vinyl-grooves" />
          <div className="vinyl-label">
            {cover ? <img src={cover} alt="" /> : <span className="vinyl-label-default">11A5<small>SIDE A</small></span>}
          </div>
          <div className="vinyl-spindle" />
        </div>
        <div className={`vinyl-sleeve${cover ? '' : ' vinyl-sleeve--default'}`}>
          {cover ? <img src={cover} alt="" /> : <span><Music2 size={22} /><b>11A5</b><small>PLAYLIST</small></span>}
        </div>
        <div className="vinyl-tonearm"><span /></div>
      </div>
      <div className="vinyl-meta">
        <h3 className="vinyl-title">{title || 'Một bài hát cho thanh xuân'}</h3>
        <p className="vinyl-artist">{artist || 'Chọn một giai điệu của riêng cậu'}</p>
      </div>
      {embed && (
        <div className={`vinyl-player${source === 'YouTube' ? ' vinyl-player--video' : ''}`}>
          <iframe
            src={embed}
            title={`Nghe ${title || 'bài hát'}${artist ? ` - ${artist}` : ''}`}
            loading="lazy"
            allow="encrypted-media; fullscreen; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      )}
      {href
        ? <a className="btn btn-soft vinyl-listen" href={href} target="_blank" rel="noreferrer">{embed ? `Mở trên ${source || 'dịch vụ'}` : `Nghe${source ? ` trên ${source}` : ' bài hát'}`} <ArrowUpRight size={15} aria-hidden="true" /></a>
        : <span className="vinyl-nolink">Chưa thêm liên kết bài hát</span>}
    </section>
  );
}
