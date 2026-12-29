'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { TimezoneDefault } from '@/app/settings/TimezoneDefault';
import { apiError } from '@/lib/api-error';
import { createClient } from '@/lib/supabase/client';

export type SettingsFormValues = {
  email_enabled: boolean;
  digest_hour: number;
  timezone: string;
  digest_frequency: 'instant' | 'daily' | 'weekly';
  digest_day: number;
  webhook_url: string;
};

export type SaveResult = { ok: true } | { ok: false; error: string };

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function SettingsForm({
  s,
  email,
  zones,
  action,
}: {
  s: SettingsFormValues;
  email: string;
  zones: string[];
  action: (f: FormData) => Promise<SaveResult>;
}) {
  const [freq, setFreq] = useState(s.digest_frequency);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await action(new FormData(e.currentTarget));
      setMsg(res.ok ? { text: 'Saved' } : { text: res.error, error: true });
    } catch {
      setMsg({ text: 'Could not save settings.', error: true });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="panel pad form">
      <label className="switch-row">
        <span>
          Email me about new chapters
          <small>Goes to {email}.</small>
        </span>
        <input type="checkbox" className="switch" name="email_enabled" defaultChecked={s.email_enabled} />
      </label>
      {/* Hidden, not removed: saving still needs both values. */}
      <div className="fields" style={freq === 'instant' ? { display: 'none' } : undefined}>
        <label>
          Send at
          <select name="digest_hour" defaultValue={s.digest_hour}>
            {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
          </select>
        </label>
        <label>
          Time zone
          <TimezoneDefault saved={s.timezone} zones={zones} />
        </label>
      </div>
      <div className="fields">
        <label>
          Frequency
          <select name="digest_frequency" value={freq} onChange={(e) => setFreq(e.target.value as SettingsFormValues['digest_frequency'])}>
            <option value="instant">As soon as it’s out</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
          </select>
        </label>
        {freq === 'weekly' && (
          <label>
            Day of week
            <select name="digest_day" defaultValue={s.digest_day}>
              {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
            </select>
          </label>
        )}
      </div>
      <label>
        <span>Discord or Slack webhook URL <span className="faint" style={{ fontWeight: 400 }}>(optional)</span></span>
        <input
          type="url"
          name="webhook_url"
          placeholder="https://discord.com/api/webhooks/…"
          defaultValue={s.webhook_url}
        />
      </label>
      <div className="foot" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <span className={msg?.error ? 'error' : 'status-text'} role="status">{msg?.text ?? ''}</span>
        <button className="primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
      </div>
    </form>
  );
}

export function LibraryBackupControls() {
  const router = useRouter();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setMsg('Importing…');
    let json: unknown;
    try {
      json = JSON.parse(await file.text());
    } catch {
      setMsg('This file is not a JSON backup.');
      setBusy(false);
      e.target.value = '';
      return;
    }
    try {
      const res = await fetch('/api/import', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(json),
      });
      const body = await res.json().catch(() => null);
      if (res.ok) {
        const extra = body.errors?.length ? ` (${body.errors.length} failed)` : '';
        setMsg(`Imported ${body.imported} series${extra}.`);
        router.refresh();
      } else {
        setMsg(res.status === 400 ? 'This is not a Chapter Tracker backup, or it lists more than 100 series.' : apiError(res, 'Import failed. Try again.'));
      }
    } catch {
      setMsg('The connection dropped. Check your library, then import again if series are missing.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  }

  return (
    <div className="panel pad form">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div>
          <strong>Export backup</strong>
          <p className="muted" style={{ margin: '2px 0 0' }}>Download your followed series, reading positions, statuses and notes as JSON.</p>
        </div>
        <a href="/api/export" className="btn">Export JSON</a>
      </div>
      <div className="row" style={{ justifyContent: 'space-between', borderTop: '1px solid var(--rule)', paddingTop: 16 }}>
        <div>
          <strong>Import backup</strong>
          <p className="muted" style={{ margin: '2px 0 0' }}>Restore an exported JSON file. Series you already follow keep their reading position.</p>
          {msg && <span className="status-text" role="status">{msg}</span>}
        </div>
        <label className="btn" style={{ cursor: busy ? 'default' : 'pointer' }}>
          {busy ? 'Importing…' : 'Import JSON'}
          <input type="file" accept="application/json,.json" onChange={onFile} disabled={busy} className="sr-only" />
        </label>
      </div>
    </div>
  );
}

type BeforeInstallPromptEvent = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> };

export function InstallAppButton() {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setPromptEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  async function install() {
    if (!promptEvent) return;
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === 'accepted') setInstalled(true);
    setPromptEvent(null);
  }

  return (
    <div className="panel pad row" style={{ justifyContent: 'space-between' }}>
      <div>
        <strong>{installed ? 'Installed' : 'Add to home screen'}</strong>
        <p className="muted" style={{ margin: '2px 0 0' }}>
          {promptEvent
            ? 'Install Chapter Tracker as an app for one-tap access.'
            : 'On iPhone: tap Share → Add to Home Screen. On Android/Desktop: use your browser menu → Install app.'}
        </p>
      </div>
      {promptEvent && <button type="button" onClick={install}>Install app</button>}
    </div>
  );
}

export function SignOutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    await createClient().auth.signOut();
    router.replace('/login');
    router.refresh();
  }

  return (
    <div className="panel pad row" style={{ justifyContent: 'space-between' }}>
      <div>
        <strong>Sign out</strong>
        <p className="muted" style={{ margin: '2px 0 0' }}>End your current session on this device.</p>
      </div>
      <button type="button" onClick={signOut} disabled={busy}>
        {busy ? 'Signing out…' : 'Sign out'}
      </button>
    </div>
  );
}

export function DeleteAccountForm({ email }: { email: string }) {
  const router = useRouter();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/account', {
        method: 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: typed }),
      });
      if (!res.ok) {
        setError((await res.json().catch(() => null))?.error ?? 'Could not delete your account.');
        return;
      }
      await createClient().auth.signOut({ scope: 'local' });
      router.replace('/login');
      router.refresh();
    } catch {
      setError('Could not delete your account.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="panel pad form">
      <div>
        <strong>Delete account</strong>
        <p className="muted" style={{ margin: '2px 0 0' }}>Permanently removes your account, follows, notes and settings. This cannot be undone.</p>
      </div>
      <label>
        Type {email} to confirm
        <input type="email" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} required />
      </label>
      <div className="foot" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="error" role="status">{error}</span>
        <button className="danger" disabled={busy || typed.trim().toLowerCase() !== email.toLowerCase()}>{busy ? 'Deleting…' : 'Delete account'}</button>
      </div>
    </form>
  );
}
