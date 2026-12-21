import { getUser, unauthorized } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';

// Deletes the signed-in user. Follows, settings and admin rows cascade (0001_init.sql).
export async function DELETE(req: Request) {
  const auth = await getUser();
  if (!auth) return unauthorized();
  const body = await req.json().catch(() => null);
  if (typeof body?.email !== 'string' || body.email.trim().toLowerCase() !== auth.user.email?.toLowerCase()) {
    return Response.json({ error: 'Type your account email to confirm.' }, { status: 400 });
  }
  const { error } = await createAdminClient().auth.admin.deleteUser(auth.user.id);
  if (error) {
    console.error('delete account error:', error);
    return Response.json({ error: 'Could not delete your account. Try again.' }, { status: 500 });
  }
  return new Response(null, { status: 204 });
}
