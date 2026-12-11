import { supabase } from '../supabase';

export const DEFAULTS = {
  display_name: '',
  class_name: '11A5 · Trường Tư Thục Nhất Trung',
  relationship: 'Đang viết nên câu chuyện của mình',
  quote: '“Có những ngày bình thường, sau này nhớ lại lại thấy thật rực rỡ.”',
  avatar_url: '',
  cover_url: '',
  song_title: '',
  song_artist: '',
  song_url: '',
  song_cover_url: '',
  bio: '',
};

/**
 * The only columns read for the public, read-only directory. They match the column-level
 * SELECT grant given to the anon role in supabase/migrations. Never add private data here.
 */
const BASE_PUBLIC_FIELDS = ['id', 'display_name', 'class_name', 'relationship', 'quote', 'avatar_url', 'cover_url', 'bio', 'song_title', 'song_artist', 'song_url'];
export const PUBLIC_FIELDS = [...BASE_PUBLIC_FIELDS, 'song_cover_url'];

export const PHOTO_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
export const SONG_COVER_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
export const MAX_IMAGE_BYTES = 6 * 1024 * 1024;

/** True when Postgres/PostgREST reports a column that does not exist yet (migration not applied). */
export function isMissingColumn(error) {
  if (!error) return false;
  return error.code === '42703' || error.code === 'PGRST204' || /song_cover_url/.test(error.message || '');
}

/** Loads the public class directory. Works for visitors (anon) and members alike. */
export async function fetchRoster(signal) {
  let query = supabase.from('profiles').select(PUBLIC_FIELDS.join(',')).order('display_name');
  if (signal) query = query.abortSignal(signal);
  let { data, error } = await query;
  if (error && isMissingColumn(error)) {
    // Older database without the song cover column: keep the directory working.
    let fallback = supabase.from('profiles').select(BASE_PUBLIC_FIELDS.join(',')).order('display_name');
    if (signal) fallback = fallback.abortSignal(signal);
    ({ data, error } = await fallback);
  }
  if (error) throw error;
  return (data || []).map(row => ({ ...DEFAULTS, ...row }));
}

export function musicLink(value) {
  try {
    const url = new URL(String(value || '').trim());
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch { return ''; }
}

export function musicSource(href) {
  if (!href) return '';
  try {
    const host = new URL(href).hostname;
    if (/spotify\./.test(host)) return 'Spotify';
    if (/youtu\.?be/.test(host)) return 'YouTube';
    if (/soundcloud\./.test(host)) return 'SoundCloud';
    if (/music\.apple\./.test(host)) return 'Apple Music';
    if (/zingmp3\./.test(host)) return 'Zing MP3';
  } catch { /* ignore */ }
  return '';
}

export function musicEmbedURL(href) {
  if (!href) return '';
  try {
    const url = new URL(href);
    const host = url.hostname.toLowerCase();

    if (host === 'open.spotify.com') {
      const match = url.pathname.match(/^\/(track|album|playlist|episode|show)\/([A-Za-z0-9]+)\/?$/);
      return match ? `https://open.spotify.com/embed/${match[1]}/${match[2]}` : '';
    }

    if (host === 'youtu.be' || host === 'www.youtube.com' || host === 'youtube.com' || host === 'm.youtube.com') {
      const videoId = host === 'youtu.be'
        ? url.pathname.slice(1).split('/')[0]
        : url.pathname === '/watch' ? url.searchParams.get('v')
          : url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1];
      if (videoId && /^[A-Za-z0-9_-]+$/.test(videoId)) return `https://www.youtube.com/embed/${videoId}`;
      const playlistId = url.searchParams.get('list');
      if (playlistId && /^[A-Za-z0-9_-]+$/.test(playlistId)) {
        return `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(playlistId)}`;
      }
      return '';
    }

    if (host === 'soundcloud.com' || host.endsWith('.soundcloud.com')) {
      return `https://w.soundcloud.com/player/?url=${encodeURIComponent(url.href)}&auto_play=false`;
    }

    if (host === 'music.apple.com') {
      return `https://embed.music.apple.com${url.pathname}${url.search}`;
    }
  } catch { /* unsupported or malformed URL */ }
  return '';
}
