'use client';
import { useRouter } from 'next/navigation';
import { startTransition, useOptimistic, useState, useTransition } from 'react';
import { apiError } from '@/lib/api-error';
import { lastReadChapter } from '@/lib/progress';
import { moveTo } from './actions';
import { undoStore } from './undo-store';

export function SetPosition({ seriesId, position, label = '', children, ...rest }: {
  seriesId: string; position: number | null; label?: string; children: React.ReactNode; className?: string; 'aria-label'?: string;
}) {
  const router = useRouter();
  return <button {...rest} onClick={() => moveTo(seriesId, 'set', position, label, () => router.refresh())}>{children}</button>;
}

export function PositionSelect({ seriesId, chapters, last }: {
  seriesId: string; chapters: { label: string; position: number }[]; last: number | null;
}) {
  const router = useRouter();
  // Shows the pick while it saves, then follows the server again, so a failed save or an Undo puts it right.
  const [shown, setShown] = useOptimistic(last);
  const [saving, startSaving] = useTransition(); // one save at a time: overlapping ones would conflict
  return (
    <select
      aria-label="Last read chapter"
      disabled={saving}
      value={lastReadChapter(chapters, shown)?.position ?? ''}
      onChange={(e) => {
        const position = e.target.value === '' ? null : Number(e.target.value);
        const label = chapters.find((c) => c.position === position)?.label ?? '';
        startSaving(async () => {
          setShown(position);
          await moveTo(seriesId, 'set', position, label, () => startTransition(() => router.refresh()));
        });
      }}
    >
      <option value="">Not started</option>
      {chapters.map((c) => <option key={c.position} value={c.position}>{c.label}</option>)}
    </select>
  );
}

export function Unfollow({ seriesId }: { seriesId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function go() {
    if (!confirm('Stop following this series? Your read position is deleted.')) return;
    setBusy(true);
    const res = await fetch('/api/follows', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ seriesId }) }).catch(() => null);
    if (!res?.ok) {
      undoStore.fail(res ? apiError(res, 'Could not unfollow. Try again.') : 'No connection. You still follow this series.');
      setBusy(false);
      return;
    }
    router.push('/');
    router.refresh();
  }
  return <button className="text danger" onClick={go} disabled={busy}>Unfollow</button>;
}
