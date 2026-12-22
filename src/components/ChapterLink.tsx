'use client';
import { useRouter } from 'next/navigation';
import { moveTo } from './actions';

// Opens the chapter on the source site and marks it (and everything before it) read; the page-level toast offers Undo.
export function ChapterLink(props: { seriesId: string; position: number; href: string; label: string; className?: string; children: React.ReactNode }) {
  const router = useRouter();
  return (
    <a href={props.href} target="_blank" rel="noopener noreferrer" className={props.className}
      onClick={() => moveTo(props.seriesId, 'click', props.position, props.label, () => router.refresh())}>
      {props.children}
    </a>
  );
}
