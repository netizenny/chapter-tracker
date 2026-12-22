'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiError } from '@/lib/api-error';
import { moveTo } from './actions';
import { undoStore } from './undo-store';

export function SetPosition({ seriesId, position, label = '', children, ...rest }: {
  seriesId: string; position: number | null; label?: string; children: React.ReactNode; className?: string; 'aria-label'?: string;
}) {
  const router = useRouter();
  return <button {...rest} onClick={() => moveTo(seriesId, 'set', position, label, () => router.refresh())}>{children}</button>;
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
