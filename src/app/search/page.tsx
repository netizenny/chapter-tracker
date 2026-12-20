'use client';
import { useState } from 'react';
import type { SiteSearch } from '@/lib/search';

type Result = Extract<SiteSearch, { ok: true }>['results'][number];

export default function Search() {
  const [q, setQ] = useState('');
  const [sites, setSites] = useState<SiteSearch[] | null>(null);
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
    const text = res.ok ? 'Added ✓'
      : res.status === 409 ? 'You already follow 100 series (the limit).'
      : res.status === 502 ? 'Site unavailable, try later.'
      : 'Could not add.';
    setMsg((m) => ({ ...m, [key]: text }));
  }

  return (
    <>
      <h1>Add series</h1>
      <form onSubmit={search} className="row">
        <input aria-label="Series title" placeholder="Series title" value={q} onChange={(e) => setQ(e.target.value)} minLength={2} maxLength={100} required style={{ flex: 1, minWidth: 200 }} />
        <button className="primary" disabled={busy}>{busy ? 'Searching…' : 'Search'}</button>
      </form>
      <label className="row muted" style={{ marginTop: '0.75rem' }}>
        New follows start
        <select value={startAt} onChange={(e) => setStartAt(e.target.value as 'latest' | 'beginning')}>
          <option value="latest">caught up (latest chapter read)</option>
          <option value="beginning">from chapter 1 (all unread)</option>
        </select>
      </label>
      {msg._ && <p className="error">{msg._}</p>}
      {sites?.length === 0 && !msg._ && <p className="muted">No sites available.</p>}
      {sites?.map((s) => (
        <section key={s.siteId}>
          <h2>{s.siteName}</h2>
          {!s.ok ? <p className="muted">Site unavailable, try later.</p>
            : s.results.length === 0 ? <p className="muted">No matches.</p>
            : (
              <div className="grid">
                {s.results.map((r) => {
                  const key = `${s.siteId}/${r.slug}`;
                  return (
                    <div className="card" key={key}>
                      {r.coverUrl ? <img src={r.coverUrl} alt="" loading="lazy" /> : <div className="cover" />}
                      <div>
                        <div className="title">{r.title}</div>
                        <div className="meta">{r.type}{msg[key] && ` · ${msg[key]}`}</div>
                      </div>
                      <button onClick={() => follow(s.siteId, r)} disabled={msg[key] === 'Adding…' || msg[key] === 'Added ✓'}>Follow</button>
                    </div>
                  );
                })}
              </div>
            )}
        </section>
      ))}
    </>
  );
}
