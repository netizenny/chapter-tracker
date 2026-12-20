import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { Geist } from 'next/font/google';
import { UndoToast } from '@/components/UndoToast';
import { getUser } from '@/lib/auth';
import './globals.css';

const geist = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Chapter Tracker',
  description: 'New chapters from all your manhwa and novel sites in one list.',
  manifest: '/manifest.webmanifest',
  // Source CDNs block hotlinked covers by Referer; sending none also keeps this app's URL private.
  referrer: 'no-referrer',
  appleWebApp: { capable: true, title: 'Chapters', statusBarStyle: 'black-translucent' },
};
export const viewport: Viewport = { themeColor: '#101114', width: 'device-width', initialScale: 1 };

// Everything here reads the session cookie, so it renders per request inside Suspense.
async function TopBar() {
  const auth = await getUser();
  if (!auth) return null;
  const isAdmin = !!(await auth.supabase.from('admins').select('user_id').maybeSingle()).data;
  return (
    <header className="topbar">
      <Link href="/" className="brand">Chapters</Link>
      <nav>
        <Link href="/search">Add series</Link>
        <Link href="/settings">Settings</Link>
        {isAdmin && <Link href="/admin">Admin</Link>}
      </nav>
    </header>
  );
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={geist.variable}>
      <body>
        <Suspense fallback={null}><TopBar /></Suspense>
        <main className="page">
          <Suspense fallback={<p className="muted">Loading…</p>}>{children}</Suspense>
        </main>
        <UndoToast />
      </body>
    </html>
  );
}
