// Polite per-host fetching: spaced requests, capped concurrency, Cloudflare block detection.

export class BlockedError extends Error {
  constructor(url: string, status: number) {
    super(`blocked (${status}) ${url}`);
    this.name = 'BlockedError';
  }
}

export type PoliteFetch = (url: string, accept?: string) => Promise<string>;

// Identify honestly: MangaDex's API rules forbid spoofed user agents.
export const USER_AGENT = 'ChapterTracker/1.0';

export function isChallengePage(status: number, body: string): boolean {
  // 429/503 are rate limits or outages: retry next run instead of parking the series on the PC.
  if (status === 403) return true;
  return /cf-chl|challenge-platform|<title>Just a moment\.\.\.<\/title>/.test(body);
}

type HostState = { last: number; active: number; waiters: (() => void)[] };

export function createPoliteFetch(opts: { minGapMs?: number; maxConcurrent?: number; fetchImpl?: typeof fetch } = {}): PoliteFetch {
  const { minGapMs = 1500, maxConcurrent = 2, fetchImpl = fetch } = opts;
  const hosts = new Map<string, HostState>();

  async function acquire(h: HostState) {
    while (h.active >= maxConcurrent) await new Promise<void>((r) => h.waiters.push(r));
    h.active++;
    const now = Date.now();
    const start = Math.max(now, h.last + minGapMs);
    h.last = start; // reserve the slot before sleeping so parallel callers queue behind it
    if (start > now) await new Promise((r) => setTimeout(r, start - now));
  }

  function release(h: HostState) {
    h.active--;
    h.waiters.shift()?.();
  }

  return async (url, accept = 'application/json, text/html;q=0.9') => {
    const host = new URL(url).host;
    let h = hosts.get(host);
    if (!h) hosts.set(host, (h = { last: -Infinity, active: 0, waiters: [] }));
    await acquire(h);
    try {
      const res = await fetchImpl(url, {
        headers: { 'User-Agent': USER_AGENT, Accept: accept },
        signal: AbortSignal.timeout(20_000),
      });
      const body = await res.text();
      if (isChallengePage(res.status, body)) throw new BlockedError(url, res.status);
      if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
      return body;
    } finally {
      release(h);
    }
  };
}

// One queue for every web route, so together they stay under source limits (MangaDex: about 5 requests/s per IP).
// On globalThis because Next.js may load this module once per route bundle.
const g = globalThis as { __webHttp?: PoliteFetch };
export const webHttp: PoliteFetch = (g.__webHttp ??= createPoliteFetch({ minGapMs: 300 }));
