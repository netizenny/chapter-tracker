import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

// Google OAuth lands here. Creates the user's settings row on first sign-in.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      await createAdminClient()
        .from('user_settings')
        .upsert({ user_id: data.user.id }, { onConflict: 'user_id', ignoreDuplicates: true });
      return NextResponse.redirect(new URL('/', url.origin));
    }
  }
  return NextResponse.redirect(new URL('/login?error=1', url.origin));
}
