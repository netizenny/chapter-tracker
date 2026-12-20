'use client';
import { useState } from 'react';
import type { Site } from '@/lib/types';

export function SiteRow({ site }: { site: Site }) {
  const [url, setUrl] = useState(site.base_url);
  const [enabled, setEnabled] = useState(site.enabled);
  const [msg, setMsg] = useState('');
  async function save() {
    setMsg('Saving…');
    const res = await fetch('/api/admin/sites', { method: 'PATCH', body: JSON.stringify({ id: site.id, base_url: url, enabled }) });
    const body = await res.json();
    if (res.ok) { setUrl(body.base_url); setMsg('Saved'); } else setMsg(body.error ?? 'Failed');
  }
  return (
    <tr>
      <td>{site.name}<div className="muted">{site.id}</div></td>
      <td><input aria-label={`${site.name} base URL`} value={url} onChange={(e) => setUrl(e.target.value)} style={{ width: '100%' }} /></td>
      <td><input type="checkbox" aria-label={`${site.name} enabled`} checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /></td>
      <td><button onClick={save}>Save</button> <span className="muted">{msg}</span></td>
    </tr>
  );
}
