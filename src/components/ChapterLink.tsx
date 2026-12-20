'use client';
import { useRouter } from 'next/navigation';
import { postRead } from './actions';
import { undoStore } from './undo-store';

// Opens the chapter on the source site and marks it (and everything before it) read; the page-level toast offers Undo.
export function ChapterLink(props: { seriesId: string; position: number; href: string; label: string; className?: string; children: React.ReactNode }) {
  const router = useRouter();
  function onClick() {
    const pending = postRead(props.seriesId, { action: 'click', position: props.position }).then(() => router.refresh());
    undoStore.show({ seriesId: props.seriesId, label: props.label, position: props.position, pending });
  }
  return (
    <a href={props.href} target="_blank" rel="noopener noreferrer" className={props.className} onClick={onClick}>
      {props.children}
    </a>
  );
}
