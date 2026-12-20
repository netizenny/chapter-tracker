import type { Site } from './types';

type Patch = Partial<Pick<Site, 'base_url' | 'enabled'>>;

/** Validates an admin site edit. base_url is reduced to its https origin. */
export function parseSitePatch(b: unknown): { id: string; patch: Patch } | null {
  if (!b || typeof b !== 'object') return null;
  const x = b as Record<string, unknown>;
  if (typeof x.id !== 'string') return null;
  const patch: Patch = {};
  if (x.base_url !== undefined) {
    let u: URL;
    try { u = new URL(String(x.base_url)); } catch { return null; }
    if (u.protocol !== 'https:') return null;
    patch.base_url = u.origin;
  }
  if (x.enabled !== undefined) {
    if (typeof x.enabled !== 'boolean') return null;
    patch.enabled = x.enabled;
  }
  return Object.keys(patch).length ? { id: x.id, patch } : null;
}
