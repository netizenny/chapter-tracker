import 'server-only';
import { createClient } from './supabase/server';

/** The signed-in user and their RLS-bound client, or null. */
export async function getUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user ? { supabase, user: data.user } : null;
}

export const unauthorized = () => Response.json({ error: 'unauthorized' }, { status: 401 });
