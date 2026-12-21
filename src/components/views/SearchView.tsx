'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CoverImage } from '@/components/CoverImage';
import { siteName } from '@/components/SeriesCard';
import { parseSeriesUrl } from '@/lib/adapters/parse-url';
import type { SiteSearch } from '@/lib/search';

type Result = Extract<SiteSearch, { ok: true }>['results'][number];

export function SearchView({
  initialQuery = '',
  initialSites = null,
  initialFollowed = {},
}: {
  initialQuery?: string;
  initialSites?: SiteSearch[] | null;
  initialFollowed?: Record<string, string>;
}) {
  const [q, setQ] = useState(initialQuery);
  const [sites, setSites] = useState<SiteSearch[] | null>(initialSites);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Record<string, string>>({});
  const [followed, setFollowed] = useState<Record<string, string>>(initialFollowed);
  const [startAt, setStartAt] = useState<'latest' | 'beginning'>('latest');

  const parsedUrl = useMemo(() => parseSeriesUrl(q), [q]);

  // Search as you type (unless the user pasted a direct series URL).
  const skipFirst = useRef(initialSites !== null);
  useEffect(() => {
    if (skipFirst.current) { skipFirst.current = false; return; }
    const query = q.trim();
    if (!query || parsedUrl) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setBusy(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal: ctrl.signal });
        const body = await res.json();
        setSites(res.ok ? body.sites : []);
        setMsg(res.ok ? {} : { _: body.error ?? 'Search failed' });
      } catch (err) {
        if ((err as Error).name !== 'AbortError') setMsg({ _: 'Search failed' });
      } finally {
        if (!ctrl.signal.aborted) setBusy(false);
      }
    }, 300);
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, [q, parsedUrl]);

  async function followBy(siteId: string, slug: string, type: 'manhwa' | 'novel') {
    const key = `${siteId}/${slug}`;
    setMsg((m) => ({ ...m, [key]: 'Adding…' }));
    const res = await fetch('/api/follows', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ siteId, slug, type, startAt }),
    });
    const body = await res.json().catch(() => null);
    if (res.ok && body?.seriesId) {
      setFollowed((f) => ({ ...f, [key]: body.seriesId }));
      setMsg((m) => ({ ...m, [key]: 'Added' }));
      return;
    }
    const text = res.status === 409 ? 'You already follow 100 series (the limit).'
      : res.status === 429 ? 'Too many requests, wait a moment.'
      : res.status === 502 ? 'Site unavailable, try later.'
      : 'Could not add.';
    setMsg((m) => ({ ...m, [key]: text }));
  }

  const follow = (siteId: string, r: Result) => followBy(siteId, r.slug, r.type);

  return (
    <>
      <div className="title-row">
        <div>
          <h1>Add series</h1>
          <p>Search enabled sites by title, or paste a series link directly.</p>
        </div>
      </div>
      <form onSubmit={(e) => e.preventDefault()} className="searchbar" role="search">
        <input
          aria-label="Series title or URL"
          placeholder="Series title or URL (Asura, Chikari, MangaDex)"
          value={q}
          onChange={(e) => {
            const val = e.target.value;
            setQ(val);
            if (!val.trim()) { setSites(null); setMsg({}); setBusy(false); }
            else if (parseSeriesUrl(val)) { setBusy(false); }
          }}
          maxLength={300}
          autoFocus
        />
        {busy && <span className="count" role="status">Searching…</span>}
      </form>
      <div className="search-options">
        <span id="start-at">New follows start</span>
        <div className="segmented" role="radiogroup" aria-labelledby="start-at">
          <label><input type="radio" name="startAt" value="latest" checked={startAt === 'latest'} onChange={() => setStartAt('latest')} /><span>Caught up</span></label>
          <label><input type="radio" name="startAt" value="beginning" checked={startAt === 'beginning'} onChange={() => setStartAt('beginning')} /><span>From chapter 1</span></label>
        </div>
      </div>

      {parsedUrl && (() => {
        const key = `${parsedUrl.siteId}/${parsedUrl.slug}`;
        const existingId = followed[key];
        const state = msg[key];
        return (
          <section className="section">
            <div className="panel empty">
              <div>
                <strong>Detected {siteName(parsedUrl.siteId)} link</strong>
                <p className="faint" style={{ marginTop: 2 }}>{parsedUrl.slug}</p>
                {state && <span className="status-text" role="status">{state}</span>}
              </div>
              {existingId ? (
                <Link href={`/series/${existingId}`} className="btn">Open series</Link>
              ) : (
                <button className="primary" onClick={() => followBy(parsedUrl.siteId, parsedUrl.slug, parsedUrl.type)} disabled={state === 'Adding…'}>
                  {state === 'Adding…' ? 'Adding…' : 'Follow URL'}
                </button>
              )}
            </div>
          </section>
        );
      })()}

      {msg._ && <p className="error">{msg._}</p>}
      {!parsedUrl && sites?.length === 0 && !msg._ && <div className="panel empty section"><p>No sites are switched on right now.</p></div>}
      {!parsedUrl && sites?.map((s) => (
        <section key={s.siteId} className="section">
          <div className="section-head">
            <h2>{s.siteName}</h2>
            {s.ok && <span className="count num">{s.results.length} {s.results.length === 1 ? 'match' : 'matches'}</span>}
          </div>
          {!s.ok ? <div className="panel empty"><p>{s.siteName} didn&apos;t answer. Try again in a few minutes.</p></div>
            : s.results.length === 0 ? <div className="panel empty"><p>No titles on {s.siteName} match “{q}”.</p></div>
            : (
              <ul className="results">
                {s.results.map((r) => {
                  const key = `${s.siteId}/${r.slug}`;
                  const state = msg[key];
                  const existingId = followed[key];
                  return (
                    <li key={key}>
                      <div className="item">
                        <CoverImage src={r.coverUrl} lazy />
                        <div className="body">
                          <div className="title">{r.title}</div>
                          <div className="meta"><span>{r.type}</span>{state && <span className="status-text" role="status">{state}</span>}</div>
                        </div>
                        {existingId ? (
                          <Link href={`/series/${existingId}`} className="btn">Following</Link>
                        ) : (
                          <button onClick={() => follow(s.siteId, r)} disabled={state === 'Adding…'}>
                            Follow
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
        </section>
      ))}
    </>
  );
}
