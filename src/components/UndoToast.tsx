'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';
import { postRead } from './actions';
import { undoStore } from './undo-store';

export function UndoToast() {
  const router = useRouter();
  const u = useSyncExternalStore(undoStore.subscribe, undoStore.get, () => null);
  const error = useSyncExternalStore(undoStore.subscribe, undoStore.getError, () => null);
  useEffect(() => {
    if (!u && !error) return;
    const t = setTimeout(() => undoStore.clear(), 8000);
    return () => clearTimeout(t);
  }, [u, error]);
  if (error) {
    return (
      <div className="toast" role="alert">
        <span>{error}</span>
        <button className="text" onClick={() => undoStore.clear()}>Dismiss</button>
      </div>
    );
  }
  if (!u) return null;
  async function undo() {
    undoStore.clear();
    try {
      await u!.pending; // the change must land first, or the undo would reverse an older one
      await postRead(u!.seriesId, u!.position === null ? { action: 'undo' } : { action: 'undo', expect: u!.position });
      router.refresh();
    } catch (e) {
      undoStore.fail((e as Error).message);
    }
  }
  return (
    <div className="toast" role="status">
      <span>{u.position === null ? 'Marked all unread' : `Marked read up to ${u.label}`}</span>
      <button className="primary" onClick={undo}>Undo</button>
    </div>
  );
}
