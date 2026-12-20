'use client';
import { createClient } from '@/lib/supabase/client';

export default function Login() {
  const signIn = () =>
    createClient().auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/auth/callback` } });
  return (
    <section className="login">
      <h1>Chapter Tracker</h1>
      <p className="muted">New chapters from all your manhwa and novel sites, in one list.</p>
      <div><button className="primary" onClick={signIn}>Sign in with Google</button></div>
    </section>
  );
}
