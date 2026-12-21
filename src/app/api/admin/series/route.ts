import { createAdminClient } from '@/lib/supabase/admin';
import { getUser, unauthorized } from '@/lib/auth';

export async function PATCH(req: Request) {
  const auth = await getUser();
  if (!auth) return unauthorized();
  const { data: admin } = await auth.supabase.from('admins').select('user_id').maybeSingle();
  if (!admin) return Response.json({ error: 'forbidden' }, { status: 403 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object' || typeof body.id !== 'string' || body.flagged !== false) {
    return Response.json({ error: 'need id and flagged: false' }, { status: 400 });
  }

  const { error } = await createAdminClient().from('series').update({ flagged: false }).eq('id', body.id);
  if (error) {
    console.error('admin clear flag error:', error);
    return Response.json({ error: 'internal error' }, { status: 500 });
  }
  return new Response(null, { status: 204 });
}
