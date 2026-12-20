import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// The confirmation email's link lands here after Supabase has confirmed the address.
// Same browser as the sign-up: finish signing in. Another device (no PKCE cookie): ask to sign in.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const base = process.env.APP_URL ?? url.origin; // behind Render's proxy req.url can carry an internal host
  const code = url.searchParams.get('code');
  if (code) {
    const { error } = await (await createClient()).auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL('/', base));
    return NextResponse.redirect(new URL('/login?confirmed=1', base));
  }
  return NextResponse.redirect(new URL(url.searchParams.has('error') ? '/login?link=bad' : '/login?confirmed=1', base));
}
