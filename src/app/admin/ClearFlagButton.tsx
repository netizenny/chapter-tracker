'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function ClearFlagButton({ seriesId }: { seriesId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function clear() {
    setBusy(true);
    try {
      const res = await fetch('/api/admin/series', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: seriesId, flagged: false }),
      });
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button type="button" className="text" onClick={clear} disabled={busy} style={{ marginLeft: 8, fontSize: 12 }}>
      {busy ? 'Clearing…' : 'Clear flag'}
    </button>
  );
}
