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
  if (error) {
    console.error('read follow lookup error:', error);
    return Response.json({ error: 'internal error' }, { status: 500 });
  }
  if (!follow) return Response.json({ error: 'not following' }, { status: 404 });
  const next = applyReadAction(follow, a);
  // Compare-and-set on the position we read, so two overlapping requests cannot both apply.
  let upd = auth.supabase.from('follows').update(next).eq('user_id', auth.user.id).eq('series_id', a.seriesId);
  upd = follow.last_read_position === null ? upd.is('last_read_position', null) : upd.eq('last_read_position', follow.last_read_position);
  const { data: rows, error: updError } = await upd.select('series_id');
  if (updError) {
    console.error('read position update error:', updError);
    return Response.json({ error: 'internal error' }, { status: 500 });
  }
  if (!rows?.length) return Response.json({ error: 'changed meanwhile, try again' }, { status: 409 });
  return Response.json(next);
}
