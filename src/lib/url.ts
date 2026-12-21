const BLOCKED_HOSTS = ['localhost'];
const BLOCKED_SUFFIXES = ['.localhost', '.local', '.internal', '.home.arpa'];

function isPrivateOrReservedIpv4(host: string): boolean {
  // Reject integer, hex, or octal single-token IPv4 representations (e.g. 2130706433, 0x7f000001).
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) return true;

  const parts = host.split('.');
  if (parts.length !== 4 || !parts.every((p) => /^\d+$/.test(p))) return false;
  // Reject leading-zero octal forms like 0177.0.0.1.
  if (parts.some((p) => p.length > 1 && p.startsWith('0'))) return true;

  const nums = parts.map(Number);
  if (nums.some((n) => n < 0 || n > 255)) return true;

  const [a, b] = nums;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918
  if (a === 192 && b === 168) return true; // RFC1918
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast / reserved
  return false;
}

/**
 * Returns true only for HTTPS URLs without embedded credentials pointing to a
 * public hostname (blocks localhost, internal suffixes, IPv6 literals, and
 * private/loopback/link-local/reserved IPv4 addresses).
 */
export function isSafePublicHttpsUrl(raw: string): boolean {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return false;
  }
  if (u.protocol !== 'https:') return false;
  if (u.username || u.password) return false;

  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return false;
  if (BLOCKED_HOSTS.includes(host)) return false;
  if (BLOCKED_SUFFIXES.some((s) => host.endsWith(s))) return false;
  // Reject IPv6 literals (covers ::1, fc00::/7, fe80::/10, ::ffff:127.0.0.1, etc.).
  if (host.includes(':')) return false;
  if (isPrivateOrReservedIpv4(host)) return false;
  return true;
}

/** Returns raw if it is a safe public HTTPS URL, otherwise null. */
export function sanitizeHttpsUrl(raw: string | null | undefined): string | null {
  return typeof raw === 'string' && isSafePublicHttpsUrl(raw) ? raw : null;
}

const DISCORD_WEBHOOK_HOSTS = new Set([
  'discord.com',
  'discordapp.com',
  'ptb.discord.com',
  'canary.discord.com',
]);

/**
 * Returns true only for Discord or Slack HTTPS webhook URLs that also pass
 * public HTTPS validation.
 */
export function isSafeWebhookUrl(raw: string): boolean {
  if (!isSafePublicHttpsUrl(raw)) return false;
  const u = new URL(raw);
  const host = u.hostname.toLowerCase();
  if (DISCORD_WEBHOOK_HOSTS.has(host) && u.pathname.startsWith('/api/webhooks/')) {
    return true;
  }
  if (host === 'hooks.slack.com' && u.pathname.startsWith('/services/')) {
    return true;
  }
  return false;
}
