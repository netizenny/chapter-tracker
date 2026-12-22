import Link from 'next/link';

export default function NotFound() {
  return (
    <>
      <div className="title-row"><h1>Page not found</h1></div>
      <div className="panel empty">
        <p>The link may be wrong, or you no longer follow this series.</p>
        <Link href="/" className="btn primary">Go to library</Link>
      </div>
    </>
  );
}
