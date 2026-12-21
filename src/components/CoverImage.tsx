'use client';
import { useState } from 'react';
import { coverSrc } from '@/lib/cover';

export function CoverImage({ src, lazy = false }: { src: string | null; lazy?: boolean }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) return <div className="cover" aria-hidden="true" />;
  return (
    <img
      className="cover"
      src={coverSrc(src)}
      alt=""
      loading={lazy ? 'lazy' : undefined}
      onError={() => setBroken(true)}
    />
  );
}
