import { adapters } from '@/lib/adapters';
import { createPoliteFetch } from '@/lib/adapters/http';
import { getUser, unauthorized } from '@/lib/auth';
import { parseQuery, searchAll } from '@/lib/search';

// Search is interactive: shorter gap than the checker, still capped per host.
const http = createPoliteFetch({ minGapMs: 300 });

export async function GET(req: Request) {
  const auth = await getUser();
  if (!auth) return unauthorized();
  const q = parseQuery(new URL(req.url).searchParams.get('q'));
  if (!q) return Response.json({ error: 'query must be 1-100 characters' }, { status: 400 });
  const { data: sites, error } = await auth.supabase.from('sites').select('*');
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(await searchAll(sites, q, { adapters, http }));
}
