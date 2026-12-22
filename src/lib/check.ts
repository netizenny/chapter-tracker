import type { Adapter, FetchedChapter } from './adapters';
import { BlockedError, type PoliteFetch } from './adapters/http';
import type { Chapter } from './types';
import { sanitizeHttpsUrl } from './url';

export type CheckResult =
  | { kind: 'ok'; title: string; coverUrl: string | null; chapters: FetchedChapter[]; type?: 'manhwa' | 'novel'; partial?: boolean }
  | { kind: 'blocked' }
  | { kind: 'error'; message: string };

export async function runCheck(adapter: Adapter, baseUrl: string, slug: string, http: PoliteFetch): Promise<CheckResult> {
  try {
    const s = await adapter.fetchSeries(baseUrl, slug, http);
    return { kind: 'ok', title: s.title, coverUrl: sanitizeHttpsUrl(s.coverUrl), chapters: s.chapters, type: s.type, partial: s.partial };
  } catch (err) {
    if (err instanceof BlockedError) return { kind: 'blocked' };
    return { kind: 'error', message: err instanceof Error ? err.message : String(err) };
  }
}

export type ChapterUpsert = {
  source_chapter_id: string;
  label: string;
  path: string;
  position: number;
  published_at: string | null;
  is_backfill: boolean;
  removed: boolean;
};

type Existing = Pick<Chapter, 'source_chapter_id' | 'label' | 'position' | 'removed' | 'is_backfill'>;

// Positions are stable: a known chapter keeps its position forever and new ones go after the
// highest position ever used, so a reader's last-read position never points at a different chapter.
// Every upsert row is complete because supabase upsert nulls missing columns.
export function planChapterWrites(existing: Existing[], fetched: FetchedChapter[], partial = false) {
  const firstFetch = existing.length === 0;
  const known = new Map(existing.map((e) => [e.source_chapter_id, e]));
  const seen = new Set<string>();
  // A new id with the numbered label of a chapter that is gone is the same chapter re-uploaded (on MangaDex, by
  // another group): it takes over that position and is not new. A newest-only list cannot tell what is gone.
  const fetchedIds = new Set(fetched.map((c) => c.sourceChapterId));
  const goneByLabel = new Map(partial ? [] : existing.filter((e) => /\d/.test(e.label) && !fetchedIds.has(e.source_chapter_id)).map((e) => [e.label, e]));
  let next = existing.reduce((m, e) => Math.max(m, e.position), -1) + 1;
  let newCount = 0;
  let replacedCount = 0;

  // When a chapter is deleted, a newest-only list reaches back to an older one: that is not a new chapter.
  const firstKnown = partial ? fetched.findIndex((c) => known.has(c.sourceChapterId)) : 0;

  // Paths become hrefs in the app and in emails: only site-relative ones ("/x", never "//host/x").
  const safe = fetched.slice(Math.max(0, firstKnown)).filter((c) => c.path.startsWith('/') && !c.path.startsWith('//'));
  const upserts: ChapterUpsert[] = safe.map((c) => {
    seen.add(c.sourceChapterId);
    const old = known.get(c.sourceChapterId);
    const replaced = old ? undefined : goneByLabel.get(c.label);
    if (replaced) {
      goneByLabel.delete(c.label); // a second chapter with this label is a real new one
      replacedCount++;
    } else if (!old && !firstFetch) newCount++;
    return {
      source_chapter_id: c.sourceChapterId,
      label: c.label,
      path: c.path,
      position: (old ?? replaced)?.position ?? next++,
      published_at: c.publishedAt,
      is_backfill: old ? old.is_backfill : firstFetch || Boolean(replaced),
      removed: false,
    };
  });

  const gone = partial ? [] : existing.filter((e) => !seen.has(e.source_chapter_id) && !e.removed);
  const filled = new Set(upserts.map((u) => u.position));
  return { upserts, removedIds: gone.map((e) => e.source_chapter_id), newCount, replacedCount, removedLastKnown: gone.some((e) => !filled.has(e.position)) };
}
