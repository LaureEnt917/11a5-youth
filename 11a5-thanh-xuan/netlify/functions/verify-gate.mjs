import { createHash, timingSafeEqual } from 'node:crypto';

const digest = (value) => createHash('sha256').update(value).digest();
const respond = (body, status = 200, headers = {}) => Response.json(body, {
  status, headers: { 'Cache-Control': 'no-store', ...headers },
});

export default async (req) => {
  if (req.method !== 'POST') return respond({ ok: false }, 405, { Allow: 'POST' });
  const expected = process.env.CLASS_GATE_PASSWORD;
  if (!expected) return respond({ ok: false, message: 'Website chưa cấu hình mật khẩu cổng vào.' }, 503);
  try {
    const { password } = await req.json() ?? {};
    if (typeof password !== 'string' || password.length > 100 || !timingSafeEqual(digest(password), digest(expected))) {
      return respond({ ok: false, message: 'Mật khẩu chưa đúng. Thử nhớ lại nhé!' }, 401);
    }
    return respond({ ok: true });
  } catch {
    return respond({ ok: false, message: 'Không thể xác minh mật khẩu.' }, 400);
  }
};
