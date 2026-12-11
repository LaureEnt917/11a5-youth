export default async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  try {
    const { password } = await req.json();
    const expected = process.env.CLASS_GATE_PASSWORD;
    if (!expected) return Response.json({ ok: false, message: 'Website chưa cấu hình mật khẩu cổng vào.' }, { status: 500 });
    if (typeof password !== 'string' || password.length > 100 || password !== expected) {
      return Response.json({ ok: false, message: 'Mật khẩu chưa đúng. Thử nhớ lại nhé!' }, { status: 401 });
    }
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false, message: 'Không thể xác minh mật khẩu.' }, { status: 400 });
  }
};
