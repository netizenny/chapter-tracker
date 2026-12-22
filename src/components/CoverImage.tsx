'use client';
import { useState } from 'react';
import { coverSrc } from '@/lib/cover';

export function CoverImage({ src, lazy = false }: { src: string | null; lazy?: boolean }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return (
      <div className="cover missing" aria-hidden="true">
        <svg width="14" height="16" viewBox="0 0 18 20"><path d="M2 0h14a2 2 0 0 1 2 2v18l-9-5-9 5V2a2 2 0 0 1 2-2z" fill="currentColor" /></svg>
      </div>
    );
  }
  return (
    <img
      // A cover can fail before React attaches onError; then it is already complete, with no size.
      ref={(el) => { if (el?.complete && el.currentSrc && el.naturalWidth === 0) setBroken(true); }}
      className="cover"
      src={coverSrc(src)}
      alt=""
      loading={lazy ? 'lazy' : undefined}
      onError={() => setBroken(true)}
    />
  );
}
