'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { checkCode, checkCredentials, MIN_PASSWORD } from '@/lib/auth-form';
import Link from 'next/link';
import { Brand } from '@/components/Brand';
import { Turnstile, TURNSTILE_SITE_KEY } from '@/components/Turnstile';
import { createClient } from '@/lib/supabase/client';

// Sign up with email + password, confirm once with a 6-digit emailed code, then sign in with email + password.
// Forgot password: emailed code, then a new password.
type Step = 'signin' | 'signup' | 'confirm' | 'forgot' | 'reset';

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [step, setStep] = useState<Step>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [inviteRequired, setInviteRequired] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(
    params.get('confirmed') ? { text: 'Email confirmed. Sign in with your email and password.' }
      : params.get('link') ? { text: 'That link expired or was already used. Try signing in; if your email is not confirmed yet we will send a new code.', error: true }
      : null,
  );
  const [busy, setBusy] = useState(false);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaFailed, setCaptchaFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const onToken = useCallback((t: string | null) => { setCaptcha(t); if (t) setCaptchaFailed(false); }, []);
  const onCaptchaError = useCallback(() => setCaptchaFailed(true), []);
  const captchaToken = captcha ?? undefined;
  const waiting = busy || (!!TURNSTILE_SITE_KEY && !captcha);

  useEffect(() => {
    fetch('/api/invite')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d?.required) setInviteRequired(true); })
      .catch(() => {});
  }, []);
  const auth = () => createClient().auth;
  const go = (s: Step, text?: string) => { setStep(s); setCode(''); setMsg(text ? { text } : null); };

  async function run(fn: () => Promise<string | null | void>) {
    setBusy(true);
    setMsg(null);
    try {
      const err = await fn();
      if (err) setMsg({ text: err, error: true });
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : 'Something went wrong.', error: true });
    } finally {
      setBusy(false);
      // Supabase accepts each CAPTCHA token once; get a fresh one for the next request.
      setCaptcha(null);
      setAttempt((n) => n + 1);
    }
  }

  const done = () => { router.replace('/'); router.refresh(); };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const em = email.trim().toLowerCase();
    run(async () => {
      if (step === 'signin') {
        const bad = checkCredentials(em, password);
        if (bad) return bad;
        const { error } = await auth().signInWithPassword({ email: em, password, options: { captchaToken } });
        if (error?.code === 'email_not_confirmed') {
          return go('confirm', `Your email isn't confirmed yet. Enter the code we sent to ${em}, or press "Send a new code".`);
        }
        if (error) return 'Wrong email or password.';
        return done();
      }
      if (step === 'signup') {
        const bad = checkCredentials(em, password);
        if (bad) return bad;
        const res = await fetch('/api/signup', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ email: em, password, code: inviteCode, captchaToken }),
        });
        const body = await res.json().catch(() => null);
        if (!res.ok) return body?.error ?? 'Could not create account.';
        return go('confirm', `We sent an email to ${em}. Click its link (or enter its 6-digit code here). Already have an account? Use "Back" and sign in instead.`);
      }
      if (step === 'confirm') {
        const token = checkCode(code);
        if (!token) return 'Enter the 6-digit code from the email.';
        const { error } = await auth().verifyOtp({ email: em, token, type: 'signup', options: { captchaToken } });
        if (error) return 'That code is wrong or expired. Send a new one.';
        return done();
      }
      if (step === 'forgot') {
        if (checkCredentials(em, 'x'.repeat(MIN_PASSWORD))) return 'Enter a valid email address.';
        const { error } = await auth().resetPasswordForEmail(em, { captchaToken });
        if (error) return error.message;
        return go('reset', `If ${em} has an account, a 6-digit code is on its way.`);
      }
      // reset: verify the recovery code (signs in), then set the new password
      const token = checkCode(code);
      if (!token) return 'Enter the 6-digit code from the email.';
      const bad = checkCredentials(em, password);
      if (bad) return bad;
      const v = await auth().verifyOtp({ email: em, token, type: 'recovery', options: { captchaToken } });
      if (v.error) return 'That code is wrong or expired. Start again.';
      const { error } = await auth().updateUser({ password });
      if (error) return error.message;
      return done();
    });
  };

  const resend = () => run(async () => {
    const { error } = await auth().resend({ type: 'signup', email: email.trim().toLowerCase(), options: { emailRedirectTo: `${location.origin}/auth/confirm`, captchaToken } });
    if (error) return error.message;
    setMsg({ text: 'New code sent.' });
  });

  const title = { signin: 'Sign in', signup: 'Create account', confirm: 'Confirm your email', forgot: 'Reset password', reset: 'Choose a new password' }[step];
  const needsPassword = step === 'signin' || step === 'signup' || step === 'reset';
  const needsCode = step === 'confirm' || step === 'reset';

  return (
    <section className="login">
      <div>
        <Brand href="/login" />
        <p className="muted" style={{ margin: '10px 0 0' }}>New chapters from Asura Scans, MangaDex, WEBTOON, Tapas, Manta, Royal Road and Vortex Scans in one list. You read them on the original site.</p>
      </div>
      <form className="panel form" onSubmit={submit}>
        <h1>{title}</h1>
        <label>
          Email
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required disabled={needsCode} />
        </label>
        {needsCode && (
          <label>
            6-digit code
            <input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} required maxLength={7} />
            <span className="faint" style={{ fontWeight: 400, fontSize: 12 }}>No email after a minute? Check your spam folder.</span>
          </label>
        )}
        {needsPassword && (
          <label>
            {step === 'reset' ? 'New password' : 'Password'}
            <input type="password" autoComplete={step === 'signin' ? 'current-password' : 'new-password'} value={password}
              onChange={(e) => setPassword(e.target.value)} required minLength={step === 'signin' ? undefined : MIN_PASSWORD}
              aria-describedby={step === 'signin' ? undefined : 'pw-rule'} />
            {step !== 'signin' && <span id="pw-rule" className="faint" style={{ fontWeight: 400, fontSize: 12 }}>At least {MIN_PASSWORD} characters.</span>}
          </label>
        )}
        {step === 'signup' && inviteRequired && (
          <label>
            Invite code
            <input type="text" autoComplete="off" value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} required />
          </label>
        )}
        {msg && <p className={msg.error ? 'error' : 'muted'} role="status" style={{ margin: 0 }}>{msg.text}</p>}
        {TURNSTILE_SITE_KEY && <Turnstile key={attempt} onToken={onToken} onError={onCaptchaError} />}
        {captchaFailed && (
          <p className="error row" role="alert" style={{ margin: 0 }}>
            The human check did not load. An ad blocker can cause this.
            <button type="button" onClick={() => { setCaptchaFailed(false); setAttempt((n) => n + 1); }}>Try again</button>
          </p>
        )}
        <button className="primary" disabled={waiting}>
          {busy ? 'Please wait…' : waiting ? (captchaFailed ? 'Waiting for the human check' : 'Checking you are human…') : { signin: 'Sign in', signup: 'Create account', confirm: 'Confirm', forgot: 'Send code', reset: 'Save password' }[step]}
        </button>
        <div className="links">
          {step === 'signin' && <><button type="button" className="text" onClick={() => go('signup')}>Create an account</button>
            <button type="button" className="text" onClick={() => go('forgot')}>Forgot password?</button></>}
          {step === 'signup' && <button type="button" className="text" onClick={() => go('signin')}>I already have an account</button>}
          {step === 'confirm' && <><button type="button" className="text" onClick={resend} disabled={waiting}>Send a new code</button>
            <button type="button" className="text" onClick={() => go('signin')}>Back</button></>}
          {(step === 'forgot' || step === 'reset') && <button type="button" className="text" onClick={() => go('signin')}>Back to sign in</button>}
        </div>
      </form>
      <p className="faint" style={{ margin: 0, fontSize: 13 }}><Link href="/privacy">Privacy and sources</Link></p>
    </section>
  );
}
