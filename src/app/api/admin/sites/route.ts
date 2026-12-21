import { parseSitePatch } from '@/lib/admin';
import { getUser, unauthorized } from '@/lib/auth';

export async function PATCH(req: Request) {
  const auth = await getUser();
  if (!auth) return unauthorized();
  const { data: admin } = await auth.supabase.from('admins').select('user_id').maybeSingle();
  if (!admin) return Response.json({ error: 'forbidden' }, { status: 403 });
  const p = parseSitePatch(await req.json().catch(() => null));
  if (!p) return Response.json({ error: 'need id and an https base_url and/or boolean enabled' }, { status: 400 });
  // RLS (is_admin) also guards this update.
  const { data, error } = await auth.supabase.from('sites').update(p.patch).eq('id', p.id).select().single();
  if (error) {
    console.error('admin site update error:', error);
    return Response.json({ error: 'internal error' }, { status: 500 });
  }
  return Response.json(data);
}
