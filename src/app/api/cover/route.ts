import { USER_AGENT } from '@/lib/adapters/http';
import { getUser, unauthorized } from '@/lib/auth';
import { mangadexCoverUrl } from '@/lib/cover';
import { createRateLimiter } from '@/lib/rate-limit';

const coverLimiter = createRateLimiter({ limit: 300, windowMs: 60_000 });

export async function GET(req: Request) {
  const auth = await getUser();
  if (!auth) return unauthorized();
  if (!coverLimiter.check(auth.user.id).ok) return new Response(null, { status: 429 });
  const url = mangadexCoverUrl(new URL(req.url).searchParams.get('p'));
  if (!url) return new Response(null, { status: 400 });
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, redirect: 'error', signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (!res?.ok || !res.headers.get('content-type')?.startsWith('image/')) return new Response(null, { status: 502 });
  // File names change when a cover does, so browsers can keep it: this traffic counts against the host's quota.
  return new Response(res.body, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=2592000, immutable' } });
}
