import Link from 'next/link';
import { Brand } from '@/components/Brand';

export function TopBarView({ isAdmin }: { isAdmin: boolean }) {
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Brand />
        <nav aria-label="Main">
          <Link href="/" className="wide">Library</Link>
          <Link href="/search">Add series</Link>
          <Link href="/settings">Settings</Link>
          {isAdmin && <Link href="/admin">Admin</Link>}
        </nav>
      </div>
    </header>
  );
}
