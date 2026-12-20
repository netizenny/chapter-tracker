import { getUser, unauthorized } from '@/lib/auth';
import { applyReadAction, parseReadAction } from '@/lib/read';

export async function POST(req: Request) {
  const auth = await getUser();
  if (!auth) return unauthorized();
  const a = parseReadAction(await req.json().catch(() => null));
  if (!a) return Response.json({ error: 'bad request' }, { status: 400 });
  const follows = auth.supabase.from('follows');
  const { data: follow, error } = await follows
    .select('last_read_position, previous_read_position')
    .eq('user_id', auth.user.id).eq('series_id', a.seriesId).maybeSingle();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  if (!follow) return Response.json({ error: 'not following' }, { status: 404 });
  const next = applyReadAction(follow, a);
  const upd = await auth.supabase.from('follows').update(next).eq('user_id', auth.user.id).eq('series_id', a.seriesId);
  if (upd.error) return Response.json({ error: upd.error.message }, { status: 500 });
  return Response.json(next);
}
