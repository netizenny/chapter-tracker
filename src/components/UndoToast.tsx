'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';
import { postRead } from './actions';
import { undoStore } from './undo-store';

export function UndoToast() {
  const router = useRouter();
  const u = useSyncExternalStore(undoStore.subscribe, undoStore.get, () => null);
  useEffect(() => {
    if (!u) return;
    const t = setTimeout(() => undoStore.clear(), 8000);
    return () => clearTimeout(t);
  }, [u]);
  if (!u) return null;
  async function undo() {
    undoStore.clear();
    await u!.pending.catch(() => {}); // the click must land first, or the undo would reverse an older one
    await postRead(u!.seriesId, { action: 'undo', expect: u!.position });
    router.refresh();
  }
  return (
    <div className="toast" role="status">
      <span>Marked read up to {u.label}</span>
      <button className="primary" onClick={undo}>Undo</button>
    </div>
  );
}
