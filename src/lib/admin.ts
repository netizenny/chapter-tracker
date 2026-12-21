import type { Site } from './types';
import { isSafePublicHttpsUrl } from './url';

type Patch = Partial<Pick<Site, 'base_url' | 'enabled'>>;

/** Validates an admin site edit. base_url is reduced to its public https origin. */
export function parseSitePatch(b: unknown): { id: string; patch: Patch } | null {
  if (!b || typeof b !== 'object') return null;
  const x = b as Record<string, unknown>;
  if (typeof x.id !== 'string') return null;
  const patch: Patch = {};
  if (x.base_url !== undefined) {
    const raw = String(x.base_url);
    if (!isSafePublicHttpsUrl(raw)) return null;
    patch.base_url = new URL(raw).origin;
  }
  if (x.enabled !== undefined) {
    if (typeof x.enabled !== 'boolean') return null;
    patch.enabled = x.enabled;
  }
  return Object.keys(patch).length ? { id: x.id, patch } : null;
}
