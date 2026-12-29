import Link from 'next/link';
import { DeleteAccountForm, InstallAppButton, LibraryBackupControls, SettingsForm, SignOutButton, type SaveResult, type SettingsFormValues } from '@/components/SettingsForm';

export type SettingsValues = SettingsFormValues;

export function SettingsView({
  s,
  email,
  zones,
  action,
}: {
  s: SettingsValues;
  email: string;
  zones: string[];
  action: (f: FormData) => Promise<SaveResult>;
}) {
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
          <h2>Notifications</h2>
          <p>One email listing every active series with new chapters. “As soon as it’s out” usually arrives within 30 minutes. Muted or paused series are skipped automatically.</p>
        </div>
        <SettingsForm s={s} email={email} zones={zones} action={action} />
      </div>

      <div className="setting">
        <div>
          <h2>Library backup</h2>
          <p>Export your library anytime or move it from a backup file.</p>
        </div>
        <LibraryBackupControls />
      </div>

      <div className="setting">
        <div>
          <h2>App</h2>
          <p>Install Chapter Tracker on your phone or desktop for quick daily checks.</p>
        </div>
        <InstallAppButton />
      </div>

      <div className="setting">
        <div>
          <h2>Account</h2>
          <p>Sign out, or delete your account and data. See <Link href="/privacy">privacy and sources</Link>.</p>
        </div>
        <div style={{ display: 'grid', gap: 14 }}>
          <SignOutButton />
          <DeleteAccountForm email={email} />
        </div>
      </div>
    </>
  );
}
