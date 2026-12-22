import type { Adapter, SearchResult } from './adapters';
import type { PoliteFetch } from './adapters/http';
import type { Site } from './types';
import { sanitizeHttpsUrl } from './url';

export type SiteSearch =
  | { siteId: string; siteName: string; ok: true; results: SearchResult[] }
  | { siteId: string; siteName: string; ok: false; error: 'unavailable' };

export function parseQuery(q: string | null): string | null {
  const t = q?.trim() ?? '';
  return t.length >= 1 && t.length <= 100 ? t : null;
}

const timeout = (ms: number) => new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms));

export async function searchAll(
  sites: Site[],
  query: string,
  deps: { adapters: Record<string, Adapter>; http: PoliteFetch; timeoutMs?: number },
): Promise<{ sites: SiteSearch[] }> {
  const usable = sites.filter((s) => s.enabled && deps.adapters[s.id]?.search);
  const out = await Promise.all(
    usable.map(async (s): Promise<SiteSearch> => {
      try {
        const results = (await Promise.race([deps.adapters[s.id].search!(s.base_url, query, deps.http), timeout(deps.timeoutMs ?? 8000)]))
          .map((r) => ({ ...r, coverUrl: sanitizeHttpsUrl(r.coverUrl) }));
        return { siteId: s.id, siteName: s.name, ok: true, results };
      } catch (e) {
        // Drop the query string: it holds what the user searched for.
        const { message, cause } = e as Error & { cause?: { code?: string } };
        console.error(`search ${s.id} failed:`, message.replace(/\?\S*/, ''), cause?.code ?? '');
        return { siteId: s.id, siteName: s.name, ok: false, error: 'unavailable' };
      }
    }),
  );
  return { sites: out };
}
