'use client';
import { useState } from 'react';
import type { SiteSearch } from '@/lib/search';

type Result = Extract<SiteSearch, { ok: true }>['results'][number];

export function SearchView({ initialQuery = '', initialSites = null }: { initialQuery?: string; initialSites?: SiteSearch[] | null }) {
  const [q, setQ] = useState(initialQuery);
  const [sites, setSites] = useState<SiteSearch[] | null>(initialSites);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Record<string, string>>({});
  const [startAt, setStartAt] = useState<'latest' | 'beginning'>('latest');

  async function search(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setSites(null);
    const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
    const body = await res.json();
    setSites(res.ok ? body.sites : []);
    if (!res.ok) setMsg({ _: body.error ?? 'Search failed' });
    else setMsg({});
    setBusy(false);
  }

  async function follow(siteId: string, r: Result) {
    const key = `${siteId}/${r.slug}`;
    setMsg((m) => ({ ...m, [key]: 'Adding…' }));
    const res = await fetch('/api/follows', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ siteId, slug: r.slug, type: r.type, startAt }),
    });
    const text = res.ok ? 'Added'
      : res.status === 409 ? 'You already follow 100 series (the limit).'
      : res.status === 502 ? 'Site unavailable, try later.'
      : 'Could not add.';
    setMsg((m) => ({ ...m, [key]: text }));
  }

  return (
    <>
      <div className="title-row">
        <div>
          <h1>Add series</h1>
          <p>Search the enabled sites by title. Following adds the series to your library.</p>
        </div>
      </div>
      <form onSubmit={search} className="searchbar" role="search">
        <input aria-label="Series title" placeholder="Series title" value={q} onChange={(e) => setQ(e.target.value)} minLength={2} maxLength={100} required />
        <button className="primary" disabled={busy}>{busy ? 'Searching…' : 'Search'}</button>
      </form>
      <div className="search-options">
        <span id="start-at">New follows start</span>
        <div className="segmented" role="radiogroup" aria-labelledby="start-at">
          <label><input type="radio" name="startAt" value="latest" checked={startAt === 'latest'} onChange={() => setStartAt('latest')} /><span>Caught up</span></label>
          <label><input type="radio" name="startAt" value="beginning" checked={startAt === 'beginning'} onChange={() => setStartAt('beginning')} /><span>From chapter 1</span></label>
        </div>
      </div>
      {msg._ && <p className="error">{msg._}</p>}
      {sites?.length === 0 && !msg._ && <div className="panel empty section"><p>No sites are switched on right now.</p></div>}
      {sites?.map((s) => (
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
                  return (
                    <li key={key}>
                      <div className="item">
                        {r.coverUrl ? <img className="cover" src={r.coverUrl} alt="" loading="lazy" /> : <div className="cover" />}
                        <div className="body">
                          <div className="title">{r.title}</div>
                          <div className="meta"><span>{r.type}</span>{state && <span className="status-text" role="status">{state}</span>}</div>
                        </div>
                        <button onClick={() => follow(s.siteId, r)} disabled={state === 'Adding…' || state === 'Added'}>
                          {state === 'Added' ? 'Following' : 'Follow'}
                        </button>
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
