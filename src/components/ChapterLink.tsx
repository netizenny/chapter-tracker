'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { postRead } from './actions';

// Opens the chapter on the source site and marks it (and everything before it) read, with an Undo toast.
export function ChapterLink(props: { seriesId: string; position: number; href: string; label: string; className?: string; children: React.ReactNode }) {
  const router = useRouter();
  const [toast, setToast] = useState(false);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(false), 8000);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <>
      <a
        href={props.href} target="_blank" rel="noopener noreferrer" className={props.className}
        onClick={() => { postRead(props.seriesId, { action: 'click', position: props.position }).then(() => router.refresh()); setToast(true); }}
      >
        {props.children}
      </a>
      {toast && (
        <div className="toast" role="status">
          <span>Marked read up to {props.label}</span>
          <button onClick={() => { postRead(props.seriesId, { action: 'undo' }).then(() => router.refresh()); setToast(false); }}>Undo</button>
        </div>
      )}
    </>
  );
}
