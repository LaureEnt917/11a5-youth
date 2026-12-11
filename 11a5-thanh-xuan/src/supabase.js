import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const isConfigured = Boolean(url && anonKey);
export const supabase = isConfigured ? createClient(url, anonKey) : null;

export async function assertUsernameSignupEnabled() {
  const response = await fetch(`${url.replace(/\/+$/, '')}/auth/v1/settings`, {
    headers: { apikey: anonKey },
    cache: 'no-store',
  });
  if (!response.ok) throw new Error('Chưa kiểm tra được đăng ký. Cậu thử lại sau nhé.');
  const settings = await response.json();
  if (settings.disable_signup || settings.external?.email === false || settings.mailer_autoconfirm !== true) {
    throw new Error('Đăng ký bằng tên hiện chưa mở. Cậu báo quản trị viên lớp nhé.');
  }
}
