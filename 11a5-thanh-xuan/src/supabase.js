import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const isConfigured = Boolean(url && anonKey);
export const supabase = isConfigured ? createClient(url, anonKey) : null;

// Supabase's default minimum password length. Composition rules are not enforced.
export const MIN_PASSWORD_LENGTH = 6;

/**
 * Reads the public Supabase Auth settings and reports whether username sign-up can work.
 * Username accounts use internal addresses that are not real mailboxes, so sign-up only works
 * when Supabase "Confirm email" is turned off. Changing that needs the Supabase project owner.
 * Returns { open: boolean, reason: 'ok' | 'confirm_email' | 'signup_disabled' | 'email_provider_disabled' | 'unreachable' }.
 */
export async function getSignupStatus() {
  if (!isConfigured) return { open: false, reason: 'unreachable' };
  try {
    const response = await fetch(`${url.replace(/\/+$/, '')}/auth/v1/settings`, {
      headers: { apikey: anonKey },
      cache: 'no-store',
    });
    if (!response.ok) return { open: false, reason: 'unreachable' };
    const settings = await response.json();
    if (settings.disable_signup) return { open: false, reason: 'signup_disabled' };
    if (settings.external?.email === false) return { open: false, reason: 'email_provider_disabled' };
    if (settings.mailer_autoconfirm !== true) return { open: false, reason: 'confirm_email' };
    return { open: true, reason: 'ok' };
  } catch {
    return { open: false, reason: 'unreachable' };
  }
}

export const SIGNUP_CLOSED_MESSAGES = {
  confirm_email: 'Đăng ký tài khoản mới đang tạm đóng vì dịch vụ tài khoản đang bật xác nhận email. Thành viên đã có tài khoản vẫn đăng nhập bình thường. Cậu báo quản trị viên lớp nhé.',
  signup_disabled: 'Đăng ký tài khoản mới đang bị tắt. Thành viên đã có tài khoản vẫn đăng nhập bình thường.',
  email_provider_disabled: 'Dịch vụ tài khoản đang tắt đăng nhập bằng tên. Cậu báo quản trị viên lớp nhé.',
  unreachable: 'Chưa kiểm tra được trạng thái đăng ký. Cậu thử lại sau nhé.',
};
