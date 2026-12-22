import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import { Inter } from 'next/font/google';
import { UndoToast } from '@/components/UndoToast';
import { TopBarView } from '@/components/views/TopBarView';
import { getUser } from '@/lib/auth';
import './globals.css';

const inter = Inter({ variable: '--font-inter', subsets: ['latin'] });

export const metadata: Metadata = {
  title: { default: 'Chapter Tracker', template: '%s · Chapter Tracker' },
  description: 'New chapters from all your manhwa and novel sites in one list.',
  manifest: '/manifest.webmanifest',
  // Source CDNs block hotlinked covers by Referer; sending none also keeps this app's URL private.
  referrer: 'no-referrer',
  appleWebApp: { capable: true, title: 'Chapters', statusBarStyle: 'black' },
  icons: { apple: '/icons/192' },
};
export const viewport: Viewport = { themeColor: '#000000', width: 'device-width', initialScale: 1 };

// Everything here reads the session cookie, so it renders per request inside Suspense.
async function TopBar() {
  const auth = await getUser();
  if (!auth) return null;
  const isAdmin = !!(await auth.supabase.from('admins').select('user_id').maybeSingle()).data;
  return <TopBarView isAdmin={isAdmin} />;
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        <Suspense fallback={<div className="topbar"><div className="topbar-inner" /></div>}><TopBar /></Suspense>
        <main className="page">
          <Suspense fallback={<div className="skeleton-page" role="status" aria-label="Loading"><div className="sk sk-title" /><div className="sk sk-row" /><div className="sk sk-row" /><div className="sk sk-row" /></div>}>{children}</Suspense>
        </main>
        <UndoToast />
      </body>
    </html>
  );
}
