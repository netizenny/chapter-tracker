import { timingSafeEqual } from 'node:crypto';
import { checkCredentials } from '@/lib/auth-form';
import { createRateLimiter } from '@/lib/rate-limit';
import { createClient } from '@/lib/supabase/server';

const signupLimiter = createRateLimiter({ limit: 10, windowMs: 15 * 60_000 });

export async function POST(req: Request) {
  // Render sits behind Cloudflare, which sets cf-connecting-ip itself; a client can prepend to x-forwarded-for.
  const ip = req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const limit = signupLimiter.check(ip);
  if (!limit.ok) {
    return Response.json(
      { error: 'Too many attempts. Try again later.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } },
    );
  }

  const body = await req.json().catch(() => null);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  const bad = checkCredentials(email, password);
  if (bad) return Response.json({ error: bad }, { status: 400 });

  const expected = process.env.INVITE_CODE;
  if (expected) {
    const given = typeof body?.code === 'string' ? body.code.trim() : '';
    const a = Buffer.from(given);
    const b = Buffer.from(expected);
    const valid = a.length === b.length && timingSafeEqual(a, b);
    if (!valid) return Response.json({ error: 'Invalid invite code.' }, { status: 403 });
  }

  const supabase = await createClient();
  const base = process.env.APP_URL ?? new URL(req.url).origin;
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${base}/auth/confirm`,
      captchaToken: typeof body?.captchaToken === 'string' ? body.captchaToken : undefined, // verified by Supabase
    },
  });
  if (error) return Response.json({ error: error.message }, { status: 400 });
  return Response.json({ ok: true });
}
