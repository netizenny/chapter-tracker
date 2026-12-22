'use client';
import { useEffect } from 'react';

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <>
      <div className="title-row"><h1>This page did not load</h1></div>
      <div className="panel empty">
        <p>The server could not get your data. Nothing was changed.</p>
        <button className="primary" onClick={() => retry()}>Try again</button>
      </div>
    </>
  );
}
