'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Brand } from '@/components/Brand';

export function TopBarView({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname();
  const cur = (href: string) => (href === '/' ? path === '/' || path.startsWith('/series/') : path.startsWith(href)) ? 'page' : undefined;

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Brand />
        <nav aria-label="Main">
          <Link href="/" className="wide" aria-current={cur('/')}>Library</Link>
          <Link href="/search" aria-current={cur('/search')}>Add series</Link>
          <Link href="/settings" aria-current={cur('/settings')}>Settings</Link>
          {isAdmin && <Link href="/admin" aria-current={cur('/admin')}>Admin</Link>}
        </nav>
      </div>
    </header>
  );
}
