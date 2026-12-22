'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { undoStore } from '@/components/undo-store';
import { apiError } from '@/lib/api-error';

export function ClearFlagButton({ seriesId }: { seriesId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function clear() {
    setBusy(true);
    const res = await fetch('/api/admin/series', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: seriesId, flagged: false }),
    }).catch(() => null);
    setBusy(false);
    if (res?.ok) router.refresh();
    else undoStore.fail(res ? apiError(res, 'Could not clear the flag. Try again.') : 'No connection. The flag was not cleared.');
  }

  return (
    <button type="button" className="text" onClick={clear} disabled={busy} style={{ marginLeft: 8, fontSize: 12 }}>
      {busy ? 'Clearing…' : 'Clear flag'}
    </button>
  );
}
