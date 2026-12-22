import 'server-only';
import { cache } from 'react';
import { createClient } from './supabase/server';

/** The signed-in user and their RLS-bound client, or null. Asked once per render, however many components need it. */
export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user ? { supabase, user: data.user } : null;
});

export const unauthorized = () => Response.json({ error: 'unauthorized' }, { status: 401 });
