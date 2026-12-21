'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { FollowStatus } from '@/lib/types';

export function CheckNowButton({ seriesId }: { seriesId: string }) {
  const router = useRouter();
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    setStatus('Checking…');
    try {
      const res = await fetch(`/api/series/${seriesId}/check`, { method: 'POST' });
      const body = await res.json().catch(() => null);
      if (res.ok) {
        setStatus(body?.kind === 'blocked' ? 'Blocked in cloud (PC fallback)' : body?.kind === 'error' ? 'Source error' : 'Up to date');
        router.refresh();
      } else if (res.status === 429 && body?.error === 'cooldown') {
        const mins = Math.max(1, Math.ceil((body.retryAfterSec ?? 60) / 60));
        setStatus(`Checked recently — try in ${mins}m`);
      } else {
        setStatus('Check failed');
      }
    } catch {
      setStatus('Check failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" onClick={run} disabled={busy}>{busy ? 'Checking…' : 'Check now'}</button>
      {status && <span className="status-text" role="status">{status}</span>}
    </>
  );
}

export function SeriesMetaControls({
  seriesId,
  initialStatus,
  initialMuted,
  initialNotes,
}: {
  seriesId: string;
  initialStatus: FollowStatus;
  initialMuted: boolean;
  initialNotes: string;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<FollowStatus>(initialStatus);
  const [muted, setMuted] = useState(initialMuted);
  const [notes, setNotes] = useState(initialNotes);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(patch: { status?: FollowStatus; muted?: boolean; notes?: string }, okText = 'Saved') {
    setBusy(true);
    setMsg('Saving…');
    try {
      const res = await fetch('/api/follows', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ seriesId, ...patch }),
      });
      if (res.ok) {
        setMsg(okText);
        router.refresh();
      } else {
        setMsg('Failed to save');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="meta-controls">
      <div className="meta-row">
        <label className="inline-field">
          <span className="faint">Status</span>
          <select
            aria-label="Reading status"
            value={status}
            disabled={busy}
            onChange={(e) => {
              const next = e.target.value as FollowStatus;
              setStatus(next);
              save({ status: next }, 'Status saved');
            }}
          >
            <option value="reading">Reading</option>
            <option value="on_hold">On hold</option>
            <option value="completed">Completed</option>
            <option value="dropped">Dropped</option>
          </select>
        </label>
        <label className="switch-inline">
          <span className="faint">Mute emails</span>
          <input
            type="checkbox"
            className="switch"
            checked={muted}
            disabled={busy}
            onChange={(e) => {
              const next = e.target.checked;
              setMuted(next);
              save({ muted: next }, next ? 'Muted' : 'Unmuted');
            }}
          />
        </label>
      </div>
      <div className="notes-box">
        <textarea
          aria-label="Personal note"
          placeholder="Personal note (e.g. stopped mid-arc, worth re-reading)…"
          value={notes}
          maxLength={500}
          rows={2}
          onChange={(e) => setNotes(e.target.value)}
        />
        <div className="notes-foot">
          <span className="status-text" role="status">{msg}</span>
          <button type="button" onClick={() => save({ notes }, 'Note saved')} disabled={busy}>Save note</button>
        </div>
      </div>
    </div>
  );
}
