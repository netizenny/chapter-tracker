'use client';
import { useState } from 'react';
import type { Site } from '@/lib/types';

export function SiteRow({ site }: { site: Site }) {
  const [url, setUrl] = useState(site.base_url);
  const [enabled, setEnabled] = useState(site.enabled);
  const [msg, setMsg] = useState('');
  async function save() {
    setMsg('Saving…');
    const res = await fetch('/api/admin/sites', { method: 'PATCH', body: JSON.stringify({ id: site.id, base_url: url, enabled }) }).catch(() => null);
    const body = await res?.json().catch(() => null);
    if (res?.ok && body) { setUrl(body.base_url); setMsg('Saved'); }
    else setMsg(res?.status === 400 ? 'Use a public https:// address' : 'Not saved. Try again.');
  }
  return (
    <tr>
      <td>{site.name}<span className="sub">{site.id}</span></td>
      <td><input aria-label={`${site.name} base URL`} value={url} onChange={(e) => setUrl(e.target.value)} style={{ width: '100%' }} /></td>
      <td data-label="On"><input type="checkbox" className="switch" aria-label={`${site.name} enabled`} checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /></td>
      <td><span className="row" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}><span className="status-text" role="status">{msg}</span><button onClick={save} disabled={msg === 'Saving…'}>Save</button></span></td>
    </tr>
  );
}
