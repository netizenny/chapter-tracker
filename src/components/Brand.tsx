import Link from 'next/link';

// The mark: a bookmark ribbon cut from a page corner.
export function Brand({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="brand" aria-label="Chapters">
      <svg width="18" height="20" viewBox="0 0 18 20" aria-hidden="true">
        <path d="M2 0h14a2 2 0 0 1 2 2v18l-9-5-9 5V2a2 2 0 0 1 2-2z" fill="#fff" />
        <path d="M5 5h8" stroke="#000" strokeWidth="2" />
      </svg>
      <span>Chapters</span>
    </Link>
  );
}
