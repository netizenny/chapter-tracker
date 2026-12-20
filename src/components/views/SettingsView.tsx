import { TimezoneDefault } from '@/app/settings/TimezoneDefault';

export type SettingsValues = { email_enabled: boolean; digest_hour: number; timezone: string };

export function SettingsView({ s, email, zones, action }: { s: SettingsValues; email: string; zones: string[]; action: (f: FormData) => Promise<void> }) {
  return (
    <>
      <div className="title-row">
        <div>
          <h1>Settings</h1>
          <p>Signed in as {email}.</p>
        </div>
      </div>
      <div className="setting">
        <div>
          <h2>Daily email</h2>
          <p>One email at the hour you pick, listing every series with new chapters. No email on days with nothing new.</p>
        </div>
        <form action={action} className="panel pad form">
          <label className="switch-row">
            <span>
              Send me the daily email
              <p>Goes to {email}.</p>
            </span>
            <input type="checkbox" className="switch" name="email_enabled" defaultChecked={s.email_enabled} />
          </label>
          <div className="fields">
            <label>
              Send at
              <select name="digest_hour" defaultValue={s.digest_hour}>
                {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
              </select>
            </label>
            <label>
              Time zone
              <TimezoneDefault saved={s.timezone} zones={zones} />
            </label>
          </div>
          <div className="foot"><button className="primary">Save</button></div>
        </form>
      </div>
    </>
  );
}
