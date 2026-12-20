// Polite per-host fetching: spaced requests, capped concurrency, Cloudflare block detection.

export class BlockedError extends Error {
  constructor(url: string, status: number) {
    super(`blocked (${status}) ${url}`);
    this.name = 'BlockedError';
  }
}

export type PoliteFetch = (url: string) => Promise<string>;

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';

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

  return async (url) => {
    const host = new URL(url).host;
    let h = hosts.get(host);
    if (!h) hosts.set(host, (h = { last: -Infinity, active: 0, waiters: [] }));
    await acquire(h);
    try {
      const res = await fetchImpl(url, {
        headers: { 'User-Agent': UA, Accept: 'application/json, text/html;q=0.9' },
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
