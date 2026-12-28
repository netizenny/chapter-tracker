import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Privacy' };

export default function Privacy() {
  return (
    <article className="prose">
      <p><Link href="/">Back to Chapter Tracker</Link></p>
      <h1>Privacy</h1>
      <p>Chapter Tracker keeps a list of the series you follow and tells you about new chapters. It shows no ads and uses no analytics.</p>
      <h2>What is stored</h2>
      <ul>
        <li>Your email address and a hashed password.</li>
        <li>The series you follow, how far you have read, their status and your notes.</li>
        <li>Your digest time, time zone, and a Discord or Slack webhook URL if you add one.</li>
      </ul>
      <p>Cookies are used only to keep you signed in.</p>
      <h2>Who handles it</h2>
      <ul>
        <li>Supabase stores accounts and data. The web host serves the app and may log IP addresses.</li>
        <li>GitHub Actions runs the update checks and digests. An email provider (Gmail or Resend) delivers the emails.</li>
        <li>Cloudflare Turnstile may check that sign-ins come from a person.</li>
        <li>Asura Scans, WEBTOON, Tapas, Manta and Vortex Scans covers load directly from those sites, so they can see your IP address, as they do when you open a chapter.</li>
      </ul>
      <p>Your data is not sold or shared with anyone else.</p>
      <h2>Your choices</h2>
      <p>In <Link href="/settings">Settings</Link> you can export your library, turn off emails, or delete your account. Deleting it removes your account, follows, notes and settings from the live database straight away.</p>
      <h2>Contact</h2>
      <p>Open an issue on <a href="https://github.com/netizenny/chapter-tracker/issues">GitHub</a>. Issues are public, so leave out private details.</p>
      <h2>Sources</h2>
      <p>Series data and covers come from <a href="https://mangadex.org">MangaDex</a>, <a href="https://asurascans.com">Asura Scans</a>, <a href="https://www.webtoons.com">WEBTOON</a>, <a href="https://tapas.io">Tapas</a>, <a href="https://manta.net">Manta</a>, <a href="https://www.royalroad.com">Royal Road</a> and <a href="https://vortexscans.org">Vortex Scans</a>. Chapters are read on those sites. Chapter Tracker is not affiliated with them.</p>
    </article>
  );
}
