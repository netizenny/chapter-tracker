import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { Geist } from 'next/font/google';
import { getUser } from '@/lib/auth';
import './globals.css';

const geist = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Chapter Tracker',
  description: 'New chapters from all your manhwa and novel sites in one list.',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Chapters', statusBarStyle: 'black-translucent' },
};
export const viewport: Viewport = { themeColor: '#101114', width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: LayoutProps<'/'>) {
  const auth = await getUser();
  const isAdmin = auth ? !!(await auth.supabase.from('admins').select('user_id').maybeSingle()).data : false;
  return (
    <html lang="en" className={geist.variable}>
      <body>
        {auth && (
          <header className="topbar">
            <Link href="/" className="brand">Chapters</Link>
            <nav>
              <Link href="/search">Add series</Link>
              <Link href="/settings">Settings</Link>
              {isAdmin && <Link href="/admin">Admin</Link>}
            </nav>
          </header>
        )}
        <main className="page">{children}</main>
      </body>
    </html>
  );
}
