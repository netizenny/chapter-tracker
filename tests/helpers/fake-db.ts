import type { CheckerDb, SeriesRow } from '@/lib/checker';
import type { ChapterUpsert } from '@/lib/check';

export type FakeChapter = ChapterUpsert & { series_id: string };

export function seriesRow(over: Partial<SeriesRow> = {}): SeriesRow {
  return {
    id: crypto.randomUUID(), site_id: 'asura', slug: 's', title: 'S', cover_url: null, type: 'manhwa',
    blocked_in_cloud: false, last_checked_at: null, last_success_at: null, last_new_chapter_at: null,
    last_error: null, flagged: false, base_url: 'https://asura.test', site_enabled: true, follower_count: 1, ...over,
  };
}

export function fakeDb(series: SeriesRow[] = [], chapters: FakeChapter[] = []) {
  const db: CheckerDb & { series: SeriesRow[]; chapters: FakeChapter[] } = {
    series, chapters,
    async allSeries() { return db.series; },
    async getSeries(id) { return db.series.find((s) => s.id === id) ?? null; },
    async existingChapters(id) { return db.chapters.filter((c) => c.series_id === id); },
    async upsertChapters(id, rows) {
      for (const r of rows) {
        const i = db.chapters.findIndex((c) => c.series_id === id && c.source_chapter_id === r.source_chapter_id);
        if (i >= 0) db.chapters[i] = { ...r, series_id: id }; else db.chapters.push({ ...r, series_id: id });
      }
    },
    async markRemoved(id, ids) {
      for (const c of db.chapters) if (c.series_id === id && ids.includes(c.source_chapter_id)) c.removed = true;
    },
    async updateSeries(id, patch) { Object.assign(db.series.find((s) => s.id === id)!, patch); },
  };
  return db;
}
