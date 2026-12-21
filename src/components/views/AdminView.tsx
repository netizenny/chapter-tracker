import { ClearFlagButton } from '@/app/admin/ClearFlagButton';
import { SiteRow } from '@/app/admin/SiteRow';
import { ago, siteName } from '@/components/SeriesCard';
import type { SeriesRow } from '@/lib/checker';
import { seriesStatus } from '@/lib/dashboard';
import type { Site } from '@/lib/types';

const STATUS = { down: 'Source down', pc: 'Checked by PC', ok: 'Checking' } as const;

export function AdminView({ sites, failing, now }: { sites: Site[]; failing: SeriesRow[]; now: Date }) {
  return (
    <>
      <div className="title-row">
        <div>
          <h1>Admin</h1>
          <p>{failing.length === 0 ? 'Every followed series checked fine.' : `${failing.length} followed ${failing.length === 1 ? 'series needs' : 'series need'} attention.`}</p>
        </div>
      </div>

      <div className="setting">
        <div>
          <h2>Sites</h2>
          <p>When a site moves to a new domain, change its base URL here. Every chapter link follows it.</p>
        </div>
        <div className="panel">
          <table className="stack">
            <thead><tr><th>Site</th><th>Base URL</th><th>On</th><th /></tr></thead>
            <tbody>{sites.map((s) => <SiteRow key={s.id} site={s} />)}</tbody>
          </table>
        </div>
      </div>

      <div className="setting">
        <div>
          <h2>Needs attention</h2>
          <p>Followed series whose source is down, blocked in the cloud, or lost a chapter.</p>
        </div>
        {failing.length === 0 ? <div className="panel empty"><p>Nothing to fix.</p></div> : (
          <div className="panel">
            <table className="stack">
              <thead><tr><th>Series</th><th>Status</th><th>Last good check</th></tr></thead>
              <tbody>
                {failing.map((s) => (
                  <tr key={s.id}>
                    <td>{s.title}<span className="sub">{siteName(s.site_id)} · {s.follower_count} following{s.last_error && ` · ${s.last_error}`}</span></td>
                    <td><span className={`pill ${seriesStatus(s, now) === 'down' ? 'down' : ''}`}>{STATUS[seriesStatus(s, now)]}</span>{s.flagged && <> <span className="pill flag">Chapter removed</span><ClearFlagButton seriesId={s.id} /></>}</td>
                    <td className="faint num">{ago(s.last_success_at, now) ?? 'Never'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
