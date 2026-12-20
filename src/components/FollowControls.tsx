'use client';
import { useRouter } from 'next/navigation';
import { postRead } from './actions';

export function SetPosition({ seriesId, position, children, className }: { seriesId: string; position: number | null; children: React.ReactNode; className?: string }) {
  const router = useRouter();
  return <button className={className} onClick={() => postRead(seriesId, { action: 'set', position }).then(() => router.refresh())}>{children}</button>;
}

export function Unfollow({ seriesId }: { seriesId: string }) {
  const router = useRouter();
  async function go() {
    if (!confirm('Stop following this series? Your read position is deleted.')) return;
    await fetch('/api/follows', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ seriesId }) });
    router.push('/');
    router.refresh();
  }
  return <button className="text danger" onClick={go}>Unfollow</button>;
}
