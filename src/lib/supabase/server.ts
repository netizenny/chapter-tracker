import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { io } from 'next/cache';

// Per-request client acting as the signed-in user (RLS applies).
export async function createClient() {
  const store = await cookies();
  // Supabase reads Date.now() while loading the session; io() keeps that (and the page's own
  // new Date()) out of the prerendered shell. Resolves at once during a real request.
  await io();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Called from a Server Component: cookies are read-only there; the proxy refreshes them.
        }
      },
    },
  });
}
