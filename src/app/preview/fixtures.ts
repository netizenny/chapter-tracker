// Sample data for the UI preview (/preview/*). Titles and covers are real Asura series; reading state is made up.
import type { ChapterRow } from '@/components/views/SeriesView';
import type { SeriesRow } from '@/lib/checker';
import type { DashboardRow } from '@/lib/dashboard';
import type { SiteSearch } from '@/lib/search';
import type { Site } from '@/lib/types';

export const NOW = new Date('2026-12-20T06:00:00Z');
const ago = (h: number) => new Date(NOW.getTime() - h * 3600_000).toISOString();
const CDN = 'https://cdn.asurascans.com/asura-images/covers/';

function row(id: number, title: string, cover: string, unread: number, lastRead: number, newH: number, extra: Partial<DashboardRow> = {}): DashboardRow {
  const next = unread > 0 ? lastRead + 1 : null;
  return {
    series_id: `00000000-0000-0000-0000-00000000000${id}`, title, cover_url: CDN + cover, type: 'manhwa', site_id: 'asura',
    base_url: 'https://asurascans.com', blocked_in_cloud: false, last_success_at: ago(1), last_new_chapter_at: ago(newH),
    flagged: false, last_read_position: lastRead, previous_read_position: lastRead - 1, unread,
    next_position: next, next_label: next === null ? null : `Chapter ${next + 1}`, next_path: next === null ? null : `/comics/x/chapter/${next + 1}`,
    ...extra,
  };
}

export const LIBRARY: DashboardRow[] = [
  row(1, 'Solo Max-Level Newbie', 'solo-max-level-newbie.bac83f.webp', 1, 288, 5),
  row(2, 'Omniscient First-Person’s Viewpoint', 'omniscient-first-person-s-viewpoint.891da7.webp', 6, 13, 56),
  row(3, 'Damn Reincarnation', 'damn-reincarnation.d3e33a.webp', 3, 102, 20),
  row(4, 'Omniscient First-Person’s Viewpoint (novel)', 'omniscient-first-person-s-viewpoint.cd750b.webp', 12, 411, 30, { type: 'novel' }),
  row(5, 'Magic Academy’s Genius Blinker', 'magic-academys-genius-blinker.f89bce.webp', 2, 104, 80, { blocked_in_cloud: true }),
  row(6, 'A Villain’s Will to Survive', 'a-villains-will-to-survive.a6afc7.webp', 0, 75, 100),
  row(7, 'Dukedom’s Legendary Prodigy', 'dukedoms-legendary-prodigy.246bdf.webp', 0, 69, 150),
  row(8, 'Starting With 13 Hidden Traits', 'starting-with-13-hidden-traits.a5e26c.webp', 0, 59, 200, { last_success_at: ago(40) }),
  row(9, 'The Divine Demon’s Grand Ascension', 'the-divine-demons-grand-ascension.306205.webp', 0, 77, 260),
];

export const SERIES = LIBRARY[1];
export const CHAPTERS: ChapterRow[] = Array.from({ length: 20 }, (_, i) => {
  const position = 19 - i;
  return { id: `c${position}`, label: `Chapter ${position + 1}`, path: `/comics/x/chapter/${position + 1}`, position, published_at: ago(3 + i * 26) };
});

export const SITES: Site[] = [
  { id: 'asura', name: 'Asura Scans', base_url: 'https://asurascans.com', enabled: true },
  { id: 'chikari', name: 'Chikari', base_url: 'https://chikari.moe', enabled: false },
  { id: 'reaper', name: 'Reaper Scans', base_url: 'https://reaperscans.com', enabled: false },
] as Site[];

export const FAILING = [
  { ...LIBRARY[7], id: LIBRARY[7].series_id, follower_count: 2, last_error: 'HTTP 503 from asurascans.com', slug: 'starting-with-13-hidden-traits' },
  { ...LIBRARY[4], id: LIBRARY[4].series_id, follower_count: 1, last_error: null, slug: 'magic-academys-genius-blinker' },
] as unknown as SeriesRow[];

export const SEARCH: SiteSearch[] = [
  { siteId: 'asura', siteName: 'Asura Scans', ok: true, results: LIBRARY.slice(0, 5).map((r) => ({ slug: r.series_id, title: r.title, coverUrl: r.cover_url, type: r.type })) },
  { siteId: 'chikari', siteName: 'Chikari', ok: false },
] as SiteSearch[];
