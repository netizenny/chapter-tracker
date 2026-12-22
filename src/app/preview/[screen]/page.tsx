import { notFound } from 'next/navigation';
import { AdminView } from '@/components/views/AdminView';
import { LibraryView } from '@/components/views/LibraryView';
import { SearchView } from '@/components/views/SearchView';
import { SeriesView } from '@/components/views/SeriesView';
import { SettingsView } from '@/components/views/SettingsView';
import { TopBarView } from '@/components/views/TopBarView';
import { CHAPTERS, FAILING, LIBRARY, NOW, SEARCH, SERIES, SITES } from '../fixtures';

// Design preview with sample data: no Supabase, no auth. Off unless UI_PREVIEW=1 (never set on Render).
async function noop() { 'use server'; return { ok: true as const }; }

export default async function Preview({ params }: PageProps<'/preview/[screen]'>) {
  if (process.env.UI_PREVIEW !== '1') notFound();
  const screen = (await params).screen;
  const body = {
    library: <LibraryView rows={LIBRARY} current="all" now={NOW} />,
    empty: <LibraryView rows={[]} current="all" now={NOW} />,
    series: <SeriesView follow={SERIES} chapters={CHAPTERS} now={NOW} />,
    search: <SearchView initialQuery="omniscient" initialSites={SEARCH} />,
    'search-idle': <SearchView />,
    settings: <SettingsView s={{ email_enabled: true, digest_hour: 21, timezone: 'America/Los_Angeles', digest_frequency: 'daily', digest_day: 0, webhook_url: '' }} email="mina@chapters.test" zones={['America/Los_Angeles', 'Europe/London', 'UTC']} action={noop} />,
    admin: <AdminView sites={SITES} failing={FAILING} now={NOW} />,
  }[screen];
  if (!body) notFound();
  // In the real app layout.tsx renders the bar above <main>; here it sits inside the column.
  return <><div style={{ margin: '-28px calc(-1 * var(--edge)) 28px' }}><TopBarView isAdmin /></div>{body}</>;
}
